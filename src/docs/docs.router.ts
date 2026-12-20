import path from "node:path";
import { fileURLToPath } from "node:url";
import { Router } from "express";

// Files are sent by a name relative to `root`: `send` then checks only that
// name for dotfiles, so a hidden folder in the project path does not 404.
const PAGE_DIR = fileURLToPath(new URL(".", import.meta.url));
const OPENAPI_DIR = fileURLToPath(new URL("../../docs/", import.meta.url));
const SWAGGER_UI_DIR = path.dirname(
  fileURLToPath(import.meta.resolve("swagger-ui-dist/package.json")),
);

// Only the files the page loads; the package's own demo page is not served.
const SWAGGER_UI_ASSETS = [
  "swagger-ui.css",
  "swagger-ui-bundle.js",
  "favicon-32x32.png",
  "favicon-16x16.png",
];

export const docsRouter = Router();

docsRouter.get("/", (_req, res) => {
  res.sendFile("swagger-ui.html", { root: PAGE_DIR });
});

docsRouter.get("/openapi.yaml", (_req, res) => {
  res.sendFile("openapi.yaml", { root: OPENAPI_DIR });
});

for (const asset of SWAGGER_UI_ASSETS) {
  docsRouter.get(`/${asset}`, (_req, res) => {
    res.sendFile(asset, { root: SWAGGER_UI_DIR });
  });
}
