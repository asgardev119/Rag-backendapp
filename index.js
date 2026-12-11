// import express from "express";
// import multer from "multer";
// import fs from "fs";
// const app = express();
// import pdfParse from "pdf-parse/lib/pdf-parse.js";
// const upload = multer({ dest: "uploads/" });

// import dotenv from "dotenv";
// dotenv.config();

// import { GoogleGenAI } from "@google/genai";
// const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
// const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

// app.use(express.json());

// async function createEmbedding(text) {
//   const response = await ai.models.embedContent({
//     model: "gemini-embedding-001",
//     contents: text,
//   });
//   const embedding = response.embeddings?.[0]?.values;
//   if (!embedding) {
//     throw new Error("Gemini did not return an embedding for the provided text");
//   }
//   return response.embeddings[0].values;
// }

// async function cosineSimilarity(vecA, vecB) {
//   //mid level vector similarity
//   //   const dotProduct = vecA.reduce((acc, val, i) => acc + val * vecB[i], 0);
//   //   const magnitudeA = Math.sqrt(vecA.reduce((acc, val) => acc + val * val, 0));
//   //   const magnitudeB = Math.sqrt(vecB.reduce((acc, val) => acc + val * val, 0));
//   //   return dotProduct / (magnitudeA * magnitudeB);
//   // Calculate the dot product of the two vectors
//   let dotProduct = 0;
//   for (let i = 0; i < vecA.length; i++) {
//     dotProduct += vecA[i] * vecB[i];
//   }
//   return dotProduct;
// }

// app.post("/uploads", upload.single("pdf"), async (req, res) => {
//   try {
//     if (!req.file) {
//       return res.status(400).json({ error: "Upload a PDF using the 'pdf' field" });
//     }

//     const question =
//       typeof req.body.question === "string" ? req.body.question.trim() : "";
//     if (!question) {
//       return res.status(400).json({ error: "Provide a question in the 'question' field" });
//     }

//     const pdfBuffer = fs.readFileSync(req.file.path); // Read the uploaded PDF file
//     const pdfData = await pdfParse(pdfBuffer); // Extract text from the PDF file
//     const text = pdfData.text;
//     let chunks = text.split("\n\n").filter((chunk) => chunk.trim() !== ""); // Split the text into chunks based on new lines and filter out empty chunks

//     if (chunks.length === 0) {
//       return res.status(400).json({ error: "The uploaded PDF does not contain any readable text" });
//     }

//     let chunksEmbeddings = [];

//     for (let chunk of chunks) {
//       const embedding = await createEmbedding(chunk);
//       chunksEmbeddings.push({ text: chunk, embedding: embedding });
//     }

//     const questionEmbedding = await createEmbedding(question);
//     // console.log("questionEmbedding", questionEmbedding);

//     //check first match value and return in single value
//     // const matchedChunks = chunks.find((chunk) => chunk.toLowerCase().includes(question.toLowerCase()));
//     //check all match values and return in array
//     // const matchedChunks = chunks.filter((chunk) =>
//     //   chunk.toLowerCase().includes(question.toLowerCase()),
//     // );

//     let bestChunk = null;
//     let bestSimilarity = -Infinity;

//     for (let chunk of chunksEmbeddings) {
//       const similarity = await cosineSimilarity(
//         chunk.embedding,
//         questionEmbedding,
//       );
//       if (similarity > bestSimilarity) {
//         bestSimilarity = similarity;
//         bestChunk = chunk.text;
//       }
//     }

//     const response = await ai.models.generateContent({
//       model: "gemini-3.8-flash",
//       contents:
//         `write the answer using this context:${bestChunk}` +
//         " " +
//         `and answer the question:${question}`,
//     });

//     res.status(200).json({
//       message: "file uploaded successfully",
//       response: response.text,
//       questionEmbedding
//     });
//   } catch (err) {
//     console.error("Error processing PDF upload:", err);
//     res.status(500).json({
//       error: err instanceof Error ? err.message : "Unexpected error processing the PDF",
//     });
//   }
// });

