// components/permission/PermissionManager.jsx
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import * as Icons from 'lucide-react';
import PermissionFormModal from './PermissionFormModal';

const PERMISSIONS_QUERY = `query { permissions { id name description resource action category _count { roles } } }`;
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

export default function PermissionManager({
  isOpen,
  onClose,
  permissions,
  onPermissionsChange,
}) {
  const [localPerms, setLocalPerms] = useState([]);
  const [displayPerms, setDisplayPerms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState(null);
  const [recentPerm, setRecentPerm] = useState(null);
  const [showRecentOnly, setShowRecentOnly] = useState(false);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  useEffect(() => {
    if (permissions) {
      setLocalPerms(permissions);
      setDisplayPerms(permissions);
    }
  }, [permissions]);

  const showMessage = (type, text) => {
    setMessage({ type, text, id: Date.now() });
    setTimeout(() => setMessage(null), 3000);
  };

  const gql = useCallback(async (query, variables = {}) => {
    const res = await fetch('/api/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ query, variables }),
    });
    const data = await res.json();
    if (data.errors) throw new Error(data.errors[0].message);
    return data;
  }, []);

  const fetchAll = useCallback(async () => {
    try {
      const r = await gql(PERMISSIONS_QUERY);
      const perms = r.data?.permissions || [];
      setLocalPerms(perms);
      setDisplayPerms(perms);
      setShowRecentOnly(false);
      setRecentPerm(null);
      if (onPermissionsChange) onPermissionsChange();
    } catch (e) {
      showMessage('error', e.message);
    }
  }, [gql]);

  // CREATE - handles GraphQL, shows only new permission
  const handleCreate = async (data) => {
    setLoading(true);
    try {
      const r = await gql(CREATE_PERMISSION_MUTATION, {
        name: data.name,
        description: data.description || null,
        resource: data.resource,
        action: data.action,
        category: data.category || null,
      });
      const newPerm = r.data?.createPermission;
      if (newPerm && mountedRef.current) {
        setRecentPerm(newPerm);
        setShowRecentOnly(true);
        setDisplayPerms([newPerm]);
        setLocalPerms((p) => [newPerm, ...p]);
        showMessage('success', 'Permission created!');
        setEditing(null);
      }
    } catch (e) {
      showMessage('error', e.message);
      throw e;
    } finally {
      setLoading(false);
    }
  };

  // UPDATE - handles GraphQL, shows only updated permission
  const handleUpdate = async (data) => {
    if (!editing?.id) return;
    setLoading(true);
    try {
      const r = await gql(UPDATE_PERMISSION_MUTATION, {
        id: parseInt(editing.id),
        name: data.name,
        description: data.description || null,
        resource: data.resource,
        action: data.action,
        category: data.category || null,
      });
      const updated = r.data?.updatePermission;
      if (updated && mountedRef.current) {
        setRecentPerm(updated);
        setShowRecentOnly(true);
        setDisplayPerms([updated]);
        setLocalPerms((p) => p.map((x) => (x.id === updated.id ? updated : x)));
        showMessage('success', 'Permission updated!');
        setEditing(null);
      }
    } catch (e) {
      showMessage('error', e.message);
      throw e;
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setLoading(true);
    try {
      await gql(DELETE_PERMISSION_MUTATION, { id: parseInt(deleteTarget.id) });
      showMessage('success', 'Deleted');
      setDeleteTarget(null);
      fetchAll();
    } catch (e) {
      showMessage('error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = useCallback(() => {
    setShowRecentOnly(false);
    setRecentPerm(null);
    setSearch('');
    fetchAll();
  }, [fetchAll]);

  const filtered = (
    showRecentOnly && recentPerm ? [recentPerm] : displayPerms
  ).filter((p) => p.name?.toLowerCase().includes(search.toLowerCase()));
  const grouped = filtered.reduce((g, p) => {
    const c = p.category || 'General';
    if (!g[c]) g[c] = [];
    g[c].push(p);
    return g;
  }, {});

  if (!isOpen) return null;

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9 }}
          animate={{ scale: 1 }}
          exit={{ scale: 0.9 }}
          className="bg-white rounded-2xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-amber-100"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex justify-between items-center p-6 border-b border-amber-100">
            <div>
              <h2 className="text-xl font-bold text-amber-600">
                Permission Manager
              </h2>
              <p className="text-sm text-stone-500">
                {showRecentOnly && recentPerm
                  ? `Showing: ${recentPerm.name}`
                  : `${localPerms.length} permissions`}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-amber-50 rounded-lg"
            >
              <Icons.X size={20} />
            </button>
          </div>
          <div className="p-4 border-b border-amber-100 flex gap-3">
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
                className="w-full pl-9 pr-3 py-2 text-sm border border-amber-200 rounded-xl"
              />
            </div>
            <button
              onClick={handleRefresh}
              className="px-3 py-2 text-sm font-medium text-amber-600 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 flex items-center gap-1.5"
            >
              <Icons.RefreshCw size={14} /> Refresh All
            </button>
            <button
              onClick={() => setEditing({})}
              className="px-4 py-2 text-white rounded-xl text-sm font-medium bg-gradient-to-r from-amber-500 to-red-500 flex items-center gap-1.5 shadow-md shadow-amber-500/20"
            >
              <Icons.Plus size={16} /> New
            </button>
          </div>
          {showRecentOnly && recentPerm && (
            <div className="mx-6 mt-4 px-4 py-2 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700 flex items-center justify-between">
              <span>
                ✅ <strong>{recentPerm.name}</strong> saved!
              </span>
              <button
                onClick={handleRefresh}
                className="text-xs text-amber-600 underline"
              >
                Show All
              </button>
            </div>
          )}
          {message && (
            <div
              key={message.id}
              className={`mx-6 mt-4 px-4 py-2 rounded-lg text-sm flex items-center justify-between ${
                message.type === 'success'
                  ? 'bg-green-50 text-green-800 border border-green-200'
                  : 'bg-red-50 text-red-800 border border-red-200'
              }`}
            >
              {message.text}
              <button onClick={() => setMessage(null)}>
                <Icons.X size={14} />
              </button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-6">
            {Object.entries(grouped).map(([cat, perms]) => (
              <div key={cat} className="mb-6">
                <h3 className="text-sm font-semibold text-amber-600 mb-3 flex items-center gap-2">
                  <Icons.FolderOpen size={16} /> {cat}{' '}
                  <span className="text-xs bg-amber-50 px-2 py-0.5 rounded-full">
                    {perms.length}
                  </span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {perms.map((p) => {
                    const ac =
                      {
                        create: 'bg-green-50 text-green-700',
                        read: 'bg-blue-50 text-blue-700',
                        update: 'bg-amber-50 text-amber-700',
                        delete: 'bg-red-50 text-red-700',
                        manage: 'bg-purple-50 text-purple-700',
                      }[p.action] || 'bg-stone-50 text-stone-700';
                    const isNew = recentPerm?.id === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`bg-white border rounded-xl p-4 hover:shadow-md transition-shadow ${
                          isNew
                            ? 'border-green-400 bg-green-50'
                            : 'border-amber-100'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-stone-800">
                              {p.name}
                              {isNew && (
                                <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-green-100 text-green-700 rounded font-medium">
                                  New
                                </span>
                              )}
                            </p>
                            {p.description && (
                              <p className="text-xs text-stone-400 mt-1">
                                {p.description}
                              </p>
                            )}
                            <div className="flex gap-2 mt-2">
                              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                                {p.resource}
                              </span>
                              <span
                                className={`text-xs px-2 py-0.5 rounded-full ${ac}`}
                              >
                                {p.action}
                              </span>
                            </div>
                          </div>
                          <div className="flex gap-1">
                            <button
                              onClick={() => setEditing(p)}
                              className="p-1.5 text-blue-500 hover:bg-blue-50 rounded-lg"
                            >
                              <Icons.Edit size={14} />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(p)}
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                            >
                              <Icons.Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="text-center py-12 text-stone-400">
                <Icons.Key size={40} className="mx-auto mb-3 text-amber-200" />
                <p>No permissions found</p>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>

      <PermissionFormModal
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        onSubmit={editing?.id ? handleUpdate : handleCreate}
        initialData={editing?.id ? editing : null}
        loading={loading}
      />

      {deleteTarget && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 border border-amber-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center">
                <Icons.AlertTriangle size={28} className="text-red-500" />
              </div>
            </div>
            <h3 className="text-lg font-bold text-center text-stone-900 mb-2">
              Delete Permission
            </h3>
            <p className="text-center text-sm text-stone-600 mb-6">
              Delete <strong>{deleteTarget.name}</strong>?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="flex-1 px-4 py-2 border border-stone-300 rounded-xl text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={loading}
                className="flex-1 px-4 py-2 text-white bg-gradient-to-r from-red-500 to-red-600 rounded-xl text-sm disabled:opacity-50"
              >
                {loading ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </>
  );
}
