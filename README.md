# BriefReady

BriefReady turns client messages into editable briefs with quoted evidence, open questions, and a deliverables checklist. The rules engine runs in the browser. The React frontend and FastAPI backend deploy together on Vercel.

## Deploy on Vercel

1. Import this GitHub repository into Vercel as a new project.
2. Set the root directory to the repository root. The included vercel.json sets the install command, build command, output directory and API routing.
3. Add the environment variables needed for your features in the Vercel project settings, then deploy.

The core brief workflow works without external credentials. API routes are available under /api. PDF export runs in the Python function.

## Environment variables

- MONGO_URL and DB_NAME configure MongoDB for status records and the saved Notion board mapping. Use a remotely reachable MongoDB instance for these features.
- ANTHROPIC_API_KEY enables AI question suggestions. ANTHROPIC_MODEL optionally overrides the default model.
- NOTION_CONNECTION_ID, GMAIL_CONNECTION_ID and GOOGLE_CALENDAR_CONNECTION_ID identify existing Emergent connector connections. EMERGENT_LLM_KEY is required by the Emergent connector proxy. These integrations require access to that service.
- INTEGRATION_PROXY_URL optionally overrides the connector proxy URL.
- APP_TZ sets the calendar timezone, with UTC as the default.

Keep credentials in Vercel environment variables. AI assist sends the request and extracted points to Anthropic when selected. Gmail creates drafts for review and does not send them.

## Local development

Use Node.js 22.12 or later and Python 3.12.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp backend/.env.example backend/.env
cd backend
uvicorn server:app --port 8001 --reload
```

In a second terminal, from the repository root

```bash
python3 scripts/build_source.py
npm --prefix frontend install --no-package-lock
npm --prefix frontend run dev
```

Open http://localhost:3000. Vite forwards /api to the local FastAPI server. Set MONGO_URL and DB_NAME in backend/.env for database features, and add optional integration variables as needed.

## Project layout

- frontend contains the React application and browser rules engine.
- backend contains the FastAPI routes and integration clients.
- api/index.py exposes the FastAPI application to Vercel.
- scripts/build_source.py creates the source download included in the frontend build.
- Docker and supervisor files are retained from the original project for the original hosting workflow.
