# Reelo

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
