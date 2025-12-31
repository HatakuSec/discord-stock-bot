import http from 'http';

import pino from 'pino';

const logger = pino({ level: process.env.LOG_LEVEL ?? 'info' });

export function startHealthServer(port = Number(process.env.PORT ?? 3000), isReady = () => true) {
  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('OK');
      return;
    }

    if (req.method === 'GET' && req.url === '/readyz') {
      if (isReady()) {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('READY');
      } else {
        res.writeHead(503, { 'Content-Type': 'text/plain' });
        res.end('NOT READY');
      }
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  });

  server.listen(port, () => logger.info({ port }, 'health server listening'));

  return {
    server,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

export default startHealthServer;
