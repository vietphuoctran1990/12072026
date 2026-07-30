import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { Category, MenuItem, DiningTable, Order } from '@restaurant/shared';
import { api } from '../lib/api';
import { formatMoney } from '../lib/format';
import { printReceipt } from '../lib/print';
import Receipt from '../components/Receipt';

interface CartItem {
  menuItemId: number;
  name: string;
  price: number;
  quantity: number;
  note: string;
}

export default function POS() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const orderId = searchParams.get('orderId');
  const presetTableId = searchParams.get('tableId');

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: () => api('/api/categories'),
  });
  const { data: menuItems = [] } = useQuery<MenuItem[]>({
    queryKey: ['menu-items'],
    queryFn: () => api('/api/menu-items'),
  });
  const { data: tables = [] } = useQuery<DiningTable[]>({
    queryKey: ['tables'],
    queryFn: () => api('/api/tables'),
  });
  const { data: existingOrder } = useQuery<Order>({
    queryKey: ['orders', orderId],
    queryFn: () => api(`/api/orders/${orderId}`),
    enabled: !!orderId,
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [tableId, setTableId] = useState<number | ''>(presetTableId ? Number(presetTableId) : '');
  const [discount, setDiscount] = useState(0);
  const [activeCategory, setActiveCategory] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [printOrder, setPrintOrder] = useState<Order | null>(null);

  // Nạp đơn đang mở vào giỏ khi sửa đơn
  useEffect(() => {
    if (existingOrder) {
      setCart(
        existingOrder.items.map((i) => ({
          menuItemId: i.menuItemId,
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          note: i.note ?? '',
        }))
      );
      setDiscount(existingOrder.discount);
      setTableId(existingOrder.tableId ?? '');
    }
  }, [existingOrder]);

  // In hóa đơn sau khi phần hóa đơn đã render
  useEffect(() => {
    if (!printOrder) return;
    const timer = setTimeout(async () => {
      await printReceipt();
      setPrintOrder(null);
      navigate('/tables');
    }, 150);
    return () => clearTimeout(timer);
  }, [printOrder, navigate]);

  const visibleItems = useMemo(() => {
    return menuItems
      .filter((m) => m.active)
      .filter((m) => activeCategory === 'all' || m.categoryId === activeCategory)
      .filter((m) => m.name.toLowerCase().includes(search.toLowerCase()));
  }, [menuItems, activeCategory, search]);

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const total = Math.max(0, subtotal - discount);
  const editingExisting = !!existingOrder && existingOrder.status === 'OPEN';

  function addToCart(item: MenuItem) {
    setCart((prev) => {
      const found = prev.find((i) => i.menuItemId === item.id);
      if (found) {
        return prev.map((i) => (i.menuItemId === item.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { menuItemId: item.id, name: item.name, price: item.price, quantity: 1, note: '' }];
    });
  }

  function changeQuantity(menuItemId: number, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.menuItemId === menuItemId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  }

  function setNote(menuItemId: number, note: string) {
    setCart((prev) => prev.map((i) => (i.menuItemId === menuItemId ? { ...i, note } : i)));
  }

  async function saveOrder(): Promise<Order> {
    const items = cart.map((i) => ({ menuItemId: i.menuItemId, quantity: i.quantity, note: i.note || undefined }));
    if (editingExisting) {
      return api<Order>(`/api/orders/${existingOrder!.id}/items`, {
        method: 'PUT',
        body: { items, discount },
      });
    }
    return api<Order>('/api/orders', {
      method: 'POST',
      body: { tableId: tableId === '' ? null : tableId, items, discount },
    });
  }

  async function onSave() {
    setError('');
    setBusy(true);
    try {
      await saveOrder();
      navigate('/tables');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lưu đơn thất bại');
    } finally {
      setBusy(false);
    }
  }

  async function onPayAndPrint() {
    setError('');
    setBusy(true);
    try {
      const saved = await saveOrder();
      const paid = await api<Order>(`/api/orders/${saved.id}/pay`, {
        method: 'POST',
        body: { discount },
      });
      setPrintOrder(paid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thanh toán thất bại');
      setBusy(false);
    }
  }

  async function onCancelOrder() {
    if (!editingExisting) return;
    if (!confirm('Hủy đơn này?')) return;
    setBusy(true);
    try {
      await api(`/api/orders/${existingOrder!.id}/cancel`, { method: 'POST' });
      navigate('/tables');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hủy đơn thất bại');
      setBusy(false);
    }
  }

  return (
    <div className="pos">
      <section className="pos-menu no-print">
        <div className="pos-toolbar">
          <div className="category-tabs">
            <button
              className={activeCategory === 'all' ? 'tab active' : 'tab'}
              onClick={() => setActiveCategory('all')}
            >
              Tất cả
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                className={activeCategory === c.id ? 'tab active' : 'tab'}
                onClick={() => setActiveCategory(c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>
          <input
            className="pos-search"
            placeholder="Tìm món…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="menu-grid">
          {visibleItems.map((item) => (
            <button key={item.id} className="menu-card" onClick={() => addToCart(item)}>
              <div className="menu-card-name">{item.name}</div>
              <div className="menu-card-price">{formatMoney(item.price)}</div>
            </button>
          ))}
          {visibleItems.length === 0 && <div className="empty">Không có món nào</div>}
        </div>
      </section>

      <section className="pos-cart no-print">
        <div className="cart-header">
          {editingExisting ? (
            <strong>
              Đơn {existingOrder!.code} — {existingOrder!.tableName ?? 'Mang về'}
            </strong>
          ) : (
            <label>
              Bàn:{' '}
              <select value={tableId} onChange={(e) => setTableId(e.target.value === '' ? '' : Number(e.target.value))}>
                <option value="">Mang về</option>
                {tables
                  .filter((t) => t.status === 'EMPTY' || t.id === tableId)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>

        <div className="cart-items">
          {cart.length === 0 && <div className="empty">Chọn món bên trái để thêm vào đơn</div>}
          {cart.map((item) => (
            <div key={item.menuItemId} className="cart-item">
              <div className="cart-item-main">
                <span className="cart-item-name">{item.name}</span>
                <span className="cart-item-total">{formatMoney(item.price * item.quantity)}</span>
              </div>
              <div className="cart-item-controls">
                <button className="btn btn-sm" onClick={() => changeQuantity(item.menuItemId, -1)}>
                  −
                </button>
                <span className="cart-qty">{item.quantity}</span>
                <button className="btn btn-sm" onClick={() => changeQuantity(item.menuItemId, 1)}>
                  +
                </button>
                <input
                  className="cart-note"
                  placeholder="Ghi chú"
                  value={item.note}
                  onChange={(e) => setNote(item.menuItemId, e.target.value)}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="cart-footer">
          <div className="cart-row">
            <span>Tạm tính</span>
            <span>{formatMoney(subtotal)}</span>
          </div>
          <div className="cart-row">
            <span>Giảm giá</span>
            <input
              className="discount-input"
              type="number"
              min={0}
              value={discount}
              onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div className="cart-row cart-total">
            <span>Tổng cộng</span>
            <span>{formatMoney(total)}</span>
          </div>
          {error && <div className="form-error">{error}</div>}
          <div className="cart-actions">
            <button className="btn" onClick={onSave} disabled={busy || cart.length === 0}>
              Lưu đơn
            </button>
            <button className="btn btn-primary" onClick={onPayAndPrint} disabled={busy || cart.length === 0}>
              Thanh toán &amp; In
            </button>
          </div>
          {editingExisting && (
            <button className="btn btn-danger" onClick={onCancelOrder} disabled={busy}>
              Hủy đơn
            </button>
          )}
        </div>
      </section>

      <Receipt order={printOrder} />
    </div>
  );
}
