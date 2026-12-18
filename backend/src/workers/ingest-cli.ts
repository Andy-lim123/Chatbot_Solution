import "dotenv/config";
import { loadConfig } from "../config.js";
import { createDatabase } from "../db/database.js";
import { advance } from "../knowledge/indexer.js";
const c = loadConfig(),
  db = createDatabase(c);
try {
  while (true) {
    const [job] = (
      await db.query<{ id: string }>(
        "select id from ingestion_jobs where status='queued' or (status='running' and lease_expires_at<now()) order by updated_at limit 1",
      )
    ).rows;
    if (!job) break;
    await advance(db, c, job.id);
  }
} finally {
  await db.close();
}
