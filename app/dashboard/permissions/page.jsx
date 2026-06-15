'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import * as Icons from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import PermissionFormModal from '@/components/permission/PermissionFormModal';

const PERMISSIONS_QUERY = `
  query GetPermissions {
    permissions { id name description resource action category _count { roles } }
  }
`;

const PERMISSION_QUERY = `
  query GetPermission($id: Int!) {
    permission(id: $id) { id name description resource action category _count { roles } }
  }
`;

const CREATE_PERMISSION_MUTATION = `
  mutation CreatePermission($name: String!, $description: String, $resource: String!, $action: String!, $category: String) {
    createPermission(name: $name, description: $description, resource: $resource, action: $action, category: $category) {
      id name description resource action category _count { roles }
    }
  }
`;

const UPDATE_PERMISSION_MUTATION = `
  mutation UpdatePermission($id: Int!, $name: String!, $description: String, $resource: String!, $action: String!, $category: String) {
    updatePermission(id: $id, name: $name, description: $description, resource: $resource, action: $action, category: $category) {
      id name description resource action category _count { roles }
    }
  }
`;

const DELETE_PERMISSION_MUTATION = `mutation DeletePermission($id: Int!) { deletePermission(id: $id) }`;

export default function PermissionsPage() {
  const { can, isLoading: permLoading } = usePermissions();
  const hasRead = can('permissions', 'read');
  const hasCreate = can('permissions', 'create');
  const hasUpdate = can('permissions', 'update');
  const hasDelete = can('permissions', 'delete');

  const [allPermissions, setAllPermissions] = useState([]);
  const [displayPermissions, setDisplayPermissions] = useState([]);
  const [showAll, setShowAll] = useState(true);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [modal, setModal] = useState({
    form: false,
    view: false,
    delete: false,
  });
  const [selectedPerm, setSelectedPerm] = useState(null);
  const [editingPerm, setEditingPerm] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [lastOp, setLastOp] = useState(null);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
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
      const o = data.errors[0]?.extensions?.originalError?.message;
      const t = data.errors[0]?.message;
      throw new Error(o && o !== 'Unexpected error.' ? o : t || 'Error');
    }
    return data;
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const r = await gql(PERMISSIONS_QUERY);
      if (mountedRef.current) {
        setAllPermissions(r.data?.permissions || []);
        setDisplayPermissions(r.data?.permissions || []);
        setShowAll(true);
        setLastOp(null);
      }
    } catch (e) {
      if (mountedRef.current) showToast('error', e.message);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [gql]);

  const fetchSingle = useCallback(
    async (id) => {
      try {
        const r = await gql(PERMISSION_QUERY, { id: parseInt(id) });
        return r.data?.permission || null;
      } catch {
        return null;
      }
    },
    [gql]
  );

  useEffect(() => {
    if (hasRead) fetchAll();
  }, [hasRead]);

  const categories = useMemo(
    () => [
      'all',
      ...new Set(allPermissions.map((p) => p.category).filter(Boolean)),
    ],
    [allPermissions]
  );

  const filteredPermissions = useMemo(() => {
    return displayPermissions.filter((p) => {
      if (
        search &&
        !p.name?.toLowerCase().includes(search.toLowerCase()) &&
        !p.resource?.toLowerCase().includes(search.toLowerCase())
      )
        return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter)
        return false;
      return true;
    });
  }, [displayPermissions, search, categoryFilter]);

  const groupedPermissions = useMemo(() => {
    const grouped = {};
    filteredPermissions.forEach((p) => {
      const cat = p.category || 'Uncategorized';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(p);
    });
    Object.keys(grouped).forEach((cat) =>
      grouped[cat].sort((a, b) => a.name?.localeCompare(b.name))
    );
    return grouped;
  }, [filteredPermissions]);

  const actionStyle = (action) => {
    const s = {
      create: 'bg-green-50 text-green-700',
      read: 'bg-blue-50 text-blue-700',
      update: 'bg-amber-50 text-amber-700',
      delete: 'bg-red-50 text-red-700',
      manage: 'bg-purple-50 text-purple-700',
    };
    return s[action?.toLowerCase()] || 'bg-stone-100 text-stone-700';
  };

  const actionIcon = (action) => {
    const i = {
      create: Icons.PlusCircle,
      read: Icons.Eye,
      update: Icons.Edit,
      delete: Icons.Trash2,
      manage: Icons.Settings,
    };
    const Icon = i[action?.toLowerCase()] || Icons.Key;
    return <Icon size={16} />;
  };

  const handleCreate = async (data) => {
    setFormLoading(true);
    try {
      const r = await gql(CREATE_PERMISSION_MUTATION, {
        name: data.name,
        description: data.description || null,
        resource: data.resource,
        action: data.action,
        category: data.category || null,
      });
      const newPerm = r.data?.createPermission;
      if (newPerm) {
        setAllPermissions((p) => [...p, newPerm]);
        setDisplayPermissions([newPerm]);
        setShowAll(false);
        setLastOp('created');
        showToast('success', 'Permission created. Refresh to see all.');
        setModal((p) => ({ ...p, form: false }));
      }
    } catch (e) {
      showToast('error', e.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleUpdate = async (data) => {
    if (!editingPerm) return;
    setFormLoading(true);
    try {
      const r = await gql(UPDATE_PERMISSION_MUTATION, {
        id: parseInt(editingPerm.id),
        name: data.name,
        description: data.description || null,
        resource: data.resource,
        action: data.action,
        category: data.category || null,
      });
      const updated = r.data?.updatePermission;
      if (updated) {
        setAllPermissions((p) =>
          p.map((x) => (x.id === updated.id ? updated : x))
        );
        setDisplayPermissions([updated]);
        setShowAll(false);
        setLastOp('updated');
        showToast('success', 'Permission updated. Refresh to see all.');
        setModal((p) => ({ ...p, form: false }));
        setEditingPerm(null);
      }
    } catch (e) {
      showToast('error', e.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedPerm) return;
    setDeleting(true);
    try {
      await gql(DELETE_PERMISSION_MUTATION, { id: parseInt(selectedPerm.id) });
      setAllPermissions((p) => p.filter((x) => x.id !== selectedPerm.id));
      setDisplayPermissions((p) => p.filter((x) => x.id !== selectedPerm.id));
      showToast('success', 'Permission deleted');
      setModal((p) => ({ ...p, delete: false }));
      setSelectedPerm(null);
    } catch (e) {
      showToast('error', e.message);
    } finally {
      setDeleting(false);
    }
  };

  if (permLoading || loading)
    return (
      <div className="flex-1 flex items-center justify-center bg-amber-50">
        <Icons.Loader2 size={32} className="animate-spin text-amber-500" />
      </div>
    );
  if (!hasRead)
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
      <div className="h-1 bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 flex-shrink-0" />

      <header className="bg-white border-b border-amber-100 flex-shrink-0">
        <div className="px-6 py-4">
          <nav className="flex items-center gap-2 text-xs text-stone-500 mb-2">
            <span>🏠 Dashboard</span>
            <Icons.ChevronRight size={12} className="text-amber-300" />
            <span className="text-amber-600 font-medium">
              Permission Management
            </span>
          </nav>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-xl font-bold text-amber-600">
                Permission Management
              </h1>
              <p className="text-sm text-stone-500">
                {showAll
                  ? `Total: ${allPermissions.length}`
                  : `Showing ${displayPermissions.length} ${lastOp} permission(s)`}
                {!showAll && (
                  <button
                    onClick={fetchAll}
                    className="ml-2 text-xs underline text-amber-500"
                  >
                    Refresh All
                  </button>
                )}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={fetchAll}
                className="px-3 py-2 text-sm font-medium text-amber-600 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 flex items-center gap-1.5"
              >
                <Icons.RefreshCw size={14} /> Refresh All
              </button>
              {hasCreate && (
                <button
                  onClick={() => {
                    setEditingPerm(null);
                    setModal((p) => ({ ...p, form: true }));
                  }}
                  className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-amber-500 to-red-500 rounded-xl flex items-center gap-1.5 shadow-md shadow-amber-500/20"
                >
                  <Icons.Plus size={16} /> Add Permission
                </button>
              )}
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <div className="relative flex-1">
              <Icons.Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-400"
                size={14}
              />
              <input
                type="text"
                placeholder="Search..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-amber-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-amber-200 rounded-xl bg-white text-stone-700"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === 'all' ? 'All Categories' : c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div
            className={`px-4 py-3 rounded-xl shadow-lg border text-sm ${
              toast.type === 'success'
                ? 'bg-green-50 border-green-200 text-green-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {toast.type === 'success' ? (
              <Icons.CheckCircle size={16} />
            ) : (
              <Icons.AlertCircle size={16} />
            )}{' '}
            {toast.text}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6">
        {Object.keys(groupedPermissions).length === 0 ? (
          <div className="text-center py-16 text-stone-400">
            <Icons.Key size={48} className="mx-auto mb-4 text-amber-200" />
            <p className="text-lg font-medium">No permissions found</p>
          </div>
        ) : (
          Object.entries(groupedPermissions).map(([category, perms]) => (
            <div key={category} className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Icons.FolderOpen size={18} className="text-amber-500" />
                <h2 className="text-lg font-semibold text-stone-800">
                  {category}
                </h2>
                <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-amber-50 text-amber-600">
                  {perms.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {perms.map((p) => {
                  const isHighlighted =
                    !showAll && displayPermissions.some((x) => x.id === p.id);
                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl border bg-white shadow-sm hover:shadow-md transition-all cursor-pointer overflow-hidden border-amber-100 ${
                        isHighlighted ? 'ring-2 ring-amber-400' : ''
                      }`}
                      onClick={() => {
                        setSelectedPerm(p);
                        setModal((prev) => ({ ...prev, view: true }));
                      }}
                    >
                      <div className="h-1 bg-gradient-to-r from-amber-400 to-orange-500" />
                      <div className="p-5">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div
                              className={`p-2 rounded-lg ${actionStyle(
                                p.action
                              )}`}
                            >
                              {actionIcon(p.action)}
                            </div>
                            <div>
                              <h3 className="font-semibold text-sm text-stone-800">
                                {p.name}
                              </h3>
                              {p.description && (
                                <p className="text-xs text-stone-400 mt-0.5 line-clamp-1">
                                  {p.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-xs mb-3">
                          <span className="text-stone-500">
                            Resource:{' '}
                            <span className="font-mono text-stone-700">
                              {p.resource}
                            </span>
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-medium text-xs ${actionStyle(
                              p.action
                            )}`}
                          >
                            {p.action}
                          </span>
                        </div>
                        <div className="pt-3 border-t border-amber-100 flex items-center justify-between">
                          <span className="text-xs text-stone-500">
                            Roles:{' '}
                            <strong className="text-amber-600">
                              {p._count?.roles || 0}
                            </strong>
                          </span>
                          <div
                            className="flex gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {hasUpdate && (
                              <button
                                onClick={() => {
                                  setEditingPerm(p);
                                  setModal((prev) => ({ ...prev, form: true }));
                                }}
                                className="p-1.5 text-blue-500 hover:bg-blue-50 rounded-lg"
                              >
                                <Icons.Edit size={14} />
                              </button>
                            )}
                            {hasDelete && (
                              <button
                                onClick={() => {
                                  setSelectedPerm(p);
                                  setModal((prev) => ({
                                    ...prev,
                                    delete: true,
                                  }));
                                }}
                                className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                              >
                                <Icons.Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      <PermissionFormModal
        isOpen={modal.form}
        onClose={() => {
          setModal((p) => ({ ...p, form: false }));
          setEditingPerm(null);
        }}
        onSubmit={editingPerm ? handleUpdate : handleCreate}
        initialData={editingPerm}
        loading={formLoading}
      />

      {modal.view && selectedPerm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          onClick={() => setModal((p) => ({ ...p, view: false }))}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 border border-amber-100 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-amber-600">
                {selectedPerm.name}
              </h3>
              <button onClick={() => setModal((p) => ({ ...p, view: false }))}>
                <Icons.X size={20} />
              </button>
            </div>
            <div className="space-y-3">
              {selectedPerm.description && (
                <div>
                  <label className="text-xs text-stone-500">Description</label>
                  <p className="text-sm text-stone-700">
                    {selectedPerm.description}
                  </p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-stone-500">Resource</label>
                  <p className="font-mono text-sm text-amber-600">
                    {selectedPerm.resource}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-stone-500">Action</label>
                  <span
                    className={`inline-block px-2 py-0.5 text-xs rounded-full font-medium mt-1 ${actionStyle(
                      selectedPerm.action
                    )}`}
                  >
                    {selectedPerm.action}
                  </span>
                </div>
                <div>
                  <label className="text-xs text-stone-500">Category</label>
                  <p className="text-sm">{selectedPerm.category || '-'}</p>
                </div>
                <div>
                  <label className="text-xs text-stone-500">
                    Used by Roles
                  </label>
                  <p className="text-xl font-bold text-amber-600">
                    {selectedPerm._count?.roles || 0}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-6 pt-4 border-t border-amber-100">
              {hasUpdate && (
                <button
                  onClick={() => {
                    setEditingPerm(selectedPerm);
                    setModal({ form: true, view: false, delete: false });
                  }}
                  className="flex-1 px-4 py-2 text-white rounded-xl text-sm bg-gradient-to-r from-amber-500 to-red-500"
                >
                  Edit
                </button>
              )}
              <button
                onClick={() => setModal((p) => ({ ...p, view: false }))}
                className="flex-1 px-4 py-2 border border-stone-300 rounded-xl text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {modal.delete && selectedPerm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          onClick={() => setModal((p) => ({ ...p, delete: false }))}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 border border-amber-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center">
                <Icons.AlertTriangle size={24} className="text-red-500" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-stone-900">
                  Delete Permission
                </h3>
                <p className="text-sm text-stone-500">This cannot be undone</p>
              </div>
            </div>
            <p className="mb-6 text-sm text-stone-600">
              Delete <strong>{selectedPerm.name}</strong>?
              {selectedPerm._count?.roles > 0 && (
                <span className="block mt-2 text-red-500">
                  Used by {selectedPerm._count.roles} role(s).
                </span>
              )}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setModal((p) => ({ ...p, delete: false }))}
                className="px-4 py-2 border border-stone-300 rounded-xl text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 text-white rounded-xl text-sm bg-gradient-to-r from-red-500 to-red-600 flex items-center gap-2 disabled:opacity-50"
              >
                {deleting ? (
                  <>
                    <Icons.Loader2 size={14} className="animate-spin" />{' '}
                    Deleting...
                  </>
                ) : (
                  'Delete'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .animate-slide-in {
          animation: slide-in 0.3s ease-out;
        }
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
      `}</style>
    </div>
  );
}
