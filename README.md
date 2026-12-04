# PulseWorks AI — Subha’s Workspace

A responsive multi-page workspace built with React, Vite, JavaScript, Tailwind CSS and Zod.

## Features
- Working sidebar navigation: Tasks, Analytics and Settings
- Tasks page: create, search, filter, complete and delete tasks
- AI-powered task summaries through a rate-limited backend proxy
- Analytics page: live task metrics, completion progress and an external productivity sample feed
- Settings page: editable workspace name and notification preferences saved in browser localStorage
- Responsive dashboard layout and live system banner
- Task form validation with Zod

## Safe external API integration
The Analytics page reads up to five sample records from JSONPlaceholder using a fixed HTTPS endpoint and a read-only `GET` request. The request has an 8-second timeout, checks the HTTP status, verifies the response shape, limits and sanitizes displayed fields, and provides a retry/error state. No API key, secret, or user task data is sent to the external service. React renders the returned titles as text (not HTML).

Task summaries and AI prompts are sent from the backend to OpenRouter. Only task title, description, priority, status, and due date are sent for summaries; credentials and attachment URLs are not. Never put private API keys in `VITE_` environment variables because browser code is public.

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

An Express and MongoDB API is available in `pulseworks-backend/`. It provides user registration/login, HttpOnly cookie-based JWT authentication, Admin/Member role checks, task and user routes, strict request validation, Helmet security headers, an origin allowlist, and centralized error responses. The task form can upload an optional JPEG, PNG, GIF, or WebP image (maximum 5 MB). Images are uploaded to the Cloudinary `uploads` folder over HTTPS, and the secure URL is saved with the task in MongoDB and displayed on the task card.

1. Install MongoDB and create a database, or use a MongoDB connection string.
2. In `pulseworks-backend/`, create a `.env` file and set `MONGODB_URI` (or `MONGO_URI`), a private `JWT_SECRET` of at least 32 bytes, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. For AI, set `OPENROUTER_API_KEY` and `OPENROUTER_MODEL=nvidia/nemotron-3-ultra-550b-a55b:free`. Set `CORS_ORIGINS` to a comma-separated list of exact frontend origins. Keep provider credentials only in the backend `.env`.
3. Run:

```bash
cd pulseworks-backend
npm install
npm run dev
```

The API listens on port 8000 by default. The frontend at `http://localhost:5173` is connected to its registration and login routes. Register with `POST /api/auth/register` using `{ "name", "email", "password" }`; login with `POST /api/auth/login` using `{ "email", "password" }`; check the current account with `GET /api/auth/me`; and clear the session with `POST /api/auth/logout`. Successful registration/login set an HttpOnly cookie, and the frontend sends it with API requests. Passwords must be at least 8 characters and no more than 72 UTF-8 bytes.

Ask a question with `POST /ai/ask` or `POST /api/ai/ask` and JSON body `{ "prompt": "Explain ACID Properties" }`; this endpoint is limited to 10 requests per IP per minute. Summarize an assigned task with `POST /api/ai/tasks/:id/summarize`; this endpoint requires authentication and is limited to 10 requests per user per minute. Both return `429` with a `Retry-After` header when limited. The current rate limiters use process memory; use a shared store for multiple backend instances.

Public registration always creates a Member; it never accepts a role from the request. Promote the initial administrator directly in MongoDB after registering that account, for example: `db.users.updateOne({ email: "admin@example.com" }, { $set: { role: "Admin" } })`. Admins can manage users and tasks. Members can view/create/update tasks assigned to their own account, but cannot reassign or delete tasks. User management and image upload require an Admin and an authenticated session. List endpoints return at most the newest 100 records. JSON responses use a `{ "data": ... }` envelope; errors use `{ "error": { "message": ... } }`.

`GET /api` returns an API status message and `GET /api/health` returns the health status. Other routes are `GET/POST /api/tasks`, `GET/PATCH/DELETE /api/tasks/:id`, `GET/POST /api/users`, `GET/PATCH/DELETE /api/users/:id`, and `POST /api/uploads`.

For a standalone Postman upload, authenticate as an Admin, then send `POST http://localhost:8000/api/uploads` as `form-data` with a file field named `image`. The API saves it under `pulseworks-backend/uploads/`, stores its Cloudinary URL in MongoDB, logs a success message and the Cloudinary URL in the backend terminal, and returns `message`, `cloudinaryUrl`, and a local `localUrl`. Tasks are loaded from and saved to the backend for the signed-in user; workspace settings continue to use browser localStorage.

## Notes
This is a learning/demo project. Workspace settings are stored in this browser's localStorage. Real-time collaboration and RAG document AI are not connected.
