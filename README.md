<img width="1600" height="944" alt="01-home" src="https://github.com/user-attachments/assets/7d14440a-c45d-4a88-ba28-04a4eb85c760" />







<img width="1600" height="944" alt="05-missing" src="https://github.com/user-attachments/assets/faeb8d6a-b6bd-42b2-a7c1-53296d5e4115" />







<img width="1600" height="944" alt="04-questions" src="https://github.com/user-attachments/assets/6877742f-ae82-417e-9778-5802d34b9a0d" />






<img width="1600" height="944" alt="03-checklist" src="https://github.com/user-attachments/assets/40549d36-8f78-4d66-8303-c20256379ba5" />






<img width="1600" height="944" alt="02-brief" src="https://github.com/user-attachments/assets/54ce6133-2643-4245-8a34-0ee91eae15b9" />


## Live Demo

[Open BriefReady] (https://briefready-ebon-six.vercel.app)



# BriefReady

BriefReady turns client messages into editable briefs with quoted evidence, open questions, and a deliverables checklist. The rules engine runs in the browser. The React frontend and FastAPI backend deploy together on Vercel.






## Deploy on Vercel

1. Import this GitHub repository into Vercel as a new project.
2. Set the root directory to the repository root. The included vercel.json sets the install command, build command, output directory and API routing.
3. Add the environment variables needed for your features in the Vercel project settings, then deploy.

The core brief workflow works without external credentials. API routes are available under /api. PDF export runs in the Python function.

## Environment variables

- MONGO_URL and DB_NAME configure MongoDB for status records and the saved Notion board mapping. Use a remotely reachable MongoDB instance for these features.
- GEMINI_API_KEY enables free-tier AI question suggestions by default. GEMINI_MODEL optionally overrides the default model (gemini-3.5-flash-lite). AI_PROVIDER defaults to gemini; set it to anthropic only if you intentionally want to use ANTHROPIC_API_KEY.
- NOTION_CONNECTION_ID, GMAIL_CONNECTION_ID and GOOGLE_CALENDAR_CONNECTION_ID identify existing Emergent connector connections. EMERGENT_LLM_KEY is required by the Emergent connector proxy. These integrations require access to that service.
- INTEGRATION_PROXY_URL optionally overrides the connector proxy URL.
- APP_TZ sets the calendar timezone, with UTC as the default.

Keep credentials in Vercel environment variables. AI assist sends the client's original request and extracted points to the selected model provider. Gemini's free-tier terms currently allow Google to use submitted content to improve its products; avoid sending sensitive client information through this option. Gmail creates drafts for review and does not send them.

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

In a second terminal, from the repository root:

```bash
npm --prefix frontend install --no-package-lock
npm --prefix frontend run dev
```

Open http://localhost:3000. Vite forwards /api to the local FastAPI server. Set MONGO_URL and DB_NAME in backend/.env for database features, and add optional integration variables as needed.
