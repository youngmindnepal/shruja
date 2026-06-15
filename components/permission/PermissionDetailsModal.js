// components/PermissionFormModal.js
'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Icons from 'lucide-react';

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
  const [dynamicCategories, setDynamicCategories] = useState([]);

  const defaultCategories = [
    'User Management',
    'Role Management',
    'Permission Management',
    'Department Management',
    'Menu Management',
    'Dashboard',
    'Profile',
    'Settings',
    'Content Management',
    'Reports',
    'General',
  ];

  const actions = [
    { value: 'read', label: 'Read (View)', icon: Icons.Eye },
    { value: 'create', label: 'Create (Add)', icon: Icons.PlusCircle },
    { value: 'update', label: 'Update (Edit)', icon: Icons.Edit },
    { value: 'delete', label: 'Delete (Remove)', icon: Icons.Trash2 },
    { value: 'manage', label: 'Manage (Full Access)', icon: Icons.Settings },
  ];

  const getSelectedActionIcon = () => {
    const selectedAction = actions.find((a) => a.value === formData.action);
    return selectedAction?.icon || Icons.Key;
  };

  const fetchCategories = async () => {
    try {
      const response = await fetch('/api/permissions/categories');
      if (response.ok) {
        const data = await response.json();
        if (data.categories && data.categories.length > 0) {
          const allCategories = [
            ...new Set([...defaultCategories, ...data.categories]),
          ];
          setDynamicCategories(allCategories.sort());
        } else {
          setDynamicCategories(defaultCategories);
        }
      } else {
        setDynamicCategories(defaultCategories);
      }
    } catch (error) {
      console.error('Error fetching categories:', error);
      setDynamicCategories(defaultCategories);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        description: initialData.description || '',
        resource: initialData.resource || '',
        action: initialData.action || '',
        category: initialData.category || 'General',
      });
      setIsNewCategory(false);
      setNewCategory('');
    } else {
      setFormData({
        name: '',
        description: '',
        resource: '',
        action: '',
        category: 'General',
      });
      setIsNewCategory(false);
      setNewCategory('');
    }
    setErrors({});
  }, [initialData, isOpen]);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Permission name is required';
    else if (!formData.name.includes(':'))
      newErrors.name =
        'Permission name must be in format "resource:action" (e.g., "users:read")';
    if (!formData.resource.trim()) newErrors.resource = 'Resource is required';
    if (!formData.action.trim()) newErrors.action = 'Action is required';
    if (isNewCategory && !newCategory.trim())
      newErrors.category = 'Please enter a category name';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setSubmitting(true);
    try {
      const generatedName = `${formData.resource}:${formData.action}`;
      const finalName =
        formData.name !== generatedName ? formData.name : generatedName;
      let finalCategory = formData.category;
      if (isNewCategory && newCategory.trim())
        finalCategory = newCategory.trim();
      await onSubmit({
        ...formData,
        name: finalName.toLowerCase(),
        resource: formData.resource.toLowerCase(),
        action: formData.action.toLowerCase(),
        category: finalCategory,
      });
      onClose();
    } catch (error) {
      console.error('Form submission error:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (field, value) => {
    let processedValue = value;
    if (field === 'resource' || field === 'action')
      processedValue = value.toLowerCase();
    setFormData((prev) => ({ ...prev, [field]: processedValue }));
    if (field === 'resource' || field === 'action') {
      const newResource =
        field === 'resource' ? processedValue : formData.resource;
      const newAction = field === 'action' ? processedValue : formData.action;
      if (newResource && newAction && !initialData) {
        setFormData((prev) => ({
          ...prev,
          name: `${newResource}:${newAction}`,
        }));
      }
    }
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
  };

  const handleCategoryChange = (value) => {
    if (value === 'new') {
      setIsNewCategory(true);
      setFormData((prev) => ({ ...prev, category: '' }));
    } else {
      setIsNewCategory(false);
      setFormData((prev) => ({ ...prev, category: value }));
      setNewCategory('');
    }
  };

  if (!isOpen) return null;

  const SelectedActionIcon = getSelectedActionIcon();
  const isDisabled = submitting || loading;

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
            className="rounded-2xl max-w-2xl w-full overflow-y-auto shadow-2xl"
            style={{
              maxHeight: '90vh',
              backgroundColor: '#ffffff',
              border: '1px solid #ffedd5',
              boxShadow: '0 25px 50px -12px rgba(249, 115, 22, 0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="sticky top-0 px-6 py-4 flex justify-between items-center z-10 rounded-t-2xl"
              style={{
                backgroundColor: '#ffffff',
                borderBottom: '1px solid #ffedd5',
              }}
            >
              <h2 className="text-xl font-bold" style={{ color: '#ea580c' }}>
                {initialData ? 'Edit Permission' : 'Create New Permission'}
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

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Resource and Action Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Resource */}
                <div>
                  <label
                    className="block text-sm font-medium mb-2"
                    style={{ color: '#44403c' }}
                  >
                    Resource *
                  </label>
                  <input
                    type="text"
                    value={formData.resource}
                    onChange={(e) => handleChange('resource', e.target.value)}
                    className="w-full px-4 py-2 border rounded-xl focus:outline-none transition-all"
                    style={{
                      borderColor: errors.resource ? '#ef4444' : '#fed7aa',
                      backgroundColor: '#ffffff',
                      color: '#1c1917',
                    }}
                    onFocus={(e) => {
                      if (!errors.resource) {
                        e.target.style.borderColor = '#fb923c';
                        e.target.style.boxShadow = '0 0 0 3px #ffedd5';
                      }
                    }}
                    onBlur={(e) => {
                      if (!errors.resource) {
                        e.target.style.borderColor = '#fed7aa';
                        e.target.style.boxShadow = '';
                      }
                    }}
                    placeholder="e.g., users, roles, departments"
                    disabled={isDisabled || !!initialData}
                  />
                  {errors.resource && (
                    <p className="mt-1 text-sm" style={{ color: '#ef4444' }}>
                      {errors.resource}
                    </p>
                  )}
                  <p className="mt-1 text-xs" style={{ color: '#fb923c' }}>
                    Automatically converted to lowercase
                  </p>
                </div>

                {/* Action */}
                <div>
                  <label
                    className="block text-sm font-medium mb-2"
                    style={{ color: '#44403c' }}
                  >
                    Action *
                  </label>
                  <select
                    value={formData.action}
                    onChange={(e) => handleChange('action', e.target.value)}
                    className="w-full px-4 py-2 border rounded-xl focus:outline-none transition-all"
                    style={{
                      borderColor: errors.action ? '#ef4444' : '#fed7aa',
                      backgroundColor: '#ffffff',
                      color: '#1c1917',
                    }}
                    onFocus={(e) => {
                      if (!errors.action) {
                        e.target.style.borderColor = '#fb923c';
                        e.target.style.boxShadow = '0 0 0 3px #ffedd5';
                      }
                    }}
                    onBlur={(e) => {
                      if (!errors.action) {
                        e.target.style.borderColor = '#fed7aa';
                        e.target.style.boxShadow = '';
                      }
                    }}
                    disabled={isDisabled || !!initialData}
                  >
                    <option value="">Select action</option>
                    {actions.map((action) => (
                      <option key={action.value} value={action.value}>
                        {action.label}
                      </option>
                    ))}
                  </select>
                  {errors.action && (
                    <p className="mt-1 text-sm" style={{ color: '#ef4444' }}>
                      {errors.action}
                    </p>
                  )}
                  <p className="mt-1 text-xs" style={{ color: '#fb923c' }}>
                    Actions are in lowercase format
                  </p>
                </div>
              </div>

              {/* Permission Name */}
              <div>
                <label
                  className="block text-sm font-medium mb-2"
                  style={{ color: '#44403c' }}
                >
                  Permission Name *
                </label>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2">
                    <SelectedActionIcon
                      size={18}
                      style={{ color: '#fb923c' }}
                    />
                  </div>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) =>
                      handleChange('name', e.target.value.toLowerCase())
                    }
                    className="w-full pl-10 pr-4 py-2 border rounded-xl focus:outline-none transition-all font-mono"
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
                    placeholder="users:read"
                    disabled={isDisabled}
                  />
                </div>
                {errors.name && (
                  <p className="mt-1 text-sm" style={{ color: '#ef4444' }}>
                    {errors.name}
                  </p>
                )}
                <p className="mt-1 text-xs" style={{ color: '#fb923c' }}>
                  Format: resource:action (e.g., users:read) - auto-converted to
                  lowercase
                </p>
              </div>

              {/* Category */}
              <div>
                <label
                  className="block text-sm font-medium mb-2"
                  style={{ color: '#44403c' }}
                >
                  Category
                </label>
                {!isNewCategory ? (
                  <div className="flex gap-2">
                    <select
                      value={formData.category}
                      onChange={(e) => handleCategoryChange(e.target.value)}
                      className="flex-1 px-4 py-2 border rounded-xl focus:outline-none transition-all"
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
                      {dynamicCategories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                      <option value="new">+ Add new category...</option>
                    </select>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value)}
                        placeholder="Enter new category name"
                        className="flex-1 px-4 py-2 border rounded-xl focus:outline-none transition-all"
                        style={{
                          borderColor: errors.category ? '#ef4444' : '#fed7aa',
                          backgroundColor: '#ffffff',
                          color: '#1c1917',
                        }}
                        onFocus={(e) => {
                          if (!errors.category) {
                            e.target.style.borderColor = '#fb923c';
                            e.target.style.boxShadow = '0 0 0 3px #ffedd5';
                          }
                        }}
                        onBlur={(e) => {
                          if (!errors.category) {
                            e.target.style.borderColor = '#fed7aa';
                            e.target.style.boxShadow = '';
                          }
                        }}
                        autoFocus
                        disabled={isDisabled}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewCategory(false);
                          setFormData((prev) => ({
                            ...prev,
                            category: initialData?.category || 'General',
                          }));
                          setNewCategory('');
                          setErrors((prev) => ({ ...prev, category: null }));
                        }}
                        className="px-3 py-2 border rounded-xl transition-colors"
                        style={{
                          borderColor: '#d6d3d1',
                          color: '#44403c',
                          backgroundColor: 'transparent',
                        }}
                        onMouseEnter={(e) =>
                          (e.currentTarget.style.backgroundColor = '#f5f5f4')
                        }
                        onMouseLeave={(e) =>
                          (e.currentTarget.style.backgroundColor =
                            'transparent')
                        }
                        disabled={isDisabled}
                      >
                        <Icons.X size={18} />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (newCategory.trim()) {
                          setIsNewCategory(false);
                          setFormData((prev) => ({
                            ...prev,
                            category: newCategory.trim(),
                          }));
                        }
                      }}
                      className="text-sm font-medium transition-colors"
                      style={{ color: '#ea580c' }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.color = '#c2410c')
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.color = '#ea580c')
                      }
                      disabled={!newCategory.trim()}
                    >
                      Use this category
                    </button>
                    <p className="text-xs" style={{ color: '#fb923c' }}>
                      Enter a custom category name for this permission
                    </p>
                  </div>
                )}
                {errors.category && (
                  <p className="mt-1 text-sm" style={{ color: '#ef4444' }}>
                    {errors.category}
                  </p>
                )}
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
                  placeholder="What does this permission allow?"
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
                  className="flex-1 px-4 py-2 text-white rounded-xl transition-all duration-200 flex items-center justify-center gap-2 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    background: 'linear-gradient(135deg, #f97316, #ef4444)',
                    boxShadow: '0 4px 6px -1px rgba(249, 115, 22, 0.2)',
                    opacity: isDisabled ? 0.5 : 1,
                    cursor: isDisabled ? 'not-allowed' : 'pointer',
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
                  disabled={isDisabled}
                >
                  {submitting ? (
                    <>
                      <Icons.Loader2 size={18} className="animate-spin" />{' '}
                      {initialData ? 'Updating...' : 'Creating...'}
                    </>
                  ) : (
                    <>
                      <Icons.Save size={18} />{' '}
                      {initialData ? 'Update Permission' : 'Create Permission'}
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
