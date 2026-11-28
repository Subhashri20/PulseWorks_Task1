# PulseWorks AI — Subha’s Workspace

A responsive multi-page workspace built with React, Vite, JavaScript, Tailwind CSS and Zod.

## Features
- Working sidebar navigation: Tasks, Analytics and Settings
- Tasks page: create, search, filter, complete and delete tasks
- Analytics page: live task metrics, completion progress and an external productivity sample feed
- Settings page: editable workspace name and notification preferences saved in browser localStorage
- Responsive dashboard layout and live system banner
- Task form validation with Zod

## Safe external API integration
The Analytics page reads up to five sample records from JSONPlaceholder using a fixed HTTPS endpoint and a read-only `GET` request. The request has an 8-second timeout, checks the HTTP status, verifies the response shape, limits and sanitizes displayed fields, and provides a retry/error state. No API key, secret, or user task data is sent to the external service. React renders the returned titles as text (not HTML).

If you integrate a private API later, keep its secret on a backend server and call that backend from this frontend. Never put private API keys in `VITE_` environment variables because browser code is public.

## Run locally
1. Install Node.js 18+.
2. Extract the ZIP and open the project folder in VS Code.
3. Open the VS Code terminal (`Ctrl + ~`) and run:

```bash
npm install
npm run dev
```

4. Open the local URL printed by Vite (usually http://localhost:5173).

## Production build

```bash
npm run build
npm run preview
```

## Notes
This is a front-end learning/demo project. Tasks and settings are stored in this browser's localStorage. Authentication, server-side persistence, cloud attachments, real-time collaboration and RAG document AI are not connected yet.
