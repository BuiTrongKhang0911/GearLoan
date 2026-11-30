import { createApp, logger } from "./app.js";
import { env } from "./config/env.js";
import { db } from "./models/index.js";
const { app, store } = createApp();
try {
  await db.authenticate();
  await store.onReady();
  const server = app.listen(env.PORT, env.APP_HOST, () =>
    logger.info("GearLoan ready", { port: env.PORT }),
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () =>
      server.close(async () => {
        await Promise.allSettled([store.close(), db.close()]);
        process.exitCode = 0;
      }),
    );
} catch (error) {
  logger.error("Startup failed", {
    type: error.name,
    driverCode: error.original?.code,
  });
  await Promise.allSettled([store.close(), db.close()]);
  process.exitCode = 1;
}
