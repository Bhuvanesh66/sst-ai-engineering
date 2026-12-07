import { registerSupport } from "../assignments/week-1/01-customer-support/index.js";
import { createHttpApp } from "./http.js";
import type { Log } from "./http.js";
import { createModels } from "./models.js";
import type { ModelServices } from "./models.js";

export interface Dependencies {
  models?: ModelServices;
  log?: Log;
}

export function createApp({ models = createModels(), log = (entry) => console.log(JSON.stringify(entry)) }: Dependencies = {}) {
  const app = createHttpApp();
  registerSupport(app, models.text, log);
  return app;
}
