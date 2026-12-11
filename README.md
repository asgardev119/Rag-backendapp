
# PDF RAG Assistant

## About Project

PDF RAG Assistant is a simple web application where users can upload PDF files and ask questions about their content.

Users only need to upload a PDF once. After that, they can ask multiple questions without uploading the same PDF again.

The application also supports multiple PDF files and can find answers from all uploaded documents.

## Features

- Signup and Login
- Upload one or multiple PDF files.
- Ask questions about uploaded PDFs.
- No need to upload PDFs again and again.
- Get answers from PDF content.
- Search information from multiple PDFs.
- View uploaded PDF files.
- Delete uploaded PDFs.
- See the source of answers.

## Technologies Used

- React.js
- Vite
- Tailwind CSS
- Node.js
- Express.js
- Google Gemini Embedding API
- Groq API
- JavaScript

## How It Works

1. User signs up or logs in.
2. User uploads a PDF file.
3. Backend extracts text from the PDF.
4. PDF text is divided into small parts called chunks.
5. Gemini converts the chunks into embeddings.
6. Text and embeddings are saved in a JSON file.
7. User asks a question.
8. The question is converted into an embedding.
9. The system finds similar content from uploaded PDFs.
10. Relevant content is sent to Groq.
11. Groq generates an answer using the PDF content.

## Backend Setup

Go to the backend folder and install the packages:

```bash
npm install
```

Create a `.env` file:

```env
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
PORT=4000
```

Start the backend:

```bash
node src/server.js
```

## Frontend Setup

Go to the frontend folder and install packages:

```bash
npm install
```

Start the frontend:

```bash
npm run dev
```

Open the local URL shown in your terminal.

## API Routes

### 1. Upload PDF

`POST /api/documents`

Upload one or multiple PDF files.

### 2. Get Uploaded PDFs

`GET /api/documents`

Get the list of uploaded documents.

### 3. Ask a Question

`POST /api/chat`

Example request:

```json
{
  "question": "What is this PDF about?"
}
```

### 4. Delete PDF

`DELETE /api/documents/:id`

Delete an uploaded PDF.

## Project Benefits

- Upload PDF only once.
- Ask multiple questions anytime.
- Supports multiple PDF files.
- Uses embedding-based similarity search.
- Finds relevant information from documents.
- Generates answers using Groq.
- Shows the source of answers.

## Future Improvements

- Add secure user authentication.
- Store documents separately for each user.
- Use a database instead of a JSON file.
- Add chat history.
- Support large PDF files.
- Improve answer accuracy.
- Add support for scanned PDFs.

## Important Note

This is a learning project. Currently, PDFs are stored in a shared JSON file, and signup/login is a frontend demo using localStorage.

For production use, secure authentication and proper database storage are required.

## Project Goal

Upload your PDF once and ask as many questions as you want!
```
