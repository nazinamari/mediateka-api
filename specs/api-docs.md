# Spec: API documentation

Roadmap task: "API documentation" in `ROADMAP.md`.

## Goal

A developer opens one page in the browser, reads how every endpoint of the API behaves, and sends real requests to the running server from that page. The page is an interactive Swagger UI backed by a single OpenAPI description, `docs/openapi.yaml`. The description stays current: whoever changes an endpoint updates the description in the same change.

## Done when

Swagger UI page:

- [ ] `GET /docs` serves Swagger UI to a visitor who is not logged in.
- [ ] `/docs`, `/docs/openapi.yaml` and "Try it out" are available under every `NODE_ENV` value: `development`, `test` and `production`.
- [ ] `GET /docs/openapi.yaml` returns the contents of `docs/openapi.yaml` to a visitor who is not logged in, so the file can be imported into other tools.
- [ ] Swagger UI reads its description from `GET /docs/openapi.yaml`. The page and the downloadable file always show the same description, and the API is described in one place only.
- [ ] After dependencies are installed and the local server is running, the page, its assets, the description and requests sent from the page work with no internet access: nothing loads from a CDN or any other external service.
- [ ] "Try it out" sends real requests to the running server. A visitor logs in through `POST /auth/login` on the page, including as the demo user, and then calls the protected endpoints. The browser carries the existing `session` cookie.
- [ ] Session handling, access rules and per-user data isolation stay exactly as they are: protected endpoints still answer 401 without a valid session, and a user still reaches only their own items.
- [ ] The example body of `POST /auth/login` holds the demo user from `README.md`: `demo@example.com` / `password123`.
- [ ] The example body of `POST /auth/register` holds fictional data that differs from the demo user.
- [ ] No example holds real credentials or any value from `.env`.
- [ ] Requests to the documented `/auth` and `/media` endpoints are sent only when the visitor triggers them. This does not cover the page loading its Swagger UI assets and the description on its own.

Contents of `docs/openapi.yaml`:

- [ ] All 9 existing `/auth` and `/media` endpoints are described: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /media`, `POST /media`, `GET /media/{id}`, `PATCH /media/{id}`, `DELETE /media/{id}`.
- [ ] For each endpoint, the description gives: whether it needs a session; its path and query parameters with their limits and defaults; its request body with required fields, allowed values and limits; its success status and response body, including any `session` cookie it sets or clears; and every error status the endpoint actually returns, with the response body shape.
- [ ] The description matches the actual current behaviour of the code, including the behaviour named in the open questions of `PRD.md`. It holds no assumptions, future decisions or notes about undecided business questions.

Other docs:

- [ ] `README.md` has a short "API documentation" section with the Swagger UI address `http://localhost:3000/docs`, the description address `http://localhost:3000/docs/openapi.yaml`, and brief steps to log in as the demo user and send requests with "Try it out". Every existing section of `README.md`, including the `curl` instructions, is unchanged.
- [ ] The Docs section of `CLAUDE.md` has a rule: when an endpoint changes, update `docs/openapi.yaml` in the same change as the code.

Verification:

- [ ] `docs/openapi.yaml` is checked to be a valid OpenAPI document.
- [ ] Each of the 9 endpoints is checked against the running API: the documented statuses and bodies match what the server returns.
- [ ] In the local `development` environment, logging in as the demo user with "Try it out" succeeds, and protected requests sent from the page then succeed.
- [ ] `npm run lint`, `npm run typecheck` and `npm run format:check` pass.

## Edge cases

- A visitor who is not logged in opens `/docs` and `/docs/openapi.yaml`: both load. "Try it out" on a protected endpoint then answers 401 `Unauthorized`, as it does today.
- A logged-in visitor requests another user's item by id through "Try it out": the answer is 404 `Media item not found`, as it does today.
- A visitor runs "Try it out" on `POST /auth/register` twice with the same example body: the second request answers 409 `Email is already taken`. The description documents this existing behaviour.
- A visitor requests a list page past the last one: the answer is 200 with an empty `items` array. The description documents this existing behaviour.
- Under `NODE_ENV=production`, "Try it out" stays available and authorization behaves as it does today, including the `Secure` flag on the `session` cookie.
- The machine has no internet access: `/docs` and requests sent from it still work.

## Out of scope

- An automated check that the code and `docs/openapi.yaml` agree, and tests for it.
- Generating the description from the code.
- Restricting access to the documentation by environment.
- Any change to session handling, access rules, per-user data isolation or endpoint behaviour.
- Any change to cookie settings, including the `Secure` flag, and any HTTPS configuration.
- Resolving the open questions in `PRD.md`. They stay there; when a decision changes an endpoint, the description changes with the code.

## Open questions

None.
