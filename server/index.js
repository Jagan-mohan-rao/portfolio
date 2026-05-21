import "dotenv/config";
import { createApp } from "./app.js";
import { ensureDatabase } from "./db.js";

await ensureDatabase();

const port = process.env.PORT || 4000;
const app = createApp();

app.listen(port, () => {
  console.log(`Jagan Rao Portfolio API running on http://localhost:${port}`);
});
