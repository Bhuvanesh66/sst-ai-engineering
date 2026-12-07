import { setTimeout } from "node:timers/promises";

export function upstreamStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return;
  const fields = error as { status?: unknown; statusCode?: unknown; response?: { status?: unknown } };
  const status = fields.status ?? fields.statusCode ?? fields.response?.status;
  return typeof status === "number" ? status : undefined;
}

export class RateGate {
  private tail: Promise<void> = Promise.resolve();
  private pending = 0;
  private nextStart = 0;
  private coolingUntil = 0;

  constructor(private readonly spacingMs: number, private readonly cooldownMs = 60_000) {}

  async run<T>(call: () => Promise<T>, signal: AbortSignal): Promise<T> {
    if (this.pending >= 12) throw new Error("Provider queue is busy");
    signal.throwIfAborted();

    this.pending += 1;
    const work = this.tail.then(async () => {
      signal.throwIfAborted();
      if (Date.now() < this.coolingUntil) throw new Error("Provider cooling down");
      const delay = this.nextStart - Date.now();
      if (delay > 0) await setTimeout(delay, undefined, { signal });
      this.nextStart = Date.now() + this.spacingMs;

      try {
        return await call();
      } catch (error) {
        if (upstreamStatus(error) === 429) this.coolingUntil = Date.now() + this.cooldownMs;
        throw error;
      }
    });

    this.tail = work.then(() => undefined, () => undefined);
    try {
      return await work;
    } finally {
      this.pending -= 1;
    }
  }
}
