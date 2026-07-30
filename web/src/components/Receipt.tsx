import type { Order } from '@restaurant/shared';
import { formatMoney, formatDateTime } from '../lib/format';

/**
 * Hóa đơn khổ 80mm. Luôn nằm trong DOM nhưng chỉ hiển thị khi in
 * (CSS @media print ẩn toàn bộ phần còn lại của trang).
 */
export default function Receipt({ order }: { order: Order | null }) {
  if (!order) return null;
  return (
    <div className="receipt">
      <div className="receipt-header">
        <div className="receipt-title">NHÀ HÀNG</div>
        <div>HÓA ĐƠN THANH TOÁN</div>
      </div>
      <div className="receipt-meta">
        <div>Số đơn: {order.code}</div>
        <div>{order.tableName ? `Bàn: ${order.tableName}` : 'Mang về'}</div>
        <div>Thu ngân: {order.createdByName}</div>
        <div>Giờ: {formatDateTime(order.paidAt ?? order.createdAt)}</div>
      </div>
      <table className="receipt-items">
        <thead>
          <tr>
            <th>Món</th>
            <th>SL</th>
            <th>T.Tiền</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id}>
              <td>
                {item.name}
                {item.note ? <div className="receipt-note">({item.note})</div> : null}
              </td>
              <td>{item.quantity}</td>
              <td>{formatMoney(item.price * item.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="receipt-totals">
        <div>
          <span>Tạm tính</span>
          <span>{formatMoney(order.subtotal)}</span>
        </div>
        {order.discount > 0 && (
          <div>
            <span>Giảm giá</span>
            <span>-{formatMoney(order.discount)}</span>
          </div>
        )}
        <div className="receipt-grand-total">
          <span>TỔNG CỘNG</span>
          <span>{formatMoney(order.total)}</span>
        </div>
      </div>
      <div className="receipt-footer">Cảm ơn quý khách, hẹn gặp lại!</div>
    </div>
  );
}
