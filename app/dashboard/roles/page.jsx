// app/dashboard/roles/page.jsx
'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Icons from 'lucide-react';
import RoleFormModal from '@/components/role/RoleFormModal';
import PermissionManager from '@/components/permission/PermissionManager';
import RolePermissionsModal from '@/components/role/RolePermisssionsModal';
import { usePermissions } from '@/hooks/usePermissions';

const ROLES_QUERY = `
  query GetRoles {
    roles {
      id name description createdAt
      _count { users }
      permissions { permission { id name } }
    }
  }
`;

const PERMISSIONS_QUERY = `
  query GetPermissions {
    permissions { id name resource action category description }
  }
`;

const CREATE_ROLE_MUTATION = `
  mutation CreateRole($name: String!, $description: String) {
    createRole(name: $name, description: $description) {
      id name description createdAt
      _count { users }
      permissions { permission { id name } }
    }
  }
`;

const UPDATE_ROLE_MUTATION = `
  mutation UpdateRole($id: Int!, $name: String!, $description: String) {
    updateRole(id: $id, name: $name, description: $description) {
      id name description createdAt
      _count { users }
      permissions { permission { id name } }
    }
  }
`;

const DELETE_ROLE_MUTATION = `mutation DeleteRole($id: Int!) { deleteRole(id: $id) }`;

const UPDATE_ROLE_PERMISSIONS_MUTATION = `
  mutation UpdateRolePermissions($roleId: Int!, $permissionIds: [Int!]!) {
    updateRolePermissions(roleId: $roleId, permissionIds: $permissionIds)
  }
`;

