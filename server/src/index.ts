import { buildApp } from './app.js';

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '0.0.0.0';

const app = await buildApp({ logger: true });

try {
  await app.listen({ port: PORT, host: HOST });
  console.log(`✅ Server đang chạy tại http://localhost:${PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
