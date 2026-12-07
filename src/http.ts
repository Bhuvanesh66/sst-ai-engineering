import { randomUUID } from "node:crypto";
import express from "express";
import type { ErrorRequestHandler, Express } from "express";
import { z } from "zod";
import { upstreamStatus } from "./rate-gate.js";

export type Log = (entry: Record<string, unknown>) => void;

export interface RequestContext {
  signal: AbortSignal;
  trace: Log;
}

export const textField = (max: number) => z.string().trim().min(1).max(max);
export const promptBody = z.object({ prompt: textField(4_000) });

const jsonError: ErrorRequestHandler = (error, _req, res, next) => {
  if (error.type === "entity.parse.failed" || error.type === "entity.too.large") {
    res.status(400).json({ error: "Send a valid JSON body up to 32 KiB." });
    return;
  }
  next(error);
};

export function createHttpApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));
  app.use(jsonError);
  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  return app;
}

export function addEndpoint<Input>(
  app: Express,
  path: string,
  schema: z.ZodType<Input>,
  run: (input: Input, context: RequestContext) => Promise<string>,
  log: Log,
) {
  app.post(path, async (req, res) => {
    const input = schema.safeParse(req.body);
    if (!input.success) {
      res.status(400).json({
        error: "Invalid request.",
        issues: input.error.issues.map(({ path, message }) => ({
          field: path.join(".") || "body",
          message,
        })),
      });
      return;
    }

    const requestId = randomUUID();
    const disconnect = new AbortController();
    res.once("close", () => disconnect.abort());
    res.setHeader("X-Request-Id", requestId);
    const trace: Log = (entry) => log({ requestId, endpoint: path, ...entry });
    const signal = AbortSignal.any([disconnect.signal, AbortSignal.timeout(120_000)]);

    try {
      const response = (await run(input.data, { trace, signal })).trim();
      if (!response) throw new Error("Empty model response");
      res.json({ response });
    } catch (error) {
      trace({ event: "upstream_failure", upstreamStatus: upstreamStatus(error) });
      if (!res.destroyed) {
        res.status(502).json({ error: "The AI service could not complete this request. Try again later." });
      }
    }
  });
}
