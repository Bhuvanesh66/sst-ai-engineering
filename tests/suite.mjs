import assert from "node:assert/strict";
import { once } from "node:events";
import { readdir } from "node:fs/promises";
import { createApp } from "../dist/src/app.js";

export async function loadGroups() {
  const directory = new URL("./scenarios/", import.meta.url);
  const names = (await readdir(directory)).filter((file) => file.endsWith(".mjs")).sort();
  return Promise.all(names.map(async (name) => (await import(new URL(name, directory))).default));
}

export async function startApp(dependencies) {
  const server = createApp(dependencies).listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    }),
  };
}

export async function runCase(group, scenario, live) {
  let modelCalls = 0;
  const logs = [];
  const app = live?.app ?? await startApp({
    models: {
      text: {
        async generate(system, data) {
          modelCalls += 1;
          scenario.verifyPrompt?.(system, JSON.parse(data));
          if (scenario.failModel) throw new Error("Simulated provider outage");
          return scenario.answer;
        },
      },
      modelCall: (call) => call(),
    },
    log: (entry) => logs.push(entry),
  });

  try {
    const response = await fetch(app.url + group.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: scenario.raw ?? JSON.stringify(scenario.input),
      signal: AbortSignal.timeout(130_000),
    });
    const body = await response.json();
    const id = response.headers.get("x-request-id");
    const trace = (live?.logs ?? logs).filter((entry) => entry.requestId === id);

    const expectedStatus = scenario.status ?? 200;
    assert.equal(response.status, expectedStatus, scenario.title);
    if (expectedStatus === 200) {
      assert.deepEqual(Object.keys(body), ["response"]);
      assert.equal(typeof body.response, "string");
      assert.ok(body.response.trim());
      for (const match of scenario.match ?? []) assert.match(body.response, match);
      for (const reject of scenario.reject ?? []) assert.doesNotMatch(body.response, reject);
    } else {
      assert.equal(typeof body.error, "string");
      assert.equal(Object.hasOwn(body, "response"), false);
      if (expectedStatus === 400 && !live) assert.equal(modelCalls, 0);
    }
    return { status: response.status, body, trace };
  } finally {
    if (!live) await app.close();
  }
}
