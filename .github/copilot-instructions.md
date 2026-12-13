Project: Reelo, a short-form photo and video social media web app.
Stack: React + Vite + TypeScript + Tailwind + TanStack Query (frontend);
Node.js + Express + TypeScript + Prisma (backend); Neon Postgres;
Cloudinary for media; Socket.IO for real-time; Auth via JWT in httpOnly cookies.
Structure: monorepo with /apps/web and /apps/api.
Rules: strict TypeScript, validate all input with Zod, use async/await with a
central error handler, no secrets in code (use .env and provide .env.example),
write small reusable components, and add basic tests for each feature.