import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';

export default function Layout() {
  const { user, logout } = useAuth();
  const isOwner = user?.role === 'OWNER';

  return (
    <div className="layout">
      <aside className="sidebar no-print">
        <div className="sidebar-brand">🍜 Nhà hàng</div>
        <nav>
          <NavLink to="/tables">Sơ đồ bàn</NavLink>
          <NavLink to="/pos">Bán hàng</NavLink>
          <NavLink to="/orders">Đơn hàng</NavLink>
          {isOwner && <NavLink to="/menu">Thực đơn</NavLink>}
          {isOwner && <NavLink to="/staff">Nhân viên</NavLink>}
          {isOwner && <NavLink to="/reports">Báo cáo</NavLink>}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <strong>{user?.displayName}</strong>
            <span>{user?.role === 'OWNER' ? 'Chủ nhà hàng' : 'Thu ngân'}</span>
          </div>
          <button className="btn btn-ghost" onClick={logout}>
            Đăng xuất
          </button>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
