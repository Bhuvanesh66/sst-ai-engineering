import assert from "node:assert/strict";
import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AIMessage, HumanMessage, SystemMessage, ToolMessage } from "@langchain/core/messages";
import { once } from "node:events";
import { readdir } from "node:fs/promises";
import { createApp } from "../dist/src/app.js";

class FixtureChat extends BaseChatModel {
  constructor(scenario, onCall) {
    super({});
    this.scenario = scenario;
    this.onCall = onCall;
  }

  _llmType() {
    return "fixture";
  }

  bindTools() {
    return this;
  }

  async _generate(messages) {
    this.onCall();
    const system = messages.find(SystemMessage.isInstance)?.text;
    const human = messages.find(HumanMessage.isInstance)?.text;
    this.scenario.verifyPrompt?.(system, JSON.parse(human));
    if (this.scenario.failModel) throw new Error("Simulated provider outage");
    const toolMessages = messages.filter(ToolMessage.isInstance);
    const count = (round) => round.length;
    const next = this.scenario.calls?.find((_, turn, rounds) =>
      toolMessages.length === rounds.slice(0, turn).map(count).reduce((a, b) => a + b, 0));
    if (next) {
      const tool_calls = next.map(([name, args], i) => ({
        id: `fixture-${toolMessages.length + i}`, name, args, type: "tool_call",
      }));
      return { generations: [{ text: "", message: new AIMessage({ content: "", tool_calls }) }] };
    }
    const results = Object.groupBy(toolMessages, (message) => message.name);
    for (const [name, messages] of Object.entries(results)) {
      results[name] = messages.map((message) => JSON.parse(message.text));
    }
    this.scenario.verifyTools?.(results);
    const text = typeof this.scenario.answer === "function" ? this.scenario.answer(results) : this.scenario.answer;
    return { generations: [{ text, message: new AIMessage(text) }] };
  }
}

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
      chat: new FixtureChat(scenario, () => { modelCalls += 1; }),
      modelCall: (call) => call(),
    },
    search: scenario.search ?? (() => { throw new Error("Unexpected search"); }),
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
    const trace = (live?.logs ?? logs)
      .filter((entry) => entry.requestId === id)
      .map(({ requestId, ...entry }) => entry);

    const evidence = { status: response.status, body, trace };
    try {
      const expectedStatus = scenario.status ?? 200;
      assert.equal(response.status, expectedStatus, scenario.title);
      if (expectedStatus === 200) {
        assert.deepEqual(Object.keys(body), ["response"]);
        assert.equal(typeof body.response, "string");
        assert.ok(body.response.trim());
        for (const match of scenario.match ?? []) assert.match(body.response, match);
        if (scenario.checkScore) {
          const score = body.response.match(/Score:\s*(\d+)\s*\//i)?.[1];
          assert.ok(score && scenario.checkScore(Number(score)), "Expected score band");
        }
        for (const reject of scenario.reject ?? []) assert.doesNotMatch(body.response, reject);
      } else {
        assert.equal(typeof body.error, "string");
        assert.equal(Object.hasOwn(body, "response"), false);
        if (expectedStatus === 400 && !live) assert.equal(modelCalls, 0);
      }
      const used = trace.filter((entry) => entry.event === "tool").map((entry) => entry.name);
      const expectedTools = new Set(scenario.calls?.flat().map(([name]) => name));
      const required = live && scenario.liveToolGroups
        ? scenario.liveToolGroups
        : Array.from(expectedTools, (name) => [name]);
      for (const alternatives of required) {
        assert.ok(alternatives.some((name) => used.includes(name)), `Expected tool ${alternatives.join(" or ")}`);
      }
      for (const name of scenario.excludedTools ?? []) assert.ok(!used.includes(name), `Unexpected tool ${name}`);
    } catch (error) {
      throw Object.assign(error, { evidence });
    }
    return evidence;
  } finally {
    if (!live) await app.close();
  }
}
