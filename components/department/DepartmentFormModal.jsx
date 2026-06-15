// components/department/DepartmentFormModal.jsx
'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Icons from 'lucide-react';

// GraphQL Queries - FIXED: Added required page argument
const USERS_QUERY = `
  query GetUsersForDropdown {
    users(page: 1, limit: 200, status: "active") {
      users {
        id
        name
        email
      }
    }
  }
`;

export default function DepartmentFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  loading,
}) {
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    status: 'active',
    headOfDepartmentId: '',
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [users, setUsers] = useState([]);
  const [fetchingUsers, setFetchingUsers] = useState(false);

  // Reset form when modal opens/closes or initialData changes
  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        code: initialData.code || '',
        description: initialData.description || '',
        status: initialData.status || 'active',
        headOfDepartmentId:
          initialData.headOfDepartmentId?.toString() ||
          initialData.headOfDepartment?.id?.toString() ||
          '',
      });
    } else {
      setFormData({
        name: '',
        code: '',
        description: '',
        status: 'active',
        headOfDepartmentId: '',
      });
    }
    setErrors({});
  }, [initialData, isOpen]);

  // Fetch users when modal opens
  useEffect(() => {
    if (isOpen) {
      fetchUsers();
    }
  }, [isOpen]);

  // GraphQL fetch helper
  const gql = async (query, variables = {}) => {
    const res = await fetch('/api/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ query, variables }),
    });
    const data = await res.json();
    if (data.errors) {
      throw new Error(data.errors[0]?.message || 'GraphQL Error');
    }
    return data.data;
  };

  const fetchUsers = async () => {
    setFetchingUsers(true);
    try {
      const data = await gql(USERS_QUERY);
      setUsers(data.users?.users || []);
    } catch (error) {
      console.error('Error fetching users:', error);
      // Silently fail - users will just see empty dropdown
      setUsers([]);
    } finally {
      setFetchingUsers(false);
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Department name is required';
    } else if (formData.name.length < 2) {
      newErrors.name = 'Department name must be at least 2 characters';
    } else if (formData.name.length > 100) {
      newErrors.name = 'Department name must be less than 100 characters';
    }

    if (!formData.code.trim()) {
      newErrors.code = 'Department code is required';
    } else if (formData.code.length < 2) {
      newErrors.code = 'Department code must be at least 2 characters';
    } else if (formData.code.length > 20) {
      newErrors.code = 'Department code must be less than 20 characters';
    } else if (!/^[A-Za-z0-9-]+$/.test(formData.code)) {
      newErrors.code = 'Code can only contain letters, numbers, and hyphens';
    }

    if (formData.description && formData.description.length > 500) {
      newErrors.description = 'Description must be less than 500 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const submitData = {
        ...formData,
        code: formData.code.toUpperCase(),
        headOfDepartmentId: formData.headOfDepartmentId
          ? parseInt(formData.headOfDepartmentId)
          : null,
      };
      await onSubmit(submitData);
      // Don't close modal here - let parent handle it after successful mutation
    } catch (error) {
      console.error('Form submission error:', error);
      // Keep modal open on error so user can fix and retry
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error for the field being edited
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const isDisabled = submitting || loading;

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 flex items-center justify-center z-50 p-4"
          style={{
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            backdropFilter: 'blur(4px)',
          }}
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden"
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #ffedd5',
              boxShadow: '0 25px 50px -12px rgba(249, 115, 22, 0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="flex justify-between items-center px-6 py-4"
              style={{ borderBottom: '1px solid #ffedd5' }}
            >
              <div>
                <h2 className="text-xl font-bold" style={{ color: '#ea580c' }}>
                  {initialData ? 'Edit Department' : 'Create Department'}
                </h2>
                <p className="text-xs mt-0.5" style={{ color: '#a8a29e' }}>
                  {initialData
                    ? 'Update department information'
                    : 'Add a new department to the system'}
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg transition-colors"
                style={{ color: '#78716c', backgroundColor: 'transparent' }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = '#fff7ed')
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = 'transparent')
                }
                disabled={isDisabled}
              >
                <Icons.X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {/* Department Name */}
              <div>
                <label
                  className="block text-sm font-medium mb-2"
                  style={{ color: '#44403c' }}
                >
                  Department Name *
                </label>
                <div className="relative">
                  <Icons.Building2
                    className="absolute left-3 top-1/2 -translate-y-1/2"
                    size={16}
                    style={{ color: '#fb923c' }}
                  />
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border rounded-xl focus:outline-none transition-all"
                    style={{
                      borderColor: errors.name ? '#ef4444' : '#fed7aa',
                      backgroundColor: errors.name ? '#fef2f2' : '#ffffff',
                      color: '#1c1917',
                    }}
                    onFocus={(e) => {
                      if (!errors.name) {
                        e.target.style.borderColor = '#fb923c';
                        e.target.style.boxShadow = '0 0 0 3px #ffedd5';
                      }
                    }}
                    onBlur={(e) => {
                      if (!errors.name) {
                        e.target.style.borderColor = '#fed7aa';
                        e.target.style.boxShadow = '';
                      }
                    }}
                    placeholder="e.g., Computer Science"
                    disabled={isDisabled}
                    autoFocus
                  />
                </div>
                {errors.name && (
                  <p
                    className="mt-1 text-sm flex items-center gap-1"
                    style={{ color: '#ef4444' }}
                  >
                    <Icons.AlertCircle size={14} />
                    {errors.name}
                  </p>
                )}
              </div>

              {/* Department Code */}
              <div>
                <label
                  className="block text-sm font-medium mb-2"
                  style={{ color: '#44403c' }}
                >
                  Department Code *
                </label>
                <div className="relative">
                  <Icons.Hash
                    className="absolute left-3 top-1/2 -translate-y-1/2"
                    size={16}
                    style={{ color: '#fb923c' }}
                  />
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) =>
                      handleChange('code', e.target.value.toUpperCase())
                    }
                    className="w-full pl-9 pr-4 py-2 border rounded-xl focus:outline-none transition-all font-mono"
                    style={{
                      borderColor: errors.code ? '#ef4444' : '#fed7aa',
                      backgroundColor: errors.code ? '#fef2f2' : '#ffffff',
                      color: '#1c1917',
                    }}
                    onFocus={(e) => {
                      if (!errors.code) {
                        e.target.style.borderColor = '#fb923c';
                        e.target.style.boxShadow = '0 0 0 3px #ffedd5';
                      }
                    }}
                    onBlur={(e) => {
                      if (!errors.code) {
                        e.target.style.borderColor = '#fed7aa';
                        e.target.style.boxShadow = '';
                      }
                    }}
                    placeholder="e.g., CS-DEPT"
                    disabled={isDisabled}
                  />
                </div>
                {errors.code && (
                  <p
                    className="mt-1 text-sm flex items-center gap-1"
                    style={{ color: '#ef4444' }}
                  >
                    <Icons.AlertCircle size={14} />
                    {errors.code}
                  </p>
                )}
                <p className="mt-1 text-xs" style={{ color: '#fb923c' }}>
                  Auto-converted to uppercase. Use letters, numbers, and hyphens
                  only.
                </p>
              </div>

              {/* Description */}
              <div>
                <label
                  className="block text-sm font-medium mb-2"
                  style={{ color: '#44403c' }}
                >
                  Description
                </label>
                <div className="relative">
                  <Icons.FileText
                    className="absolute left-3 top-3"
                    size={16}
                    style={{ color: '#fb923c' }}
                  />
                  <textarea
                    value={formData.description}
                    onChange={(e) =>
                      handleChange('description', e.target.value)
                    }
                    rows={3}
                    className="w-full pl-9 pr-4 py-2 border rounded-xl focus:outline-none transition-all resize-none"
                    style={{
                      borderColor: errors.description ? '#ef4444' : '#fed7aa',
                      backgroundColor: errors.description
                        ? '#fef2f2'
                        : '#ffffff',
                      color: '#1c1917',
                    }}
                    onFocus={(e) => {
                      if (!errors.description) {
                        e.target.style.borderColor = '#fb923c';
                        e.target.style.boxShadow = '0 0 0 3px #ffedd5';
                      }
                    }}
                    onBlur={(e) => {
                      if (!errors.description) {
                        e.target.style.borderColor = '#fed7aa';
                        e.target.style.boxShadow = '';
                      }
                    }}
                    placeholder="Describe the department's purpose and scope..."
                    disabled={isDisabled}
                    maxLength={500}
                  />
                </div>
                {errors.description ? (
                  <p
                    className="mt-1 text-sm flex items-center gap-1"
                    style={{ color: '#ef4444' }}
                  >
                    <Icons.AlertCircle size={14} />
                    {errors.description}
                  </p>
                ) : (
                  <p
                    className="mt-1 text-xs text-right"
                    style={{ color: '#a8a29e' }}
                  >
                    {formData.description.length}/500
                  </p>
                )}
              </div>

              {/* Status */}
              <div>
                <label
                  className="block text-sm font-medium mb-2"
                  style={{ color: '#44403c' }}
                >
                  Status
                </label>
                <div className="relative">
                  <Icons.ToggleLeft
                    className="absolute left-3 top-1/2 -translate-y-1/2"
                    size={16}
                    style={{ color: '#fb923c' }}
                  />
                  <select
                    value={formData.status}
                    onChange={(e) => handleChange('status', e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border rounded-xl focus:outline-none transition-all appearance-none"
                    style={{
                      borderColor: '#fed7aa',
                      backgroundColor: '#ffffff',
                      color: '#1c1917',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#fb923c';
                      e.target.style.boxShadow = '0 0 0 3px #ffedd5';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#fed7aa';
                      e.target.style.boxShadow = '';
                    }}
                    disabled={isDisabled}
                  >
                    <option value="active">🟢 Active</option>
                    <option value="inactive">🟡 Inactive</option>
                    <option value="archived">⚫ Archived</option>
                  </select>
                  <Icons.ChevronDown
                    className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    size={16}
                    style={{ color: '#fb923c' }}
                  />
                </div>
              </div>

              {/* Head of Department */}
              <div>
                <label
                  className="block text-sm font-medium mb-2"
                  style={{ color: '#44403c' }}
                >
                  Head of Department
                </label>
                <div className="relative">
                  <Icons.User
                    className="absolute left-3 top-1/2 -translate-y-1/2"
                    size={16}
                    style={{ color: '#fb923c' }}
                  />
                  <select
                    value={formData.headOfDepartmentId}
                    onChange={(e) =>
                      handleChange('headOfDepartmentId', e.target.value)
                    }
                    className="w-full pl-9 pr-4 py-2 border rounded-xl focus:outline-none transition-all appearance-none"
                    style={{
                      borderColor: '#fed7aa',
                      backgroundColor: '#ffffff',
                      color: '#1c1917',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#fb923c';
                      e.target.style.boxShadow = '0 0 0 3px #ffedd5';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#fed7aa';
                      e.target.style.boxShadow = '';
                    }}
                    disabled={isDisabled || fetchingUsers}
                  >
                    <option value="">
                      {fetchingUsers
                        ? 'Loading users...'
                        : 'None (Not Assigned)'}
                    </option>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name} ({user.email})
                      </option>
                    ))}
                  </select>
                  {fetchingUsers ? (
                    <Icons.Loader2
                      className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin"
                      size={16}
                      style={{ color: '#fb923c' }}
                    />
                  ) : (
                    <Icons.ChevronDown
                      className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      size={16}
                      style={{ color: '#fb923c' }}
                    />
                  )}
                </div>
                {users.length === 0 && !fetchingUsers && (
                  <p className="mt-1 text-xs" style={{ color: '#a8a29e' }}>
                    No active users available. You can assign a head later.
                  </p>
                )}
              </div>

              {/* Form Actions */}
              <div
                className="pt-4 flex gap-3"
                style={{ borderTop: '1px solid #ffedd5' }}
              >
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 px-4 py-2 border rounded-xl transition-all duration-200 font-medium"
                  style={{
                    borderColor: '#d6d3d1',
                    color: '#44403c',
                    backgroundColor: 'transparent',
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.backgroundColor = '#f5f5f4')
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.backgroundColor = 'transparent')
                  }
                  disabled={isDisabled}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isDisabled}
                  className="flex-1 px-4 py-2 text-white rounded-xl transition-all duration-200 flex items-center justify-center gap-2 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    background: 'linear-gradient(135deg, #f97316, #ef4444)',
                    boxShadow: '0 4px 6px -1px rgba(249, 115, 22, 0.2)',
                  }}
                  onMouseEnter={(e) => {
                    if (!isDisabled) {
                      e.currentTarget.style.background =
                        'linear-gradient(135deg, #ea580c, #dc2626)';
                      e.currentTarget.style.transform = 'translateY(-1px)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isDisabled) {
                      e.currentTarget.style.background =
                        'linear-gradient(135deg, #f97316, #ef4444)';
                      e.currentTarget.style.transform = 'translateY(0)';
                    }
                  }}
                >
                  {submitting ? (
                    <>
                      <Icons.Loader2 size={18} className="animate-spin" />
                      {initialData ? 'Updating...' : 'Creating...'}
                    </>
                  ) : (
                    <>
                      <Icons.Save size={18} />
                      {initialData ? 'Update Department' : 'Create Department'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
