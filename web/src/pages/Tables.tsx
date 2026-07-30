import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type { DiningTable, Order } from '@restaurant/shared';
import { api } from '../lib/api';
import { formatMoney } from '../lib/format';

export default function Tables() {
  const navigate = useNavigate();
  const { data: tables = [] } = useQuery<DiningTable[]>({
    queryKey: ['tables'],
    queryFn: () => api('/api/tables'),
  });
  const { data: openOrders = [] } = useQuery<Order[]>({
    queryKey: ['orders', 'open'],
    queryFn: () => api('/api/orders?status=OPEN'),
  });

  function openTable(table: DiningTable) {
    const order = openOrders.find((o) => o.tableId === table.id);
    if (order) {
      navigate(`/pos?orderId=${order.id}`);
    } else {
      navigate(`/pos?tableId=${table.id}`);
    }
  }

  const takeawayOrders = openOrders.filter((o) => !o.tableId);

  return (
    <div className="page">
      <h1>Sơ đồ bàn</h1>
      <div className="table-grid">
        {tables.map((table) => {
          const order = openOrders.find((o) => o.tableId === table.id);
          return (
            <button
              key={table.id}
              className={`table-card ${order ? 'occupied' : 'free'}`}
              onClick={() => openTable(table)}
            >
              <div className="table-name">{table.name}</div>
              {order ? (
                <>
                  <div className="table-status">Đang phục vụ</div>
                  <div className="table-amount">{formatMoney(order.total)}</div>
                </>
              ) : (
                <div className="table-status">Trống</div>
              )}
            </button>
          );
        })}
      </div>

      {takeawayOrders.length > 0 && (
        <>
          <h2>Đơn mang về đang mở</h2>
          <div className="table-grid">
            {takeawayOrders.map((o) => (
              <button key={o.id} className="table-card occupied" onClick={() => navigate(`/pos?orderId=${o.id}`)}>
                <div className="table-name">{o.code}</div>
                <div className="table-status">Mang về</div>
                <div className="table-amount">{formatMoney(o.total)}</div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
