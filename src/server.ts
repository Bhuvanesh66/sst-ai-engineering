import { config } from "dotenv";
import { createApp } from "./app.js";

config({ quiet: true });

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("PORT must be an integer from 1 to 65535");
}

const server = createApp().listen(port, "127.0.0.1", () => {
  console.log(`Week 1 API listening on http://127.0.0.1:${port}`);
});
server.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
