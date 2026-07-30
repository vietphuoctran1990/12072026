import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { users } from '../db/schema.js';

export async function authRoutes(app: FastifyInstance) {
  app.post('/login', async (req, reply) => {
    const { username, password } = (req.body ?? {}) as { username?: string; password?: string };
    if (!username || !password) {
      return reply.code(400).send({ error: 'Thiếu tên đăng nhập hoặc mật khẩu' });
    }
    const user = app.db.select().from(users).where(eq(users.username, username)).get();
    if (!user || !user.active || !bcrypt.compareSync(password, user.passwordHash)) {
      return reply.code(401).send({ error: 'Tên đăng nhập hoặc mật khẩu không đúng' });
    }
    const payload = {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
    };
    const token = app.jwt.sign(payload, { expiresIn: '12h' });
    return {
      token,
      user: { id: user.id, username: user.username, displayName: user.displayName, role: user.role, active: user.active },
    };
  });

  app.get('/me', { preHandler: [app.authenticate] }, async (req) => {
    return { user: req.user };
  });
}
