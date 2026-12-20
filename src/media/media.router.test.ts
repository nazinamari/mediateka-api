import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media sorted by rating", () => {
  // Rated items must be completed; unrated items stay planned.
  async function addItem(title: string, rating?: number): Promise<void> {
    const body =
      rating === undefined
        ? { title, type: "book" }
        : { title, type: "book", status: "completed", rating };
    const res = await agent.post("/media").send(body);
    expect(res.status).toBe(201);
  }

  function titles(res: request.Response): string[] {
    return (res.body as { items: { title: string }[] }).items.map(
      (item) => item.title,
    );
  }

  // Created in this order, so "Three" is the newest.
  async function addMixedItems(): Promise<void> {
    await addItem("Five", 5);
    await addItem("One", 1);
    await addItem("None", undefined);
    await addItem("Three", 3);
  }

  it("sorts by rating ascending with unrated items last", async () => {
    await addMixedItems();

    const res = await agent.get("/media?sortBy=rating&sortOrder=asc");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(["One", "Three", "Five", "None"]);
  });

  it("sorts by rating descending with unrated items last", async () => {
    await addMixedItems();

    const res = await agent.get("/media?sortBy=rating&sortOrder=desc");

    expect(titles(res)).toEqual(["Five", "Three", "One", "None"]);
  });

  it("sorts ascending when only sortBy is given", async () => {
    await addMixedItems();

    const res = await agent.get("/media?sortBy=rating");

    expect(titles(res)).toEqual(["One", "Three", "Five", "None"]);
  });

  it("keeps the newest first order without sortBy", async () => {
    await addMixedItems();

    const res = await agent.get("/media");

    expect(titles(res)).toEqual(["Three", "None", "One", "Five"]);
  });

  it("orders equal ratings and unrated items newest first in both directions", async () => {
    await addItem("Old four", 4);
    await addItem("Old none", undefined);
    await addItem("Two", 2);
    await addItem("New four", 4);
    await addItem("New none", undefined);

    const asc = await agent.get("/media?sortBy=rating&sortOrder=asc");
    const desc = await agent.get("/media?sortBy=rating&sortOrder=desc");

    expect(titles(asc)).toEqual([
      "Two",
      "New four",
      "Old four",
      "New none",
      "Old none",
    ]);
    expect(titles(desc)).toEqual([
      "New four",
      "Old four",
      "Two",
      "New none",
      "Old none",
    ]);
  });

  it("puts the higher id first when ratings and creation dates are equal", async () => {
    await addItem("First four", 4);
    await addItem("Second four", 4);
    await addItem("First none", undefined);
    await addItem("Second none", undefined);
    await prisma.mediaItem.updateMany({
      data: { createdAt: new Date("2026-01-01T00:00:00.000Z") },
    });

    for (const order of ["asc", "desc"]) {
      const res = await agent.get(`/media?sortBy=rating&sortOrder=${order}`);

      expect(titles(res)).toEqual([
        "Second four",
        "First four",
        "Second none",
        "First none",
      ]);
    }
  });

  it("returns every item exactly once across pages", async () => {
    await addItem("A", 3);
    await addItem("B", undefined);
    await addItem("C", 5);
    await addItem("D", 3);
    await addItem("E", undefined);
    await addItem("F", 1);
    await addItem("G", 5);
    const all = await agent.get(
      "/media?sortBy=rating&sortOrder=desc&perPage=100",
    );

    const paged: string[] = [];
    for (let page = 1; page <= 4; page += 1) {
      const res = await agent.get(
        `/media?sortBy=rating&sortOrder=desc&perPage=2&page=${page}`,
      );
      paged.push(...titles(res));
    }

    expect(titles(all)).toEqual(["G", "C", "D", "A", "F", "E", "B"]);
    expect(paged).toEqual(titles(all));
  });

  it("sorts the whole list, not only the requested page", async () => {
    await addItem("Top", 5);
    await addItem("Low", 1);
    await addItem("Mid", 3);
    await addItem("Newest none", undefined);

    const res = await agent.get(
      "/media?sortBy=rating&sortOrder=desc&perPage=1&page=1",
    );

    expect(titles(res)).toEqual(["Top"]);
  });

  it("filters by status before sorting", async () => {
    await addMixedItems();
    await addItem("Planned too", undefined);

    const completed = await agent.get(
      "/media?status=completed&sortBy=rating&sortOrder=desc",
    );
    const planned = await agent.get(
      "/media?status=planned&sortBy=rating&sortOrder=desc",
    );

    expect(titles(completed)).toEqual(["Five", "Three", "One"]);
    expect(completed.body).toMatchObject({ totalItems: 3 });
    expect(titles(planned)).toEqual(["Planned too", "None"]);
  });

  it("keeps the totals and the response shape", async () => {
    await addMixedItems();

    const plain = await agent.get("/media?perPage=3");
    const sorted = await agent.get(
      "/media?perPage=3&sortBy=rating&sortOrder=desc",
    );

    expect(Object.keys(sorted.body as object).sort()).toEqual(
      Object.keys(plain.body as object).sort(),
    );
    expect(sorted.body).toMatchObject({
      page: 1,
      perPage: 3,
      totalItems: 4,
      totalPages: 2,
    });
    expect(plain.body).toMatchObject({ totalItems: 4, totalPages: 2 });
  });

  it("returns an empty page past the last one", async () => {
    await addMixedItems();

    const res = await agent.get("/media?sortBy=rating&page=5");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 4 });
  });

  it("ignores unknown query parameters", async () => {
    await addMixedItems();

    const res = await agent.get("/media?sortBy=rating&foo=bar");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(["One", "Three", "Five", "None"]);
  });

  it.each([
    ["sortBy=title", "sortBy"],
    ["sortBy=Rating", "sortBy"],
    ["sortBy=", "sortBy"],
    ["sortBy=rating&sortBy=rating", "sortBy"],
    ["sortBy=rating&sortOrder=up", "sortOrder"],
    ["sortBy=rating&sortOrder=DESC", "sortOrder"],
    ["sortBy=rating&sortOrder=", "sortOrder"],
    ["sortBy=rating&sortOrder=asc&sortOrder=desc", "sortOrder"],
    ["sortOrder=desc", "sortOrder"],
  ])("rejects %s with an error under %s", async (query, field) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("message");
    expect(res.body).toHaveProperty(["errors", field]);
  });

  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media?sortBy=rating");

    expect(res.status).toBe(401);
  });

  it("lists only the user's own items", async () => {
    await addItem("Mine", 2);
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent
      .post("/media")
      .send({ title: "Theirs", type: "game", status: "completed", rating: 5 });

    const res = await agent.get("/media?sortBy=rating&sortOrder=desc");

    expect(titles(res)).toEqual(["Mine"]);
    expect(res.body).toMatchObject({ totalItems: 1 });
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});

