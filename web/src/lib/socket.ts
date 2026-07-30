import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import type { DataChangedEvent } from '@restaurant/shared';
import { useAuth } from './auth';

const ENTITY_TO_QUERY_KEYS: Record<DataChangedEvent['entity'], string[]> = {
  orders: ['orders'],
  tables: ['tables'],
  menu: ['menu-items'],
  categories: ['categories'],
  users: ['users'],
};

/**
 * Kết nối Socket.IO và tự làm mới dữ liệu (React Query) khi server báo có thay đổi.
 * Đây là cơ chế đồng bộ realtime giữa các thiết bị.
 */
export function useRealtimeSync() {
  const queryClient = useQueryClient();
  const { token } = useAuth();

  useEffect(() => {
    if (!token) return;
    const socket = io({ transports: ['websocket', 'polling'] });
    socket.on('data.changed', (event: DataChangedEvent) => {
      const keys = ENTITY_TO_QUERY_KEYS[event.entity] ?? [];
      for (const key of keys) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
    });
    return () => {
      socket.disconnect();
    };
  }, [token, queryClient]);
}
