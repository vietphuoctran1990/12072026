import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../src/app.js';

let app: Awaited<ReturnType<typeof buildApp>>;
let ownerToken = '';
let cashierToken = '';

beforeAll(async () => {
  app = await buildApp({ dbPath: ':memory:' });
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

function auth(token: string) {
  return { authorization: `Bearer ${token}` };
}

describe('Xác thực', () => {
  it('đăng nhập sai mật khẩu bị từ chối', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'admin', password: 'sai-mat-khau' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('đăng nhập owner thành công', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'admin', password: 'admin123' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.user.role).toBe('OWNER');
    ownerToken = body.token;
  });

  it('gọi API không có token bị chặn', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/menu-items' });
    expect(res.statusCode).toBe(401);
  });
});

describe('Phân quyền', () => {
  it('owner tạo được tài khoản thu ngân', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/users',
      headers: auth(ownerToken),
      payload: { username: 'thungan1', password: 'matkhau1', displayName: 'Thu ngân 1' },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().role).toBe('CASHIER');

    const login = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'thungan1', password: 'matkhau1' },
    });
    expect(login.statusCode).toBe(200);
    cashierToken = login.json().token;
  });

  it('thu ngân không được thêm món vào thực đơn', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/menu-items',
      headers: auth(cashierToken),
      payload: { categoryId: 1, name: 'Món lậu', price: 10000 },
    });
    expect(res.statusCode).toBe(403);
  });

  it('thu ngân không xem được báo cáo doanh thu', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/reports/revenue',
      headers: auth(cashierToken),
    });
    expect(res.statusCode).toBe(403);
  });

  it('thu ngân không quản lý được nhân viên', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/users', headers: auth(cashierToken) });
    expect(res.statusCode).toBe(403);
  });
});

describe('Luồng bán hàng', () => {
  let orderId = 0;

  it('thu ngân tạo đơn cho Bàn 1, bàn chuyển sang OCCUPIED', async () => {
    const menu = (await app.inject({ method: 'GET', url: '/api/menu-items', headers: auth(cashierToken) })).json();
    const pho = menu.find((m: any) => m.name === 'Phở bò');
    const trada = menu.find((m: any) => m.name === 'Trà đá');

    const res = await app.inject({
      method: 'POST',
      url: '/api/orders',
      headers: auth(cashierToken),
      payload: {
        tableId: 1,
        items: [
          { menuItemId: pho.id, quantity: 2 },
          { menuItemId: trada.id, quantity: 2, note: 'ít đá' },
        ],
      },
    });
    expect(res.statusCode).toBe(201);
    const order = res.json();
    orderId = order.id;
    expect(order.subtotal).toBe(2 * 50000 + 2 * 5000);
    expect(order.items).toHaveLength(2);
    expect(order.code).toMatch(/^\d{8}-1$/);

    const tables = (await app.inject({ method: 'GET', url: '/api/tables', headers: auth(cashierToken) })).json();
    expect(tables.find((t: any) => t.id === 1).status).toBe('OCCUPIED');
  });

  it('không tạo được đơn thứ hai trên bàn đang có đơn mở', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/orders',
      headers: auth(cashierToken),
      payload: { tableId: 1, items: [{ menuItemId: 1, quantity: 1 }] },
    });
    expect(res.statusCode).toBe(409);
  });

  it('cập nhật món trong đơn, tổng tiền tính lại đúng', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/orders/${orderId}/items`,
      headers: auth(cashierToken),
      payload: { items: [{ menuItemId: 1, quantity: 3 }] },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().subtotal).toBe(3 * 50000);
  });

  it('thanh toán đơn có giảm giá, bàn được trả về EMPTY', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/orders/${orderId}/pay`,
      headers: auth(cashierToken),
      payload: { discount: 10000 },
    });
    expect(res.statusCode).toBe(200);
    const order = res.json();
    expect(order.status).toBe('PAID');
    expect(order.total).toBe(3 * 50000 - 10000);

    const tables = (await app.inject({ method: 'GET', url: '/api/tables', headers: auth(cashierToken) })).json();
    expect(tables.find((t: any) => t.id === 1).status).toBe('EMPTY');
  });

  it('không thanh toán lại được đơn đã thanh toán', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/orders/${orderId}/pay`,
      headers: auth(cashierToken),
    });
    expect(res.statusCode).toBe(400);
  });

  it('đơn mang về (không chọn bàn) hủy được', async () => {
    const create = await app.inject({
      method: 'POST',
      url: '/api/orders',
      headers: auth(cashierToken),
      payload: { items: [{ menuItemId: 2, quantity: 1 }] },
    });
    expect(create.statusCode).toBe(201);
    const cancel = await app.inject({
      method: 'POST',
      url: `/api/orders/${create.json().id}/cancel`,
      headers: auth(cashierToken),
    });
    expect(cancel.statusCode).toBe(200);
    expect(cancel.json().status).toBe('CANCELLED');
  });
});

describe('Báo cáo', () => {
  it('owner xem được doanh thu, khớp với đơn đã thanh toán', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/reports/revenue',
      headers: auth(ownerToken),
    });
    expect(res.statusCode).toBe(200);
    const report = res.json();
    expect(report.orderCount).toBe(1);
    expect(report.totalRevenue).toBe(3 * 50000 - 10000);
    expect(report.topItems[0].name).toBe('Phở bò');
  });
});
