import { Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './lib/auth';
import { useRealtimeSync } from './lib/socket';
import Layout from './components/Layout';
import Login from './pages/Login';
import POS from './pages/POS';
import Tables from './pages/Tables';
import Orders from './pages/Orders';
import Menu from './pages/Menu';
import Staff from './pages/Staff';
import Reports from './pages/Reports';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireOwner({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'OWNER') return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  useRealtimeSync();
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/tables" replace />} />
        <Route path="pos" element={<POS />} />
        <Route path="tables" element={<Tables />} />
        <Route path="orders" element={<Orders />} />
        <Route
          path="menu"
          element={
            <RequireOwner>
              <Menu />
            </RequireOwner>
          }
        />
        <Route
          path="staff"
          element={
            <RequireOwner>
              <Staff />
            </RequireOwner>
          }
        />
        <Route
          path="reports"
          element={
            <RequireOwner>
              <Reports />
            </RequireOwner>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
