// components/batch/ClassroomViewModal.jsx
'use client';

import { useState } from 'react';
import * as Icons from 'lucide-react';

export default function ClassroomViewModal({
  isOpen,
  onClose,
  batchName,
  classrooms,
  loading,
  onEdit,
  onDelete,
  onToggleStatus,
}) {
  const [deletingClassroom, setDeletingClassroom] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const COLORS = {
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

  const handleDeleteClick = (classroom) => {
    setDeletingClassroom(classroom);
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = () => {
    if (deletingClassroom && onDelete) onDelete(deletingClassroom);
    setShowDeleteConfirm(false);
    setDeletingClassroom(null);
  };

  if (!isOpen) return null;

  const activeCount = classrooms.filter((c) => c.status === 'active').length;
  const inactiveCount = classrooms.filter(
    (c) => c.status === 'inactive'
  ).length;

  return (
    <>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4">
        <div
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          onClick={onClose}
        />
        <div
          className="relative bg-white rounded-2xl shadow-2xl w-full max-w-7xl max-h-[90vh] flex flex-col border"
          style={{ borderColor: COLORS.primary[100] }}
        >
          {/* Header */}
          <div
            className="flex justify-between items-center px-4 py-4 border-b"
            style={{ borderColor: COLORS.primary[100] }}
          >
            <div>
              <h2
                className="text-lg font-bold"
                style={{ color: COLORS.primary[600] }}
              >
                Classrooms in {batchName}
              </h2>
              <p className="text-xs" style={{ color: COLORS.neutral[500] }}>
                {classrooms.length} classroom(s) |{' '}
                <span style={{ color: '#22c55e' }}>Active: {activeCount}</span>{' '}
                |{' '}
                <span style={{ color: '#f59e0b' }}>
                  Inactive: {inactiveCount}
                </span>
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-orange-50"
            >
              <Icons.X size={20} />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-auto p-4">
            {loading ? (
              <div className="flex justify-center py-12">
                <Icons.Loader2
                  size={32}
                  className="animate-spin"
                  style={{ color: COLORS.primary[500] }}
                />
              </div>
            ) : classrooms.length === 0 ? (
              <div
                className="text-center py-12"
                style={{ color: COLORS.neutral[500] }}
              >
                <Icons.Building
                  size={40}
                  className="mx-auto mb-3"
                  style={{ color: COLORS.primary[300] }}
                />
                <p className="text-lg font-medium">No classrooms yet</p>
              </div>
            ) : (
              <div className="overflow-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr style={{ backgroundColor: COLORS.primary[50] }}>
                      <th
                        className="px-2 py-2 text-left font-semibold"
                        style={{ color: COLORS.primary[700] }}
                      >
                        #
                      </th>
                      <th
                        className="px-2 py-2 text-left font-semibold"
                        style={{ color: COLORS.primary[700] }}
                      >
                        Classroom Name
                      </th>
                      <th
                        className="px-2 py-2 text-left font-semibold"
                        style={{ color: COLORS.primary[700] }}
                      >
                        Course
                      </th>
                      <th
                        className="px-2 py-2 text-left font-semibold"
                        style={{ color: COLORS.primary[700] }}
                      >
                        Semester
                      </th>
                      <th
                        className="px-2 py-2 text-left font-semibold"
                        style={{ color: COLORS.primary[700] }}
                      >
                        Department
                      </th>
                      <th
                        className="px-2 py-2 text-left font-semibold"
                        style={{ color: COLORS.primary[700] }}
                      >
                        Faculty
                      </th>
                      <th
                        className="px-2 py-2 text-center font-semibold"
                        style={{ color: COLORS.primary[700] }}
                      >
                        Students
                      </th>
                      <th
                        className="px-2 py-2 text-center font-semibold"
                        style={{ color: COLORS.primary[700] }}
                      >
                        Status
                      </th>
                      <th
                        className="px-2 py-2 text-center font-semibold"
                        style={{ color: COLORS.primary[700] }}
                      >
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {classrooms.map((c, i) => (
                      <tr
                        key={c.id}
                        className="hover:bg-orange-50 transition-colors"
                        style={{
                          borderBottom: `1px solid ${COLORS.primary[100]}`,
                        }}
                      >
                        <td
                          className="px-2 py-2"
                          style={{ color: COLORS.neutral[400] }}
                        >
                          {i + 1}
                        </td>
                        <td className="px-2 py-2">
                          <span
                            className="font-medium font-mono text-xs"
                            style={{ color: COLORS.neutral[800] }}
                          >
                            {c.name || 'Unnamed'}
                          </span>
                        </td>
                        <td className="px-2 py-2">
                          <span className="text-xs">
                            {c.courseName || c.course?.name || 'N/A'}
                          </span>
                          <span className="text-xs text-gray-400 ml-1">
                            ({c.courseCode || c.course?.code || 'N/A'})
                          </span>
                        </td>
                        <td className="px-2 py-2">Sem {c.semester || 'N/A'}</td>
                        <td className="px-2 py-2 text-xs">
                          {c.departmentName || c.department?.name || 'N/A'}
                        </td>
                        <td className="px-2 py-2 text-xs">
                          {c.facultyName || c.faculty?.name || 'Not Assigned'}
                        </td>
                        <td className="px-2 py-2 text-center font-medium">
                          {c.studentCount || 0}
                        </td>
                        <td className="px-2 py-2 text-center">
                          <button
                            onClick={() => onToggleStatus && onToggleStatus(c)}
                            className="px-2 py-0.5 text-xs rounded-full font-medium cursor-pointer hover:opacity-80"
                            style={{
                              backgroundColor:
                                c.status === 'active'
                                  ? COLORS.success.light
                                  : COLORS.warning.light,
                              color:
                                c.status === 'active'
                                  ? COLORS.success.main
                                  : COLORS.warning.main,
                            }}
                          >
                            {c.status || 'active'}
                          </button>
                        </td>
                        <td className="px-2 py-2 text-center">
                          <div className="flex gap-1 justify-center">
                            {onEdit && (
                              <button
                                onClick={() => onEdit(c)}
                                className="p-1 rounded hover:bg-blue-100"
                                style={{ color: COLORS.info.main }}
                                title="Edit"
                              >
                                <Icons.Edit size={12} />
                              </button>
                            )}
                            {onDelete && (
                              <button
                                onClick={() => handleDeleteClick(c)}
                                className="p-1 rounded hover:bg-red-100"
                                style={{ color: COLORS.error.main }}
                                title="Delete"
                              >
                                <Icons.Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && deletingClassroom && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowDeleteConfirm(false)}
          />
          <div
            className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border"
            style={{ borderColor: COLORS.primary[100] }}
          >
            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: COLORS.error.light }}
              >
                <Icons.AlertTriangle
                  size={24}
                  style={{ color: COLORS.error.main }}
                />
              </div>
              <div>
                <h3 className="text-lg font-bold">Delete Classroom</h3>
                <p className="text-sm" style={{ color: COLORS.neutral[500] }}>
                  This will remove all enrollments and sessions
                </p>
              </div>
            </div>
            <p className="mb-2 text-sm">
              Delete <strong>{deletingClassroom.name}</strong>?
            </p>
            {deletingClassroom.studentCount > 0 && (
              <div
                className="mb-4 p-2 rounded-lg"
                style={{ backgroundColor: COLORS.error.light }}
              >
                <p className="text-xs" style={{ color: COLORS.error.main }}>
                  ⚠ {deletingClassroom.studentCount} student(s) enrolled.
                </p>
              </div>
            )}
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 border rounded-xl text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-white rounded-xl text-sm"
                style={{
                  background: 'linear-gradient(135deg,#ef4444,#dc2626)',
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
