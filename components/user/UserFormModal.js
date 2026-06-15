'use client';

import { useState, useEffect, useRef, useCallback, memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Icons from 'lucide-react';

const UserFormModal = memo(function UserFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  loading,
}) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    status: 'active',
    roleId: '',
  });
  const [errors, setErrors] = useState({});
  const [availableRoles, setAvailableRoles] = useState([]);
  const [rolesLoading, setRolesLoading] = useState(false);

  // Fetch roles when modal opens
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const fetchRoles = async () => {
      setRolesLoading(true);
      try {
        const res = await fetch('/api/graphql', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: `query GetRoles { roles { id name } }`,
          }),
        });
        const result = await res.json();
        if (!cancelled && result.data?.roles)
          setAvailableRoles(result.data.roles);
      } catch (e) {
        console.error('Error fetching roles:', e);
      } finally {
        if (!cancelled) setRolesLoading(false);
      }
    };

    fetchRoles();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Reset / pre-fill form when modal opens or initialData changes
  useEffect(() => {
    if (!isOpen) return;

    if (initialData) {
      const roleId = initialData.role?.id || initialData.roleId || '';
      setFormData({
        name: initialData.name || '',
        email: initialData.email || '',
        password: '',
        phone: initialData.phone || '',
        status: initialData.status || 'active',
        roleId: roleId ? roleId.toString() : '',
      });
    } else {
      setFormData({
        name: '',
        email: '',
        password: '',
        phone: '',
        status: 'active',
        roleId: '',
      });
    }
    setErrors({});
  }, [initialData, isOpen]);

  const handleChange = useCallback((field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      const e = { ...prev };
      delete e[field];
      return e;
    });
  }, []);

  const validate = useCallback(() => {
    const e = {};
    if (!formData.name?.trim()) e.name = 'Name is required';
    if (!formData.email?.trim()) {
      e.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      e.email = 'Email is invalid';
    }
    if (!initialData && !formData.password) {
      e.password = 'Password is required';
    } else if (formData.password && formData.password.length < 6) {
      e.password = 'Password must be at least 6 characters';
    }
    if (!formData.roleId) e.roleId = 'Please select a role';
    setErrors(e);
    return Object.keys(e).length === 0;
  }, [formData, initialData]);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (!validate()) return;

      // ✅ Just pass the validated form data to the parent.
      // ALL GraphQL calls happen in UsersList — never here.
      if (onSubmit)
        await onSubmit({
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password,
          phone: formData.phone || null,
          status: formData.status,
          roleId: formData.roleId,
        });
    },
    [formData, validate, onSubmit]
  );

  if (!isOpen) return null;

  const isDisabled = loading;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-indigo-100 px-6 py-4 flex justify-between items-center z-10 rounded-t-2xl">
          <h2 className="text-lg font-bold text-indigo-600">
            {initialData ? 'Edit User' : 'Create New User'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-gray-100 rounded-lg"
            disabled={isDisabled}
          >
            <Icons.X size={18} className="text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                errors.name ? 'border-red-500' : 'border-gray-300'
              }`}
              disabled={isDisabled}
              placeholder="Enter full name"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-red-600">{errors.name}</p>
            )}
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email Address *
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => handleChange('email', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                errors.email ? 'border-red-500' : 'border-gray-300'
              }`}
              disabled={isDisabled}
              placeholder="user@example.com"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-600">{errors.email}</p>
            )}
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password {!initialData && '*'}
            </label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => handleChange('password', e.target.value)}
              placeholder={
                initialData
                  ? 'Leave blank to keep current'
                  : 'Enter password (min 6 chars)'
              }
              className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                errors.password ? 'border-red-500' : 'border-gray-300'
              }`}
              disabled={isDisabled}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">{errors.password}</p>
            )}
          </div>

          {/* Phone */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => handleChange('phone', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              disabled={isDisabled}
              placeholder="+1 (555) 000-0000"
            />
          </div>

          {/* Status */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              value={formData.status}
              onChange={(e) => handleChange('status', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              disabled={isDisabled}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {/* Role */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Assign Role *
            </label>
            {rolesLoading ? (
              <div className="flex items-center gap-2 text-indigo-500 text-sm">
                <Icons.Loader2 size={14} className="animate-spin" /> Loading
                roles...
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {availableRoles.map((role) => {
                  const isSelected = formData.roleId === role.id.toString();
                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => handleChange('roleId', role.id.toString())}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        isSelected
                          ? 'bg-indigo-100 text-indigo-700 border-2 border-indigo-500'
                          : 'bg-gray-100 text-gray-600 border-2 border-transparent hover:bg-gray-200'
                      }`}
                      disabled={isDisabled}
                    >
                      {role.name.replace(/_/g, ' ')}
                    </button>
                  );
                })}
              </div>
            )}
            {errors.roleId && (
              <p className="mt-1 text-xs text-red-600">{errors.roleId}</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm font-medium text-gray-700"
              disabled={isDisabled}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
              disabled={isDisabled}
            >
              {loading ? (
                <>
                  <Icons.Loader2 size={16} className="animate-spin" />
                  {initialData ? 'Updating...' : 'Creating...'}
                </>
              ) : (
                <>
                  <Icons.Save size={16} />
                  {initialData ? 'Update User' : 'Create User'}
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
});

export default UserFormModal;
