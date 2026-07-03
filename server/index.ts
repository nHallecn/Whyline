import "dotenv/config";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { sampleUpdate } from "./demo-data.js";
import { MemoryService } from "./memory-service.js";

const app = express();
const service = new MemoryService();
const port = Number(process.env.WHYLINE_PORT || 8787);

app.use(cors());
app.use(express.json({ limit: "2mb" }));

const rememberSchema = z.object({
  title: z.string().trim().min(2).max(120),
  content: z.string().trim().min(10).max(12_000),
  source: z.string().trim().max(120).optional(),
  kind: z
    .enum(["decision", "evidence", "assumption", "commitment", "outcome", "source"])
    .optional(),
  durable: z.boolean().optional(),
});

const recallSchema = z.object({
  query: z.string().trim().min(3).max(500),
});

const improveSchema = z.object({
  recallId: z.string().optional(),
  helpful: z.boolean(),
  note: z.string().trim().max(500).optional(),
});

const forgetSchema = z.object({
  nodeId: z.string().min(1),
});

app.get("/api/health", (_request, response) => {
  const snapshot = service.snapshot();
  response.json({
    ok: true,
    mode: snapshot.mode,
    ready: snapshot.ready,
    sdk: "@cognee/cognee-ts",
  });
});

app.get("/api/workspace", (_request, response) => {
  response.json(service.snapshot());
});

app.get("/api/sample-update", (_request, response) => {
  response.json(sampleUpdate);
});

app.post("/api/seed", async (_request, response, next) => {
  try {
    response.json(await service.seed());
  } catch (error) {
    next(error);
  }
});

app.post("/api/recall", async (request, response, next) => {
  try {
    const body = recallSchema.parse(request.body);
    response.json(await service.recall(body.query));
  } catch (error) {
    next(error);
  }
});

app.post("/api/remember", async (request, response, next) => {
  try {
    response.json(await service.remember(rememberSchema.parse(request.body)));
  } catch (error) {
    next(error);
  }
});

app.post("/api/improve", async (request, response, next) => {
  try {
    response.json(await service.improve(improveSchema.parse(request.body)));
  } catch (error) {
    next(error);
  }
});

app.post("/api/forget", async (request, response, next) => {
  try {
    response.json(await service.forget(forgetSchema.parse(request.body)));
  } catch (error) {
    next(error);
  }
});

app.post("/api/reset", async (_request, response, next) => {
  try {
    response.json(await service.reset());
  } catch (error) {
    next(error);
  }
});

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const webDist = path.resolve(currentDir, "../../dist");

if (existsSync(path.join(webDist, "index.html"))) {
  app.use(express.static(webDist));
  app.use((_request, response) => {
    response.sendFile(path.join(webDist, "index.html"));
  });
}

app.use(
  (
    error: unknown,
    _request: Request,
    response: Response,
    _next: NextFunction,
  ) => {
    const message =
      error instanceof Error ? error.message : "Unexpected server error.";
    console.error(error);
    response.status(error instanceof z.ZodError ? 400 : 500).json({
      error: message,
      detail:
        error instanceof z.ZodError
          ? error.issues.map((issue) => issue.message).join(", ")
          : undefined,
    });
  },
);

app.listen(port, "127.0.0.1", () => {
  const { mode } = service.snapshot();
  console.log(`Whyline API ready at http://127.0.0.1:${port} (${mode} memory)`);
});
