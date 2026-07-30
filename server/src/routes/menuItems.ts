import type { FastifyInstance } from 'fastify';
import { asc, eq } from 'drizzle-orm';
import { menuItems, categories, orderItems } from '../db/schema.js';

export async function menuItemRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [app.authenticate] }, async () => {
    return app.db.select().from(menuItems).orderBy(asc(menuItems.name)).all();
  });

  app.post('/', { preHandler: [app.requireOwner] }, async (req, reply) => {
    const { categoryId, name, price } = (req.body ?? {}) as {
      categoryId?: number;
      name?: string;
      price?: number;
    };
    if (!name?.trim()) return reply.code(400).send({ error: 'Tên món không được để trống' });
    if (typeof price !== 'number' || price < 0) return reply.code(400).send({ error: 'Giá món không hợp lệ' });
    if (!categoryId || !app.db.select().from(categories).where(eq(categories.id, categoryId)).get()) {
      return reply.code(400).send({ error: 'Danh mục không tồn tại' });
    }
    const [created] = app.db
      .insert(menuItems)
      .values({ categoryId, name: name.trim(), price: Math.round(price) })
      .returning()
      .all();
    app.notifyChanged('menu');
    return reply.code(201).send(created);
  });

  app.patch('/:id', { preHandler: [app.requireOwner] }, async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const { categoryId, name, price, active } = (req.body ?? {}) as {
      categoryId?: number;
      name?: string;
      price?: number;
      active?: boolean;
    };
    const existing = app.db.select().from(menuItems).where(eq(menuItems.id, id)).get();
    if (!existing) return reply.code(404).send({ error: 'Không tìm thấy món' });
    const patch: Partial<typeof menuItems.$inferInsert> = {};
    if (name !== undefined) patch.name = name.trim();
    if (price !== undefined) {
      if (typeof price !== 'number' || price < 0) return reply.code(400).send({ error: 'Giá món không hợp lệ' });
      patch.price = Math.round(price);
    }
    if (active !== undefined) patch.active = active;
    if (categoryId !== undefined) {
      if (!app.db.select().from(categories).where(eq(categories.id, categoryId)).get()) {
        return reply.code(400).send({ error: 'Danh mục không tồn tại' });
      }
      patch.categoryId = categoryId;
    }
    const [updated] = app.db.update(menuItems).set(patch).where(eq(menuItems.id, id)).returning().all();
    app.notifyChanged('menu');
    return updated;
  });

  app.delete('/:id', { preHandler: [app.requireOwner] }, async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const used = app.db.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.menuItemId, id)).limit(1).all();
    if (used.length > 0) {
      // Món đã nằm trong đơn cũ — chỉ ẩn đi thay vì xóa để giữ lịch sử
      app.db.update(menuItems).set({ active: false }).where(eq(menuItems.id, id)).run();
    } else {
      app.db.delete(menuItems).where(eq(menuItems.id, id)).run();
    }
    app.notifyChanged('menu');
    return { ok: true };
  });
}
