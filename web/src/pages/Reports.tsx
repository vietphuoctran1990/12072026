import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { RevenueReport } from '@restaurant/shared';
import { api } from '../lib/api';
import { formatMoney } from '../lib/format';

function todayStr() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export default function Reports() {
  const [from, setFrom] = useState(todayStr());
  const [to, setTo] = useState(todayStr());

  const { data: report } = useQuery<RevenueReport>({
    queryKey: ['orders', 'report', from, to],
    queryFn: () => api(`/api/reports/revenue?from=${from}&to=${to}`),
  });

  return (
    <div className="page">
      <h1>Báo cáo doanh thu</h1>
      <div className="inline-form">
        <label>
          Từ ngày <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          Đến ngày <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>

      <div className="stat-cards">
        <div className="stat-card">
          <div className="stat-label">Tổng doanh thu</div>
          <div className="stat-value">{formatMoney(report?.totalRevenue ?? 0)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Số đơn đã thanh toán</div>
          <div className="stat-value">{report?.orderCount ?? 0}</div>
        </div>
      </div>

      <div className="menu-admin">
        <section className="panel">
          <h2>Theo ngày</h2>
          <table className="data-table">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Số đơn</th>
                <th>Doanh thu</th>
              </tr>
            </thead>
            <tbody>
              {(report?.byDay ?? []).map((d) => (
                <tr key={d.date}>
                  <td>{d.date}</td>
                  <td>{d.orders}</td>
                  <td>{formatMoney(d.revenue)}</td>
                </tr>
              ))}
              {(report?.byDay ?? []).length === 0 && (
                <tr>
                  <td colSpan={3} className="empty">
                    Chưa có dữ liệu
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        <section className="panel">
          <h2>Món bán chạy</h2>
          <table className="data-table">
            <thead>
              <tr>
                <th>Món</th>
                <th>Số lượng</th>
                <th>Doanh thu</th>
              </tr>
            </thead>
            <tbody>
              {(report?.topItems ?? []).map((item) => (
                <tr key={item.name}>
                  <td>{item.name}</td>
                  <td>{item.quantity}</td>
                  <td>{formatMoney(item.revenue)}</td>
                </tr>
              ))}
              {(report?.topItems ?? []).length === 0 && (
                <tr>
                  <td colSpan={3} className="empty">
                    Chưa có dữ liệu
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