export default function RolesPage() {
  const { can, isLoading: permLoading } = usePermissions();
  const hasRead = can('roles', 'read');
  const hasCreate = can('roles', 'create');
  const hasUpdate = can('roles', 'update');
  const hasDelete = can('roles', 'delete');
  const hasManagePerms = can('permissions', 'manage');

  const [roles, setRoles] = useState([]);
  const [displayRoles, setDisplayRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState(null);
  const [modal, setModal] = useState({
    role: false,
    permManager: false,
    rolePerms: false,
    delete: false,
  });
  const [editingRole, setEditingRole] = useState(null);
  const [selectedRole, setSelectedRole] = useState(null);
  const [roleToDelete, setRoleToDelete] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [recentRole, setRecentRole] = useState(null);
  const [showRecentOnly, setShowRecentOnly] = useState(false);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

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
    if (data.errors) {
      const o = data.errors[0]?.extensions?.originalError?.message;
      const t = data.errors[0]?.message;
      throw new Error(o && o !== 'Unexpected error.' ? o : t || 'Error');
    }
    return data;
  }, []);

  const fetchRoles = useCallback(async () => {
    setLoading(true);
    try {
      const r = await gql(ROLES_QUERY);
      const rolesData = r.data?.roles || [];
      if (mountedRef.current) {
        setRoles(rolesData);
        setDisplayRoles(rolesData);
        setShowRecentOnly(false);
        setRecentRole(null);
      }
    } catch (e) {
      if (mountedRef.current) showMessage('error', e.message);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [gql]);

  const fetchPermissions = useCallback(async () => {
    try {
      const r = await gql(PERMISSIONS_QUERY);
      if (mountedRef.current) setPermissions(r.data?.permissions || []);
    } catch {}
  }, [gql]);

  useEffect(() => {
    fetchRoles();
    fetchPermissions();
  }, []);

  // CREATE - Show only the new role
  const handleCreate = async (data) => {
    setFormLoading(true);
    try {
      const r = await gql(CREATE_ROLE_MUTATION, {
        name: data.name,
        description: data.description || null,
      });
      const newRole = r.data?.createRole;
      if (newRole && mountedRef.current) {
        setRecentRole(newRole);
        setShowRecentOnly(true);
        setDisplayRoles([newRole]);
        setRoles((p) => [newRole, ...p]);
        showMessage('success', 'Role created!');
        setModal((p) => ({ ...p, role: false }));
      }
    } catch (e) {
      showMessage('error', e.message);
    } finally {
      setFormLoading(false);
    }
  };

  // UPDATE - Show only the updated role
  const handleUpdate = async (roleId, data) => {
    setFormLoading(true);
    try {
      const r = await gql(UPDATE_ROLE_MUTATION, {
        id: roleId,
        name: data.name,
        description: data.description || null,
      });
      const updated = r.data?.updateRole;
      if (updated && mountedRef.current) {
        setRecentRole(updated);
        setShowRecentOnly(true);
        setDisplayRoles([updated]);
        setRoles((p) => p.map((x) => (x.id === updated.id ? updated : x)));
        showMessage('success', 'Role updated!');
        setModal((p) => ({ ...p, role: false }));
        setEditingRole(null);
      }
    } catch (e) {
      showMessage('error', e.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await gql(DELETE_ROLE_MUTATION, { id: roleToDelete.id });
      showMessage('success', 'Role deleted');
      setModal((p) => ({ ...p, delete: false }));
      setRoleToDelete(null);
      fetchRoles();
    } catch (e) {
      showMessage('error', e.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleUpdatePerms = async (roleId, permIds) => {
    try {
      await gql(UPDATE_ROLE_PERMISSIONS_MUTATION, {
        roleId,
        permissionIds: permIds,
      });
      showMessage('success', 'Permissions updated');
      setModal((p) => ({ ...p, rolePerms: false }));
      setSelectedRole(null);
      fetchRoles();
    } catch (e) {
      showMessage('error', e.message);
    }
  };

  const handleRefresh = useCallback(() => {
    setShowRecentOnly(false);
    setRecentRole(null);
    setSearch('');
    fetchRoles();
  }, [fetchRoles]);

  const displayData =
    showRecentOnly && recentRole ? [recentRole] : displayRoles;
  const filteredRoles = useMemo(
    () =>
      displayData.filter(
        (r) =>
          r.name.toLowerCase().includes(search.toLowerCase()) ||
          r.description?.toLowerCase().includes(search.toLowerCase())
      ),
    [displayData, search]
  );

  const iconBg = (name) =>
    name === 'SYSTEM_ADMIN'
      ? 'from-red-500 to-red-700'
      : name === 'ADMIN'
      ? 'from-orange-500 to-red-500'
      : 'from-amber-400 to-orange-500';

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
            <span className="text-amber-600 font-medium">Role Management</span>
          </nav>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-xl font-bold text-amber-600">
                Role Management
              </h1>
              <p className="text-sm text-stone-500">
                {showRecentOnly && recentRole
                  ? `Showing: ${recentRole.name}`
                  : `Total: ${roles.length} roles`}
              </p>
            </div>
            <div className="flex gap-2">
              {hasManagePerms && (
                <button
                  onClick={() => setModal((p) => ({ ...p, permManager: true }))}
                  className="px-4 py-2 text-white rounded-xl text-sm font-medium bg-gradient-to-r from-amber-500 to-red-500 flex items-center gap-1.5 shadow-md shadow-amber-500/20"
                >
                  <Icons.Key size={16} /> Permissions
                </button>
              )}
              {hasCreate && (
                <button
                  onClick={() => {
                    setEditingRole(null);
                    setModal((p) => ({ ...p, role: true }));
                  }}
                  className="px-4 py-2 text-white rounded-xl text-sm font-medium bg-gradient-to-r from-amber-500 to-red-500 flex items-center gap-1.5 shadow-md shadow-amber-500/20"
                >
                  <Icons.Plus size={16} /> Create Role
                </button>
              )}
            </div>
          </div>
          <div className="mt-4 flex gap-2 items-center">
            <div className="relative flex-1">
              <Icons.Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-400"
                size={16}
              />
              <input
                type="text"
                placeholder="Search roles..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm border border-amber-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <button
              onClick={handleRefresh}
              className="px-3 py-2 text-sm font-medium text-amber-600 bg-amber-50 border border-amber-200 rounded-xl hover:bg-amber-100 flex items-center gap-1.5"
            >
              <Icons.RefreshCw size={14} /> Refresh All
            </button>
          </div>
        </div>
        {showRecentOnly && recentRole && (
          <div className="px-6 py-2 bg-green-50 border-t border-green-200 flex items-center gap-2 text-sm">
            <Icons.CheckCircle size={14} className="text-green-500" />
            <span className="text-green-700">
              ✅ <strong>{recentRole.name}</strong> saved!
            </span>
            <button
              onClick={handleRefresh}
              className="ml-auto text-xs text-amber-600 underline"
            >
              Show All
            </button>
          </div>
        )}
      </header>

      {message && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div
            className={`px-4 py-3 rounded-xl shadow-lg border text-sm ${
              message.type === 'success'
                ? 'bg-green-50 border-green-200 text-green-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {message.type === 'success' ? (
              <Icons.CheckCircle size={16} />
            ) : (
              <Icons.AlertCircle size={16} />
            )}{' '}
            {message.text}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRoles.map((role, i) => {
            const isNew = recentRole?.id === role.id;
            return (
              <motion.div
                key={role.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`rounded-xl overflow-hidden bg-white border shadow-sm ${
                  isNew ? 'border-green-400' : 'border-amber-100'
                }`}
              >
                <div className="h-1 bg-gradient-to-r from-amber-400 via-orange-500 to-red-500" />
                <div className="p-5">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-2.5 rounded-xl text-white shadow-md bg-gradient-to-br ${iconBg(
                          role.name
                        )}`}
                      >
                        <Icons.Shield size={22} />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-stone-900">
                          {role.name.replace(/_/g, ' ')}
                          {isNew && (
                            <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-green-100 text-green-700 rounded font-medium">
                              New
                            </span>
                          )}
                        </h3>
                        {role.description && (
                          <p className="text-sm text-stone-500 mt-1">
                            {role.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      {hasManagePerms && (
                        <button
                          onClick={() => {
                            setSelectedRole(role);
                            setModal((p) => ({ ...p, rolePerms: true }));
                          }}
                          className="p-2 text-amber-500 hover:bg-amber-50 rounded-lg"
                        >
                          <Icons.Key size={18} />
                        </button>
                      )}
                      {hasUpdate && (
                        <button
                          onClick={() => {
                            setEditingRole(role);
                            setModal((p) => ({ ...p, role: true }));
                          }}
                          className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg"
                        >
                          <Icons.Edit size={18} />
                        </button>
                      )}
                      {hasDelete && role.name !== 'SYSTEM_ADMIN' && (
                        <button
                          onClick={() => {
                            setRoleToDelete(role);
                            setModal((p) => ({ ...p, delete: true }));
                          }}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                        >
                          <Icons.Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-stone-700">
                        Permissions
                      </span>
                      <span className="text-xs text-stone-500">
                        {role.permissions?.length || 0} total
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                      {role.permissions?.length > 0 ? (
                        <>
                          {role.permissions.slice(0, 6).map((rp) => (
                            <span
                              key={rp.permission.id}
                              className="px-2 py-1 rounded-lg text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200"
                            >
                              {rp.permission.name}
                            </span>
                          ))}
                          {role.permissions.length > 6 && (
                            <span className="px-2 py-1 rounded-lg text-xs font-medium bg-red-50 text-red-600 border border-red-200">
                              +{role.permissions.length - 6} more
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-xs italic text-stone-400">
                          No permissions
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 pt-4 grid grid-cols-2 gap-4 text-sm border-t border-amber-100">
                    <div>
                      <span className="text-stone-500">Users</span>
                      <p className="text-lg font-semibold text-amber-600">
                        {role._count?.users || 0}
                      </p>
                    </div>
                    <div>
                      <span className="text-stone-500">Created</span>
                      <p className="text-sm text-stone-600">
                        {new Date(role.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
        {filteredRoles.length === 0 && !loading && (
          <div className="text-center py-12">
            <div className="w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-4 bg-amber-50 border-2 border-dashed border-amber-200">
              <Icons.Shield size={40} className="text-amber-400" />
            </div>
            <h3 className="text-lg font-medium text-stone-900 mb-2">
              No roles found
            </h3>
            <p className="text-stone-500">
              {search ? 'Try adjusting your search' : 'Create your first role'}
            </p>
          </div>
        )}
      </div>

      <RoleFormModal
        isOpen={modal.role}
        onClose={() => {
          setModal((p) => ({ ...p, role: false }));
          setEditingRole(null);
        }}
        onSubmit={
          editingRole ? (d) => handleUpdate(editingRole.id, d) : handleCreate
        }
        initialData={editingRole}
        loading={formLoading}
      />
      {hasManagePerms && (
        <PermissionManager
          isOpen={modal.permManager}
          onClose={() => setModal((p) => ({ ...p, permManager: false }))}
          permissions={permissions}
          onPermissionsChange={fetchPermissions}
        />
      )}
      <RolePermissionsModal
        isOpen={modal.rolePerms}
        onClose={() => {
          setModal((p) => ({ ...p, rolePerms: false }));
          setSelectedRole(null);
        }}
        role={selectedRole}
        permissions={permissions}
        onUpdatePermissions={handleUpdatePerms}
      />

      <AnimatePresence>
        {modal.delete && roleToDelete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
            onClick={() => setModal((p) => ({ ...p, delete: false }))}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="max-w-md w-full p-6 rounded-xl bg-white border border-amber-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
                  <Icons.AlertTriangle size={32} className="text-red-500" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-center mb-2 text-stone-900">
                Delete Role
              </h3>
              <p className="text-center mb-4 text-sm text-stone-600">
                Delete <strong>{roleToDelete.name.replace(/_/g, ' ')}</strong>?
                {roleToDelete._count?.users > 0 && (
                  <span className="block mt-2 font-medium text-red-500">
                    Warning: {roleToDelete._count.users} user(s) assigned.
                  </span>
                )}
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setModal((p) => ({ ...p, delete: false }))}
                  disabled={deleting}
                  className="flex-1 px-4 py-2 border border-stone-300 rounded-xl text-stone-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex-1 px-4 py-2 text-white rounded-xl bg-gradient-to-r from-red-500 to-red-600 flex items-center justify-center gap-2 font-medium disabled:opacity-50"
                >
                  {deleting ? (
                    <>
                      <Icons.Loader2 size={18} className="animate-spin" />{' '}
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Icons.Trash2 size={18} /> Delete
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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
