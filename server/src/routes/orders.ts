import type { FastifyInstance } from 'fastify';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { orders, orderItems, menuItems, tables, users } from '../db/schema.js';
import { localDateStr } from '../lib/time.js';

interface OrderItemInput {
  menuItemId: number;
  quantity: number;
  note?: string;
}

/** Đọc một đơn hàng đầy đủ (kèm món, tên bàn, tên người tạo). */
export function getOrderFull(app: FastifyInstance, id: number) {
  const order = app.db.select().from(orders).where(eq(orders.id, id)).get();
  if (!order) return null;
  const items = app.db.select().from(orderItems).where(eq(orderItems.orderId, id)).all();
  const table = order.tableId
    ? app.db.select().from(tables).where(eq(tables.id, order.tableId)).get()
    : null;
  const creator = app.db.select().from(users).where(eq(users.id, order.createdBy)).get();
  return {
    ...order,
    tableName: table?.name ?? null,
    createdByName: creator?.displayName ?? '',
    items,
  };
}

/** Kiểm tra và chốt danh sách món từ input: trả về items kèm tên/giá snapshot + subtotal. */
function resolveItems(app: FastifyInstance, itemsInput: OrderItemInput[]) {
  if (!Array.isArray(itemsInput) || itemsInput.length === 0) {
    return { error: 'Đơn hàng phải có ít nhất một món' as const };
  }
  const ids = itemsInput.map((i) => i.menuItemId);
  const found = app.db.select().from(menuItems).where(inArray(menuItems.id, ids)).all();
  const byId = new Map(found.map((m) => [m.id, m]));
  const resolved: { menuItemId: number; name: string; price: number; quantity: number; note: string | null }[] = [];
  for (const input of itemsInput) {
    const item = byId.get(input.menuItemId);
    if (!item || !item.active) return { error: 'Có món không tồn tại hoặc đã ngừng bán' as const };
    const quantity = Math.floor(Number(input.quantity));
    if (!Number.isFinite(quantity) || quantity < 1) return { error: 'Số lượng món không hợp lệ' as const };
    resolved.push({
      menuItemId: item.id,
      name: item.name,
      price: item.price,
      quantity,
      note: input.note?.trim() || null,
    });
  }
  const subtotal = resolved.reduce((sum, i) => sum + i.price * i.quantity, 0);
  return { items: resolved, subtotal };
}

function nextOrderCode(app: FastifyInstance): string {
  const today = localDateStr(new Date());
  const compact = today.replaceAll('-', '');
  const prefix = `${compact}-`;
  const todayOrders = app.db.select({ code: orders.code }).from(orders).all()
    .filter((o) => o.code.startsWith(prefix));
  return `${prefix}${todayOrders.length + 1}`;
}

function freeTable(app: FastifyInstance, tableId: number | null) {
  if (!tableId) return;
  const stillOpen = app.db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.tableId, tableId), eq(orders.status, 'OPEN')))
    .limit(1)
    .all();
  if (stillOpen.length === 0) {
    app.db.update(tables).set({ status: 'EMPTY' }).where(eq(tables.id, tableId)).run();
  }
}

