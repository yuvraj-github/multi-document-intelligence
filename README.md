# Multi-Document Intelligence Workbench

Full-stack workbench for uploading, extracting, comparing, and analysing multiple documents while preserving source provenance.

## Architecture

- React 19 + Vite + TypeScript frontend.
- Express + TypeScript backend.
- MySQL through Prisma ORM.
- Multer for validated in-memory uploads.
- `pdf-parse` for PDF text extraction.
- Native UTF-8 text parsing for TXT and CSV documents.
- Anthropic Claude for structured analysis. If `ANTHROPIC_API_KEY` is absent, the backend returns a clearly labelled mock analysis.
- Document IDs and filenames are retained in every structured finding as source references.

## Setup

### Prerequisites

- Node.js 20+
- MySQL

### Backend

#### MySQL setup

1. Install MySQL 8 or use a MySQL-compatible development service.
2. Create the application database:

```sql
CREATE DATABASE document_intelligence
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

3. Copy `backend/.env.example` to `backend/.env`.
4. Update `DATABASE_URL` with the local MySQL username, password, host, port, and database name:

```env
DATABASE_URL="mysql://USERNAME:PASSWORD@localhost:3306/document_intelligence"
PORT=5000
ANTHROPIC_API_KEY="your-anthropic-api-key"
```

If MySQL is running with Docker instead, it can be started with:

```powershell
docker run --name document-intelligence-mysql `
  -e MYSQL_ROOT_PASSWORD=rootpassword `
  -e MYSQL_DATABASE=document_intelligence `
  -p 3306:3306 `
  -d mysql:8
```

For the Docker database, use a matching URL such as:

```env
DATABASE_URL="mysql://root:rootpassword@localhost:3306/document_intelligence"
```

Then install dependencies, apply the migration, and start the backend:

```powershell
cd backend
npm install
npm exec prisma migrate deploy
npm run dev
```

`ANTHROPIC_API_KEY` is optional for mock/local demo mode. Configure it to enable real Claude analysis. Never commit `.env` or the API key.

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The backend runs at `http://localhost:5000`.

## Synthetic sample documents

Use the files in `samples/`:

- `employee_expenses.csv`
- `project_notes.txt`
- `employee_policy.txt`

They contain only fictional example data.

## Completed functionality

- Multi-document upload with up to five files and 10 MB per file.
- PDF, TXT, and CSV processing.
- Empty, corrupt, unsupported, and unreadable document handling.
- Prompt-based analysis.
- Structured summary, individual analysis, cross-document comparison, discrepancies, missing information, and key-value extraction.
- Source filename and document ID provenance.
- Copyable generated output.
- Mock AI mode for local submission and testing.
- Per-document and aggregate extracted-text limits before LLM processing.

## Automated test

```powershell
cd backend
npm test
```

The tests validate source provenance and required analysis input.

## Assumptions

- The local demo has no authentication or multi-tenant isolation.
- Extracted text is stored in MySQL for the lifetime of the document record.
- Mock mode intentionally does not invent AI discrepancies or interpretations.
- PDF documents with scanned images require OCR in a production deployment.

## Known limitations

- No OCR is currently configured for image-only PDFs.
- Uploaded source binaries are kept in memory rather than object storage.
- Very large documents are truncated to controlled context limits.
- Claude output is validated structurally but source claims should still be human-reviewed.
- There is no user authentication or background job queue.

## Security considerations

- API keys remain in server environment variables and must never enter the frontend.
- MIME/extension allowlists and file-count/size limits are enforced.
- The system prompt treats document content as untrusted data.
- Add malware scanning, content hashing, virus protection, access control, audit logging, and rate limiting before production use.

## Productionisation

- Use managed MySQL/PostgreSQL and object storage for original documents.
- Add authenticated, tenant-scoped document workspaces.
- Process uploads asynchronously with queues and status events.
- Chunk documents, index extracted text, and retrieve relevant passages for analysis.
- Add OCR, citation verification, model retry/timeout controls, cost limits, observability, and encrypted secrets.
- Deploy frontend and backend separately behind HTTPS and a restricted CORS policy.

## AI development tools and implementation decisions

AI engineering tools were used to accelerate implementation and documentation. Core decisions, validation rules, data boundaries, structured output schemas, provenance handling, and final code review were directed through this repository.
