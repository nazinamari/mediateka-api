# Spec: Filter the media list by type

Roadmap task: "Filter the media list by type" in `ROADMAP.md`.

## Goal

A user asks `GET /media` for items of one type (book, movie, series or game) and pages through only those items. The type filter works together with the status filter and the rating sort. A request without `type` keeps the current behaviour.

## Done when

Query parameter of `GET /media`:

- [ ] `type` returns only the user's items of that type. Accepted values: `book`, `movie`, `series`, `game`.
- [ ] `type` is optional. When present, one request accepts exactly one `type` value.
- [ ] A request without `type` returns the same list as today.

Combination with other parameters:

- [ ] `type` and `status` combine with AND: an item is listed only when it matches both. `type=book&status=completed` returns only completed books.
- [ ] Filtering comes first, then sorting covers the whole filtered list, then the list is split into pages. The first page of `type=game&sortBy=rating&sortOrder=desc` holds the highest-rated games of all the user's games, not of one page.
- [ ] `totalItems` and `totalPages` count only the items that match the filters.
- [ ] When no item matches, the response is 200 with an empty `items` array, `totalItems: 0` and `totalPages: 0`.
- [ ] A page past the last one returns 200 with an empty `items` array, as today.
- [ ] The response body keeps its current shape.

Validation errors (status 400, existing validation error shape, error under `type`):

- [ ] An unknown value, such as `type=podcast`.
- [ ] A value in another case, such as `type=Book` or `type=BOOK`: values are case-sensitive.
- [ ] An empty value: `type=`.
- [ ] A repeated parameter, such as `type=book&type=game`. This holds even when the repeated values are equal: `type=book&type=book`.
- [ ] Unknown query parameters are still ignored.

Unchanged behaviour:

- [ ] Access rules stay as they are: the list holds only the current user's items, another user's items of the requested type never appear, and a request without a valid session returns 401.

Docs and checks:

- [ ] `docs/openapi.yaml` describes `type` on `GET /media`: allowed values, case sensitivity, the AND combination with `status`, the order filter → sort → pages, and the 400 cases.
- [ ] Automated tests cover the behaviour in this spec: each type value, the request without `type`, the combination with `status`, the combination with `sortBy=rating` across pages, filtered totals, the empty result, isolation from another user's items and every 400 case. They use the existing test infrastructure and the isolated `test.db`, and add no new dependencies.
- [ ] The automated tests pass.
- [ ] `npm run lint`, `npm run typecheck` and `npm run format:check` pass.

## Edge cases

- The user has 2 books, 1 movie and 1 game. `type=book` returns the 2 books, newest first, with `totalItems: 2` and `totalPages: 1`.
- `type=series` when the user has no series: 200, `items: []`, `totalItems: 0`, `totalPages: 0`.
- `type=book&status=in_progress` when the user has books, but none in progress: 200, `items: []`, `totalItems: 0`, `totalPages: 0`.
- `type=movie&perPage=2` with 5 movies and 10 items of other types: `totalItems: 5`, `totalPages: 3`. The pages hold the 5 movies with no repeats and no gaps.
- `type=game&sortBy=rating&sortOrder=desc` with games rated 2, none, 5 and a book rated 4: returns games 5, 2, none. The book is absent.
- `type=movie&page=99` with 3 movies: 200, empty `items`, `totalItems: 3`, `totalPages: 1`.
- Another user has books and the current user has none: `type=book` returns 200 with `totalItems: 0`.
- `type=book` without a session: 401.
- `type=podcast`, `type=Book`, `type=BOOK`, `type=`: 400 with the error under `type`.
- `type=book&type=game` or `type=book&type=book`: 400 with the error under `type`.
- `type=book&foo=bar`: `foo` is ignored, the list holds only books.

## Out of scope

- Filtering by several types in one request, or excluding a type ("everything except games").
- Filtering by any other field, such as title, rating or completion date.
- Changing the set of media types.
- Remembering the chosen filter between requests.
- Changes to the response shape, including echoing the chosen filter back.
- Changing the default order of the list.
- Resolving the open questions in `PRD.md`.

## Open questions

None.
