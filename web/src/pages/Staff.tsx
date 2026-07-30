import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { User } from '@restaurant/shared';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

export default function Staff() {
  const queryClient = useQueryClient();
  const { user: me } = useAuth();
  const { data: users = [] } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: () => api('/api/users'),
  });

  const [form, setForm] = useState({ username: '', displayName: '', password: '' });
  const [error, setError] = useState('');

  const mutationOpts = {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setError('');
    },
    onError: (err: Error) => setError(err.message),
  };

  const createUser = useMutation({
    mutationFn: (body: typeof form) => api('/api/users', { method: 'POST', body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setError('');
      setForm({ username: '', displayName: '', password: '' });
    },
    onError: (err: Error) => setError(err.message),
  });
  const toggleActive = useMutation({
    mutationFn: (u: User) => api(`/api/users/${u.id}`, { method: 'PATCH', body: { active: !u.active } }),
    ...mutationOpts,
  });
  const resetPassword = useMutation({
    mutationFn: ({ id, password }: { id: number; password: string }) =>
      api(`/api/users/${id}`, { method: 'PATCH', body: { password } }),
    ...mutationOpts,
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.username.trim() || !form.displayName.trim() || form.password.length < 6) {
      setError('Điền đủ thông tin, mật khẩu ít nhất 6 ký tự');
      return;
    }
    createUser.mutate(form);
  }

  return (
    <div className="page">
      <h1>Nhân viên</h1>
      {error && <div className="form-error">{error}</div>}

      <section className="panel">
        <h2>Thêm thu ngân</h2>
        <form className="inline-form" onSubmit={onSubmit}>
          <input
            placeholder="Tên đăng nhập"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
          />
          <input
            placeholder="Tên hiển thị"
            value={form.displayName}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
          />
          <input
            placeholder="Mật khẩu"
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <button className="btn btn-primary">Thêm</button>
        </form>
      </section>

      <table className="data-table">
        <thead>
          <tr>
            <th>Tên đăng nhập</th>
            <th>Tên hiển thị</th>
            <th>Vai trò</th>
            <th>Trạng thái</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className={u.active ? '' : 'inactive-row'}>
              <td>{u.username}</td>
              <td>{u.displayName}</td>
              <td>{u.role === 'OWNER' ? 'Chủ nhà hàng' : 'Thu ngân'}</td>
              <td>{u.active ? 'Hoạt động' : 'Đã khóa'}</td>
              <td className="row-actions">
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    const password = prompt(`Mật khẩu mới cho ${u.username} (ít nhất 6 ký tự):`);
                    if (password) resetPassword.mutate({ id: u.id, password });
                  }}
                >
                  Đổi mật khẩu
                </button>
                {u.id !== me?.id && (
                  <button className="btn btn-sm btn-danger" onClick={() => toggleActive.mutate(u)}>
                    {u.active ? 'Khóa' : 'Mở khóa'}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
