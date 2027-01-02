import http from "node:http";
import { loadConfig } from "./config.mjs";
import { createLogger } from "./logger.mjs";
import { createFirestoreStore } from "./store.mjs";
import { createGmailSyncService } from "./syncService.mjs";
import { createAlertProcessor } from "./alerts/pipeline.mjs";
import { createReviewService } from "./reviewService.mjs";
import { createRequestHandler } from "./handler.mjs";

async function main() {
  const config = loadConfig(process.env);
  const logger = createLogger();
  const store = await createFirestoreStore({ projectId: config.projectId });

  const { getAuth } = await import("firebase-admin/auth");
  const verifyIdToken = token => getAuth().verifyIdToken(token, true);

  const onMessage = createAlertProcessor({ store });
  const service = createGmailSyncService({ config, store, logger, onMessage });
  const reviewService = createReviewService({ store, logger });
  const handler = createRequestHandler({ config, service, reviewService, verifyIdToken, logger });
  const server = http.createServer(handler);

  let schedulerTimer = null;
  if (config.internalScheduler) {
    schedulerTimer = setInterval(() => {
      service.runScheduledSyncs().catch(() => {
        logger.warn({ event: "scheduler_tick_failed", status: "error", code: "scheduler_error" });
      });
    }, 60_000);
    schedulerTimer.unref?.();
  }

  server.listen(config.port, () => {
    logger.info({ event: "server_started", status: "ok" });
  });

  function shutdown() {
    if (schedulerTimer) clearInterval(schedulerTimer);
    server.close(() => process.exit(0));
  }
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch(() => {
  console.error(JSON.stringify({ ts: new Date().toISOString(), level: "error", event: "server_boot_failed", code: "config_or_init_error" }));
  process.exitCode = 1;
});
