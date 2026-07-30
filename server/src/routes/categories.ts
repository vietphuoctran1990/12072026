import type { FastifyInstance } from 'fastify';
import { asc, eq } from 'drizzle-orm';
import { categories, menuItems } from '../db/schema.js';

export async function categoryRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [app.authenticate] }, async () => {
    return app.db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)).all();
  });

  app.post('/', { preHandler: [app.requireOwner] }, async (req, reply) => {
    const { name, sortOrder } = (req.body ?? {}) as { name?: string; sortOrder?: number };
    if (!name?.trim()) return reply.code(400).send({ error: 'Tên danh mục không được để trống' });
    const [created] = app.db
      .insert(categories)
      .values({ name: name.trim(), sortOrder: sortOrder ?? 0 })
      .returning()
      .all();
    app.notifyChanged('categories');
    return reply.code(201).send(created);
  });

  app.patch('/:id', { preHandler: [app.requireOwner] }, async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const { name, sortOrder } = (req.body ?? {}) as { name?: string; sortOrder?: number };
    const existing = app.db.select().from(categories).where(eq(categories.id, id)).get();
    if (!existing) return reply.code(404).send({ error: 'Không tìm thấy danh mục' });
    const patch: Partial<typeof categories.$inferInsert> = {};
    if (name !== undefined) patch.name = name.trim();
    if (sortOrder !== undefined) patch.sortOrder = sortOrder;
    const [updated] = app.db.update(categories).set(patch).where(eq(categories.id, id)).returning().all();
    app.notifyChanged('categories');
    return updated;
  });

  app.delete('/:id', { preHandler: [app.requireOwner] }, async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const hasItems = app.db.select({ id: menuItems.id }).from(menuItems).where(eq(menuItems.categoryId, id)).limit(1).all();
    if (hasItems.length > 0) {
      return reply.code(409).send({ error: 'Danh mục còn món ăn, hãy xóa hoặc chuyển các món trước' });
    }
    app.db.delete(categories).where(eq(categories.id, id)).run();
    app.notifyChanged('categories');
    return { ok: true };
  });
}