// app.get("/", (req, res) => {
//   res.status(200).json({ message: "Welcome to the File Upload API" });
// });

// app.listen(4000, () => {
//   console.log("Server is running on port 4000");
// });

import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import dotenv from "dotenv";
import pdfParse from "pdf-parse/lib/pdf-parse.js";
import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";
import cors from "cors";
dotenv.config();

const app = express();
app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json());

const PORT = process.env.PORT || 4000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const GROQ_MODEL =
  process.env.GROQ_MODEL || "openai/gpt-oss-120b";

// Persistent storage
const dataDir = path.resolve("data");
const uploadDir = path.resolve("uploads");
const dbPath = path.join(dataDir, "knowledge-base.json");

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadDir, { recursive: true });

let documents = [];
let chunks = [];

// Load saved PDFs and embeddings when server starts
if (fs.existsSync(dbPath)) {
  const savedData = JSON.parse(fs.readFileSync(dbPath, "utf-8"));
  documents = savedData.documents || [];
  chunks = savedData.chunks || [];
}

async function saveDatabase() {
  await fs.promises.writeFile(
    dbPath,
    JSON.stringify({ documents, chunks }),
    "utf-8"
  );
}

// Multer: upload multiple PDFs
const upload = multer({
  dest: uploadDir,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "application/pdf") {
      return cb(new Error("Only PDF files are allowed"));
    }
    cb(null, true);
  },
});

// Generate Gemini embeddings
async function createEmbedding(text) {
  const response = await ai.models.embedContent({
    model: "gemini-embedding-001",
    contents: text,
  });

  const embedding = response.embeddings?.[0]?.values;

  if (!embedding) {
    throw new Error("Embedding generation failed");
  }

  return embedding;
}

// Split text into chunks
function createChunks(text, chunkSize = 1000, overlap = 150) {
  const cleanText = text.replace(/\s+/g, " ").trim();

  const result = [];
  let start = 0;

  while (start < cleanText.length) {
    const end = Math.min(start + chunkSize, cleanText.length);
    const chunk = cleanText.slice(start, end).trim();

    if (chunk) result.push(chunk);
    if (end === cleanText.length) break;

    start = end - overlap;
  }

  return result;
}

// Cosine similarity
function cosineSimilarity(vecA, vecB) {
  if (vecA.length !== vecB.length) {
    throw new Error("Embedding dimensions do not match");
  }

  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    magA += vecA[i] ** 2;
    magB += vecB[i] ** 2;
  }

  const denominator = Math.sqrt(magA) * Math.sqrt(magB);

  return denominator === 0 ? 0 : dot / denominator;
}

// Upload one or multiple PDFs
app.post("/api/documents", upload.array("pdfs", 10), async (req, res) => {
  const uploadedFiles = req.files || [];

  try {
    if (!uploadedFiles.length) {
      return res.status(400).json({
        error: "Upload at least one PDF using the 'pdfs' field",
      });
    }

    const uploadedDocuments = [];

    for (const file of uploadedFiles) {
      const pdfBuffer = await fs.promises.readFile(file.path);
      const pdfData = await pdfParse(pdfBuffer);

      if (!pdfData.text?.trim()) {
        continue;
      }

      const documentId = crypto.randomUUID();
      const textChunks = createChunks(pdfData.text);

      const documentChunks = [];

      // Generate embeddings only once during upload
      for (let i = 0; i < textChunks.length; i++) {
        const embedding = await createEmbedding(textChunks[i]);

        documentChunks.push({
          id: crypto.randomUUID(),
          documentId,
          documentName: file.originalname,
          chunkIndex: i,
          text: textChunks[i],
          embedding,
        });
      }

      if (!documentChunks.length) continue;

      documents.push({
        id: documentId,
        name: file.originalname,
        totalChunks: documentChunks.length,
        uploadedAt: new Date().toISOString(),
      });

      chunks.push(...documentChunks);

      uploadedDocuments.push({
        id: documentId,
        name: file.originalname,
        totalChunks: documentChunks.length,
      });
    }

    if (!uploadedDocuments.length) {
      return res.status(400).json({
        error: "No readable PDF text found",
      });
    }

    await saveDatabase();

    res.status(201).json({
      message: "PDF uploaded and saved successfully",
      uploadedDocuments,
      totalDocuments: documents.length,
    });
  } catch (error) {
    console.error("Upload error:", error);

    res.status(500).json({
      error: error.message || "PDF upload failed",
    });
  } finally {
    // Remove temporary uploaded files
    for (const file of uploadedFiles) {
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    }
  }
});

