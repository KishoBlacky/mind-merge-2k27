const { env, assertEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { ensureInitialAdmin } = require('./services/adminBootstrap');
const { recoverCertificateCampaigns } = require('./services/certificateDistributionService');
const { createApp } = require('./app');

async function main() {
  assertEnv();
  await connectDB();
  await ensureInitialAdmin();
  await recoverCertificateCampaigns().catch((err) => console.warn('[cert-queue] Recovery skipped:', err.message));
  const app = createApp();
  const server = app.listen(env.port, () => console.log(`Mind Merge 2K27 API listening on port ${env.port}`));

  const shutdown = () => {
    server.close(async () => {
      await disconnectDB().catch(() => {});
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('[startup] Failed to start server:', err.message);
  process.exit(1);
});
