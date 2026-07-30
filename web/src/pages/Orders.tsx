import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { Order, OrderStatus } from '@restaurant/shared';
import { api } from '../lib/api';
import { formatMoney, formatDateTime } from '../lib/format';
import { printReceipt } from '../lib/print';
import Receipt from '../components/Receipt';

const STATUS_LABEL: Record<OrderStatus, string> = {
  OPEN: 'Đang mở',
  PAID: 'Đã thanh toán',
  CANCELLED: 'Đã hủy',
};

export default function Orders() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [printOrder, setPrintOrder] = useState<Order | null>(null);

  const { data: orders = [] } = useQuery<Order[]>({
    queryKey: ['orders', 'list', filter],
    queryFn: () => api(`/api/orders?limit=100${filter === 'ALL' ? '' : `&status=${filter}`}`),
  });

  useEffect(() => {
    if (!printOrder) return;
    const timer = setTimeout(async () => {
      await printReceipt();
      setPrintOrder(null);
    }, 150);
    return () => clearTimeout(timer);
  }, [printOrder]);

  return (
    <div className="page">
      <h1>Đơn hàng</h1>
      <div className="category-tabs no-print">
        {(['ALL', 'OPEN', 'PAID', 'CANCELLED'] as const).map((s) => (
          <button key={s} className={filter === s ? 'tab active' : 'tab'} onClick={() => setFilter(s)}>
            {s === 'ALL' ? 'Tất cả' : STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      <table className="data-table no-print">
        <thead>
          <tr>
            <th>Số đơn</th>
            <th>Bàn</th>
            <th>Trạng thái</th>
            <th>Tổng tiền</th>
            <th>Người tạo</th>
            <th>Thời gian</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td>{o.code}</td>
              <td>{o.tableName ?? 'Mang về'}</td>
              <td>
                <span className={`badge badge-${o.status.toLowerCase()}`}>{STATUS_LABEL[o.status]}</span>
              </td>
              <td>{formatMoney(o.total)}</td>
              <td>{o.createdByName}</td>
              <td>{formatDateTime(o.createdAt)}</td>
              <td className="row-actions">
                {o.status === 'OPEN' && (
                  <button className="btn btn-sm" onClick={() => navigate(`/pos?orderId=${o.id}`)}>
                    Mở
                  </button>
                )}
                {o.status === 'PAID' && (
                  <button className="btn btn-sm" onClick={() => setPrintOrder(o)}>
                    In lại
                  </button>
                )}
              </td>
            </tr>
          ))}
          {orders.length === 0 && (
            <tr>
              <td colSpan={7} className="empty">
                Chưa có đơn hàng nào
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <Receipt order={printOrder} />
    </div>
  );
}
