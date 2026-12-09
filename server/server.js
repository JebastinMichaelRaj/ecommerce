const env = require('./config/env');
env.validate();
const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./config/db');
const logger = require('./utils/logger');

(async () => {
  await connectDB();
  // Make sure indexes (including the text index) exist before taking traffic.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  const server = app.listen(env.port, () => logger.info(`API listening on :${env.port} (${env.nodeEnv})`));

  const shutdown = (sig) => {
    logger.info(`${sig} received, shutting down`);
    server.close(() => mongoose.connection.close(false).then(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10000).unref();
  };
  ['SIGINT', 'SIGTERM'].forEach((s) => process.on(s, () => shutdown(s)));
})().catch((err) => {
  logger.error(err.stack || err);
  process.exit(1);
});

process.on('unhandledRejection', (r) => logger.error(`Unhandled rejection: ${r && r.stack ? r.stack : r}`));
