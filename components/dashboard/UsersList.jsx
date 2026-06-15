'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import * as Icons from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import UserFormModal from '@/components/user/UserFormModal';

const USERS_QUERY = `query GetUsers($search: String, $status: String, $role: String) { users(page:1, limit:1000, search:$search, status:$status, role:$role) { users { id name email phone profilePicture status role { id name } } pagination { totalItems } } }`;
const USER_QUERY = `query GetUser($id: Int!) { user(id: $id) { id name email phone profilePicture status createdAt role { id name } } }`;
const ROLES_QUERY = `query GetRoles { roles { id name } }`;
const DELETE_USER_MUTATION = `mutation DeleteUser($id: Int!) { deleteUser(id: $id) }`;
const PERMANENT_DELETE_MUTATION = `mutation PermanentDeleteUser($id: Int!) { permanentDeleteUser(id: $id) }`;
const CREATE_USER_MUTATION = `mutation CreateUser($name: String!, $email: String!, $password: String!, $phone: String, $roleId: Int!) { createUser(name: $name, email: $email, password: $password, phone: $phone, roleId: $roleId) { id name email phone profilePicture status createdAt role { id name } } }`;
const UPDATE_USER_MUTATION = `mutation UpdateUser($id: Int!, $name: String, $email: String, $phone: String, $status: String, $roleId: Int) { updateUser(id: $id, name: $name, email: $email, phone: $phone, status: $status, roleId: $roleId) { id } }`;

