# MultiDoc RAG

A fully local, multi-document question-answering app. Upload several PDFs, then chat with them: the app retrieves the most relevant passages across your documents and a local LLM answers using only those passages, citing the document and page.

No external API keys are needed. Embeddings run on your CPU and the language model runs through [Ollama](https://ollama.com).

---

## Table of Contents

1. [Features](#features)
2. [Tech Stack](#tech-stack)
3. [How It Works](#how-it-works)
4. [Project Structure](#project-structure)
5. [Prerequisites](#prerequisites)
6. [Installation](#installation)
7. [Running the App](#running-the-app)
8. [Ingesting Documents](#ingesting-documents)
9. [API Reference](#api-reference)
10. [Resetting the Project](#resetting-the-project)
11. [Configuration](#configuration)
12. [Troubleshooting](#troubleshooting)

---

## Features

- **Multi-document retrieval**: search across every uploaded PDF at once, or restrict a question to specific documents.
- **Grounded answers**: the prompt instructs the model to answer only from the retrieved context and to say so when the answer is not in the documents.
- **Source citations**: every answer returns the document name, page number and chunk index it drew from.
- **Persistent conversations**: chats and messages are stored in a database, with conversation history passed back to the model so follow-up questions work.
- **Fully local**: local embeddings (HuggingFace) and a local LLM (Ollama), so your documents never leave your machine.
- **Persistent vector store**: ChromaDB keeps embeddings on disk between runs.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Django 6, Django REST Framework |
| Vector database | ChromaDB (persistent, on disk) |
| Embeddings | `sentence-transformers/all-MiniLM-L6-v2` via LangChain HuggingFace (CPU, normalized) |
| LLM | `llama3` via Ollama (`langchain-ollama`, temperature 0) |
| PDF parsing | PyMuPDF (`PyMuPDFLoader`) |
| Text splitting | LangChain `RecursiveCharacterTextSplitter` |
| Relational database | SQLite |
| Frontend | React 19, Vite, Tailwind CSS 4 |

## How It Works

### Ingestion (on upload)

1. A PDF is uploaded to `POST /api/documents/upload/` (PDF only, max 20 MB).
2. The file is saved under `backend/media/documents/` and a `Document` row is created with status `uploaded`.
3. Status moves to `processing`. The PDF is loaded page by page and split into chunks of 1000 characters with a 200-character overlap.
4. Each chunk is tagged with its `document_id`, page and `chunk_index`, embedded locally, and stored in ChromaDB with a deterministic ID (`document-<id>-chunk-<n>`). Any older vectors for the same document are removed first.
5. Status becomes `processed`, or `failed` if anything went wrong.

### Question answering (on chat)

1. The question is saved to the conversation in the database.
2. The top `k` chunks (default 4) are retrieved by similarity search, optionally filtered by `document_ids`.
3. A prompt is built from the retrieved context (file name, page, text), the previous conversation history, and the current question.
4. Ollama generates the answer, which is saved with a de-duplicated list of sources and returned.

## Project Structure

```
multi-document-rag/
├── backend/
│   ├── manage.py
│   ├── requirements.txt
│   ├── config/              # Django settings and root URLs
│   ├── documents/           # Document model, upload endpoint, PDF validation
│   ├── chat/                # Conversation and Message models, chat endpoints
│   ├── rag/
│   │   └── services/
│   │       ├── pdf_processor.py      # load PDF + chunk
│   │       ├── embedding_service.py  # HuggingFace embeddings
│   │       ├── vector_store.py       # ChromaDB add/delete/search
│   │       ├── ingestion_service.py  # full ingestion pipeline
│   │       ├── llm_service.py        # Ollama client
│   │       └── rag_service.py        # retrieval + prompt + answer
│   ├── media/documents/     # uploaded PDFs (created at runtime, gitignored)
│   ├── db.sqlite3           # documents, conversations, messages (gitignored)
│   └── test_*.py            # manual test scripts for each pipeline stage
├── frontend/
│   ├── index.html
│   ├── vite.config.js       # dev proxy for /api and /media -> Django :8000
│   └── src/
│       ├── App.jsx
│       ├── components/      # Sidebar, ChatHeader, ChatMessage, ChatInput
│       └── services/api.js  # API client
├── chroma_db/               # vector store (created at runtime, gitignored)
└── requirements.txt
```

## Prerequisites

- **Python 3.12+** (required by Django 6)
- **Node.js 18+** and npm
- **Ollama**, installed from [ollama.com](https://ollama.com), with the `llama3` model pulled:

  ```bash
  ollama pull llama3
  ```

- Internet access on the first run only, so the embedding model (`all-MiniLM-L6-v2`) can download from HuggingFace.

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/luffy-957/multi-document-rag.git
cd multi-document-rag
```

### 2. Backend

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:

```powershell
# Windows (PowerShell)
venv\Scripts\Activate.ps1
```

```bash
# macOS / Linux
source venv/bin/activate
```

Install dependencies and create the database:

```bash
pip install -r requirements.txt
python manage.py migrate
```

> If `pip install -r requirements.txt` fails with an encoding error, the file may be saved as UTF-16. Re-save it as UTF-8 and try again.

### 3. Frontend

```bash
cd frontend
npm install
```

## Running the App

Run these in separate terminals.

**Terminal 1: Ollama** (skip if the Ollama app is already running in the background):

```bash
ollama serve
```

**Terminal 2: Django backend**

```bash
cd backend
python manage.py runserver
```

The API is now at `http://127.0.0.1:8000`.

**Terminal 3: React frontend**

```bash
cd frontend
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). The Vite dev server proxies `/api` and `/media` to Django, so no extra configuration is needed.

## Ingesting Documents

Ingestion happens automatically when a PDF is uploaded. With the backend running, upload from the command line.

**Windows PowerShell** (use `curl.exe`, because plain `curl` is an alias for `Invoke-WebRequest`; keep the command on one line):

```powershell
curl.exe -X POST http://127.0.0.1:8000/api/documents/upload/ -F "title=My Report" -F "file=@C:/path/to/report.pdf"
```

**macOS / Linux:**

```bash
curl -X POST http://127.0.0.1:8000/api/documents/upload/ \
  -F "title=My Report" \
  -F "file=@/path/to/report.pdf"
```

A successful response (`201`) looks like:

```json
{
  "document": { "id": 1, "title": "My Report", "status": "processed", "...": "..." },
  "ingestion": { "chunk_count": 42 }
}
```

If processing fails you get a `500` with `"status": "failed"` and the reason in `detail`.

> Keep your source PDFs outside `backend/media/`. That folder holds the app's own copies and is deleted when you reset the project.

## API Reference

All endpoints are under `http://127.0.0.1:8000/api/`.

### `POST /documents/upload/`

Upload and ingest a PDF. Multipart form data:

| Field | Type | Notes |
|---|---|---|
| `title` | string | Display name for the document |
| `file` | file | PDF only, max 20 MB |

### `POST /chat/`

Ask a question. JSON body:

| Field | Type | Required | Notes |
|---|---|---|---|
| `question` | string | yes | The user's question |
| `conversation_id` | integer | no | Omit to start a new conversation |
| `document_ids` | integer[] | no | Restrict retrieval to these documents |
| `k` | integer | no | Number of chunks to retrieve (default 4) |

Response:

```json
{
  "conversation_id": 1,
  "message_id": 2,
  "answer": "...",
  "sources": [
    { "document_id": 1, "document": "report.pdf", "page": 3, "chunk_index": 12 }
  ]
}
```

### `GET /chat/conversations/`

List all conversations, most recently updated first.

### `GET /chat/<conversation_id>/`

Return one conversation with all its messages and their sources.

## Resetting the Project

All state lives in three places:

| Data | Location |
|---|---|
| Document records, conversations, messages | `backend/db.sqlite3` |
| Uploaded PDFs | `backend/media/documents/` |
| Embeddings | `chroma_db/` (repo root) |

### Full reset

Stop the Django server first, then from the repo root.

**Windows PowerShell:**

```powershell
Remove-Item -Recurse -Force chroma_db, backend\media, backend\db.sqlite3
cd backend
python manage.py migrate
```

**macOS / Linux:**

```bash
rm -rf chroma_db backend/media backend/db.sqlite3
cd backend
python manage.py migrate
```

The `chroma_db/` and `media/` folders are recreated automatically on the next upload.

### Selective reset (keep the files, clear the content)

From `backend/`, run `python manage.py shell`:

```python
from documents.models import Document
from chat.models import Conversation
from rag.services.vector_store import VectorStore

Conversation.objects.all().delete()      # chats (messages cascade)

vs = VectorStore()
for d in Document.objects.all():         # use .filter(id=3) for one document
    vs.delete_document(d.id)             # vectors
    d.file.delete(save=False)            # PDF on disk
    d.delete()                           # database row
```

## Configuration

Most settings are constants in the code:

| Setting | File | Default |
|---|---|---|
| Embedding model | `backend/rag/services/embedding_service.py` | `sentence-transformers/all-MiniLM-L6-v2` |
| LLM model | `backend/rag/services/llm_service.py` | `llama3` |
| Chunk size / overlap | `backend/rag/services/pdf_processor.py` | 1000 / 200 characters |
| Chunks retrieved per question | `ChatRequestSerializer` / request `k` | 4 |
| Max upload size | `backend/documents/serializers.py` | 20 MB |
| Vector store path | `backend/rag/services/vector_store.py` | `<repo root>/chroma_db` |
| Database / media paths | `backend/config/settings.py` | `db.sqlite3` / `media/` |

To use a different Ollama model, run `ollama pull <model>` and change `MODEL_NAME` in `llm_service.py`.

> **Important:** if you change the embedding model or chunk settings, reset the project (or re-upload every document). Vectors created with a different embedding model are not comparable with new ones.

## Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| `Invoke-WebRequest ... parameter name 'X'` in PowerShell | Use `curl.exe`, not `curl`, and keep the command on one line. |
| `title: This field is required` / `No file was submitted` | The command was split across lines, or the `-F` fields were not sent. Use a single line. |
| `Only PDF files are allowed` | The upload accepts `.pdf` only. |
| Upload returns `"status": "failed"` | Check `detail` in the response. Scanned PDFs with no text layer produce no chunks and fail with "No text could be extracted". |
| Chat returns `Failed to generate an answer` | Ollama is not running, or `llama3` has not been pulled. Run `ollama serve` and `ollama pull llama3`. |
| Connection refused from the frontend | The Django server is not running on port 8000. |
| Slow first upload or first answer | The embedding model is downloading and loading. Later runs are faster. |
| Answers say the information is not in the documents | Increase `k`, check the right documents are selected, or confirm the PDF has selectable text. |
| Browser tab still says "frontend" | Edit the `<title>` in `frontend/index.html` and hard refresh with Ctrl+Shift+R. |

## Notes

- The frontend API client currently covers chat and conversation endpoints. Document uploads are done through the upload API (see [Ingesting Documents](#ingesting-documents)).
- There is no document-delete endpoint. Use the [reset steps](#resetting-the-project) to remove documents.
