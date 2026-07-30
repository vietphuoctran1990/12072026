export type Role = 'OWNER' | 'CASHIER';
export type TableStatus = 'EMPTY' | 'OCCUPIED';
export type OrderStatus = 'OPEN' | 'PAID' | 'CANCELLED';

export const ROLES: Role[] = ['OWNER', 'CASHIER'];

export interface User {
  id: number;
  username: string;
  displayName: string;
  role: Role;
  active: boolean;
}

export interface Category {
  id: number;
  name: string;
  sortOrder: number;
}

export interface MenuItem {
  id: number;
  categoryId: number;
  name: string;
  price: number;
  active: boolean;
}

export interface DiningTable {
  id: number;
  name: string;
  status: TableStatus;
}

export interface OrderItem {
  id: number;
  orderId: number;
  menuItemId: number;
  name: string;
  price: number;
  quantity: number;
  note: string | null;
}

export interface Order {
  id: number;
  code: string;
  tableId: number | null;
  tableName: string | null;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  total: number;
  createdBy: number;
  createdByName: string;
  createdAt: string;
  paidAt: string | null;
  items: OrderItem[];
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface RevenueReport {
  totalRevenue: number;
  orderCount: number;
  byDay: { date: string; revenue: number; orders: number }[];
  topItems: { name: string; quantity: number; revenue: number }[];
}

/** Socket.IO event: server notifies clients that an entity type changed. */
export interface DataChangedEvent {
  entity: 'orders' | 'tables' | 'menu' | 'categories' | 'users';
}
