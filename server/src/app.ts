import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import fastifyStatic from '@fastify/static';
import { Server as SocketServer } from 'socket.io';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb } from './db/index.js';
import { seedIfEmpty } from './db/seed.js';
import { authRoutes } from './routes/auth.js';
import { userRoutes } from './routes/users.js';
import { categoryRoutes } from './routes/categories.js';
import { menuItemRoutes } from './routes/menuItems.js';
import { tableRoutes } from './routes/tables.js';
import { orderRoutes } from './routes/orders.js';
import { reportRoutes } from './routes/reports.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface BuildAppOptions {
  dbPath?: string;
  logger?: boolean;
}

export async function buildApp(opts: BuildAppOptions = {}) {
  const app = Fastify({ logger: opts.logger ?? false });

  const dbPath = opts.dbPath ?? process.env.DB_PATH ?? path.join(__dirname, '../../data/restaurant.db');
  const { db, sqlite } = createDb(dbPath);
  seedIfEmpty(db);
  app.decorate('db', db);

  await app.register(cors, { origin: true });
  await app.register(jwt, {
    secret: process.env.JWT_SECRET ?? 'dev-secret-change-me-in-production',
  });

  const io = new SocketServer(app.server, {
    cors: { origin: '*' },
  });
  app.decorate('io', io);
  app.decorate('notifyChanged', (entity: string) => {
    io.emit('data.changed', { entity });
  });

  app.decorate('authenticate', async (req: any, reply: any) => {
    try {
      await req.jwtVerify();
    } catch {
      reply.code(401).send({ error: 'Chưa đăng nhập hoặc phiên đã hết hạn' });
    }
  });

  app.decorate('requireOwner', async (req: any, reply: any) => {
    try {
      await req.jwtVerify();
    } catch {
      reply.code(401).send({ error: 'Chưa đăng nhập hoặc phiên đã hết hạn' });
      return;
    }
    if (req.user.role !== 'OWNER') {
      reply.code(403).send({ error: 'Chỉ chủ nhà hàng mới được phép thực hiện thao tác này' });
    }
  });

  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(userRoutes, { prefix: '/api/users' });
  await app.register(categoryRoutes, { prefix: '/api/categories' });
  await app.register(menuItemRoutes, { prefix: '/api/menu-items' });
  await app.register(tableRoutes, { prefix: '/api/tables' });
  await app.register(orderRoutes, { prefix: '/api/orders' });
  await app.register(reportRoutes, { prefix: '/api/reports' });

  // Phục vụ luôn bản build của web app (nếu có) để triển khai một tiến trình duy nhất
  const webDist = path.join(__dirname, '../../web/dist');
  if (fs.existsSync(webDist)) {
    await app.register(fastifyStatic, { root: webDist });
    app.setNotFoundHandler((req, reply) => {
      if (req.raw.url?.startsWith('/api')) {
        reply.code(404).send({ error: 'Không tìm thấy' });
      } else {
        reply.sendFile('index.html');
      }
    });
  }

  app.addHook('onClose', async () => {
    io.close();
    sqlite.close();
  });

  return app;
}
