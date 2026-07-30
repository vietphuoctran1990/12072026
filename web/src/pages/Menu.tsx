import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Category, MenuItem } from '@restaurant/shared';
import { api } from '../lib/api';
import { formatMoney } from '../lib/format';

export default function Menu() {
  const queryClient = useQueryClient();
  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: () => api('/api/categories'),
  });
  const { data: items = [] } = useQuery<MenuItem[]>({
    queryKey: ['menu-items'],
    queryFn: () => api('/api/menu-items'),
  });

  const [newCategory, setNewCategory] = useState('');
  const [itemForm, setItemForm] = useState<{ id: number | null; name: string; price: string; categoryId: string }>({
    id: null,
    name: '',
    price: '',
    categoryId: '',
  });
  const [error, setError] = useState('');

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['categories'] });
    queryClient.invalidateQueries({ queryKey: ['menu-items'] });
  }

  const mutationOpts = {
    onSuccess: () => {
      invalidate();
      setError('');
    },
    onError: (err: Error) => setError(err.message),
  };

  const addCategory = useMutation({
    mutationFn: (name: string) => api('/api/categories', { method: 'POST', body: { name } }),
    ...mutationOpts,
  });
  const deleteCategory = useMutation({
    mutationFn: (id: number) => api(`/api/categories/${id}`, { method: 'DELETE' }),
    ...mutationOpts,
  });
  const renameCategory = useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) =>
      api(`/api/categories/${id}`, { method: 'PATCH', body: { name } }),
    ...mutationOpts,
  });
  const saveItem = useMutation({
    mutationFn: (form: typeof itemForm) => {
      const body = { name: form.name, price: Number(form.price), categoryId: Number(form.categoryId) };
      return form.id
        ? api(`/api/menu-items/${form.id}`, { method: 'PATCH', body })
        : api('/api/menu-items', { method: 'POST', body });
    },
    onSuccess: () => {
      invalidate();
      setError('');
      setItemForm({ id: null, name: '', price: '', categoryId: '' });
    },
    onError: (err: Error) => setError(err.message),
  });
  const toggleItem = useMutation({
    mutationFn: (item: MenuItem) =>
      api(`/api/menu-items/${item.id}`, { method: 'PATCH', body: { active: !item.active } }),
    ...mutationOpts,
  });
  const deleteItem = useMutation({
    mutationFn: (id: number) => api(`/api/menu-items/${id}`, { method: 'DELETE' }),
    ...mutationOpts,
  });

  function onAddCategory(e: FormEvent) {
    e.preventDefault();
    if (!newCategory.trim()) return;
    addCategory.mutate(newCategory.trim());
    setNewCategory('');
  }

  function onSaveItem(e: FormEvent) {
    e.preventDefault();
    if (!itemForm.name.trim() || !itemForm.price || !itemForm.categoryId) {
      setError('Điền đủ tên món, giá và danh mục');
      return;
    }
    saveItem.mutate(itemForm);
  }

  return (
    <div className="page">
      <h1>Thực đơn</h1>
      {error && <div className="form-error">{error}</div>}
      <div className="menu-admin">
        <section className="panel">
          <h2>Danh mục</h2>
          <form className="inline-form" onSubmit={onAddCategory}>
            <input
              placeholder="Tên danh mục mới"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
            />
            <button className="btn btn-primary">Thêm</button>
          </form>
          <ul className="simple-list">
            {categories.map((c) => (
              <li key={c.id}>
                <span>{c.name}</span>
                <span className="row-actions">
                  <button
                    className="btn btn-sm"
                    onClick={() => {
                      const name = prompt('Tên danh mục:', c.name);
                      if (name?.trim()) renameCategory.mutate({ id: c.id, name: name.trim() });
                    }}
                  >
                    Sửa
                  </button>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => {
                      if (confirm(`Xóa danh mục "${c.name}"?`)) deleteCategory.mutate(c.id);
                    }}
                  >
                    Xóa
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <h2>{itemForm.id ? 'Sửa món' : 'Thêm món'}</h2>
          <form className="inline-form" onSubmit={onSaveItem}>
            <input
              placeholder="Tên món"
              value={itemForm.name}
              onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
            />
            <input
              placeholder="Giá (VND)"
              type="number"
              min={0}
              value={itemForm.price}
              onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
            />
            <select
              value={itemForm.categoryId}
              onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
            >
              <option value="">— Danh mục —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button className="btn btn-primary">{itemForm.id ? 'Lưu' : 'Thêm'}</button>
            {itemForm.id && (
              <button
                type="button"
                className="btn"
                onClick={() => setItemForm({ id: null, name: '', price: '', categoryId: '' })}
              >
                Hủy
              </button>
            )}
          </form>

          <table className="data-table">
            <thead>
              <tr>
                <th>Món</th>
                <th>Danh mục</th>
                <th>Giá</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className={item.active ? '' : 'inactive-row'}>
                  <td>{item.name}</td>
                  <td>{categories.find((c) => c.id === item.categoryId)?.name ?? '—'}</td>
                  <td>{formatMoney(item.price)}</td>
                  <td>{item.active ? 'Đang bán' : 'Ngừng bán'}</td>
                  <td className="row-actions">
                    <button
                      className="btn btn-sm"
                      onClick={() =>
                        setItemForm({
                          id: item.id,
                          name: item.name,
                          price: String(item.price),
                          categoryId: String(item.categoryId),
                        })
                      }
                    >
                      Sửa
                    </button>
                    <button className="btn btn-sm" onClick={() => toggleItem.mutate(item)}>
                      {item.active ? 'Ngừng bán' : 'Bán lại'}
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => {
                        if (confirm(`Xóa món "${item.name}"?`)) deleteItem.mutate(item.id);
                      }}
                    >
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
