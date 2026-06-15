// components/RoleFormModal.js
'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Icons from 'lucide-react';

export default function RoleFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  loading,
}) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        description: initialData.description || '',
      });
    } else {
      setFormData({
        name: '',
        description: '',
      });
    }
    setErrors({});
  }, [initialData, isOpen]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Role name is required';
    } else if (formData.name.length < 2) {
      newErrors.name = 'Role name must be at least 2 characters';
    } else if (!/^[A-Za-z0-9_]+$/.test(formData.name)) {
      newErrors.name =
        'Role name can only contain letters, numbers, and underscores';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    setSubmitting(true);
    try {
      await onSubmit(formData);
      onClose();
    } catch (error) {
      console.error('Form submission error:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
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
            className="rounded-2xl max-w-md w-full shadow-2xl overflow-hidden"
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
              style={{
                backgroundColor: '#ffffff',
                borderBottom: '1px solid #ffedd5',
              }}
            >
              <h2 className="text-xl font-bold" style={{ color: '#ea580c' }}>
                {initialData ? 'Edit Role' : 'Create New Role'}
              </h2>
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
              {/* Role Name */}
              <div>
                <label
                  className="block text-sm font-medium mb-2"
                  style={{ color: '#44403c' }}
                >
                  Role Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    handleChange('name', e.target.value.toUpperCase())
                  }
                  className="w-full px-4 py-2 border rounded-xl focus:outline-none transition-all"
                  style={{
                    borderColor: errors.name ? '#ef4444' : '#fed7aa',
                    backgroundColor: '#ffffff',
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
                  placeholder="e.g., ADMIN, MANAGER, EDITOR"
                  disabled={isDisabled}
                />
                {errors.name && (
                  <p className="mt-1 text-sm" style={{ color: '#ef4444' }}>
                    {errors.name}
                  </p>
                )}
                <p className="mt-1 text-xs" style={{ color: '#fb923c' }}>
                  Use uppercase letters, numbers, and underscores only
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
                <textarea
                  value={formData.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2 border rounded-xl focus:outline-none transition-all resize-none"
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
                  placeholder="Describe the purpose and permissions of this role..."
                  disabled={isDisabled}
                />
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
                      e.currentTarget.style.boxShadow =
                        '0 10px 15px -3px rgba(249, 115, 22, 0.3)';
                      e.currentTarget.style.transform = 'translateY(-1px)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isDisabled) {
                      e.currentTarget.style.background =
                        'linear-gradient(135deg, #f97316, #ef4444)';
                      e.currentTarget.style.boxShadow =
                        '0 4px 6px -1px rgba(249, 115, 22, 0.2)';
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
                      {initialData ? 'Update Role' : 'Create Role'}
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