export async function orderRoutes(app: FastifyInstance) {
  app.get('/', { preHandler: [app.authenticate] }, async (req) => {
    const { status, limit } = req.query as { status?: string; limit?: string };
    let rows = app.db.select({ id: orders.id }).from(orders).orderBy(desc(orders.id)).all();
    let full = rows.map((r) => getOrderFull(app, r.id)!);
    if (status === 'OPEN' || status === 'PAID' || status === 'CANCELLED') {
      full = full.filter((o) => o.status === status);
    }
    const n = Number(limit);
    if (Number.isFinite(n) && n > 0) full = full.slice(0, n);
    return full;
  });

  app.get('/:id', { preHandler: [app.authenticate] }, async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const order = getOrderFull(app, id);
    if (!order) return reply.code(404).send({ error: 'Không tìm thấy đơn hàng' });
    return order;
  });

  // Tạo đơn mới
  app.post('/', { preHandler: [app.authenticate] }, async (req, reply) => {
    const { tableId, items: itemsInput, discount } = (req.body ?? {}) as {
      tableId?: number | null;
      items?: OrderItemInput[];
      discount?: number;
    };
    const result = resolveItems(app, itemsInput ?? []);
    if ('error' in result) return reply.code(400).send({ error: result.error });

    let table = null;
    if (tableId) {
      table = app.db.select().from(tables).where(eq(tables.id, tableId)).get();
      if (!table) return reply.code(400).send({ error: 'Bàn không tồn tại' });
      const openOnTable = app.db
        .select({ id: orders.id })
        .from(orders)
        .where(and(eq(orders.tableId, tableId), eq(orders.status, 'OPEN')))
        .limit(1)
        .all();
      if (openOnTable.length > 0) {
        return reply.code(409).send({ error: `${table.name} đang có đơn chưa thanh toán` });
      }
    }

    const disc = Math.max(0, Math.round(Number(discount) || 0));
    const created = app.db.transaction((tx) => {
      const [order] = tx
        .insert(orders)
        .values({
          code: nextOrderCode(app),
          tableId: tableId ?? null,
          status: 'OPEN',
          subtotal: result.subtotal,
          discount: disc,
          total: Math.max(0, result.subtotal - disc),
          createdBy: req.user.id,
          createdAt: new Date().toISOString(),
        })
        .returning()
        .all();
      tx.insert(orderItems)
        .values(result.items.map((i) => ({ ...i, orderId: order.id })))
        .run();
      if (tableId) {
        tx.update(tables).set({ status: 'OCCUPIED' }).where(eq(tables.id, tableId)).run();
      }
      return order;
    });

    app.notifyChanged('orders');
    if (tableId) app.notifyChanged('tables');
    return reply.code(201).send(getOrderFull(app, created.id));
  });

  // Cập nhật món trong đơn đang mở (thay toàn bộ danh sách món)
  app.put('/:id/items', { preHandler: [app.authenticate] }, async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const { items: itemsInput, discount } = (req.body ?? {}) as { items?: OrderItemInput[]; discount?: number };
    const order = app.db.select().from(orders).where(eq(orders.id, id)).get();
    if (!order) return reply.code(404).send({ error: 'Không tìm thấy đơn hàng' });
    if (order.status !== 'OPEN') return reply.code(400).send({ error: 'Chỉ sửa được đơn đang mở' });

    const result = resolveItems(app, itemsInput ?? []);
    if ('error' in result) return reply.code(400).send({ error: result.error });

    const disc = discount !== undefined ? Math.max(0, Math.round(Number(discount) || 0)) : order.discount;
    app.db.transaction((tx) => {
      tx.delete(orderItems).where(eq(orderItems.orderId, id)).run();
      tx.insert(orderItems)
        .values(result.items.map((i) => ({ ...i, orderId: id })))
        .run();
      tx.update(orders)
        .set({ subtotal: result.subtotal, discount: disc, total: Math.max(0, result.subtotal - disc) })
        .where(eq(orders.id, id))
        .run();
    });

    app.notifyChanged('orders');
    return getOrderFull(app, id);
  });

  // Thanh toán
  app.post('/:id/pay', { preHandler: [app.authenticate] }, async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const { discount } = (req.body ?? {}) as { discount?: number };
    const order = app.db.select().from(orders).where(eq(orders.id, id)).get();
    if (!order) return reply.code(404).send({ error: 'Không tìm thấy đơn hàng' });
    if (order.status !== 'OPEN') return reply.code(400).send({ error: 'Đơn đã được thanh toán hoặc đã hủy' });

    const disc = discount !== undefined ? Math.max(0, Math.round(Number(discount) || 0)) : order.discount;
    app.db
      .update(orders)
      .set({
        status: 'PAID',
        discount: disc,
        total: Math.max(0, order.subtotal - disc),
        paidAt: new Date().toISOString(),
      })
      .where(eq(orders.id, id))
      .run();
    freeTable(app, order.tableId);

    app.notifyChanged('orders');
    if (order.tableId) app.notifyChanged('tables');
    return getOrderFull(app, id);
  });

  // Hủy đơn
  app.post('/:id/cancel', { preHandler: [app.authenticate] }, async (req, reply) => {
    const id = Number((req.params as { id: string }).id);
    const order = app.db.select().from(orders).where(eq(orders.id, id)).get();
    if (!order) return reply.code(404).send({ error: 'Không tìm thấy đơn hàng' });
    if (order.status !== 'OPEN') return reply.code(400).send({ error: 'Chỉ hủy được đơn đang mở' });

    app.db.update(orders).set({ status: 'CANCELLED' }).where(eq(orders.id, id)).run();
    freeTable(app, order.tableId);

    app.notifyChanged('orders');
    if (order.tableId) app.notifyChanged('tables');
    return getOrderFull(app, id);
  });
}
