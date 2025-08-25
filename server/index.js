const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pdf = require('pdf-parse');
require('dotenv').config(); // Load environment variables from .env file

const { GoogleGenerativeAI } = require("@google/generative-ai");

// --- AI Model Setup ---
// Ensure you have a .env file with your GEMINI_API_KEY
if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not set in the environment variables.");
}
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const embeddingModel = genAI.getGenerativeModel({ model: "embedding-001" });
const visionModel = genAI.getGenerativeModel({ model: "gemini-pro-vision" });
const generativeModel = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });


// --- In-Memory "Vector Database" ---
let embeddedData = [];

// --- NEW: Manual Queries Setup ---
// A predefined list of common questions you expect users to ask.
const manualQueries = [
    "What is multi-modal search?",
    "Explain the system architecture.",
    "Compare the different embedding models.",
    "What is CLIP used for?",
    "How does semantic ranking work?",
    "Provide a summary of the document."
];
// A map to store the pre-computed embeddings for the manual queries.
const precomputedEmbeddings = new Map();


// --- Basic Server Setup ---
const app = express();
const PORT = process.env.PORT || 3001;

// --- Middleware ---
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));


// --- File Upload Handling ---
const uploadDir = 'uploads/';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage: storage });

// --- Helper Functions ---

function fileToGenerativePart(path, mimeType) {
    return {
        inlineData: {
            data: Buffer.from(fs.readFileSync(path)).toString("base64"),
            mimeType
        },
    };
}

function cosineSimilarity(vecA, vecB) {
    let dotProduct = 0.0;
    let normA = 0.0;
    let normB = 0.0;
    for (let i = 0; i < vecA.length; i++) {
        dotProduct += vecA[i] * vecB[i];
        normA += vecA[i] * vecA[i];
        normB += vecB[i] * vecB[i];
    }
    // Handle potential division by zero if a norm is 0
    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    if (denominator === 0) {
        return 0;
    }
    return dotProduct / denominator;
}

async function processAndEmbedFile(file) {
    console.log(`Processing file: ${file.originalname}`);
    let content = '';
    let type = 'text';
    let fileUrl = null;

    try {
        if (file.mimetype === 'application/pdf') {
            const dataBuffer = fs.readFileSync(file.path);
            const data = await pdf(dataBuffer);
            content = data.text;
        } else if (file.mimetype.startsWith('image/')) {
            type = 'image';
            // Use a relative path for the URL to be more flexible
            fileUrl = `/uploads/${file.filename}`;

            const imagePart = fileToGenerativePart(file.path, file.mimetype);
            const prompt = "Describe this image in detail for a semantic search index. What objects, concepts, and text are visible?";

            const result = await visionModel.generateContent([prompt, imagePart]);
            const response = result.response;
            content = response.text();
            console.log(`Image description for ${file.originalname}: ${content.substring(0, 80)}...`);

        } else { // Assuming plain text files
            content = fs.readFileSync(file.path, 'utf-8');
        }

        if (content && content.trim()) {
            const result = await embeddingModel.embedContent(content);
            const embedding = result.embedding.values;

            embeddedData.push({
                source: file.originalname,
                fullContent: content,
                content: content.substring(0, 200) + '...', // Snippet for display
                embedding: embedding,
                type: type,
                url: fileUrl,
            });
            console.log(`Successfully embedded: ${file.originalname}`);
        }
    } catch (error) {
        console.error(`Failed to process or embed ${file.originalname}:`, error);
    } finally {
        // Clean up text-based files after processing
        if (type !== 'image') {
            fs.unlinkSync(file.path);
        }
    }
}

// --- NEW: Function to pre-compute embeddings for manual queries ---
async function initializeManualQueries() {
    console.log('Initializing and pre-computing embeddings for manual queries...');
    try {
        for (const query of manualQueries) {
            const result = await embeddingModel.embedContent(query);
            const embedding = result.embedding.values;
            precomputedEmbeddings.set(query, embedding);
            console.log(` -> Cached embedding for: "${query}"`);
        }
        console.log('Manual queries initialized successfully!');
    } catch (error) {
        console.error('Could not initialize manual queries. The search endpoint will rely on the API for all queries.', error);
    }
}


// --- API Endpoints ---

app.post('/api/upload', upload.array('files'), async (req, res) => {
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ message: 'No files uploaded.' });
    }

    // Clear previous data and old image files before processing new ones
    embeddedData.forEach(data => {
        if (data.type === 'image' && data.url) {
            const filename = path.basename(data.url);
            const imagePath = path.join(uploadDir, filename);
            if (fs.existsSync(imagePath)) {
                fs.unlinkSync(imagePath);
            }
        }
    });
    embeddedData = [];

    try {
        // Process all files concurrently
        await Promise.all(req.files.map(processAndEmbedFile));
        res.status(200).json({
            message: `${req.files.length} file(s) processed and embedded successfully!`
        });
    } catch (error) {
        console.error('Error processing files:', error);
        res.status(500).json({ message: 'Server error during file processing.' });
    }
});

app.get('/api/search', async (req, res) => {
    const { query } = req.query;
    if (!query) {
        return res.status(400).json({ message: 'Search query is required.' });
    }
    if (embeddedData.length === 0) {
        return res.status(400).json({ message: 'No documents have been uploaded yet.' });
    }

    try {
        let queryEmbedding;

        // --- NEW: Check if the query is a pre-defined manual query ---
        if (precomputedEmbeddings.has(query)) {
            console.log(`Using cached embedding for manual query: "${query}"`);
            queryEmbedding = precomputedEmbeddings.get(query);
        } else {
            // If not a manual query, generate embedding using the API
            console.log(`Generating new embedding for custom query: "${query}"`);
            const result = await embeddingModel.embedContent(query);
            queryEmbedding = result.embedding.values;
        }

        const searchResults = embeddedData.map(data => ({
            ...data,
            // We don't need to send the full embedding to the client
            embedding: undefined,
            similarity: cosineSimilarity(queryEmbedding, data.embedding)
        }));

        // Sort results by similarity score in descending order
        searchResults.sort((a, b) => b.similarity - a.similarity);

        // Return the top 5 most relevant results
        res.status(200).json(searchResults.slice(0, 5));

    } catch (error) {
        console.error('Error during search:', error);
        res.status(500).json({ message: 'Server error during search.' });
    }
});

app.post('/api/summarize', async (req, res) => {
    const { context, query } = req.body;

    if (!context || !query) {
        return res.status(400).json({ message: 'Context and query are required for summarization.' });
    }

    try {
        const prompt = `Based on the following information:\n\n---\n${context}\n---\n\nProvide a concise, synthesized summary that directly answers the question: "${query}"`;

        const result = await generativeModel.generateContent(prompt);
        const response = result.response;

        if (!response.candidates || response.candidates.length === 0 || !response.candidates[0].content) {
            console.error('Summarization blocked. Reason:', response.promptFeedback?.blockReason);
            return res.status(500).json({ message: 'The summary could not be generated. The request may have been blocked by safety filters.' });
        }

        const summary = response.text();
        res.status(200).json({ summary });

    } catch (error) {
        console.error('Error calling Gemini API for summarization:', error);
        res.status(500).json({ message: 'An error occurred while communicating with the AI for summarization.' });
    }
});


// --- Start the Server ---
app.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
    // --- NEW: Initialize the manual queries when the server starts ---
    initializeManualQueries();
});
