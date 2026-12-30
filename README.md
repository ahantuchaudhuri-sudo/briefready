Home.   <img width="1600" height="944" alt="01-home" src="https://github.com/user-attachments/assets/08bf322c-1782-412d-aa02-165b41c35c09" />







Draft brief.              <img width="1600" height="944" alt="02-brief" src="https://github.com/user-attachments/assets/1a29e254-b58a-48b8-8dff-f0927ccd9de5" />









Deliverables checklist.        <img width="1600" height="944" alt="03-checklist" src="https://github.com/user-attachments/assets/602d82bb-a98b-46e4-beb3-6698c4c63e63" />




Client questions.        <img width="1600" height="944" alt="04-questions" src="https://github.com/user-attachments/assets/1078670e-9190-4d86-a863-afd47f6ade9b" />




Missing details.         <img width="1600" height="944" alt="05-missing" src="https://github.com/user-attachments/assets/8a81b6dd-ad49-45ce-8e43-0d1a92925554" />



## Live Demo

[Open BriefReady] (https://briefready-qcrtqeds4-xyz-3e60.vercel.app)



# BriefReady

BriefReady turns client messages into editable briefs with quoted evidence, open questions, and a deliverables checklist. The rules engine runs in the browser. The React frontend and FastAPI backend deploy together on Vercel.

## Interface

- Liquid-glass workspace with light, dark and system themes. The choice is saved in the browser, and system mode follows the OS setting.
- Scroll-driven brief navigation: jump between sections from the sticky toolbar, the progress rail on desktop, or the command palette (`Ctrl+K` / `⌘K`). The active section updates as you read, and the toolbar tucks away while scrolling down.
- On desktop the original request sits beside the draft brief. On smaller screens a workspace switcher toggles between Request and Brief, and a thumb dock keeps Edit and Copy brief one tap away.
- Theme changes, label changes and section jumps animate with shared-element motion. Motion respects `prefers-reduced-motion`, and translucent surfaces fall back to solid panels under `prefers-reduced-transparency`.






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
