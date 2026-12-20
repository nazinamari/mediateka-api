# Spec: Sort the media list by rating

Roadmap task: "Sort the media list by rating" in `ROADMAP.md`.

## Goal

A user asks `GET /media` to order their list by rating, lowest first or highest first, and pages through the whole sorted list. Sorting only reorders items: every item the list returns without sorting is still there, with the same totals. A request without sorting keeps the current order: newest first.

## Done when

Query parameters of `GET /media`:

- [ ] `sortBy=rating` turns on sorting by rating. `rating` is the only accepted value of `sortBy`.
- [ ] `sortOrder` sets the direction: `asc` (lowest rating first) or `desc` (highest rating first).
- [ ] `sortBy=rating` without `sortOrder` sorts `asc`.
- [ ] A request without `sortBy` and without `sortOrder` returns the list in the current order: newest `createdAt` first, then higher `id` first.

Order of a sorted list:

- [ ] Items with a rating come first, ordered by rating in the requested direction.
- [ ] Items without a rating come after all items with a rating, in both directions.
- [ ] Items with the same rating are ordered newest `createdAt` first, then higher `id` first. The group of items without a rating follows the same order. This tie order is the same for `asc` and `desc`.
- [ ] While the user's items do not change, the order is stable across pages: no item appears on two pages, and no item is skipped.

Filtering and pagination:

- [ ] The status filter applies first, then sorting covers the whole filtered list, then the list is split into pages. The first page of `sortOrder=desc` holds the highest ratings of the whole filtered list, not of one page.
- [ ] `totalItems` and `totalPages` are the same as for the same request without sorting.
- [ ] A page past the last one returns 200 with an empty `items` array, as today.
- [ ] The response body keeps its current shape.

Validation errors:

- [ ] A `sortBy` value other than `rating` returns 400 in the existing validation error shape, with the error under `sortBy`.
- [ ] A `sortOrder` value other than `asc` or `desc` returns 400 in the existing validation error shape, with the error under `sortOrder`.
- [ ] `sortOrder` without `sortBy` returns 400 in the existing validation error shape, with the error under `sortOrder`.
- [ ] Values are case-sensitive: only the exact values `rating`, `asc` and `desc` are accepted. Any other spelling, such as `Rating` or `DESC`, returns 400 in the existing validation error shape, with the error under that parameter.
- [ ] An empty value (`sortBy=` or `sortOrder=`) returns 400 in the existing validation error shape, with the error under that parameter.
- [ ] A repeated sorting parameter, such as `sortOrder=asc&sortOrder=desc`, returns 400 in the existing validation error shape, with the error under that parameter. This holds even when the repeated values are equal.
- [ ] Unknown query parameters are still ignored.

Unchanged behaviour:

- [ ] Access rules stay as they are: the list holds only the current user's items, and a request without a valid session returns 401.

Docs and checks:

- [ ] `docs/openapi.yaml` describes `sortBy` and `sortOrder` on `GET /media`: allowed values, the default direction, the order of items without a rating, the tie order and the 400 cases.
- [ ] Automated tests cover the behaviour in this spec: both directions, the default direction, items without a rating, the tie order, stability across pages, the status filter, unchanged totals and every 400 case. They use the existing test infrastructure and the isolated `test.db`, and add no new dependencies.
- [ ] The automated tests pass.
- [ ] `npm run lint`, `npm run typecheck` and `npm run format:check` pass.

## Edge cases

- `sortBy=rating&sortOrder=asc` on ratings 5, 1, none, 3 returns 1, 3, 5, none.
- `sortBy=rating&sortOrder=desc` on the same items returns 5, 3, 1, none.
- Several items share rating 4: they appear newest first, in both directions. Two of them share `createdAt`: the one with the higher `id` comes first.
- No item has a rating, for example with `status=planned` (only completed items have ratings): the list is in the current order, newest first.
- Every item has a rating: the list holds only rated items, ordered by rating, with no trailing group.
- The user has no items, or the filter matches none: 200 with an empty `items` array, `totalItems` 0.
- Unrated items fill the last pages: a `desc` request pages through ratings 5 to 1 first, then through the unrated items.
- `sortOrder=desc` without `sortBy`: 400 with the error under `sortOrder`.
- `sortBy=title`: 400 with the error under `sortBy`.
- `sortBy=rating&sortOrder=up`: 400 with the error under `sortOrder`.
- `sortBy=Rating` or `sortBy=rating&sortOrder=DESC`: 400 with the error under the misspelled parameter.
- `sortBy=` or `sortBy=rating&sortOrder=`: 400 with the error under the empty parameter.
- `sortBy=rating&sortBy=rating` or `sortBy=rating&sortOrder=asc&sortOrder=desc`: 400 with the error under the repeated parameter.
- `sortBy=rating&foo=bar`: `foo` is ignored, the list is sorted by rating.

## Out of scope

- Sorting by any field other than rating, such as title, completion date or type.
- Sorting by several fields at once.
- Filtering by type: a separate task in `ROADMAP.md`.
- Changing the default order of the list.
- Remembering the chosen sorting between requests.
- Changes to the response shape, including echoing the chosen sorting back.
- Changes to the rating rules (whole number 1–5, only on completed items).
- Resolving the open questions in `PRD.md`.

## Open questions

None.
