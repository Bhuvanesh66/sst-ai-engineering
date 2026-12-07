import assert from "node:assert/strict";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { chromium } from "playwright";
import { loadGroups, runCase, startApp } from "./suite.mjs";

const args = process.argv.slice(2);
const isLive = args.includes("--live");
const resume = args.includes("--resume");
const only = args.find((arg) => arg.startsWith("--only="))?.slice("--only=".length).split(",");
const selectedCases = args.find((arg) => arg.startsWith("--cases="))?.slice("--cases=".length)
  .split(",").map(Number);
const mode = isLive ? "Live API" : "Offline fixtures";
const directory = new URL(isLive ? "../assignments/week-1/evidence/live/" : "../assignments/week-1/evidence/offline/", import.meta.url);
const groups = (await loadGroups()).filter((group) => !only || only.includes(group.slug));
assert.ok(groups.length, "Select at least one assignment");

if (isLive) {
  config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });
  assert.ok(process.env.GEMINI_API_KEY?.trim(), "Set GEMINI_API_KEY in .env");
  if (groups.some((group) => ["03-career", "06-shopping"].includes(group.slug))) {
    assert.ok(process.env.TAVILY_API_KEY?.trim(), "Set TAVILY_API_KEY in .env for search scenarios");
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

function render(group, results) {
  const cards = results.map(({ title, request, status, body, trace, failed }) => {
    const tools = trace.filter((entry) => entry.event === "tool")
      .map(({ name, outcome }) => `${name} Â· ${outcome}`).join("\n");
    return `<article>
      <div class="case-heading"><h2>${escapeHtml(title)}</h2>
        <span class="${failed ? "failed" : "passed"}">${status ? `HTTP ${status}` : "Error"} Â· ${failed ? "Fail" : "Pass"}</span></div>
      <h3>Request</h3><pre>${escapeHtml(request)}</pre>
      <h3>Response</h3><pre>${escapeHtml(JSON.stringify(body, null, 2))}</pre>
      ${tools ? `<h3>Tools executed</h3><pre class="tools">${escapeHtml(tools)}</pre>` : ""}
    </article>`;
  }).join("");

  return `<!doctype html><html lang="en"><meta charset="utf-8">
  <title>${escapeHtml(group.title)} Â· Week 1 evidence</title>
  <style>
    * { box-sizing: border-box }
    body { margin: 0; padding: 40px 50px; background: #eef2f5; color: #182433; font: 15px "Segoe UI", sans-serif }
    header { padding: 26px 30px; margin-bottom: 22px; background: #12223a; color: #fff; border-radius: 10px }
    h1 { font-size: 35px; margin: 0 0 11px }
    header p { margin: 0; color: #cbd9e7; font-size: 15px }
    main { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start }
    article { background: #fff; border: 1px solid #d6dfe8; border-radius: 9px; padding: 17px }
    .case-heading { display: flex; justify-content: space-between; gap: 12px; align-items: baseline }
    h2 { margin: 0; font-size: 17px }
    h3 { color: #40566d; margin: 14px 0 5px; font-size: 13px }
    span { font: 600 12px "Segoe UI", sans-serif; white-space: nowrap }
    .passed { color: #076653 }
    .failed { color: #ae2a1d }
    pre { margin: 0; padding: 10px; background: #f3f6f8; border-radius: 5px; white-space: pre-wrap;
      overflow-wrap: anywhere; font: 12px/1.5 Consolas, monospace }
    .tools { color: #0b5952; background: #eaf5f2 }
    @media (max-width: 800px) { body { padding: 20px } main { grid-template-columns: 1fr } }
  </style>
  <header><h1>${escapeHtml(group.title)}</h1>
      <p>POST ${escapeHtml(group.path)} Â· ${mode} Â· ${results.filter((entry) => !entry.failed).length}/${results.length} cases passed</p></header>
  <main>${cards}</main></html>`;
}

await mkdir(directory, { recursive: true });
const logs = [];
const live = isLive ? { app: await startApp({ log: (entry) => logs.push(entry) }), logs } : undefined;
const browser = await chromium.launch({ channel: "chromium" }).catch(async (error) => {
  await live?.app.close();
  throw error;
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  let failures = 0;
  for (const group of groups) {
    const jsonPath = new URL(group.slug + ".json", directory);
    const previous = resume ? await readFile(jsonPath, "utf8").then(JSON.parse, (error) => {
      if (error.code === "ENOENT") return [];
      throw error;
    }) : [];
    const saved = new Map(previous.map((result) => [result.title, result]));
    const results = [];
    for (const [index, scenario] of group.cases.entries()) {
      if (isLive && scenario.offlineOnly) continue;
      const lastRun = saved.get(scenario.title);
      const selected = !selectedCases || selectedCases.includes(index + 1);
      if (!selected || (!selectedCases && lastRun && !lastRun.failed)) {
        if (lastRun) {
          results.push(lastRun);
          if (lastRun.failed) failures += 1;
        }
        continue;
      }

      const record = { title: scenario.title, request: scenario.raw ?? JSON.stringify(scenario.input, null, 2) };
      try {
        results.push({ ...record, ...await runCase(group, scenario, live) });
        console.log(`PASS ${group.slug} Â· ${scenario.title}`);
      } catch (error) {
        failures += 1;
        const evidence = error.evidence ?? { body: { error: "The request could not be completed." }, trace: [] };
        results.push({ ...record, ...evidence, failed: true });
        console.error(`FAIL ${group.slug} Â· ${scenario.title} Â· ${error.message.split("\n")[0]}`);
      }
    }

    assert.ok(results.length, `Select at least one case for ${group.slug}`);
    await writeFile(jsonPath, JSON.stringify(results, null, 2) + "\n");
    const trace = results.flatMap(({ title, trace }) => trace.map(({ requestId, ...entry }) =>
      JSON.stringify({ case: title, ...entry })));
    const tracePath = new URL(group.slug + ".jsonl", directory);
    if (trace.length) {
      await writeFile(tracePath, trace.join("\n") + "\n");
    } else {
      await rm(tracePath, { force: true });
    }
    await page.setContent(render(group, results));
    assert.equal(await page.locator("article").count(), results.length);
    await page.screenshot({ path: fileURLToPath(new URL(group.slug + ".png", directory)), fullPage: true });
  }
  if (failures) process.exitCode = 1;
} finally {
  await browser.close();
  await live?.app.close();
}
