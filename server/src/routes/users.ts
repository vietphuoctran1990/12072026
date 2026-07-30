import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { users } from '../db/schema.js';

function toPublic(u: typeof users.$inferSelect) {
  return { id: u.id, username: u.username, displayName: u.displayName, role: u.role, active: u.active };
}

export async function userRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [app.requireOwner] }, async () => {
    return app.db.select().from(users).all().map(toPublic);
  });

  app.post('/', { preHandler: [app.requireOwner] }, async (req, reply) => {
    const { username, password, displayName, role } = (req.body ?? {}) as {
      username?: string;
      password?: string;
      displayName?: string;
      role?: string;
    };
    if (!username || !password || !displayName) {
      return reply.code(400).send({ error: 'Thiếu thông tin: cần tên đăng nhập, mật khẩu và tên hiển thị' });
    }
    if (password.length < 6) {
      return reply.code(400).send({ error: 'Mật khẩu phải có ít nhất 6 ký tự' });
    }
    const userRole = role === 'OWNER' ? 'OWNER' : 'CASHIER';
    const existing = app.db.select().from(users).where(eq(users.username, username)).get();
    if (existing) {
      return reply.code(409).send({ error: 'Tên đăng nhập đã tồn tại' });
    }
    const [created] = app.db
      .insert(users)
      .values({ username, passwordHash: bcrypt.hashSync(password, 10), displayName, role: userRole })
      .returning()
      .all();
    app.notifyChanged('users');
    return reply.code(201).send(toPublic(created));
  });

  app.patch('/:id', { preHandler: [app.requireOwner] }, async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const { displayName, password, active, role } = (req.body ?? {}) as {
      displayName?: string;
      password?: string;
      active?: boolean;
      role?: string;
    };
    const user = app.db.select().from(users).where(eq(users.id, id)).get();
    if (!user) return reply.code(404).send({ error: 'Không tìm thấy nhân viên' });
    if (id === req.user.id && active === false) {
      return reply.code(400).send({ error: 'Không thể khóa tài khoản của chính mình' });
    }
    const patch: Partial<typeof users.$inferInsert> = {};
    if (displayName !== undefined) patch.displayName = displayName;
    if (password !== undefined) {
      if (password.length < 6) return reply.code(400).send({ error: 'Mật khẩu phải có ít nhất 6 ký tự' });
      patch.passwordHash = bcrypt.hashSync(password, 10);
    }
    if (active !== undefined) patch.active = active;
    if (role === 'OWNER' || role === 'CASHIER') patch.role = role;
    const [updated] = app.db.update(users).set(patch).where(eq(users.id, id)).returning().all();
    app.notifyChanged('users');
    return toPublic(updated);
  });
}
