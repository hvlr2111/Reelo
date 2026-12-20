import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

export const server = setupServer(
  http.get(
    "http://localhost:3000/auth/me",
    () => new HttpResponse(null, { status: 401 }),
  ),
);
