import assert from "node:assert/strict";
import { test } from "node:test";
import { RateGate } from "../dist/src/rate-gate.js";

test("Provider queue runs one operation at a time", async () => {
  const gate = new RateGate(0);
  const signal = new AbortController().signal;
  const order = [];
  const first = gate.run(async () => {
    order.push("first started");
    await Promise.resolve();
    order.push("first finished");
  }, signal);
  const second = gate.run(async () => {
    order.push("second started");
  }, signal);

  await Promise.all([first, second]);
  assert.deepEqual(order, ["first started", "first finished", "second started"]);
});

test("Provider queue stops issuing new calls during a rate-limit cooldown", async () => {
  const gate = new RateGate(0);
  const signal = new AbortController().signal;
  const error = Object.assign(new Error("Rate limited"), { status: 429 });

  await assert.rejects(gate.run(async () => { throw error; }, signal), error);
  await assert.rejects(gate.run(async () => assert.fail("Provider was called during cooldown"), signal),
    /Provider cooling down/);
});
