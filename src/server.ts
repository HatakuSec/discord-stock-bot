import pino from 'pino';
import startBot from './bot.js';
import startHealthServer from './health.js';

const logger = pino({ level: process.env.LOG_LEVEL ?? 'info' });

let botHandle: any = null;

async function start() {
  // no persistent cache by default (in-memory cache only)

  const isReady = () => !!(botHandle && botHandle.client && botHandle.client.user);

  const health = startHealthServer(Number(process.env.PORT ?? 3000), isReady);

  botHandle = await startBot();

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  logger.info('server started');
}

async function shutdown() {
  try {
    logger.info('shutting down');
    if (botHandle && botHandle.stop) await botHandle.stop();
    process.exit(0);
  } catch (e) {
    logger.error({ err: e }, 'shutdown error');
    process.exit(1);
  }
}

start().catch((err) => {
  logger.error({ err }, 'failed to start server');
  process.exit(1);
});