export default function UsersList() {
  const { data: session } = useSession();
  const { permissions, userRole, isLoading: permLoading } = usePermissions();
  const currentUserId = session?.user?.id;

  const perms = useMemo(
    () => ({
      read: userRole === 'SYSTEM_ADMIN' || permissions.includes('users:read'),
      create:
        userRole === 'SYSTEM_ADMIN' || permissions.includes('users:create'),
      edit: userRole === 'SYSTEM_ADMIN' || permissions.includes('users:update'),
      delete:
        userRole === 'SYSTEM_ADMIN' || permissions.includes('users:delete'),
    }),
    [userRole, permissions]
  );

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [modal, setModal] = useState({
    add: false,
    edit: false,
    delete: false,
  });
  const [recentUser, setRecentUser] = useState(null);
  const [showRecentOnly, setShowRecentOnly] = useState(false);

  const debounceRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(debounceRef.current);
    };
  }, []);

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3000);
  };

  const gql = useCallback(async (query, variables = {}) => {
    const res = await fetch('/api/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ query, variables }),
    });
    const data = await res.json();
    if (data.errors) {
      const orig = data.errors[0]?.extensions?.originalError?.message;
      const top = data.errors[0]?.message;
      throw new Error(
        orig && orig !== 'Unexpected error.' ? orig : top || 'An error occurred'
      );
    }
    return data;
  }, []);

  const fetchRoles = useCallback(async () => {
    try {
      const r = await gql(ROLES_QUERY);
      if (r.data?.roles && mountedRef.current) setRoles(r.data.roles);
    } catch (e) {}
  }, [gql]);
  const fetchAllUsers = useCallback(async () => {
    if (!mountedRef.current) return;
    setLoading(true);
    try {
      const r = await gql(USERS_QUERY, {
        search: search || null,
        status: statusFilter !== 'all' ? statusFilter : null,
        role: roleFilter !== 'all' ? roleFilter : null,
      });
      if (mountedRef.current && r.data?.users) {
        setUsers(r.data.users.users);
        setTotalItems(r.data.users.pagination.totalItems);
      }
    } catch (e) {
      if (mountedRef.current) showToast('error', e.message);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [search, statusFilter, roleFilter, gql]);
  const fetchUserById = useCallback(
    async (id) => {
      try {
        const r = await gql(USER_QUERY, { id: parseInt(id) });
        return r?.data?.user || null;
      } catch {
        return null;
      }
    },
    [gql]
  );

  const createUser = useCallback(
    async (data) => {
      setSubmitting(true);
      try {
        const r = await gql(CREATE_USER_MUTATION, {
          name: data.name,
          email: data.email,
          password: data.password,
          phone: data.phone || null,
          roleId: parseInt(data.roleId),
        });
        const newUser = r?.data?.createUser;
        if (newUser && mountedRef.current) {
          showToast('success', 'User created');
          setRecentUser(newUser);
          setShowRecentOnly(true);
          setTotalItems((p) => p + 1);
          setModal((p) => ({ ...p, add: false }));
          setUsers((prev) => [newUser, ...prev]);
        }
      } catch (e) {
        showToast('error', e.message);
      } finally {
        setSubmitting(false);
      }
    },
    [gql]
  );

  const updateUser = useCallback(
    async (data) => {
      if (!selectedUser) return;
      setSubmitting(true);
      try {
        const r = await gql(UPDATE_USER_MUTATION, {
          id: parseInt(selectedUser.id),
          name: data.name,
          email: data.email,
          phone: data.phone || null,
          status: data.status,
          roleId: data.roleId ? parseInt(data.roleId) : null,
        });
        if (r?.data?.updateUser?.id) {
          const full = await fetchUserById(r.data.updateUser.id);
          if (full && mountedRef.current) {
            showToast('success', 'User updated');
            setRecentUser(full);
            setShowRecentOnly(true);
            setUsers([full]);
          }
          setModal((p) => ({ ...p, edit: false }));
          setSelectedUser(null);
        }
      } catch (e) {
        showToast('error', e.message);
      } finally {
        setSubmitting(false);
      }
    },
    [selectedUser, gql, fetchUserById]
  );

  const deleteUser = useCallback(async () => {
    if (!selectedUser) return;
    setSubmitting(true);
    try {
      await gql(DELETE_USER_MUTATION, { id: parseInt(selectedUser.id) });
      showToast('success', 'User deactivated');
      setModal((p) => ({ ...p, delete: false }));
      setSelectedUser(null);
      setShowRecentOnly(false);
      setRecentUser(null);
      fetchAllUsers();
    } catch (e) {
      showToast('error', e.message);
    } finally {
      setSubmitting(false);
    }
  }, [selectedUser, gql, fetchAllUsers]);
  const permanentDelete = useCallback(async () => {
    if (!selectedUser) return;
    setSubmitting(true);
    try {
      await gql(PERMANENT_DELETE_MUTATION, { id: parseInt(selectedUser.id) });
      showToast('success', 'User permanently deleted');
      setModal((p) => ({ ...p, delete: false }));
      setSelectedUser(null);
      setShowRecentOnly(false);
      setRecentUser(null);
      fetchAllUsers();
    } catch (e) {
      showToast('error', e.message);
    } finally {
      setSubmitting(false);
    }
  }, [selectedUser, gql, fetchAllUsers]);

  const handleRefresh = useCallback(() => {
    setShowRecentOnly(false);
    setRecentUser(null);
    setSearch('');
    setStatusFilter('all');
    setRoleFilter('all');
    fetchAllUsers();
  }, [fetchAllUsers]);
  const openModal = (type, user = null) => {
    if (type === 'add') setSelectedUser(null);
    else if (user) setSelectedUser(user);
    setModal((p) => ({ ...p, [type]: true }));
  };
  const closeModal = (type) => {
    setModal((p) => ({ ...p, [type]: false }));
    if (type !== 'add') setSelectedUser(null);
  };

  useEffect(() => {
    fetchRoles();
    fetchAllUsers();
  }, []);
  useEffect(() => {
    if (showRecentOnly) return;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchAllUsers(), 400);
    return () => clearTimeout(debounceRef.current);
  }, [search, statusFilter, roleFilter, showRecentOnly]);

  const displayUsers = useMemo(
    () => (showRecentOnly && recentUser ? [recentUser] : users),
    [showRecentOnly, recentUser, users]
  );

  // Breadcrumb items
  const breadcrumbs = [
    { label: 'Dashboard', icon: '🏠', href: '/dashboard' },
    { label: 'User Management', active: true },
  ];

  if (permLoading)
    return (
      <div className="flex-1 flex items-center justify-center bg-amber-50">
        <Icons.Loader2 size={32} className="animate-spin text-amber-500" />
      </div>
    );
  if (!perms.read)
    return (
      <div className="flex-1 flex items-center justify-center bg-amber-50">
        <div className="text-center p-8 rounded-2xl bg-red-50 border border-red-200">
          <Icons.Lock size={28} className="text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-red-800">Access Denied</h2>
        </div>
      </div>
    );

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-amber-50">
      {/* Shruja Gradient Bar */}
      <div className="h-1 bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 flex-shrink-0" />

      <header className="bg-white border-b border-amber-100 flex-shrink-0">
        <div className="px-6 py-4">
          {/* Breadcrumbs */}
          <nav
            className="flex items-center gap-2 text-xs mb-2"
            aria-label="Breadcrumb"
          >
            <ol className="flex items-center gap-1.5">
              {breadcrumbs.map((crumb, index) => (
                <li key={index} className="flex items-center gap-1.5">
                  {index > 0 && (
                    <Icons.ChevronRight size={12} className="text-amber-300" />
                  )}
                  {crumb.href && !crumb.active ? (
                    <a
                      href={crumb.href}
                      className="flex items-center gap-1 text-gray-400 hover:text-amber-500 transition-colors"
                    >
                      <span>{crumb.icon}</span>
                      <span>{crumb.label}</span>
                    </a>
                  ) : (
                    <span
                      className={`flex items-center gap-1 font-medium ${
                        crumb.active ? 'text-amber-600' : 'text-gray-400'
                      }`}
                    >
                      {crumb.icon && <span>{crumb.icon}</span>}
                      <span>{crumb.label}</span>
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>

          {/* Title Row */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-xl font-bold text-amber-600">
                User Management
              </h1>
              <p className="text-sm text-gray-500">
                {showRecentOnly && recentUser
                  ? `Showing: ${recentUser.name}`
                  : `Total: ${totalItems} users`}
              </p>
            </div>
            <div className="flex gap-2 flex-wrap items-center">
              <div className="relative">
                <Icons.Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  size={14}
                />
                <input
                  type="text"
                  placeholder="Search..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 pr-3 py-2 text-sm border border-amber-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent w-36"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-sm border border-amber-200 rounded-xl bg-white text-gray-700"
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3 py-2 text-sm border border-amber-200 rounded-xl bg-white text-gray-700"
              >
                <option value="all">All Roles</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
              <button
                onClick={handleRefresh}
                className="px-3 py-2 text-sm font-medium text-amber-600 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 flex items-center gap-1.5"
              >
                <Icons.RefreshCw size={14} /> Refresh
              </button>
              {perms.create && (
                <button
                  onClick={() => openModal('add')}
                  className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-amber-500 to-red-500 rounded-xl flex items-center gap-1.5 shadow-md shadow-amber-500/20"
                >
                  <Icons.UserPlus size={16} /> Add User
                </button>
              )}
            </div>
          </div>
        </div>
        {showRecentOnly && recentUser && (
          <div className="px-6 py-2 bg-green-50 border-t border-green-200 flex items-center gap-2 text-sm">
            <Icons.CheckCircle size={14} className="text-green-500" />
            <span className="text-green-700">
              ✅ <strong>{recentUser.name}</strong> saved!
            </span>
            <button
              onClick={handleRefresh}
              className="ml-auto px-3 py-1 text-xs font-medium text-amber-600 bg-amber-50 border border-amber-200 rounded-lg"
            >
              Show All
            </button>
          </div>
        )}
      </header>

      {toast && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div
            className={`px-4 py-3 rounded-xl shadow-lg border flex items-center gap-2 text-sm ${
              toast.type === 'success'
                ? 'bg-green-50 border-green-200 text-green-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {toast.type === 'success' ? (
              <Icons.CheckCircle size={16} />
            ) : (
              <Icons.AlertCircle size={16} />
            )}
            {toast.text}
            <button onClick={() => setToast(null)}>
              <Icons.X size={14} />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-hidden p-6">
        <div className="bg-white rounded-2xl shadow-sm border border-amber-100 h-full flex flex-col">
          {loading ? (
            <div className="flex-1 flex items-center justify-center">
              <Icons.Loader2
                size={32}
                className="animate-spin text-amber-400"
              />
            </div>
          ) : displayUsers.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-gray-400">
              <div className="text-center">
                <Icons.Users
                  size={32}
                  className="mx-auto mb-2 text-amber-300"
                />
                <p className="font-medium text-gray-500">No users found</p>
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-gradient-to-r from-amber-50 to-orange-50">
                    {['User', 'Email', 'Role', 'Status', ''].map((h) => (
                      <th
                        key={h}
                        className={`px-6 py-3 text-xs font-semibold text-amber-700 uppercase tracking-wider border-b-2 border-amber-100 ${
                          h === '' ? 'text-center w-20' : 'text-left'
                        }`}
                      >
                        {h || 'Actions'}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-50">
                  {displayUsers.map((u) => (
                    <tr
                      key={u.id}
                      className={`transition-colors ${
                        recentUser?.id === u.id
                          ? 'bg-green-50'
                          : 'hover:bg-amber-50/50'
                      }`}
                    >
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          {u.profilePicture ? (
                            <img
                              src={u.profilePicture}
                              alt=""
                              className="w-8 h-8 rounded-full ring-2 ring-amber-200"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-red-500 flex items-center justify-center text-white text-xs font-semibold shadow-sm">
                              {u.name?.charAt(0)?.toUpperCase() || '?'}
                            </div>
                          )}
                          <span className="font-semibold text-gray-900">
                            {u.name}
                            {recentUser?.id === u.id && (
                              <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-green-100 text-green-700 rounded font-medium">
                                New
                              </span>
                            )}
                            {u.id === currentUserId && (
                              <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-amber-100 text-amber-700 rounded font-medium">
                                You
                              </span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-gray-600">{u.email}</td>
                      <td className="px-6 py-3.5">
                        <span className="px-2 py-1 text-xs font-medium rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          {u.role?.name?.replace(/_/g, ' ') || 'N/A'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-full ${
                            u.status === 'active'
                              ? 'bg-green-50 text-green-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              u.status === 'active'
                                ? 'bg-green-500'
                                : 'bg-red-500'
                            }`}
                          />
                          {u.status}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center justify-center gap-1">
                          {perms.edit && (
                            <button
                              onClick={() => openModal('edit', u)}
                              className="p-1.5 text-amber-500 hover:bg-amber-50 rounded-lg"
                              title="Edit"
                            >
                              <Icons.Edit size={16} />
                            </button>
                          )}
                          {perms.delete && u.id !== currentUserId && (
                            <button
                              onClick={() => openModal('delete', u)}
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                              title="Delete"
                            >
                              <Icons.Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <UserFormModal
        isOpen={modal.add}
        onClose={() => closeModal('add')}
        onSubmit={createUser}
        initialData={null}
        loading={submitting}
      />
      <UserFormModal
        isOpen={modal.edit}
        onClose={() => closeModal('edit')}
        onSubmit={updateUser}
        initialData={selectedUser}
        loading={submitting}
      />

      {modal.delete && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => closeModal('delete')}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-amber-100">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center">
                <Icons.AlertTriangle size={24} className="text-red-500" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Delete User</h3>
                <p className="text-sm text-gray-500">
                  {selectedUser.name} ({selectedUser.email})
                </p>
              </div>
            </div>
            <div className="space-y-2 mb-4">
              <button
                onClick={deleteUser}
                disabled={submitting}
                className="w-full p-3 text-left border border-amber-200 rounded-xl hover:bg-amber-50"
              >
                <div className="flex items-center gap-2">
                  <Icons.Archive size={18} className="text-amber-500" />
                  <span className="font-medium text-gray-900">Deactivate</span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5 ml-7">
                  Sets user to inactive. Reversible.
                </p>
              </button>
              <button
                onClick={permanentDelete}
                disabled={submitting}
                className="w-full p-3 text-left border border-red-200 rounded-xl hover:bg-red-50"
              >
                <div className="flex items-center gap-2">
                  <Icons.Trash2 size={18} className="text-red-500" />
                  <span className="font-medium text-gray-900">
                    Permanently Delete
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5 ml-7">
                  Completely removes user. Irreversible.
                </p>
              </button>
            </div>
            <button
              onClick={() => closeModal('delete')}
              disabled={submitting}
              className="w-full px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      <style jsx>{`
        @keyframes slide-in {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        .animate-slide-in {
          animation: slide-in 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}
