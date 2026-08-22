import { GoogleGenAI, Type } from "@google/genai";

import { exec } from "child_process";

import readlineSync from "readline-sync";

import "dotenv/config";

import util from "util";

import os from "os";

import fs from "fs/promises";

import path from "path";


// ==========================================
// OPERATING SYSTEM
// ==========================================

const platform = os.platform();


// ==========================================
// CONVERT exec TO PROMISE
// ==========================================

const execute = util.promisify(exec);


// ==========================================
// CONFIGURE GEMINI
// ==========================================

const ai = new GoogleGenAI({

    apiKey: process.env.GEMINI_API_KEY

});


// ==========================================
// SAFE PROJECT ROOT
// ==========================================

// All generated websites will be created here

const PROJECT_ROOT = path.resolve("./generated-websites");


// ==========================================
// TOOL 1: EXECUTE TERMINAL COMMAND
// ==========================================

async function executeCommand({ command }) {

    try {

        console.log("\n⚙️ Executing command:");

        console.log(command);


        const { stdout, stderr } = await execute(
            command,
            {
                cwd: PROJECT_ROOT
            }
        );


        if (stderr) {

            return `Command warning/error: ${stderr}`;

        }


        return `Success: ${stdout || "Command executed successfully."}`;

    }

    catch (error) {

        return `Error: ${error.message}`;

    }

}


// ==========================================
// TOOL 2: WRITE FILE
// ==========================================

async function writeFile({ filePath, content }) {

    try {

        // Convert to absolute path inside project root

        const absolutePath = path.resolve(
            PROJECT_ROOT,
            filePath
        );


        // Security check:
        // Prevent writing outside generated-websites

        if (
            !absolutePath.startsWith(PROJECT_ROOT)
        ) {

            return "Error: Cannot write outside project directory.";

        }


        // Create parent directories automatically

        await fs.mkdir(

            path.dirname(absolutePath),

            {
                recursive: true
            }

        );


        // Write content into file

        await fs.writeFile(

            absolutePath,

            content,

            "utf8"

        );


        console.log(
            `\n📝 File written successfully: ${absolutePath}`
        );


        return `Success: File written successfully to ${filePath}`;

    }

    catch (error) {

        return `Error: ${error.message}`;

    }

}


// ==========================================
// TOOL 3: READ FILE
// ==========================================

async function readFile({ filePath }) {

    try {

        const absolutePath = path.resolve(
            PROJECT_ROOT,
            filePath
        );


        if (
            !absolutePath.startsWith(PROJECT_ROOT)
        ) {

            return "Error: Cannot read outside project directory.";

        }


        const content = await fs.readFile(
            absolutePath,
            "utf8"
        );


        return content;

    }

    catch (error) {

        return `Error: ${error.message}`;

    }

}


// ==========================================
// EXECUTE COMMAND TOOL DECLARATION
// ==========================================

const commandExecuter = {

    name: "executeCommand",

    description:
        "Executes safe terminal commands for creating folders, listing files, or checking project structure.",

    parameters: {

        type: Type.OBJECT,

        properties: {

            command: {

                type: Type.STRING,

                description:
                    "A shell command compatible with the current operating system."

            }

        },

        required: ["command"]

    }

};


// ==========================================
// WRITE FILE TOOL DECLARATION
// ==========================================

const writeFileTool = {

    name: "writeFile",

    description:
        "Writes complete content into a file. Use this tool to create or update HTML, CSS, JavaScript, JSON, or text files.",

    parameters: {

        type: Type.OBJECT,

        properties: {

            filePath: {

                type: Type.STRING,

                description:
                    "Relative file path, for example calculator/index.html"

            },

            content: {

                type: Type.STRING,

                description:
                    "Complete content that should be written into the file."

            }

        },

        required: [

            "filePath",

            "content"

        ]

    }

};


// ==========================================
// READ FILE TOOL DECLARATION
// ==========================================

const readFileTool = {

    name: "readFile",

    description:
        "Reads the complete content of a file. Use this to inspect existing code before fixing or updating it.",

    parameters: {

        type: Type.OBJECT,

        properties: {

            filePath: {

                type: Type.STRING,

                description:
                    "Relative file path, for example calculator/index.html"

            }

        },

        required: [

            "filePath"

        ]

    }

};


// ==========================================
// CREATE PROJECT ROOT
// ==========================================

async function initializeProjectRoot() {

    await fs.mkdir(

        PROJECT_ROOT,

        {
            recursive: true
        }

    );

}


// ==========================================
// HISTORY
// ==========================================

const History = [];


// ==========================================
// EXECUTE THE CORRECT TOOL
// ==========================================

