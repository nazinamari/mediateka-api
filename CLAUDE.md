# mediateka-api

## Docs

- `PRD.md`: product scope, business rules and open questions. Read it before you change behaviour of auth or media items, and before you resolve an open question (ask the user; the PRD records their answer).
- `ROADMAP.md`: planned tasks in priority order. Read it when you pick the next task or when the user refers to a roadmap task.
- `docs/openapi.yaml`: OpenAPI description of every endpoint, served as Swagger UI at `/docs`. When you add, remove or change an endpoint (path, parameters, body, responses or auth), update it in the same change as the code.
- `specs/`: one spec per feature (goal, done-when criteria, edge cases, scope). Read the feature's spec before you plan or implement it, and when you check that the feature is done.

## Reuse before you add

Helpers:

- `validate({ body, query, params })` in `src/middleware/validate.ts`: the parsed body replaces `req.body`; parsed query and params land in `res.locals.query` and `res.locals.params`. Controllers read query and params from `res.locals`, typed via `Response<unknown, …Locals>` (see `src/media/media.controller.ts`).
- `authenticate` and `getAuthUser(res)` in `src/middleware/authenticate.ts`: protect a route, then read the user. Session cookie helpers live in the same file: `readSessionToken`, `setSessionCookie`, `clearSessionCookie`.
- `hashToken` in `src/helpers/hash-token.ts`: SHA-256 for anything stored as a token hash.
- `applyCompletionRule(current, changes, now)` in `src/media/completion-rule.ts`: the single source of the status / rating / `completedAt` rule. Route every write of those fields through it.
- `env` in `src/config/env.ts`: validated config. Add new env variables to its schema and to `.env.example`.
- Log through the existing `logger` from `src/logger.ts`; it is silent under `NODE_ENV=test`.

Schemas: reuse and extend the zod schemas in `src/*/*.schema.ts` (for example `ratingSchema`, `mediaStatusSchema`, `mediaIdParamsSchema`) before you write a new one. Media enums come from the generated Prisma enums, so the schema and the database stay in step.

Errors: throw `createError(status, message)` from `http-errors` or let a `ZodError` escape; `src/middleware/error-handler.ts` turns them into the response shape. Express 5 forwards rejected promises, so async handlers simply throw.

## Checks

Run all three after a change:

- `npm run lint`
- `npm run typecheck`
- `npm run format:check`

## Pitfalls

- Node runs the `.ts` files directly (type stripping, no build step): write relative imports with explicit `.ts` extensions and use only erasable TypeScript syntax (no `enum`, `namespace` or constructor parameter properties).
- Scope every media query by `userId` (`where: { id, userId }`, as in `src/media/media.service.ts`). Another user's item answers 404, never 403.
- Select media through `mediaSelect` in `src/media/media.service.ts`, which keeps `userId` out of responses.
- Body schemas use `z.strictObject` (unknown keys → 400); the list query schema is a plain `z.object` and ignores unknown params. Keep new schemas consistent with their neighbours.
- Validation errors have the shape `{ message, errors: { <field>: string[] } }`. Throw a `ZodError` with a `path` when a service rule rejects input, as `completion-rule.ts` does, to get the same shape.
- `generated/prisma/` is gitignored output. After editing `prisma/schema.prisma`, run `npx prisma generate`; schema changes also need a migration — ask the user first.
- `npm run db:reset` wipes `dev.db` and reseeds. `prisma db seed` alone fails on a seeded database (the demo user's email is unique). Ask the user before running either.
- `npm run dev` needs `.env` (`--env-file=.env`). Read variable names from `.env.example`; keep `.env` closed.
- Write API messages in English until the product requirements change.
