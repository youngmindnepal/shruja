// components/role/RolePermissionsModal.jsx
'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Icons from 'lucide-react';

export default function RolePermissionsModal({
  isOpen,
  onClose,
  role,
  permissions,
  onUpdatePermissions,
}) {
  const [selectedPerms, setSelectedPerms] = useState([]);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [groupBy, setGroupBy] = useState('category');

  // Initialize selected permissions when role changes
  useEffect(() => {
    if (role?.permissions) {
      setSelectedPerms(role.permissions.map((rp) => rp.permission.id));
    } else {
      setSelectedPerms([]);
    }
  }, [role]);

  const togglePermission = (permId) => {
    setSelectedPerms((prev) =>
      prev.includes(permId)
        ? prev.filter((id) => id !== permId)
        : [...prev, permId]
    );
  };

  const handleSelectAll = () => {
    const permsToSelect = searchTerm
      ? filteredPermissions.map((p) => p.id)
      : permissions.map((p) => p.id);
    setSelectedPerms(permsToSelect);
  };

  const handleDeselectAll = () => {
    setSelectedPerms([]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onUpdatePermissions(role.id, selectedPerms);
      onClose();
    } catch (error) {
      console.error('Failed to update permissions:', error);
    } finally {
      setSaving(false);
    }
  };

  // Group permissions by category or resource
  const groupedPermissions = (permissions || []).reduce((acc, perm) => {
    const key =
      groupBy === 'category'
        ? perm.category || 'Other'
        : perm.resource || 'Other';
    if (!acc[key]) acc[key] = [];
    acc[key].push(perm);
    return acc;
  }, {});

  // Filter permissions based on search
  const filteredPermissions = (permissions || []).filter(
    (perm) =>
      perm.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      perm.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      perm.resource?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      perm.category?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Filter grouped permissions
  const filteredGroupedPermissions = Object.entries(groupedPermissions).reduce(
    (acc, [key, perms]) => {
      const filtered = perms.filter(
        (perm) =>
          perm.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          perm.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          perm.resource?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          perm.category?.toLowerCase().includes(searchTerm.toLowerCase())
      );
      if (filtered.length > 0) acc[key] = filtered;
      return acc;
    },
    {}
  );

  const getCategoryColor = (category) => {
    const colors = {
      users: 'from-blue-400 to-blue-600',
      roles: 'from-amber-400 to-orange-500',
      permissions: 'from-purple-400 to-purple-600',
      dashboard: 'from-green-400 to-green-600',
      reports: 'from-pink-400 to-pink-600',
      settings: 'from-gray-400 to-gray-600',
      content: 'from-teal-400 to-teal-600',
      analytics: 'from-indigo-400 to-indigo-600',
    };
    return colors[category?.toLowerCase()] || 'from-amber-400 to-orange-500';
  };

  const getActionColor = (action) => {
    const colors = {
      create: 'bg-green-50 text-green-600 border-green-200',
      read: 'bg-blue-50 text-blue-600 border-blue-200',
      update: 'bg-amber-50 text-amber-600 border-amber-200',
      delete: 'bg-red-50 text-red-600 border-red-200',
      manage: 'bg-purple-50 text-purple-600 border-purple-200',
    };
    return (
      colors[action?.toLowerCase()] ||
      'bg-stone-50 text-stone-600 border-stone-200'
    );
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="max-w-2xl w-full max-h-[85vh] bg-white rounded-2xl shadow-2xl border border-amber-100 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex-shrink-0 p-6 border-b border-amber-100">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md">
                    <Icons.Key size={20} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-stone-900">
                      Manage Permissions
                    </h2>
                    <p className="text-sm text-stone-500">
                      Role:{' '}
                      <span className="font-medium text-amber-600">
                        {role?.name?.replace(/_/g, ' ')}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-stone-100 rounded-lg transition-colors"
                  disabled={saving}
                >
                  <Icons.X size={20} className="text-stone-500" />
                </button>
              </div>

              {/* Search and Controls */}
              <div className="flex gap-2 items-center">
                <div className="relative flex-1">
                  <Icons.Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-400"
                    size={16}
                  />
                  <input
                    type="text"
                    placeholder="Search permissions..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-sm border border-amber-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
                <select
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value)}
                  className="px-3 py-2 text-sm border border-amber-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                >
                  <option value="category">By Category</option>
                  <option value="resource">By Resource</option>
                </select>
              </div>

              {/* Quick Actions */}
              <div className="flex gap-2 mt-3">
                <button
                  onClick={handleSelectAll}
                  className="px-3 py-1.5 text-xs font-medium text-amber-600 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100"
                >
                  Select All
                </button>
                <button
                  onClick={handleDeselectAll}
                  className="px-3 py-1.5 text-xs font-medium text-stone-600 bg-stone-50 border border-stone-200 rounded-lg hover:bg-stone-100"
                >
                  Deselect All
                </button>
                <div className="ml-auto text-xs text-stone-500 self-center">
                  {selectedPerms.length} of {permissions.length} selected
                </div>
              </div>
            </div>

            {/* Permissions List */}
            <div className="flex-1 overflow-y-auto p-6">
              {searchTerm ? (
                // Flat list when searching
                <div className="space-y-2">
                  {filteredPermissions.map((perm) => (
                    <motion.label
                      key={perm.id}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                        selectedPerms.includes(perm.id)
                          ? 'border-amber-400 bg-amber-50 shadow-sm'
                          : 'border-amber-100 hover:bg-amber-50/50'
                      }`}
                    >
                      <div className="relative mt-0.5">
                        <input
                          type="checkbox"
                          checked={selectedPerms.includes(perm.id)}
                          onChange={() => togglePermission(perm.id)}
                          className="sr-only"
                        />
                        <div
                          className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
                            selectedPerms.includes(perm.id)
                              ? 'bg-amber-500 border-amber-500'
                              : 'border-amber-300 bg-white'
                          }`}
                        >
                          {selectedPerms.includes(perm.id) && (
                            <Icons.Check size={12} className="text-white" />
                          )}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm text-stone-800">
                            {perm.name.replace(/_/g, ' ')}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-medium rounded border ${getActionColor(
                              perm.action
                            )}`}
                          >
                            {perm.action}
                          </span>
                          <span className="px-1.5 py-0.5 text-[10px] font-medium bg-stone-50 text-stone-500 rounded border border-stone-200">
                            {perm.resource}
                          </span>
                        </div>
                        {perm.description && (
                          <p className="text-xs text-stone-500 mt-0.5">
                            {perm.description}
                          </p>
                        )}
                        {perm.category && (
                          <div className="flex gap-2 mt-1">
                            <span className="text-[10px] text-stone-400 flex items-center gap-1">
                              <Icons.Folder size={10} />
                              {perm.category}
                            </span>
                          </div>
                        )}
                      </div>
                      {selectedPerms.includes(perm.id) && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="flex-shrink-0"
                        >
                          <Icons.CheckCircle
                            size={18}
                            className="text-green-500"
                          />
                        </motion.div>
                      )}
                    </motion.label>
                  ))}
                  {filteredPermissions.length === 0 && (
                    <div className="text-center py-8 text-stone-400">
                      <Icons.Search size={32} className="mx-auto mb-2" />
                      <p>No permissions match your search</p>
                    </div>
                  )}
                </div>
              ) : (
                // Grouped list
                <div className="space-y-6">
                  {Object.entries(filteredGroupedPermissions).length > 0 ? (
                    Object.entries(filteredGroupedPermissions).map(
                      ([group, perms]) => (
                        <div key={group}>
                          <div className="flex items-center gap-2 mb-3">
                            <div
                              className={`h-1 w-6 rounded-full bg-gradient-to-r ${getCategoryColor(
                                group
                              )}`}
                            />
                            <h3 className="text-sm font-semibold text-stone-700 uppercase tracking-wider">
                              {group}
                            </h3>
                            <span className="text-xs text-stone-400">
                              ({perms.length})
                            </span>
                          </div>
                          <div className="space-y-2 pl-4">
                            {perms.map((perm) => (
                              <motion.label
                                key={perm.id}
                                whileHover={{ scale: 1.01 }}
                                whileTap={{ scale: 0.99 }}
                                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                                  selectedPerms.includes(perm.id)
                                    ? 'border-amber-400 bg-amber-50 shadow-sm'
                                    : 'border-amber-100 hover:bg-amber-50/50'
                                }`}
                              >
                                <div className="relative mt-0.5">
                                  <input
                                    type="checkbox"
                                    checked={selectedPerms.includes(perm.id)}
                                    onChange={() => togglePermission(perm.id)}
                                    className="sr-only"
                                  />
                                  <div
                                    className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
                                      selectedPerms.includes(perm.id)
                                        ? 'bg-amber-500 border-amber-500'
                                        : 'border-amber-300 bg-white'
                                    }`}
                                  >
                                    {selectedPerms.includes(perm.id) && (
                                      <Icons.Check
                                        size={12}
                                        className="text-white"
                                      />
                                    )}
                                  </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-medium text-sm text-stone-800">
                                      {perm.name.replace(/_/g, ' ')}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 text-[10px] font-medium rounded border ${getActionColor(
                                        perm.action
                                      )}`}
                                    >
                                      {perm.action}
                                    </span>
                                    <span className="px-1.5 py-0.5 text-[10px] font-medium bg-stone-50 text-stone-500 rounded border border-stone-200">
                                      {perm.resource}
                                    </span>
                                  </div>
                                  {perm.description && (
                                    <p className="text-xs text-stone-500 mt-0.5">
                                      {perm.description}
                                    </p>
                                  )}
                                  {perm.category && (
                                    <div className="flex gap-2 mt-1">
                                      <span className="text-[10px] text-stone-400 flex items-center gap-1">
                                        <Icons.Folder size={10} />
                                        {perm.category}
                                      </span>
                                    </div>
                                  )}
                                </div>
                                {selectedPerms.includes(perm.id) && (
                                  <motion.div
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    className="flex-shrink-0"
                                  >
                                    <Icons.CheckCircle
                                      size={18}
                                      className="text-green-500"
                                    />
                                  </motion.div>
                                )}
                              </motion.label>
                            ))}
                          </div>
                        </div>
                      )
                    )
                  ) : (
                    <div className="text-center py-8 text-stone-400">
                      <Icons.Shield size={32} className="mx-auto mb-2" />
                      <p>No permissions available</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex-shrink-0 p-6 border-t border-amber-100 bg-stone-50 rounded-b-2xl">
              <div className="flex gap-3">
                <button
                  onClick={onClose}
                  disabled={saving}
                  className="flex-1 px-4 py-2.5 border border-stone-300 rounded-xl text-stone-700 font-medium hover:bg-white transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 px-4 py-2.5 text-white rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 font-medium hover:from-amber-600 hover:to-orange-600 transition-all flex items-center justify-center gap-2 shadow-md shadow-amber-500/20 disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Icons.Loader2 size={18} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Icons.Save size={18} />
                      Save Permissions ({selectedPerms.length})
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
