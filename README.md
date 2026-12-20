# Reelo

[![CI](https://github.com/hvlr2111/Reelo/actions/workflows/ci.yml/badge.svg)](https://github.com/hvlr2111/Reelo/actions/workflows/ci.yml)

Full-stack short-form photo &amp; video social app: React, TypeScript, Node, Postgres, with real-time notifications and infinite-scroll feeds.

## Cloudinary media uploads

The API requires `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
`CLOUDINARY_API_SECRET` in `apps/api/.env`. Upload signatures are issued by the
API, but browser clients send file bytes directly to Cloudinary.

Create signed upload presets named by `CLOUDINARY_IMAGE_UPLOAD_PRESET` and
`CLOUDINARY_VIDEO_UPLOAD_PRESET` (default names: `reelo_images` and
`reelo_videos`). Enable signed uploads on both presets. Configure the image
preset for image resources and the video preset for video resources; avatar
uploads use the image preset. The API signs the allowed formats and upload
folder. The browser validates JPEG/PNG/WebP/GIF (10 MB), MP4/WebM/MOV (50 MB),
and video duration (60 seconds) before upload. The current Cloudinary console
does not expose preset file-size limits, so file-size enforcement is client
side; the API never receives file bytes.
Apply the added asset metadata migration with
`npm run db:migrate --workspace @reelo/api` before deploying the updated API.

Neon CLI setup stores branch credentials in the ignored root `.env.local`
(`DATABASE_URL` for pooled queries and `DATABASE_URL_UNPOOLED` for Prisma
migrations). Use `neon-env run -- npm run dev` to inject the linked branch
environment into local commands.

## Real-time notifications

The API attaches Socket.IO to its existing HTTP server. Authenticated sockets
join a private `user:<id>` room, so notifications are delivered to every tab or
device for that account without broadcasting to other users. The browser
reconnects automatically, then refetches the unread count and notification
feed to recover anything missed while offline; REST endpoints remain the source
of truth when sockets are unavailable.

Set `CLIENT_ORIGIN` in `apps/api/.env` and `VITE_API_URL` in `apps/web/.env` to
the exact production origins. Express and Socket.IO both require credentialed
CORS for that origin. In production, auth cookies must be `Secure`; use
`SameSite=None` when the web app and API are cross-site (otherwise a suitable
same-site cookie setting can be used). Never use wildcard CORS with credentials.

## Seeding demo data

Run `npm run db:seed --workspace @reelo/api` to create 25 mock users and 70
posts with follows, likes, comments, hashtags, and demo notifications. The
showcase login is `demo@seed.reelo.test` with the shared password
`Password123!`; set `SEED_PASSWORD` in `apps/api/.env` to override it. The seed
is reproducible and replaces only accounts whose email ends in
`@seed.reelo.test`. Production runs are refused unless `--force` is explicitly
passed.

Optional local media belongs in `apps/api/prisma/seed-assets/images` and
`apps/api/prisma/seed-assets/videos` (`.mp4`, `.webm`, or `.mov`). Without local
images, the seed downloads Picsum images; without local videos, posts are
images only. Cloudinary uploads use the `reelo/seed` folder and `seed` tag and
are cached in the ignored `.upload-cache.json` file. Uploads consume Cloudinary
free-tier quota, so use a development Cloudinary account. The cleanup command
also deletes Cloudinary assets tagged `seed` in the configured account:

```sh
npm run db:seed --workspace @reelo/api
npm run db:seed:clean --workspace @reelo/api
```

## Testing

Tests never use the development or production database. Copy
`apps/api/.env.test.example` to `apps/api/.env.test` and keep its database name
containing `test`; the API test setup rejects other database names before it
migrates or truncates anything. The example uses a local Postgres database on
port 5433. Start it with `docker compose -f docker-compose.test.yml up -d`,
then apply the Prisma migrations with
`npm run db:migrate:deploy --workspace @reelo/api`.

Run `npm test` for API and web unit/integration suites, `npm run test:api` or
`npm run test:web` for one app, `npm run test:coverage` for v8 text/lcov
coverage, `npm run test:e2e` for Playwright, and `npm run test:e2e:ui` for its
interactive runner. `npm run typecheck`, `npm run lint`, and `npm run verify`
run type checks, lint, and the complete local verification sequence.
Database-backed API tests and E2E setup require `REELO_TEST_DATABASE=1`; use
only the dedicated test database from `.env.test`. The API coverage floor is
70% lines, and the web floor is 60%.

The API suite covers route behavior with Prisma and Cloudinary mocked by
default; test database mode deploys migrations and truncates app tables before
each test. Web tests use React Testing Library, MSW, and Vitest. Playwright
exercises browser workflows against a separately migrated test database, with
Cloudinary uploads intercepted locally. GitHub Actions runs lint/typecheck,
API and web coverage, Chromium E2E, and production builds. Replace `OWNER` and
`REPO` in the CI badge URL above with the GitHub owner and repository name.
