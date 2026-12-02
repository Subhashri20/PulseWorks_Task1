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

## PulseWorks backend API

An Express and MongoDB API is available in `pulseworks-backend/`. It provides task and user CRUD endpoints, strict request validation, Helmet security headers, an origin allowlist, and centralized error responses. The task form can upload an optional JPEG, PNG, GIF, or WebP image (maximum 5 MB). Images are uploaded to the Cloudinary `uploads` folder over HTTPS, and the secure URL is saved with the task in MongoDB and displayed on the task card.

1. Install MongoDB and create a database, or use a MongoDB connection string.
2. In `pulseworks-backend/`, copy `.env.example` to `.env` and set `MONGODB_URI` (or `MONGO_URI`), `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Set `CORS_ORIGINS` to a comma-separated list of exact frontend origins. Keep Cloudinary credentials only in the backend `.env`.
3. Run:

```bash
cd pulseworks-backend
npm install
npm run dev
```

The API listens on port 8000 by default. `GET /api` returns an API status message. Other routes are `GET/POST /api/tasks`, `GET/PATCH/DELETE /api/tasks/:id`, `GET/POST /api/users`, `GET/PATCH/DELETE /api/users/:id`, and `GET /api/health`. List endpoints return the newest 100 records. JSON responses use a `{ "data": ... }` envelope; errors use `{ "error": { "message": ... } }`.

For a standalone Postman upload, send `POST http://localhost:8000/api/uploads` as `form-data` with a file field named `image`. The API saves it under `pulseworks-backend/uploads/`, stores its Cloudinary URL in MongoDB, logs a success message and the Cloudinary URL in the backend terminal, and returns `message`, `cloudinaryUrl`, and a local `localUrl`. Uploaded tasks are loaded from the backend when the workspace opens; tasks created without an image and workspace settings continue to use browser localStorage.

## Notes
This is a learning/demo project. Tasks created without attachments and workspace settings are stored in this browser's localStorage. Authentication, real-time collaboration and RAG document AI are not connected.