// Get all uploaded PDFs
app.get("/api/documents", (req, res) => {
  res.json({
    totalDocuments: documents.length,
    documents,
  });
});

// Ask questions without uploading PDF again
app.post("/api/chat", async (req, res) => {
  try {
    const question =
      typeof req.body.question === "string"
        ? req.body.question.trim()
        : "";

    if (!question) {
      return res.status(400).json({
        error: "Please provide a question",
      });
    }

    if (!chunks.length) {
      return res.status(400).json({
        error: "No PDFs uploaded. Upload a PDF first.",
      });
    }

    // Generate embedding only for the new question
    const questionEmbedding = await createEmbedding(question);

    // Search across ALL uploaded PDF chunks
    const rankedChunks = chunks
      .map((chunk) => ({
        documentId: chunk.documentId,
        documentName: chunk.documentName,
        text: chunk.text,
        similarity: cosineSimilarity(
          chunk.embedding,
          questionEmbedding
        ),
      }))
      .sort((a, b) => b.similarity - a.similarity);

    // Retrieve top 6 relevant chunks
    const topChunks = rankedChunks.slice(0, 6);

    const MIN_SIMILARITY = 0.35;

    if (
      !topChunks.length ||
      topChunks[0].similarity < MIN_SIMILARITY
    ) {
      return res.json({
        answer:
          "This information is not available in the uploaded PDFs.",
        sources: [],
      });
    }

    // Build context from multiple PDFs
    const context = topChunks
      .map(
        (item, index) =>
          `Source ${index + 1} (${item.documentName}):\n${item.text}`
      )
      .join("\n\n");

    // Generate answer using Groq
    const completion = await groq.chat.completions.create({
      model: GROQ_MODEL,
      messages: [
        {
          role: "system",
          content: `
You are a PDF question-answering assistant.

Rules:
1. Answer only from the provided PDF context.
2. Never use outside knowledge.
3. Never invent information.
4. If the answer is missing, say:
   "This information is not available in the uploaded PDFs."
5. If information comes from multiple PDFs, combine it carefully.
6. Answer in the same language as the question.
          `,
        },
        {
          role: "user",
          content: `
PDF CONTEXT:
${context}

QUESTION:
${question}

Answer using only the PDF context.
          `,
        },
      ],
      temperature: 0.2,
      max_completion_tokens: 1500,
    });

    res.json({
      answer: completion.choices[0]?.message?.content || "",
      sources: topChunks.map((item) => ({
        documentName: item.documentName,
        similarity: Number(item.similarity.toFixed(4)),
        text: item.text,
      })),
    });
  } catch (error) {
    console.error("Chat error:", error);

    res.status(500).json({
      error: error.message || "Question processing failed",
    });
  }
});

// Delete a PDF and its saved embeddings
app.delete("/api/documents/:id", async (req, res) => {
  try {
    const documentId = req.params.id;

    const exists = documents.some((doc) => doc.id === documentId);

    if (!exists) {
      return res.status(404).json({
        error: "Document not found",
      });
    }

    documents = documents.filter(
      (doc) => doc.id !== documentId
    );

    chunks = chunks.filter(
      (chunk) => chunk.documentId !== documentId
    );

    await saveDatabase();

    res.json({
      message: "PDF and its embeddings deleted successfully",
      totalDocuments: documents.length,
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
});

app.get("/", (req, res) => {
  res.json({
    message: "Multi-PDF RAG API is running",
  });
});

// Error handler
app.use((error, req, res, next) => {
  res.status(error.status || 500).json({
    error: error.message || "Something went wrong",
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Saved documents: ${documents.length}`);
});
