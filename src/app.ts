import { registerSupport } from "../assignments/week-1/01-customer-support/index.js";
import { registerInterview } from "../assignments/week-1/02-interview-evaluator/index.js";
import { registerCareer } from "../assignments/week-1/03-career-research/index.js";
import { registerHelpdesk } from "../assignments/week-1/04-university-helpdesk/index.js";
import { registerExpenses } from "../assignments/week-1/05-expense-assistant/index.js";
import { registerShopping } from "../assignments/week-1/06-shopping-advisor/index.js";
import { createHttpApp } from "./http.js";
import type { Log } from "./http.js";
import { createModels } from "./models.js";
import type { ModelServices } from "./models.js";

import { createSearch } from "./search.js";
import type { Search } from "./search.js";

export interface Dependencies {
  models?: ModelServices;
  search?: Search;
  log?: Log;
}

export function createApp({ models = createModels(), search = createSearch(), log = (entry) => console.log(JSON.stringify(entry)) }: Dependencies = {}) {
  const app = createHttpApp();
  registerSupport(app, models.text, log);
  registerInterview(app, models, log);
  registerCareer(app, models, search, log);
  registerHelpdesk(app, models, log);
  registerExpenses(app, models, log);
  registerShopping(app, models, search, log);
  return app;
}
