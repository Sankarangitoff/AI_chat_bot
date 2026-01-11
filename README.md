# AI Chatbot with RAG - Complete Documentation

## 📋 Table of Contents

1. [Project Overview](#project-overview)
2. [Tech Stack](#tech-stack)
3. [Architecture](#architecture)
4. [Folder Structure](#folder-structure)
5. [Database Schema](#database-schema)
6. [API Documentation](#api-documentation)
7. [RAG Pipeline](#rag-pipeline)
8. [Memory System](#memory-system)
9. [Setup Guide](#setup-guide)
10. [End-to-End Flow](#end-to-end-flow)

---

## 🎯 Project Overview

This is a production-ready ChatGPT-like chatbot web application with RAG (Retrieval-Augmented Generation) capabilities. The system allows users to:

- **Chat with AI**: Have natural conversations with an AI assistant
- **Upload Documents**: Upload PDF, DOCX, or TXT files for RAG-powered Q&A
- **Multi-Chat Sessions**: Manage multiple chat windows simultaneously
- **Memory System**: The bot remembers user-provided facts across all chats
- **Document Q&A**: Ask questions specific to uploaded documents (max 2 per chat)
- **Context-Aware Responses**: Responses are limited to 100 words (150 for stories) with automatic context compression

### High-Level Architecture

```
┌─────────────────┐
│   Frontend      │  HTML/CSS/JavaScript (ChatGPT-like UI)
│   (Browser)     │
└────────┬────────┘
         │ HTTP/REST
         │
┌────────▼─────────────────────────────────────┐
│         Django Backend                        │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │   Chat   │  │Documents │  │  Memory  │   │
│  │   App    │  │   App    │  │   App    │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘   │
│       │             │              │         │
│       └─────────────┴──────────────┘         │
│                    │                          │
│              ┌─────▼─────┐                    │
│              │  RAG App  │                    │
│              │  Service  │                    │
│              └─────┬─────┘                    │
└────────────────────┼──────────────────────────┘
                     │
         ┌───────────┴───────────┐
         │                       │
┌────────▼────────┐    ┌────────▼────────┐
│  PostgreSQL     │    │   Groq API      │
│  (with pgvector)│    │  (Free AI Model)│
└─────────────────┘    └─────────────────┘
```

---

## 🛠 Tech Stack

### Backend
- **Django 4.2.7**: Web framework for building REST APIs
- **Django REST Framework**: For building RESTful APIs
- **PostgreSQL**: Relational database with pgvector extension for vector storage
- **sentence-transformers**: For generating text embeddings
- **PyPDF2, python-docx**: For document text extraction

### Frontend
- **HTML5**: Semantic markup
- **CSS3**: Modern styling with CSS variables for theming
- **Vanilla JavaScript**: No frameworks required

### AI/ML
- **Groq API**: Free, unlimited-token AI model API (OpenAI-compatible)
- **Sentence Transformers**: For generating document embeddings
- **NumPy**: For vector similarity calculations

### Why This Stack?

- **Django**: Mature, secure, and excellent for rapid development with built-in admin
- **PostgreSQL**: Robust, supports complex queries, and pgvector for vector operations
- **RAG**: Enhances AI responses with document context, making answers more accurate
- **Groq**: Free API with no token limits, perfect for development and production
- **Vanilla JS**: No build step, fast loading, easy to understand and modify

---

## 🏗 Architecture

### Component Breakdown

1. **Authentication App**: User management (optional but recommended)
2. **Chat App**: Manages chat sessions, messages, and document associations
3. **Documents App**: Handles document upload, storage, and metadata
4. **Memory App**: Stores and retrieves user-provided facts
5. **RAG App**: Core RAG pipeline (chunking, embedding, retrieval, generation)

### Data Flow

1. **Document Upload** → Extract text → Chunk → Generate embeddings → Store in DB
2. **User Message** → Retrieve relevant chunks → Build context → Generate response
3. **Memory Facts** → Stored in DB → Included in every AI prompt
4. **Chat Switching** → Load session messages → Preserve memory → Isolate context

---

## 📁 Folder Structure

```
AI_chat_bot/
│
├── chatbot_project/          # Main Django project
│   ├── __init__.py
│   ├── settings.py           # Django settings, database, API keys
│   ├── urls.py               # Root URL configuration
│   ├── wsgi.py               # WSGI config for deployment
│   └── asgi.py               # ASGI config for async
│
├── authentication/           # User authentication app
│   ├── models.py            # Custom User model
│   ├── views.py             # Register/login endpoints
│   ├── serializers.py       # User data serialization
│   └── urls.py              # Auth URL routes
│
├── chat/                     # Chat management app
│   ├── models.py            # ChatSession, ChatMessage, ChatDocument
│   ├── views.py             # Chat CRUD, message sending
│   ├── serializers.py       # Chat data serialization
│   └── urls.py              # Chat URL routes
│
├── documents/                # Document management app
│   ├── models.py            # Document, DocumentChunk
│   ├── views.py             # Upload, delete documents
│   ├── serializers.py       # Document data serialization
│   └── urls.py              # Document URL routes
│
├── memory/                   # Memory management app
│   ├── models.py            # UserMemory model
│   ├── views.py             # Memory CRUD endpoints
│   ├── services.py          # Memory retrieval logic
│   ├── serializers.py       # Memory data serialization
│   └── urls.py              # Memory URL routes
│
├── rag/                      # RAG pipeline app
│   ├── services.py          # Core RAG logic (chunking, embedding, retrieval)
│   ├── views.py             # RAG API endpoints
│   └── urls.py              # RAG URL routes
│
├── templates/                # HTML templates
│   └── index.html           # Main frontend page
│
├── static/                   # Static files
│   ├── css/
│   │   └── style.css        # All styling (dark/light mode)
│   └── js/
│       └── app.js           # Frontend JavaScript logic
│
├── media/                    # User-uploaded files (created automatically)
│   └── documents/           # Uploaded documents stored here
│
├── manage.py                 # Django management script
├── requirements.txt          # Python dependencies
├── .env                      # Environment variables (create this)
└── README.md                 # This file
```

### File Responsibilities

- **settings.py**: Database config, API keys, app registration, CORS, static files
- **models.py** (each app): Database table definitions
- **views.py** (each app): API endpoint handlers
- **services.py**: Business logic (RAG, memory)
- **serializers.py**: Convert models to/from JSON
- **urls.py**: URL routing
- **app.js**: Frontend state management, API calls, UI updates
- **style.css**: All styling with CSS variables for theming

---

## 🗄 Database Schema

### Tables

#### 1. `users` (Authentication App)
- `id`: Primary key
- `username`: Unique username
- `email`: Email address
- `password`: Hashed password
- `created_at`, `updated_at`: Timestamps

#### 2. `chat_sessions` (Chat App)
- `id`: Primary key
- `user_id`: Foreign key to users
- `title`: Chat session title
- `created_at`, `updated_at`: Timestamps
- `is_active`: Boolean flag

#### 3. `chat_messages` (Chat App)
- `id`: Primary key
- `chat_session_id`: Foreign key to chat_sessions
- `role`: 'user', 'assistant', or 'system'
- `content`: Message text
- `created_at`: Timestamp
- `token_count`: Token count (for future use)

#### 4. `chat_documents` (Chat App)
- `id`: Primary key
- `chat_session_id`: Foreign key to chat_sessions
- `document_id`: Foreign key to documents
- `is_active`: Boolean flag
- `added_at`: Timestamp
- **Constraint**: Max 2 documents per chat session

#### 5. `documents` (Documents App)
- `id`: Primary key
- `user_id`: Foreign key to users
- `title`: Document title
- `file`: File path (stored in media/documents/)
- `file_type`: 'pdf', 'docx', or 'txt'
- `file_size`: Size in bytes
- `uploaded_at`: Timestamp
- `processed`: Boolean (RAG processing complete)

#### 6. `document_chunks` (Documents App)
- `id`: Primary key
- `document_id`: Foreign key to documents
- `chunk_index`: Sequential chunk number
- `content`: Chunk text
- `embedding`: JSON array of embedding vector
- `created_at`: Timestamp
- **Constraint**: Unique (document_id, chunk_index)

#### 7. `user_memories` (Memory App)
- `id`: Primary key
- `user_id`: Foreign key to users
- `fact`: User-provided fact text
- `created_at`, `updated_at`: Timestamps
- `is_active`: Boolean flag

### Relationships

```
users
  ├── 1:N → chat_sessions
  ├── 1:N → documents
  └── 1:N → user_memories

chat_sessions
  ├── 1:N → chat_messages
  └── 1:N → chat_documents

documents
  └── 1:N → document_chunks

chat_documents (Many-to-Many through table)
  ├── N:1 → chat_sessions
  └── N:1 → documents
```

### Vector Storage Strategy

- **Embeddings**: Stored as JSON arrays in `document_chunks.embedding`
- **Similarity**: Calculated using cosine similarity (dot product of normalized vectors)
- **Retrieval**: Top-K chunks selected based on query-document similarity
- **Future Enhancement**: Can migrate to pgvector extension for native vector operations

---

## 🔌 API Documentation

### Base URL
```
http://localhost:8000/api
```

### Authentication Endpoints

#### POST `/api/auth/register/`
Register a new user.

**Request:**
```json
{
  "username": "john_doe",
  "password": "secure_password",
  "email": "john@example.com"
}
```

**Response:**
```json
{
  "token": "abc123...",
  "user_id": 1,
  "username": "john_doe"
}
```

#### POST `/api/auth/login/`
Login user.

**Request:**
```json
{
  "username": "john_doe",
  "password": "secure_password"
}
```

**Response:**
```json
{
  "token": "abc123...",
  "user_id": 1,
  "username": "john_doe"
}
```

### Chat Endpoints

#### GET `/api/chat/sessions/`
List all chat sessions for the current user.

**Response:**
```json
[
  {
    "id": 1,
    "title": "New Chat",
    "created_at": "2024-01-01T12:00:00Z",
    "updated_at": "2024-01-01T12:00:00Z",
    "is_active": true,
    "message_count": 5
  }
]
```

#### POST `/api/chat/sessions/`
Create a new chat session.

**Request:**
```json
{
  "title": "My New Chat"
}
```

**Response:**
```json
{
  "id": 2,
  "title": "My New Chat",
  "created_at": "2024-01-01T12:00:00Z",
  "updated_at": "2024-01-01T12:00:00Z",
  "is_active": true,
  "messages": [],
  "chat_documents": [],
  "message_count": 0
}
```

#### GET `/api/chat/sessions/{session_id}/`
Get a specific chat session with messages.

**Response:**
```json
{
  "id": 1,
  "title": "New Chat",
  "messages": [
    {
      "id": 1,
      "role": "user",
      "content": "Hello!",
      "created_at": "2024-01-01T12:00:00Z"
    },
    {
      "id": 2,
      "role": "assistant",
      "content": "Hi! How can I help you?",
      "created_at": "2024-01-01T12:01:00Z"
    }
  ],
  "chat_documents": []
}
```

#### PUT `/api/chat/sessions/{session_id}/`
Update chat session title.

**Request:**
```json
{
  "title": "Updated Title"
}
```

#### DELETE `/api/chat/sessions/{session_id}/`
Delete a chat session.

#### POST `/api/chat/sessions/{session_id}/message/`
Send a message and get AI response.

**Request:**
```json
{
  "message": "What is machine learning?"
}
```

**Response:**
```json
{
  "user_message": {
    "id": 3,
    "role": "user",
    "content": "What is machine learning?",
    "created_at": "2024-01-01T12:02:00Z"
  },
  "assistant_message": {
    "id": 4,
    "role": "assistant",
    "content": "Machine learning is a subset of artificial intelligence...",
    "created_at": "2024-01-01T12:02:01Z"
  }
}
```

#### POST `/api/chat/sessions/{session_id}/document/`
Add a document to a chat session.

**Request:**
```json
{
  "document_id": 1
}
```

**Response:**
```json
{
  "message": "Document added to chat",
  "document_id": 1
}
```

#### DELETE `/api/chat/sessions/{session_id}/document/`
Remove a document from a chat session.

**Request:**
```json
{
  "document_id": 1
}
```

### Document Endpoints

#### GET `/api/documents/`
List all documents for the current user.

**Response:**
```json
[
  {
    "id": 1,
    "title": "ML Guide.pdf",
    "file": "/media/documents/ML_Guide.pdf",
    "file_type": "pdf",
    "file_size": 1024000,
    "uploaded_at": "2024-01-01T10:00:00Z",
    "processed": true,
    "chunks_count": 25
  }
]
```

#### POST `/api/documents/`
Upload a new document.

**Request:** (multipart/form-data)
- `file`: File object
- `title`: Optional title

**Response:**
```json
{
  "id": 2,
  "title": "New Document.pdf",
  "file": "/media/documents/New_Document.pdf",
  "file_type": "pdf",
  "file_size": 512000,
  "uploaded_at": "2024-01-01T11:00:00Z",
  "processed": true,
  "chunks_count": 12
}
```

#### GET `/api/documents/{document_id}/`
Get a specific document.

#### DELETE `/api/documents/{document_id}/`
Delete a document.

### Memory Endpoints

#### GET `/api/memory/`
List all active memories for the current user.

**Response:**
```json
[
  {
    "id": 1,
    "fact": "My name is John and I am a software engineer",
    "created_at": "2024-01-01T09:00:00Z",
    "updated_at": "2024-01-01T09:00:00Z",
    "is_active": true
  }
]
```

#### POST `/api/memory/`
Add a new memory.

**Request:**
```json
{
  "fact": "I prefer Python over Java"
}
```

#### PUT `/api/memory/{memory_id}/`
Update a memory.

**Request:**
```json
{
  "fact": "I prefer Python and JavaScript"
}
```

#### DELETE `/api/memory/{memory_id}/`
Delete (deactivate) a memory.

### RAG Endpoints

#### POST `/api/rag/retrieve/`
Retrieve relevant context from documents.

**Request:**
```json
{
  "query": "What is deep learning?",
  "document_ids": [1, 2]
}
```

**Response:**
```json
{
  "query": "What is deep learning?",
  "context": "[From ML Guide.pdf]\nDeep learning is a subset...",
  "document_count": 2
}
```

---

## 🔄 RAG Pipeline

### Overview

RAG (Retrieval-Augmented Generation) enhances AI responses by retrieving relevant document chunks and including them in the prompt.

### Step-by-Step Process

#### 1. Document Ingestion

**Location**: `rag/services.py` → `process_document()`

**Process:**
1. User uploads document (PDF, DOCX, or TXT)
2. Extract text based on file type:
   - **PDF**: Using PyPDF2
   - **DOCX**: Using python-docx
   - **TXT**: Direct file read
3. Chunk text into overlapping segments:
   - Default chunk size: 500 words
   - Overlap: 50 words
   - Configurable in `settings.py`
4. Generate embeddings for each chunk:
   - Model: `all-MiniLM-L6-v2` (sentence-transformers)
   - 384-dimensional vectors
5. Store chunks and embeddings in `document_chunks` table

**Code Flow:**
```python
document = Document.objects.get(id=doc_id)
rag_service = RAGService()
rag_service.process_document(document)
```

#### 2. Chunking Strategy

**Algorithm**: Sliding window with overlap

- Split text into words
- Create chunks of `CHUNK_SIZE` words
- Slide window by `CHUNK_SIZE - CHUNK_OVERLAP` words
- Ensures context continuity across chunks

**Example:**
```
Text: "Word1 Word2 ... Word1000"
Chunk 1: Words 1-500
Chunk 2: Words 451-950 (50 word overlap)
Chunk 3: Words 901-1000
```

#### 3. Embedding Generation

**Model**: `all-MiniLM-L6-v2`
- Lightweight, fast
- 384 dimensions
- Good semantic understanding
- Stored as JSON array in database

**Usage:**
```python
embedding = rag_service.generate_embedding("chunk text")
# Returns: [0.123, -0.456, ..., 0.789] (384 values)
```

#### 4. Retrieval Logic

**Location**: `rag/services.py` → `retrieve_context()`

**Process:**
1. Generate query embedding using same model
2. Calculate cosine similarity between query and all document chunks
3. Select top-K chunks (default: 5) with highest similarity
4. Format context with document titles
5. Return formatted context string

**Similarity Calculation:**
```python
similarity = dot(query_embedding, chunk_embedding) / 
             (norm(query_embedding) * norm(chunk_embedding))
```

#### 5. Response Synthesis

**Location**: `rag/services.py` → `generate_response()`

**Process:**
1. Build system prompt with memory facts
2. Add chat history (compressed if too long)
3. Add RAG context if documents are active
4. Send to Groq API with word limit constraints
5. Enforce word limits (100 words normal, 150 for stories)
6. Return response

**Prompt Structure:**
```
System: [System instructions + user memory]
User: [Previous messages]
User: [RAG context + current question]
```

---

## 🧠 Memory System

### How It Works

The memory system stores user-provided facts that the AI should remember across all conversations.

### Storage

**Location**: `memory/models.py` → `UserMemory`

- Each fact stored as a separate record
- Linked to user via foreign key
- Soft deletion via `is_active` flag
- Timestamps for tracking

### Recall

**Location**: `memory/services.py` → `get_memory_text()`

**Process:**
1. Retrieve all active memories for user
2. Format as numbered list
3. Include in every AI system prompt
4. AI model uses this context in all responses

**Example Format:**
```
User-provided facts to remember:
1. My name is John and I am a software engineer
2. I prefer Python over Java
3. I work at Tech Corp
```

### Memory Sharing

- **Across Chats**: Memory is user-scoped, so it's shared across all chat sessions
- **Isolation**: Each chat session has its own message history, but memory is global
- **Persistence**: Memory persists until explicitly deleted

### API Usage

**Add Memory:**
```javascript
POST /api/memory/
{
  "fact": "My name is John"
}
```

**Retrieve Memories:**
```javascript
GET /api/memory/
// Returns all active memories
```

---

## 🚀 Setup Guide

### Prerequisites

- Python 3.8+
- PostgreSQL 12+ (with pgvector extension optional)
- pip (Python package manager)
- Git (optional)

### Step 1: Clone/Download Project

```bash
cd AI_chat_bot
```

### Step 2: Create Virtual Environment

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# Linux/Mac
python3 -m venv venv
source venv/bin/activate
```

### Step 3: Install Dependencies

```bash
pip install -r requirements.txt
```

### Step 4: Setup PostgreSQL Database

1. Install PostgreSQL
2. Create database:
```sql
CREATE DATABASE chatbot_db;
CREATE USER chatbot_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE chatbot_db TO chatbot_user;
```

3. (Optional) Install pgvector extension:
```sql
CREATE EXTENSION vector;
```

### Step 5: Configure Environment Variables

Create `.env` file in project root:

```env
SECRET_KEY=your-secret-key-here
DB_NAME=chatbot_db
DB_USER=chatbot_user
DB_PASSWORD=your_password
DB_HOST=localhost
DB_PORT=5432
GROQ_API_KEY=your-groq-api-key
GROQ_API_BASE=https://api.groq.com/openai/v1
GROQ_MODEL=llama-3.1-70b-versatile
```

**Get Groq API Key:**
1. Visit https://console.groq.com
2. Sign up/login
3. Create API key
4. Copy to `.env` file

### Step 6: Run Migrations

```bash
python manage.py makemigrations
python manage.py migrate
```

### Step 7: Create Superuser (Optional)

```bash
python manage.py createsuperuser
```

### Step 8: Collect Static Files

```bash
python manage.py collectstatic --noinput
```

### Step 9: Run Development Server

```bash
python manage.py runserver
```

### Step 10: Access Application

Open browser: `http://localhost:8000`

### Testing the System

1. **Upload Document**: Click "Upload Document", select a PDF/DOCX/TXT file
2. **Create Chat**: Click "New Chat"
3. **Add Document to Chat**: Select document from dropdown (max 2)
4. **Send Message**: Type a question related to the document
5. **Add Memory**: Use API or add via admin panel
6. **Switch Chats**: Click different chat in sidebar

---

## 🔄 End-to-End Flow

### Scenario: User asks a question about an uploaded document

#### Step 1: Document Upload (if not already uploaded)

```
User → Frontend (Upload button)
  → POST /api/documents/ (multipart/form-data)
  → Django receives file
  → RAGService.process_document()
    → Extract text (PDF/DOCX/TXT)
    → Chunk text (500 words, 50 overlap)
    → Generate embeddings (sentence-transformers)
    → Store in document_chunks table
  → Return document metadata
  → Frontend updates document list
```

#### Step 2: User Creates/Selects Chat

```
User → Frontend (New Chat or click existing)
  → POST /api/chat/sessions/ (if new)
  → GET /api/chat/sessions/{id}/ (if existing)
  → Load messages and documents
  → Frontend renders chat UI
```

#### Step 3: User Adds Document to Chat

```
User → Frontend (Select document from dropdown)
  → POST /api/chat/sessions/{id}/document/
  → Create ChatDocument record
  → Update frontend document selector
```

#### Step 4: User Sends Message

```
User → Frontend (Type message, click Send)
  → POST /api/chat/sessions/{id}/message/
    → Save user message to database
    → Get active documents for chat
    → Get user memory (MemoryService)
    → RAGService.retrieve_context()
      → Generate query embedding
      → Calculate similarity with all chunks
      → Select top 5 chunks
      → Format context
    → RAGService.generate_response()
      → Build system prompt (with memory)
      → Add chat history (compressed if needed)
      → Add RAG context
      → Call Groq API
      → Enforce word limits (100/150)
      → Return response
    → Save assistant message
  → Return both messages
  → Frontend displays messages
```

#### Step 5: Memory Integration

```
User → Frontend (Adds memory via API or admin)
  → POST /api/memory/
  → Store in user_memories table
  → Next AI response includes memory in system prompt
```

### Data Flow Diagram

```
┌─────────────┐
│   User      │
│  Message    │
└──────┬──────┘
       │
       ▼
┌─────────────────┐
│  Django View    │
│  (send_message) │
└──────┬──────────┘
       │
       ├──► Get Chat History
       ├──► Get Active Documents
       ├──► Get User Memory
       │
       ▼
┌─────────────────┐
│  RAG Service    │
│  retrieve()     │
└──────┬──────────┘
       │
       ├──► Query Embedding
       ├──► Similarity Search
       └──► Top-K Chunks
       │
       ▼
┌─────────────────┐
│  RAG Service     │
│  generate()      │
└──────┬──────────┘
       │
       ├──► Build Prompt
       │   ├── System + Memory
       │   ├── Chat History
       │   └── RAG Context
       │
       ▼
┌─────────────────┐
│   Groq API      │
│  (AI Model)     │
└──────┬──────────┘
       │
       ▼
┌─────────────────┐
│  Response       │
│  (Word Limited) │
└──────┬──────────┘
       │
       ▼
┌─────────────────┐
│  Save to DB     │
│  Return to User │
└─────────────────┘
```

### Context Compression

When chat history exceeds limits:
- Keep most recent 10 messages
- Older messages are excluded
- RAG context is always included if available
- Memory is always included

### Word Limit Enforcement

- **Normal responses**: Max 100 words
- **Story requests**: Max 150 words
- Detection: Keywords like "story", "tale", "narrative"
- Enforcement: Truncate if exceeded

---

## 🎨 UI Workflow

### Chat Creation

1. Click "New Chat" button in sidebar
2. Frontend calls `POST /api/chat/sessions/`
3. New chat appears in sidebar
4. Chat title defaults to "New Chat" (can be edited)

### Chat Switching

1. Click chat item in sidebar
2. Frontend calls `GET /api/chat/sessions/{id}/`
3. Load messages and documents
4. Update UI with chat content
5. Previous chat state is preserved in database

### Document Switching

1. Select/deselect documents in header dropdown
2. Frontend calls `POST/DELETE /api/chat/sessions/{id}/document/`
3. Max 2 documents enforced
4. Next message uses new document context

### Message Lifecycle

1. **User types** → Character count updates
2. **User sends** → Message appears immediately
3. **API call** → Typing indicator shows
4. **Response received** → Typing indicator removed, response appears
5. **Error handling** → Error message displayed

---

## 🔧 Configuration

### Settings (settings.py)

**Response Limits:**
```python
MAX_RESPONSE_WORDS = 100
MAX_STORY_WORDS = 150
```

**RAG Settings:**
```python
EMBEDDING_MODEL = 'all-MiniLM-L6-v2'
CHUNK_SIZE = 500
CHUNK_OVERLAP = 50
```

**AI Model:**
```python
GROQ_MODEL = 'llama-3.1-70b-versatile'
```

### Customization

- **Change AI Model**: Update `GROQ_MODEL` in settings
- **Adjust Chunk Size**: Modify `CHUNK_SIZE` and `CHUNK_OVERLAP`
- **Change Word Limits**: Update `MAX_RESPONSE_WORDS` and `MAX_STORY_WORDS`
- **Styling**: Edit `static/css/style.css` (CSS variables for theming)

---

## 🐛 Troubleshooting

### Common Issues

1. **Database Connection Error**
   - Check PostgreSQL is running
   - Verify `.env` database credentials
   - Ensure database exists

2. **Document Upload Fails**
   - Check file size limits
   - Verify file type is supported
   - Check media directory permissions

3. **AI Responses Not Working**
   - Verify Groq API key in `.env`
   - Check API quota/limits
   - Review error logs

4. **Embeddings Not Generated**
   - Ensure sentence-transformers is installed
   - Check model download (first run may take time)
   - Verify sufficient disk space

---

## 📝 Notes

- **Production Deployment**: Use environment variables, disable DEBUG, use proper WSGI server (Gunicorn), configure static files serving
- **Scaling**: Consider async document processing, caching, and connection pooling
- **Security**: Implement proper authentication, CSRF protection, file upload validation
- **Performance**: Index database fields, optimize queries, consider CDN for static files

---

## 📄 License

This project is provided as-is for educational and development purposes.

---

## 🙏 Acknowledgments

- Django Framework
- Groq for free AI API
- Sentence Transformers for embeddings
- OpenAI-compatible API standard

---

**Built with ❤️ for production-ready AI chatbot applications.**

