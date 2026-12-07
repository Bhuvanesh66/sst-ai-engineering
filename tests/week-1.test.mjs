import { test } from "node:test";
import { loadGroups, runCase } from "./suite.mjs";

for (const group of await loadGroups()) {
  for (const scenario of group.cases) {
    test(`${group.title} · ${scenario.title}`, () => runCase(group, scenario));
  }
}
