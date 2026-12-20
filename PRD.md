# Mediateka API: product requirements

## Product

Mediateka is a REST API where each user keeps a personal list of books, movies, series and games. It has no frontend and runs only locally.

## Users

Registered users, each managing their own list. Users never see each other's items.

## Features

- **Account:** register with email and password, log in, log out, read the current user. A login creates a session held in a cookie.
- **Media items:** create, read, update and delete items in one's own list. Each item has a title, type, status, rating and completion date.
- **List:** paginated list of one's own items, newest first, optionally filtered by status.

Future features will be defined separately in `ROADMAP.md`.

## Business rules

1. Each user sees and changes only their own items.
2. Item type is one of: book, movie, series, game.
3. Item status is one of: `planned`, `in_progress`, `completed`. A new item is `planned` unless stated otherwise.
4. A rating is a whole number from 1 to 5.
5. A rating is allowed only on completed items.
6. The completion date is set when an item becomes completed.

No additional product requirements have been specified by the customer.

## Open questions

The customer has not decided these yet. Current behaviour stays until they do.

1. **Clearing a rating.** Can a user remove the rating from a completed item? Currently: no, it can only be changed.
2. **Leaving completed.** What happens to the rating and completion date when a completed item moves to another status? Currently: both are erased.
3. **Completion date from the user.** Can a user set or backdate the completion date? Currently: no, the server sets it.
4. **Duplicates.** Can one user have two items with the same title and type? Currently: yes.
5. **Page past the end.** What should the list return for a page beyond the last one? Currently: an empty page with status 200.
6. **API message language.** Which language should API messages use? Currently: English.