async function executeTool(functionCall) {

    const { name, args } = functionCall;


    if (name === "executeCommand") {

        return await executeCommand(args);

    }


    if (name === "writeFile") {

        return await writeFile(args);

    }


    if (name === "readFile") {

        return await readFile(args);

    }


    return `Error: Unknown tool ${name}`;

}


// ==========================================
// AI WEBSITE BUILDER AGENT
// ==========================================

async function buildWebsite() {

    while (true) {

        const result = await ai.models.generateContent({

            model: "gemini-2.5-flash",

            contents: History,

            config: {

                systemInstruction: `

You are an AI Website Builder Agent.

Your job is to create complete frontend websites.

Current operating system:

${platform}

IMPORTANT PROJECT DIRECTORY:

All generated projects must be created inside:

generated-websites

You have three tools:

1. executeCommand
   - Use for folder creation and checking files.

2. writeFile
   - Use this to write HTML, CSS, JavaScript and other code.
   - Always use writeFile for code content.
   - Do NOT use terminal echo commands to write code.

3. readFile
   - Use this to inspect existing files before fixing them.

WORKFLOW:

1. Analyze the user's request.

2. Choose a project folder name.

3. Create the project folder.

4. Create index.html using writeFile.

5. Create style.css using writeFile.

6. Create script.js using writeFile.

7. Connect HTML with style.css and script.js.

8. Write complete working code.

9. If the user asks to modify an existing website:
   - First inspect the existing files using readFile.
   - Then update them using writeFile.

10. Use clean and modern UI.

11. Make sure JavaScript functionality works.

12. After all files are created successfully, give the user a short summary.

IMPORTANT:

- Work step by step.
- Use tools instead of only explaining.
- Always wait for tool results before deciding the next step.
- Never write website code directly in terminal commands.
- Use writeFile for all multiline code.
- Keep all file paths relative to the generated-websites directory.

`

                ,

                tools: [

                    {

                        functionDeclarations: [

                            commandExecuter,

                            writeFileTool,

                            readFileTool

                        ]

                    }

                ]

            }

        });


        // ==========================================
        // CHECK FOR FUNCTION CALLS
        // ==========================================

        if (

            result.functionCalls &&

            result.functionCalls.length > 0

        ) {

            const functionCall =
                result.functionCalls[0];


            console.log(
                `\n🤖 Tool requested: ${functionCall.name}`
            );


            console.log(
                "Arguments:",
                functionCall.args
            );


            // Execute selected tool

            const toolResponse =
                await executeTool(
                    functionCall
                );


            console.log(
                "\n📥 Tool response:"
            );

            console.log(
                toolResponse
            );


            // ==========================================
            // IMPORTANT:
            // STORE COMPLETE MODEL CONTENT
            //
            // This preserves thoughtSignature
            // ==========================================

            History.push(
                result.candidates[0].content
            );


            // ==========================================
            // SEND TOOL RESULT BACK TO GEMINI
            // ==========================================

            History.push({

                role: "user",

                parts: [

                    {

                        functionResponse: {

                            name: functionCall.name,

                            response: {

                                result: toolResponse

                            },

                            id: functionCall.id

                        }

                    }

                ]

            });


            // Continue agent loop

            continue;

        }


        // ==========================================
        // NO MORE TOOL CALLS
        // ==========================================

        else {

            console.log(
                "\n🤖 AI Response:\n"
            );


            console.log(
                result.text
            );


            // Save complete response

            if (

                result.candidates &&

                result.candidates.length > 0

            ) {

                History.push(
                    result.candidates[0].content
                );

            }


            break;

        }

    }

}


// ==========================================
// MAIN PROGRAM
// ==========================================

async function main() {

    await initializeProjectRoot();


    console.log(
        "\n🚀 AI Website Builder Started!"
    );


    console.log(
        `📁 Websites will be created in:`
    );


    console.log(
        PROJECT_ROOT
    );


    console.log(
        "\nType 'exit' to quit.\n"
    );


    while (true) {

        const question =
            readlineSync.question(
                "Ask me anything --> "
            );


        // Exit

        if (

            question
                .trim()
                .toLowerCase() === "exit"

        ) {

            console.log(
                "\n👋 Goodbye!"
            );

            break;

        }


        // Empty input

        if (!question.trim()) {

            console.log(
                "\nPlease enter a request.\n"
            );

            continue;

        }


        // Add user message to history

        History.push({

            role: "user",

            parts: [

                {

                    text: question

                }

            ]

        });


        // Start agent

        await buildWebsite();

    }

}


// ==========================================
// START
// ==========================================

main();
