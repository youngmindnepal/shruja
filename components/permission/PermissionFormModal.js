// components/permission/PermissionFormModal.jsx
'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import * as Icons from 'lucide-react';

const DEFAULT_CATEGORIES = [
  'User Management',
  'Role Management',
  'Permission Management',
  'Department Management',
  'Batch Management',
  'Faculty Management',
  'Student Management',
  'Course Management',
  'Dashboard',
  'Reports',
  'Settings',
  'General',
];

const ACTIONS = [
  { value: 'read', label: 'Read', icon: Icons.Eye },
  { value: 'create', label: 'Create', icon: Icons.PlusCircle },
  { value: 'update', label: 'Update', icon: Icons.Edit },
  { value: 'delete', label: 'Delete', icon: Icons.Trash2 },
  { value: 'manage', label: 'Manage', icon: Icons.Settings },
];

export default function PermissionFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  loading,
}) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    resource: '',
    action: '',
    category: 'General',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [isNewCategory, setIsNewCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);

  useEffect(() => {
    if (isOpen) fetchCategories();
  }, [isOpen]);

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ query: `query { permissions { category } }` }),
      });
      const data = await res.json();
      if (data.data?.permissions) {
        const existing = data.data.permissions
          .map((p) => p.category)
          .filter(Boolean);
        setCategories(
          [...new Set([...DEFAULT_CATEGORIES, ...existing])].sort()
        );
      }
    } catch {
      setCategories(DEFAULT_CATEGORIES);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    if (initialData?.id) {
      setFormData({
        name: initialData.name || '',
        description: initialData.description || '',
        resource: initialData.resource || '',
        action: initialData.action || '',
        category: initialData.category || 'General',
      });
    } else {
      setFormData({
        name: '',
        description: '',
        resource: '',
        action: '',
        category: 'General',
      });
    }
    setIsNewCategory(false);
    setNewCategory('');
    setErrors({});
  }, [initialData, isOpen]);

  const validate = () => {
    const e = {};
    if (!formData.name.trim()) e.name = 'Required';
    if (!formData.resource.trim()) e.resource = 'Required';
    if (!formData.action.trim()) e.action = 'Required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleChange = (field, value) => {
    const v =
      field === 'resource' || field === 'action' ? value.toLowerCase() : value;
    setFormData((p) => {
      const updated = { ...p, [field]: v };
      if ((field === 'resource' || field === 'action') && !initialData?.id) {
        const r = field === 'resource' ? v : p.resource;
        const a = field === 'action' ? v : p.action;
        if (r && a) updated.name = `${r}:${a}`;
      }
      return updated;
    });
    if (errors[field])
      setErrors((p) => {
        const n = { ...p };
        delete n[field];
        return n;
      });
  };

  const handleCategoryChange = (value) => {
    if (value === '__new__') {
      setIsNewCategory(true);
      setNewCategory('');
    } else {
      setIsNewCategory(false);
      setFormData((p) => ({ ...p, category: value }));
      setNewCategory('');
    }
  };

  const applyNewCategory = () => {
    if (newCategory.trim()) {
      setIsNewCategory(false);
      setFormData((p) => ({ ...p, category: newCategory.trim() }));
    }
  };

  const cancelNewCategory = () => {
    setIsNewCategory(false);
    setNewCategory('');
    setFormData((p) => ({ ...p, category: 'General' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setErrors({});
    try {
      // Just pass data to parent - parent handles GraphQL
      await onSubmit({
        name: formData.name.toLowerCase(),
        description: formData.description,
        resource: formData.resource,
        action: formData.action,
        category: formData.category,
      });
      onClose();
    } catch (err) {
      setErrors({ server: err.message || 'Error' });
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;
  const isDisabled = submitting || loading;
  const ActionIcon =
    ACTIONS.find((a) => a.value === formData.action)?.icon || Icons.Key;

  return (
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
        className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl border border-amber-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center px-6 py-4 border-b border-amber-100 sticky top-0 bg-white z-10 rounded-t-2xl">
          <h2 className="text-lg font-bold text-amber-600">
            {initialData?.id ? 'Edit Permission' : 'Create Permission'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-amber-50 rounded-lg"
            disabled={isDisabled}
          >
            <Icons.X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errors.server && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex items-center gap-2">
              <Icons.AlertCircle
                size={16}
                className="text-red-500 flex-shrink-0"
              />
              <span>{errors.server}</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">
                Resource *
              </label>
              <input
                type="text"
                value={formData.resource}
                onChange={(e) => handleChange('resource', e.target.value)}
                className={`w-full px-3 py-2 border rounded-xl text-sm ${
                  errors.resource ? 'border-red-300' : 'border-amber-200'
                }`}
                placeholder="e.g., users, batches"
                disabled={isDisabled || !!initialData?.id}
              />
              {errors.resource && (
                <p className="text-xs text-red-500 mt-1">{errors.resource}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">
                Action *
              </label>
              <select
                value={formData.action}
                onChange={(e) => handleChange('action', e.target.value)}
                className={`w-full px-3 py-2 border rounded-xl text-sm ${
                  errors.action ? 'border-red-300' : 'border-amber-200'
                }`}
                disabled={isDisabled || !!initialData?.id}
              >
                <option value="">Select</option>
                {ACTIONS.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
              {errors.action && (
                <p className="text-xs text-red-500 mt-1">{errors.action}</p>
              )}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Name *
            </label>
            <div className="relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2">
                <ActionIcon size={16} className="text-amber-500" />
              </div>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                className={`w-full pl-9 pr-3 py-2 border rounded-xl text-sm font-mono ${
                  errors.name ? 'border-red-300' : 'border-amber-200'
                }`}
                placeholder="resource:action"
                disabled={isDisabled}
              />
            </div>
            {errors.name && (
              <p className="text-xs text-red-500 mt-1">{errors.name}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Category
            </label>
            {!isNewCategory ? (
              <select
                value={formData.category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full px-3 py-2 border border-amber-200 rounded-xl text-sm"
                disabled={isDisabled}
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__new__">+ Add new...</option>
              </select>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="flex-1 px-3 py-2 border border-amber-200 rounded-xl text-sm"
                    placeholder="New category"
                    autoFocus
                    disabled={isDisabled}
                  />
                  <button
                    type="button"
                    onClick={cancelNewCategory}
                    className="px-3 py-2 border border-stone-300 rounded-xl text-sm"
                    disabled={isDisabled}
                  >
                    <Icons.X size={16} />
                  </button>
                </div>
                {newCategory.trim() && (
                  <button
                    type="button"
                    onClick={applyNewCategory}
                    className="text-xs text-amber-600 hover:text-amber-700 underline"
                  >
                    ✅ Use &quot;{newCategory.trim()}&quot;
                  </button>
                )}
              </div>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => handleChange('description', e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border border-amber-200 rounded-xl text-sm resize-none"
              placeholder="What does this permission allow?"
              disabled={isDisabled}
            />
          </div>
          <div className="flex gap-3 pt-4 border-t border-amber-100">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-stone-300 rounded-xl text-sm font-medium text-stone-700 hover:bg-stone-50"
              disabled={isDisabled}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 text-white rounded-xl text-sm font-medium bg-gradient-to-r from-amber-500 to-red-500 hover:from-amber-600 hover:to-red-600 flex items-center justify-center gap-2 disabled:opacity-50 shadow-md shadow-amber-500/20"
              disabled={isDisabled}
            >
              {submitting ? (
                <Icons.Loader2 size={16} className="animate-spin" />
              ) : (
                <>
                  <Icons.Save size={16} />{' '}
                  {initialData?.id ? 'Update' : 'Create'}
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