describe("GET /media filtered by type", () => {
  type ItemInput = {
    title: string;
    type: string;
    status?: string;
    rating?: number;
  };

  async function addItem(item: ItemInput): Promise<void> {
    const res = await agent.post("/media").send(item);
    expect(res.status).toBe(201);
  }

  function titles(res: request.Response): string[] {
    return (res.body as { items: { title: string }[] }).items.map(
      (item) => item.title,
    );
  }

  // Created in this order, so "Hades" is the newest.
  async function addOneOfEachType(): Promise<void> {
    await addItem({ title: "Dune", type: "book" });
    await addItem({ title: "Alien", type: "movie" });
    await addItem({ title: "Dark", type: "series" });
    await addItem({ title: "Hades", type: "game" });
  }

  it.each([
    ["book", "Dune"],
    ["movie", "Alien"],
    ["series", "Dark"],
    ["game", "Hades"],
  ])("returns only items of type %s", async (type, title) => {
    await addOneOfEachType();

    const res = await agent.get(`/media?type=${type}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [{ title, type }],
      totalItems: 1,
      totalPages: 1,
    });
  });

  it("returns the full list, newest first, without type", async () => {
    await addOneOfEachType();

    const res = await agent.get("/media");

    expect(titles(res)).toEqual(["Hades", "Dark", "Alien", "Dune"]);
    expect(res.body).toMatchObject({ totalItems: 4 });
  });

  it("keeps the newest first order inside one type", async () => {
    await addItem({ title: "Dune", type: "book" });
    await addItem({ title: "Alien", type: "movie" });
    await addItem({ title: "Emma", type: "book" });

    const res = await agent.get("/media?type=book");

    expect(titles(res)).toEqual(["Emma", "Dune"]);
  });

  it("combines type and status with AND", async () => {
    await addItem({ title: "Dune", type: "book", status: "completed" });
    await addItem({ title: "Emma", type: "book", status: "planned" });
    await addItem({ title: "Hades", type: "game", status: "completed" });

    const res = await agent.get("/media?type=book&status=completed");

    expect(titles(res)).toEqual(["Dune"]);
    expect(res.body).toMatchObject({ totalItems: 1, totalPages: 1 });
  });

  it("sorts the whole filtered list by rating before paging", async () => {
    await addItem({
      title: "Two",
      type: "game",
      status: "completed",
      rating: 2,
    });
    await addItem({ title: "Unrated", type: "game" });
    await addItem({
      title: "Five",
      type: "game",
      status: "completed",
      rating: 5,
    });
    await addItem({
      title: "Book",
      type: "book",
      status: "completed",
      rating: 4,
    });

    const all = await agent.get(
      "/media?type=game&sortBy=rating&sortOrder=desc",
    );
    const first = await agent.get(
      "/media?type=game&sortBy=rating&sortOrder=desc&perPage=1",
    );

    expect(titles(all)).toEqual(["Five", "Two", "Unrated"]);
    expect(titles(first)).toEqual(["Five"]);
    expect(first.body).toMatchObject({ totalItems: 3, totalPages: 3 });
  });

  it("returns every matching item exactly once across pages", async () => {
    for (let i = 1; i <= 5; i++) {
      await addItem({ title: `Movie ${i}`, type: "movie" });
      await addItem({ title: `Book ${i}`, type: "book" });
      await addItem({ title: `Game ${i}`, type: "game" });
    }

    const pages = await Promise.all(
      [1, 2, 3].map((page) =>
        agent.get(`/media?type=movie&perPage=2&page=${page}`),
      ),
    );

    for (const page of pages) {
      expect(page.body).toMatchObject({ totalItems: 5, totalPages: 3 });
    }
    expect(pages.flatMap(titles)).toEqual([
      "Movie 5",
      "Movie 4",
      "Movie 3",
      "Movie 2",
      "Movie 1",
    ]);
  });

  it("returns an empty list when no item has the type", async () => {
    await addItem({ title: "Dune", type: "book" });

    const res = await agent.get("/media?type=series");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 0, totalPages: 0 });
  });

  it("returns an empty list when type and status match nothing together", async () => {
    await addItem({ title: "Dune", type: "book", status: "planned" });
    await addItem({ title: "Hades", type: "game", status: "in_progress" });

    const res = await agent.get("/media?type=book&status=in_progress");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 0, totalPages: 0 });
  });

  it("returns an empty page past the last one", async () => {
    await addOneOfEachType();

    const res = await agent.get("/media?type=movie&page=99");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 1, totalPages: 1 });
  });

  it("keeps the response shape", async () => {
    await addOneOfEachType();

    const plain = await agent.get("/media");
    const filtered = await agent.get("/media?type=book");

    expect(Object.keys(filtered.body as object).sort()).toEqual(
      Object.keys(plain.body as object).sort(),
    );
  });

  it("ignores unknown query parameters", async () => {
    await addOneOfEachType();

    const res = await agent.get("/media?type=book&foo=bar");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(["Dune"]);
  });

  it.each([
    "type=podcast",
    "type=Book",
    "type=BOOK",
    "type=",
    "type=book&type=game",
    "type=book&type=book",
  ])("rejects %s with an error under type", async (query) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("message");
    expect(res.body).toHaveProperty(["errors", "type"]);
  });

  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media?type=book");

    expect(res.status).toBe(401);
  });

  it("lists only the user's own items of the type", async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Theirs", type: "book" });

    await addItem({ title: "My game", type: "game" });

    const empty = await agent.get("/media?type=book");
    await addItem({ title: "Mine", type: "book" });
    const mine = await agent.get("/media?type=book");

    expect(empty.body).toMatchObject({ items: [], totalItems: 0 });
    expect(titles(mine)).toEqual(["Mine"]);
    expect(mine.body).toMatchObject({ totalItems: 1 });
  });
});
