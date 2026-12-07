import { createHttpApp } from "./http.js";
import type { Log } from "./http.js";
import { createModels } from "./models.js";
import type { ModelServices } from "./models.js";

export interface Dependencies {
  models?: ModelServices;
  log?: Log;
}

export function createApp(dependencies: Dependencies = {}) {
  const app = createHttpApp();
  return app;
}
