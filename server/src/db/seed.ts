import bcrypt from 'bcryptjs';
import type { Db } from './index.js';
import { users, categories, menuItems, tables } from './schema.js';

/** Seed dữ liệu ban đầu nếu database còn trống. */
export function seedIfEmpty(db: Db) {
  const existing = db.select({ id: users.id }).from(users).limit(1).all();
  if (existing.length > 0) return;

  db.insert(users)
    .values({
      username: 'admin',
      passwordHash: bcrypt.hashSync('admin123', 10),
      displayName: 'Chủ nhà hàng',
      role: 'OWNER',
    })
    .run();

  const [monChinh] = db
    .insert(categories)
    .values({ name: 'Món chính', sortOrder: 1 })
    .returning()
    .all();
  const [doUong] = db
    .insert(categories)
    .values({ name: 'Đồ uống', sortOrder: 2 })
    .returning()
    .all();

  db.insert(menuItems)
    .values([
      { categoryId: monChinh.id, name: 'Phở bò', price: 50000 },
      { categoryId: monChinh.id, name: 'Cơm gà', price: 45000 },
      { categoryId: monChinh.id, name: 'Bún chả', price: 40000 },
      { categoryId: doUong.id, name: 'Trà đá', price: 5000 },
      { categoryId: doUong.id, name: 'Cà phê sữa', price: 25000 },
      { categoryId: doUong.id, name: 'Nước cam', price: 30000 },
    ])
    .run();

  db.insert(tables)
    .values(
      Array.from({ length: 6 }, (_, i) => ({ name: `Bàn ${i + 1}` }))
    )
    .run();
}
