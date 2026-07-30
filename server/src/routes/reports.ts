import type { FastifyInstance } from 'fastify';
import { eq, inArray } from 'drizzle-orm';
import { orders, orderItems } from '../db/schema.js';
import { localDateStr } from '../lib/time.js';

export async function reportRoutes(app: FastifyInstance) {
  app.get('/revenue', { preHandler: [app.requireOwner] }, async (req) => {
    const { from, to } = req.query as { from?: string; to?: string };
    const today = localDateStr(new Date());
    const fromDate = from || today;
    const toDate = to || today;

    const paid = app.db.select().from(orders).where(eq(orders.status, 'PAID')).all()
      .filter((o) => {
        const d = localDateStr(new Date(o.paidAt ?? o.createdAt));
        return d >= fromDate && d <= toDate;
      });

    const byDayMap = new Map<string, { revenue: number; orders: number }>();
    for (const o of paid) {
      const d = localDateStr(new Date(o.paidAt ?? o.createdAt));
      const entry = byDayMap.get(d) ?? { revenue: 0, orders: 0 };
      entry.revenue += o.total;
      entry.orders += 1;
      byDayMap.set(d, entry);
    }

    const topMap = new Map<string, { quantity: number; revenue: number }>();
    if (paid.length > 0) {
      const items = app.db
        .select()
        .from(orderItems)
        .where(inArray(orderItems.orderId, paid.map((o) => o.id)))
        .all();
      for (const item of items) {
        const entry = topMap.get(item.name) ?? { quantity: 0, revenue: 0 };
        entry.quantity += item.quantity;
        entry.revenue += item.price * item.quantity;
        topMap.set(item.name, entry);
      }
    }

    return {
      totalRevenue: paid.reduce((sum, o) => sum + o.total, 0),
      orderCount: paid.length,
      byDay: [...byDayMap.entries()]
        .map(([date, v]) => ({ date, ...v }))
        .sort((a, b) => a.date.localeCompare(b.date)),
      topItems: [...topMap.entries()]
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 10),
    };
  });
}
