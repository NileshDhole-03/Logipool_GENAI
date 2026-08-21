import * as dotenv from 'dotenv';
dotenv.config();

import { PDFLoader } from '@langchain/community/document_loaders/fs/pdf';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';
import { Pinecone } from '@pinecone-database/pinecone';


// Function to reduce 3072 dimensions to 768
// and normalize the vector
function reduceAndNormalize(vector, dimensions = 768) {

    // Take first 768 values
    const reducedVector = vector.slice(0, dimensions);

    // Calculate magnitude
    const magnitude = Math.sqrt(
        reducedVector.reduce(
            (sum, value) => sum + value * value,
            0
        )
    );

    // Normalize vector
    return reducedVector.map(
        value => value / magnitude
    );
}


async function indexing() {

    try {

        // ==============================
        // 1. LOAD PDF
        // ==============================

        const PDF_PATH = './Node.pdf';

        const pdfLoader = new PDFLoader(PDF_PATH);

        const rawDocs = await pdfLoader.load();

        console.log(
            `Pages loaded: ${rawDocs.length}`
        );


        // ==============================
        // 2. SPLIT INTO CHUNKS
        // ==============================

        const textSplitter =
            new RecursiveCharacterTextSplitter({

                chunkSize: 1000,

                chunkOverlap: 200,

            });

        const chunkedDocs =
            await textSplitter.splitDocuments(rawDocs);

        console.log(
            `Chunks created: ${chunkedDocs.length}`
        );


        // ==============================
        // 3. CONFIGURE GEMINI EMBEDDINGS
        // ==============================

        const embeddings =
            new GoogleGenerativeAIEmbeddings({

                apiKey: process.env.GEMINI_API_KEY,

                model: 'gemini-embedding-001',

            });


        // ==============================
        // 4. TEST EMBEDDING
        // ==============================

        const testVector =
            await embeddings.embedQuery(
                "Hello world"
            );

        console.log(
            `Original embedding dimension: ${testVector.length}`
        );


        // ==============================
        // 5. CONFIGURE PINECONE
        // ==============================

        const pinecone = new Pinecone({

            apiKey: process.env.PINECONE_API_KEY,

        });


        const pineconeIndex =
            pinecone.Index(
                process.env.PINECONE_INDEX_NAME
            );


        // ==============================
        // 6. CREATE 768-D VECTOR RECORDS
        // ==============================

        const vectors = [];

        for (
            let i = 0;
            i < chunkedDocs.length;
            i++
        ) {

            const text =
                chunkedDocs[i].pageContent;


            // Create Gemini embedding
            const embedding =
                await embeddings.embedQuery(text);


            // Convert 3072 → 768
            const vector768 =
                reduceAndNormalize(
                    embedding,
                    768
                );


            vectors.push({

                id: `chunk-${i}`,

                values: vector768,

                metadata: {

                    text: text,

                    page:
                        chunkedDocs[i]
                            .metadata
                            .loc
                            ?.pageNumber || 0,

                },

            });


            console.log(
                `Created vector ${i + 1}/${chunkedDocs.length} | Dimension: ${vector768.length}`
            );

        }


        // ==============================
        // 7. UPLOAD TO PINECONE
        // ==============================

        console.log(
            "\nUploading vectors to Pinecone...\n"
        );


        const batchSize = 50;


        for (
            let i = 0;
            i < vectors.length;
            i += batchSize
        ) {

            const batch =
                vectors.slice(
                    i,
                    i + batchSize
                );


            await pineconeIndex.upsert(
                batch
            );


            console.log(

                `Uploaded ${Math.min(
                    i + batchSize,
                    vectors.length
                )}/${vectors.length}`

            );

        }


        console.log(
            "\n✅ Indexing completed successfully!"
        );

    }

    catch (error) {

        console.error(
            "\n❌ Error while indexing:"
        );

        console.error(error);

    }

}


indexing();