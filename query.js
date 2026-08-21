import readlineSync from 'readline-sync';

import {
    GoogleGenerativeAIEmbeddings,
    ChatGoogleGenerativeAI
} from '@langchain/google-genai';

import { Pinecone } from '@pinecone-database/pinecone';

import * as dotenv from 'dotenv';

dotenv.config();

import { PromptTemplate } from '@langchain/core/prompts';

import { StringOutputParser } from '@langchain/core/output_parsers';

import { RunnableSequence } from '@langchain/core/runnables';


// ==========================================
// FUNCTION: REDUCE 3072 → 768 + NORMALIZE
// ==========================================

function reduceAndNormalize(vector, dimensions = 768) {

    // Take first 768 values
    const reducedVector = vector.slice(0, dimensions);

    // Calculate vector magnitude
    const magnitude = Math.sqrt(
        reducedVector.reduce(
            (sum, value) => sum + value * value,
            0
        )
    );

    // Normalize the vector
    return reducedVector.map(
        value => value / magnitude
    );
}


// ==========================================
// CONFIGURATION
// ==========================================

// Embedding Model
const embeddings = new GoogleGenerativeAIEmbeddings({

    apiKey: process.env.GEMINI_API_KEY,

    model: 'gemini-embedding-001',

});


// Chat Model
const model = new ChatGoogleGenerativeAI({

    apiKey: process.env.GEMINI_API_KEY,

    model: 'gemini-2.5-flash',

    temperature: 0.3,

});


// ==========================================
// CONFIGURE PINECONE
// ==========================================

const pinecone = new Pinecone({

    apiKey: process.env.PINECONE_API_KEY,

});


const pineconeIndex = pinecone.Index(
    process.env.PINECONE_INDEX_NAME
);


// ==========================================
// CHAT FUNCTION
// ==========================================

async function chatting(question) {

    try {

        // ----------------------------------
        // 1. CREATE QUESTION EMBEDDING
        // ----------------------------------

        const originalEmbedding =
            await embeddings.embedQuery(question);


        console.log(
            "Original dimension:",
            originalEmbedding.length
        );


        // ----------------------------------
        // 2. CONVERT 3072 → 768
        // ----------------------------------

        const queryVector =
            reduceAndNormalize(
                originalEmbedding,
                768
            );


        console.log(
            "Query vector dimension:",
            queryVector.length
        );


        // ----------------------------------
        // 3. SEARCH PINECONE
        // ----------------------------------

        const searchResults =
            await pineconeIndex.query({

                topK: 10,

                vector: queryVector,

                includeMetadata: true,

            });


        // ----------------------------------
        // 4. CREATE CONTEXT
        // ----------------------------------

        const context =
            searchResults.matches
                .map(match => match.metadata.text)
                .join("\n\n---\n\n");


        // ----------------------------------
        // 5. CREATE PROMPT
        // ----------------------------------

        const promptTemplate =
            PromptTemplate.fromTemplate(`

You are a helpful assistant answering questions based on the provided documentation.

Context from the documentation:

{context}

Question:

{question}

Instructions:

- Answer the question using ONLY the information from the context above.
- If the answer is not in the context, say:
  "I don't have enough information to answer that question."
- Be concise and clear.
- Use code examples from the context if relevant.

Answer:

`);


        // ----------------------------------
        // 6. CREATE LANGCHAIN PIPELINE
        // ----------------------------------

        const chain =
            RunnableSequence.from([

                promptTemplate,

                model,

                new StringOutputParser(),

            ]);


        // ----------------------------------
        // 7. GET FINAL ANSWER
        // ----------------------------------

        const answer =
            await chain.invoke({

                context: context,

                question: question,

            });


        console.log("\n🤖 Answer:\n");

        console.log(answer);

        console.log("\n------------------------\n");

    }

    catch (error) {

        console.error(
            "\n❌ Error:"
        );

        console.error(error);

    }

}


// ==========================================
// MAIN FUNCTION
// ==========================================

async function main() {

    while (true) {

        const userProblem =
            readlineSync.question(
                "Ask me anything (type 'exit' to quit) --> "
            );


        if (
            userProblem.toLowerCase() === "exit"
        ) {

            console.log(
                "\nGoodbye! 👋"
            );

            break;

        }


        await chatting(userProblem);

    }

}


main();