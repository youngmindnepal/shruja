// components/batch/BatchFormModal.jsx
'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import * as Icons from 'lucide-react';

const ALL_DEPARTMENTS_QUERY = `
  query GetAllDepartments {
    departments(page: 1, limit: 200, status: "all") {
      departments {
        id
        name
        code
        status
      }
    }
  }
`;

const colors = {
  primary: {
    50: '#fff7ed',
    100: '#ffedd5',
    200: '#fed7aa',
    300: '#fdba74',
    400: '#fb923c',
    500: '#f97316',
    600: '#ea580c',
    700: '#c2410c',
  },
  success: { light: '#dcfce7', main: '#22c55e' },
  info: { light: '#eff6ff', main: '#3b82f6' },
  warning: { light: '#fefce8', main: '#f59e0b' },
  error: { light: '#fef2f2', main: '#ef4444' },
  neutral: {
    50: '#fafaf9',
    100: '#f5f5f4',
    200: '#e7e5e4',
    300: '#d6d3d1',
    400: '#a8a29e',
    500: '#78716c',
    600: '#57534e',
    700: '#44403c',
  },
};

export default function BatchFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  loading,
}) {
  const { data: session, status: sessionStatus } = useSession();
  const userRole = session?.user?.role || '';
  const userDepartmentIds = session?.user?.departmentIds || [];
  const isSystemAdmin = userRole === 'SYSTEM_ADMIN' || userRole === 'ADMIN';

  const [form, setForm] = useState({
    name: '',
    startDate: '',
    endDate: '',
    departmentIds: [],
    status: 'active',
  });
  const [errors, setErrors] = useState({});
  const [departments, setDepartments] = useState([]);
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [deptError, setDeptError] = useState(null);

  // GraphQL helper
  // components/batch/BatchFormModal.jsx
  // Update the gql function (around line 73-85)

  const gql = async (query, variables = {}) => {
    const res = await fetch('/api/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ query, variables }),
    });
    const data = await res.json();
    if (data.errors) {
      // Log full error details
      console.error(
        'BatchFormModal GraphQL Error:',
        JSON.stringify(data.errors, null, 2)
      );
      const errorMsg =
        data.errors[0]?.extensions?.originalError?.message ||
        data.errors[0]?.message ||
        'GraphQL Error';
      throw new Error(errorMsg);
    }
    return data.data;
  };

  const fetchDepartments = async () => {
    if (!session?.user) return;

    setLoadingDepts(true);
    setDeptError(null);

    try {
      const data = await gql(ALL_DEPARTMENTS_QUERY);
      const deptList = data.departments?.departments || [];

      if (deptList.length > 0) {
        setDepartments(deptList);

        // Auto-select logic for new batches
        if (!initialData) {
          if (!isSystemAdmin && userDepartmentIds.length > 0) {
            const assignedDeptIds = deptList
              .filter((d) => userDepartmentIds.includes(d.id))
              .map((d) => d.id.toString());
            if (assignedDeptIds.length > 0) {
              setForm((prev) => ({ ...prev, departmentIds: assignedDeptIds }));
            }
          } else if (isSystemAdmin && deptList.length === 1) {
            setForm((prev) => ({
              ...prev,
              departmentIds: [deptList[0].id.toString()],
            }));
          }
        }
      } else {
        setDepartments([]);
      }
    } catch (err) {
      console.error('Failed to fetch departments:', err);
      setDeptError(err.message);
    } finally {
      setLoadingDepts(false);
    }
  };

  useEffect(() => {
    if (isOpen && sessionStatus === 'authenticated') {
      fetchDepartments();
    }
  }, [isOpen, sessionStatus]);

  // components/batch/BatchFormModal.jsx
  // Fix the useEffect that sets form data (around line 145-162)
  // components/batch/BatchFormModal.jsx
  // Fix the formatDate helper to handle Unix timestamp strings

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        // Helper function to safely format date (handles timestamps, ISO strings, etc.)
        const formatDate = (dateValue) => {
          if (!dateValue) return '';
          try {
            // Handle numeric timestamps (as strings like "1677628800000")
            const numValue = Number(dateValue);
            let date;
            if (!isNaN(numValue) && numValue > 1000000000) {
              // It's a Unix timestamp (seconds or milliseconds)
              date = new Date(
                numValue > 9999999999 ? numValue : numValue * 1000
              );
            } else {
              date = new Date(dateValue);
            }
            // Check if date is valid
            if (isNaN(date.getTime())) return '';
            return date.toISOString().split('T')[0];
          } catch {
            return '';
          }
        };

        setForm({
          name: initialData.name || '',
          startDate: formatDate(initialData.startDate),
          endDate: formatDate(initialData.endDate),
          departmentIds:
            initialData.departments?.map((d) => d.id.toString()) || [],
          status: initialData.status || 'active',
        });
      } else {
        setForm({
          name: '',
          startDate: '',
          endDate: '',
          departmentIds: [],
          status: 'active',
        });
      }
      setErrors({});
    }
  }, [isOpen, initialData]);

  const validate = () => {
    const e = {};
    if (!form.name?.trim()) e.name = 'Batch name is required';
    if (!form.startDate) e.startDate = 'Start date is required';
    if (!form.endDate) e.endDate = 'End date is required';
    if (
      form.startDate &&
      form.endDate &&
      new Date(form.endDate) <= new Date(form.startDate)
    ) {
      e.endDate = 'End date must be after start date';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field])
      setErrors((prev) => {
        const u = { ...prev };
        delete u[field];
        return u;
      });
  };

  const handleDepartmentToggle = (deptId) => {
    setForm((prev) => {
      const ids = [...prev.departmentIds];
      const idx = ids.indexOf(deptId);
      if (idx === -1) ids.push(deptId);
      else ids.splice(idx, 1);
      return { ...prev, departmentIds: ids };
    });
  };

  const handleSelectAll = () => {
    setForm((prev) => ({
      ...prev,
      departmentIds:
        departments.length === prev.departmentIds.length
          ? []
          : departments.map((d) => d.id.toString()),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate() || loading) return;
    onSubmit({
      ...form,
      departmentIds: form.departmentIds.map((id) => parseInt(id)),
    });
  };

  if (!isOpen) return null;

  const allSelected =
    departments.length > 0 && form.departmentIds.length === departments.length;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={loading ? undefined : onClose}
      />
      <div
        className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border max-h-[90vh] overflow-y-auto"
        style={{ borderColor: colors.primary[100] }}
      >
        <div className="flex justify-between items-center mb-4">
          <h3
            className="text-lg font-bold"
            style={{ color: colors.primary[600] }}
          >
            {initialData ? 'Edit Batch' : 'Add Batch'}
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-orange-50"
            disabled={loading}
          >
            <Icons.X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Batch Name */}
          <div>
            <label className="block text-xs font-medium mb-1">
              Batch Name <span className="text-red-500">*</span>
            </label>
            <input
              value={form.name}
              onChange={(e) => handleChange('name', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg text-sm ${
                errors.name ? 'border-red-300 bg-red-50' : ''
              } ${loading ? 'opacity-50 bg-gray-50' : ''}`}
              placeholder="e.g., 2078 Batch"
              disabled={loading}
            />
            {errors.name && (
              <p className="text-xs text-red-500 mt-1">{errors.name}</p>
            )}
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">
                Start Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => handleChange('startDate', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg text-sm ${
                  errors.startDate ? 'border-red-300 bg-red-50' : ''
                } ${loading ? 'opacity-50 bg-gray-50' : ''}`}
                disabled={loading}
              />
              {errors.startDate && (
                <p className="text-xs text-red-500 mt-1">{errors.startDate}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                End Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => handleChange('endDate', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg text-sm ${
                  errors.endDate ? 'border-red-300 bg-red-50' : ''
                } ${loading ? 'opacity-50 bg-gray-50' : ''}`}
                disabled={loading}
              />
              {errors.endDate && (
                <p className="text-xs text-red-500 mt-1">{errors.endDate}</p>
              )}
            </div>
          </div>

          {/* Status */}
          <div>
            <label className="block text-xs font-medium mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) => handleChange('status', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg text-sm ${
                loading ? 'opacity-50 bg-gray-50' : ''
              }`}
              disabled={loading}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          {/* Departments */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium">
                Departments
                {isSystemAdmin && (
                  <span
                    className="ml-2 text-xs"
                    style={{ color: colors.success.main }}
                  >
                    (Admin - All departments available)
                  </span>
                )}
              </label>
              {departments.length > 0 && (
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-xs underline"
                  style={{ color: colors.primary[500] }}
                  disabled={loading}
                >
                  {allSelected ? 'Deselect All' : 'Select All'}
                </button>
              )}
            </div>

            {loadingDepts ? (
              <div
                className="flex items-center gap-2 text-xs py-3 px-3 rounded-lg"
                style={{
                  color: colors.neutral[400],
                  backgroundColor: colors.neutral[50],
                }}
              >
                <Icons.Loader2 size={12} className="animate-spin" /> Loading
                departments...
              </div>
            ) : deptError ? (
              <div
                className="text-xs py-2 p-3 rounded-lg"
                style={{
                  color: colors.error.main,
                  backgroundColor: colors.error.light,
                  border: `1px solid ${colors.error.main}20`,
                }}
              >
                <p className="font-medium mb-1">Error loading departments</p>
                <p>{deptError}</p>
                <button
                  onClick={fetchDepartments}
                  className="mt-2 underline text-xs"
                  style={{ color: colors.error.main }}
                >
                  Try again
                </button>
              </div>
            ) : departments.length === 0 ? (
              <div
                className="text-xs py-3 px-3 rounded-lg"
                style={{
                  color: colors.neutral[500],
                  backgroundColor: colors.warning.light,
                  border: `1px solid ${colors.warning.main}20`,
                }}
              >
                {sessionStatus !== 'authenticated' ? (
                  'Loading session...'
                ) : (
                  <div>
                    <p className="font-medium mb-2">No departments available</p>
                    {!isSystemAdmin && (
                      <div className="mt-2">
                        <p>Possible solutions:</p>
                        <ul className="list-disc pl-4 mt-1">
                          <li>Ask admin to assign you to departments</li>
                          <li>Check if departments exist in the system</li>
                          <li>Refresh the page and try again</li>
                        </ul>
                      </div>
                    )}
                    <button
                      onClick={fetchDepartments}
                      className="mt-2 underline text-xs"
                      style={{ color: colors.primary[500] }}
                    >
                      Refresh Departments
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div
                className="max-h-48 overflow-y-auto border rounded-lg"
                style={{ borderColor: colors.primary[200] }}
              >
                {departments.map((dept) => {
                  const isUserDept = userDepartmentIds.includes(dept.id);
                  return (
                    <label
                      key={dept.id}
                      className="flex items-center gap-2 px-3 py-2.5 hover:bg-orange-50 cursor-pointer text-sm transition-colors"
                      style={{
                        borderBottom: `1px solid ${colors.primary[100]}`,
                        backgroundColor: isUserDept
                          ? colors.primary[50]
                          : 'transparent',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={form.departmentIds.includes(
                          dept.id.toString()
                        )}
                        onChange={() =>
                          handleDepartmentToggle(dept.id.toString())
                        }
                        className="rounded accent-orange-500"
                        disabled={loading}
                      />
                      <span style={{ color: colors.neutral[700] }}>
                        {dept.name}
                      </span>
                      <span
                        className="text-xs"
                        style={{ color: colors.neutral[400] }}
                      >
                        ({dept.code})
                      </span>
                      {isUserDept && (
                        <span
                          className="text-xs px-1.5 py-0.5 rounded-full ml-auto"
                          style={{
                            backgroundColor: colors.info.light,
                            color: colors.info.main,
                          }}
                        >
                          Your Dept
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Buttons */}
          <div
            className="flex gap-3 pt-2 border-t"
            style={{ borderColor: colors.primary[100] }}
          >
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-xl text-sm"
              style={{ borderColor: colors.neutral[300] }}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 text-white rounded-xl text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#f97316,#ef4444)' }}
            >
              {loading ? (
                <>
                  <Icons.Loader2 size={14} className="animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Icons.Save size={14} /> {initialData ? 'Update' : 'Create'}{' '}
                  Batch
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
