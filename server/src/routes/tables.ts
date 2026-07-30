import type { FastifyInstance } from 'fastify';
import { asc, and, eq } from 'drizzle-orm';
import { tables, orders } from '../db/schema.js';

export async function tableRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [app.authenticate] }, async () => {
    return app.db.select().from(tables).orderBy(asc(tables.id)).all();
  });

  app.post('/', { preHandler: [app.requireOwner] }, async (req, reply) => {
    const { name } = (req.body ?? {}) as { name?: string };
    if (!name?.trim()) return reply.code(400).send({ error: 'Tên bàn không được để trống' });
    const [created] = app.db.insert(tables).values({ name: name.trim() }).returning().all();
    app.notifyChanged('tables');
    return reply.code(201).send(created);
  });

  app.patch('/:id', { preHandler: [app.requireOwner] }, async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const { name } = (req.body ?? {}) as { name?: string };
    const existing = app.db.select().from(tables).where(eq(tables.id, id)).get();
    if (!existing) return reply.code(404).send({ error: 'Không tìm thấy bàn' });
    const [updated] = app.db
      .update(tables)
      .set({ name: name?.trim() ?? existing.name })
      .where(eq(tables.id, id))
      .returning()
      .all();
    app.notifyChanged('tables');
    return updated;
  });

  app.delete('/:id', { preHandler: [app.requireOwner] }, async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const openOrder = app.db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.tableId, id), eq(orders.status, 'OPEN')))
      .limit(1)
      .all();
    if (openOrder.length > 0) {
      return reply.code(409).send({ error: 'Bàn đang có đơn chưa thanh toán, không thể xóa' });
    }
    const used = app.db.select({ id: orders.id }).from(orders).where(eq(orders.tableId, id)).limit(1).all();
    if (used.length > 0) {
      return reply.code(409).send({ error: 'Bàn đã có lịch sử đơn hàng, không thể xóa' });
    }
    app.db.delete(tables).where(eq(tables.id, id)).run();
    app.notifyChanged('tables');
    return { ok: true };
  });
}
