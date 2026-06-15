// app/dashboard/departments/page.jsx
'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSession } from 'next-auth/react';
import * as Icons from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import DepartmentFormModal from '@/components/department/DepartmentFormModal';
import CourseFormModal from '@/components/department/CourseFormModal';

// GraphQL Queries
const DEPARTMENTS_QUERY = `
  query GetDepartments($page: Int!, $limit: Int, $search: String, $status: String) {
    departments(page: $page, limit: $limit, search: $search, status: $status) {
      departments {
        id
        name
        code
        description
        status
        createdAt
        updatedAt
        headOfDepartment {
          id
          name
          email
        }
        _count {
          users
          courses
          preadmissions
        }
      }
      pagination {
        currentPage
        totalPages
        totalItems
        itemsPerPage
      }
    }
  }
`;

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

const CREATE_DEPARTMENT_MUTATION = `
  mutation CreateDepartment($name: String!, $code: String!, $description: String, $headOfDepartmentId: Int) {
    createDepartment(name: $name, code: $code, description: $description, headOfDepartmentId: $headOfDepartmentId) {
      id
      name
      code
      description
      status
      headOfDepartment {
        id
        name
      }
      _count {
        users
        courses
        preadmissions
      }
    }
  }
`;

const UPDATE_DEPARTMENT_MUTATION = `
  mutation UpdateDepartment($id: Int!, $name: String, $code: String, $description: String, $status: String, $headOfDepartmentId: Int) {
    updateDepartment(id: $id, name: $name, code: $code, description: $description, status: $status, headOfDepartmentId: $headOfDepartmentId) {
      id
      name
      code
      description
      status
      headOfDepartment {
        id
        name
      }
      _count {
        users
        courses
        preadmissions
      }
    }
  }
`;

const DELETE_DEPARTMENT_MUTATION = `
  mutation DeleteDepartment($id: Int!) {
    deleteDepartment(id: $id)
  }
`;

const UPDATE_DEPARTMENT_STATUS_MUTATION = `
  mutation UpdateDepartmentStatus($id: Int!, $status: String!) {
    updateDepartment(id: $id, status: $status) {
      id
      status
    }
  }
`;

const COURSES_QUERY = `
  query GetCourses($departmentId: Int!, $search: String, $semester: String, $courseType: String, $nonCredit: Boolean) {
    courses(departmentId: $departmentId, search: $search, semester: $semester, courseType: $courseType, nonCredit: $nonCredit) {
      id
      name
      code
      credits
      semester
      courseType
      nonCredit
      departmentId
      department {
        id
        name
        code
      }
    }
  }
`;

const CREATE_COURSE_MUTATION = `
  mutation CreateCourse($name: String!, $code: String!, $credits: Int, $semester: String, $courseType: String, $nonCredit: Boolean, $departmentId: Int!) {
    createCourse(name: $name, code: $code, credits: $credits, semester: $semester, courseType: $courseType, nonCredit: $nonCredit, departmentId: $departmentId) {
      id
      name
      code
      credits
      semester
      courseType
      nonCredit
      departmentId
    }
  }
`;

const UPDATE_COURSE_MUTATION = `
  mutation UpdateCourse($id: Int!, $name: String, $code: String, $credits: Int, $semester: String, $courseType: String, $nonCredit: Boolean, $departmentId: Int) {
    updateCourse(id: $id, name: $name, code: $code, credits: $credits, semester: $semester, courseType: $courseType, nonCredit: $nonCredit, departmentId: $departmentId) {
      id
      name
      code
      credits
      semester
      courseType
      nonCredit
      departmentId
    }
  }
`;

const DELETE_COURSE_MUTATION = `
  mutation DeleteCourse($id: Int!) {
    deleteCourse(id: $id)
  }
`;

export default function Departments() {
  const { data: session } = useSession();
  const { can, isLoading: permissionsLoading } = usePermissions();

  const hasReadPermission = can('departments', 'read');
  const hasCreatePermission = can('departments', 'create');
  const hasUpdatePermission = can('departments', 'update');
  const hasDeletePermission = can('departments', 'delete');
  const hasCourseReadPermission = can('courses', 'read');
  const hasCourseCreatePermission = can('courses', 'create');
  const hasCourseUpdatePermission = can('courses', 'update');
  const hasCourseDeletePermission = can('courses', 'delete');

  const [departments, setDepartments] = useState([]);
  const [allDepartments, setAllDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [formLoading, setFormLoading] = useState(false);

  const [recentDepartment, setRecentDepartment] = useState(null);
  const [showRecentOnly, setShowRecentOnly] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState(null);

  const [showCoursesModal, setShowCoursesModal] = useState(false);
  const [courses, setCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [showCourseFormModal, setShowCourseFormModal] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [showDeleteCourseModal, setShowDeleteCourseModal] = useState(false);
  const [deletingCourse, setDeletingCourse] = useState(null);
  const [courseSearch, setCourseSearch] = useState('');
  const [filterSemester, setFilterSemester] = useState('all');
  const [filterCourseType, setFilterCourseType] = useState('all');
  const [filterNonCredit, setFilterNonCredit] = useState('all');

  // Course "recent" states
  const [recentCourse, setRecentCourse] = useState(null);
  const [showRecentCourseOnly, setShowRecentCourseOnly] = useState(false);

  const initialLoadDone = useRef(false);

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

  const showMessage = useCallback((type, title, text) => {
    setMessage({ type, title, text });
    setTimeout(() => setMessage(null), 4000);
  }, []);

  const gql = useCallback(async (query, variables = {}) => {
    const res = await fetch('/api/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ query, variables }),
    });
    const data = await res.json();
    if (data.errors) {
      console.error('GraphQL Error:', JSON.stringify(data.errors, null, 2));
      const errorMsg = data.errors[0]?.message || 'GraphQL Error';
      throw new Error(errorMsg);
    }
    return data.data;
  }, []);

  const fetchDepartments = useCallback(
    async (page = 1, isRefresh = false) => {
      if (!isRefresh) setIsLoading(true);
      try {
        const variables = { page, limit: 10 };
        if (search) variables.search = search;
        if (selectedStatus !== 'all') variables.status = selectedStatus;
        const data = await gql(DEPARTMENTS_QUERY, variables);
        const result = data.departments;
        setDepartments(result.departments || []);
        setPagination(
          result.pagination || {
            currentPage: 1,
            totalPages: 1,
            totalItems: 0,
            itemsPerPage: 10,
          }
        );
      } catch (error) {
        showMessage('error', 'Error', error.message);
      } finally {
        setIsLoading(false);
      }
    },
    [search, selectedStatus, showMessage, gql]
  );

  const fetchAllDepartments = useCallback(async () => {
    try {
      const data = await gql(ALL_DEPARTMENTS_QUERY);
      if (data.departments?.departments)
        setAllDepartments(data.departments.departments);
    } catch (err) {
      console.error('Failed to fetch all departments:', err);
    }
  }, [gql]);

  useEffect(() => {
    if (!initialLoadDone.current) {
      initialLoadDone.current = true;
      fetchDepartments(1);
      fetchAllDepartments();
    }
  }, []);

  useEffect(() => {
    if (initialLoadDone.current) {
      const timer = setTimeout(() => fetchDepartments(1), 300);
      return () => clearTimeout(timer);
    }
  }, [search, selectedStatus]);

  // Fetch courses with optional "recent only" filter
  const fetchCourses = async (deptId, recentCourseId = null) => {
    setLoadingCourses(true);
    try {
      const data = await gql(COURSES_QUERY, { departmentId: parseInt(deptId) });
      let allCourses = data.courses || [];

      if (recentCourseId && showRecentCourseOnly) {
        // Filter to show only the recent course
        const recent = allCourses.find((c) => c.id === recentCourseId);
        setCourses(recent ? [recent] : []);
      } else {
        setCourses(allCourses);
      }
    } catch (err) {
      showMessage('error', 'Error', err.message);
    } finally {
      setLoadingCourses(false);
    }
  };

  const handleCoursesClick = (department) => {
    setSelectedDepartment(department);
    setCourseSearch('');
    setFilterSemester('all');
    setFilterCourseType('all');
    setFilterNonCredit('all');
    setShowRecentCourseOnly(false);
    setRecentCourse(null);
    fetchCourses(department.id);
    setShowCoursesModal(true);
  };

  const handleCreateDepartment = useCallback(
    async (formData) => {
      setFormLoading(true);
      try {
        const data = await gql(CREATE_DEPARTMENT_MUTATION, {
          name: formData.name,
          code: formData.code,
          description: formData.description || null,
          headOfDepartmentId: formData.headOfDepartmentId || null,
        });
        const newDepartment = data.createDepartment;
        if (newDepartment) {
          setRecentDepartment(newDepartment);
          setShowRecentOnly(true);
          setDepartments([newDepartment]);
          showMessage('success', 'Created', 'Department created successfully!');
          setShowAddModal(false);
        }
      } catch (error) {
        showMessage('error', 'Error', error.message);
      } finally {
        setFormLoading(false);
      }
    },
    [showMessage, gql]
  );

  const handleUpdateDepartment = useCallback(
    async (formData) => {
      if (!selectedDepartment) return;
      setFormLoading(true);
      try {
        const data = await gql(UPDATE_DEPARTMENT_MUTATION, {
          id: parseInt(selectedDepartment.id),
          name: formData.name,
          code: formData.code,
          description: formData.description || null,
          headOfDepartmentId: formData.headOfDepartmentId || null,
        });
        const updatedDepartment = data.updateDepartment;
        if (updatedDepartment) {
          setRecentDepartment(updatedDepartment);
          setShowRecentOnly(true);
          setDepartments([updatedDepartment]);
          showMessage('success', 'Updated', 'Department updated successfully!');
          setShowEditModal(false);
          setSelectedDepartment(null);
        }
      } catch (error) {
        showMessage('error', 'Error', error.message);
      } finally {
        setFormLoading(false);
      }
    },
    [selectedDepartment, showMessage, gql]
  );

  const handleDeleteDepartment = async () => {
    if (!selectedDepartment) return;
    try {
      await gql(DELETE_DEPARTMENT_MUTATION, {
        id: parseInt(selectedDepartment.id),
      });
      showMessage('success', 'Deleted', 'Department deleted');
      setShowDeleteModal(false);
      setSelectedDepartment(null);
      handleRefresh();
    } catch (error) {
      showMessage('error', 'Error', error.message);
    }
  };

  const handleToggleStatus = async (department) => {
    try {
      const newStatus = department.status === 'active' ? 'inactive' : 'active';
      await gql(UPDATE_DEPARTMENT_STATUS_MUTATION, {
        id: parseInt(department.id),
        status: newStatus,
      });
      showMessage('success', 'Updated', `Status changed to ${newStatus}`);
      if (showRecentOnly) {
        setDepartments((prev) =>
          prev.map((d) =>
            d.id === department.id ? { ...d, status: newStatus } : d
          )
        );
      } else {
        fetchDepartments(pagination.currentPage);
      }
      fetchAllDepartments();
    } catch (error) {
      showMessage('error', 'Error', error.message);
    }
  };

  const handleRefresh = useCallback(() => {
    setShowRecentOnly(false);
    setRecentDepartment(null);
    setSearch('');
    fetchDepartments(1);
    fetchAllDepartments();
  }, [fetchDepartments, fetchAllDepartments]);

  // SAVE COURSE - Show only the new/updated course
  // app/dashboard/departments/page.jsx
  // Replace the handleSaveCourse function with this:

  const handleSaveCourse = async (data) => {
    setFormLoading(true);
    try {
      // Handle bulk course import
      if (data.isCourseImport && data.courses) {
        let successCount = 0;
        let failCount = 0;

        for (const course of data.courses) {
          try {
            await gql(CREATE_COURSE_MUTATION, {
              name: course.name,
              code: course.code,
              credits: course.credits ? parseInt(course.credits) : null,
              semester: course.semester || null,
              courseType: course.courseType || 'core',
              nonCredit: course.noncredit || false,
              departmentId: parseInt(course.departmentId),
            });
            successCount++;
          } catch (err) {
            failCount++;
            console.error(`Failed to import course ${course.name}:`, err);
          }
        }

        if (successCount > 0) {
          showMessage(
            'success',
            'Import Complete',
            `${successCount} course(s) imported${
              failCount > 0 ? `, ${failCount} failed` : ''
            }`
          );
        } else {
          showMessage('error', 'Import Failed', 'No courses were imported');
        }

        setShowCourseFormModal(false);
        setSelectedCourse(null);
        if (selectedDepartment) {
          handleRefreshCourses();
        }
        fetchDepartments(1);
        fetchAllDepartments();
        return;
      }

      // Handle single course create/update
      let savedCourse;
      if (selectedCourse) {
        const result = await gql(UPDATE_COURSE_MUTATION, {
          id: parseInt(selectedCourse.id),
          name: data.name,
          code: data.code,
          credits: data.credits ? parseInt(data.credits) : null,
          semester: data.semester || null,
          courseType: data.courseType || null,
          nonCredit: data.nonCredit || false,
          departmentId: data.departmentId ? parseInt(data.departmentId) : null,
        });
        savedCourse = result.updateCourse;
        showMessage('success', 'Updated', 'Course updated successfully!');
      } else {
        const result = await gql(CREATE_COURSE_MUTATION, {
          name: data.name,
          code: data.code,
          credits: data.credits ? parseInt(data.credits) : null,
          semester: data.semester || null,
          courseType: data.courseType || null,
          nonCredit: data.nonCredit || false,
          departmentId: parseInt(data.departmentId || selectedDepartment?.id),
        });
        savedCourse = result.createCourse;
        showMessage('success', 'Created', 'Course created successfully!');
      }

      setShowCourseFormModal(false);
      setSelectedCourse(null);

      if (savedCourse && selectedDepartment) {
        setRecentCourse(savedCourse);
        setShowRecentCourseOnly(true);
        const coursesData = await gql(COURSES_QUERY, {
          departmentId: parseInt(selectedDepartment.id),
        });
        const allCourses = coursesData.courses || [];
        const recent = allCourses.find((c) => c.id === savedCourse.id);
        setCourses(recent ? [recent] : [savedCourse]);
      }

      fetchDepartments(1);
      fetchAllDepartments();
    } catch (err) {
      showMessage('error', 'Error', err.message);
    } finally {
      setFormLoading(false);
    }
  };

  // Refresh courses - show all
  const handleRefreshCourses = () => {
    setShowRecentCourseOnly(false);
    setRecentCourse(null);
    if (selectedDepartment) {
      fetchCourses(selectedDepartment.id);
    }
  };

  const handleDeleteCourse = async () => {
    if (!deletingCourse) return;
    try {
      await gql(DELETE_COURSE_MUTATION, { id: parseInt(deletingCourse.id) });
      showMessage('success', 'Deleted', 'Course deleted');
      setShowDeleteCourseModal(false);
      setDeletingCourse(null);
      handleRefreshCourses();
      fetchDepartments(1);
      fetchAllDepartments();
    } catch (err) {
      showMessage('error', 'Error', err.message);
    }
  };

  const getSemesterLabel = (sem) => {
    const labels = {
      semester1: 'Sem 1',
      semester2: 'Sem 2',
      semester3: 'Sem 3',
      semester4: 'Sem 4',
      semester5: 'Sem 5',
      semester6: 'Sem 6',
      semester7: 'Sem 7',
      semester8: 'Sem 8',
    };
    return labels[sem] || sem;
  };

  const getSemesterNumber = (s) => {
    if (!s) return null;
    const match = String(s).match(/(\d+)/);
    return match ? parseInt(match[1]) : null;
  };
  const getCourseTypeStyle = (type) =>
    type === 'core'
      ? { bg: '#fff7ed', color: '#ea580c' }
      : { bg: '#eff6ff', color: '#3b82f6' };

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (courseSearch) {
        const s = courseSearch.toLowerCase();
        if (
          !c.name?.toLowerCase().includes(s) &&
          !c.code?.toLowerCase().includes(s)
        )
          return false;
      }
      if (filterSemester !== 'all') {
        if (getSemesterNumber(c.semester) !== getSemesterNumber(filterSemester))
          return false;
      }
      if (filterCourseType !== 'all' && c.courseType !== filterCourseType)
        return false;
      if (filterNonCredit === 'yes' && !c.noncredit) return false;
      if (filterNonCredit === 'no' && c.noncredit) return false;
      return true;
    });
  }, [
    courses,
    courseSearch,
    filterSemester,
    filterCourseType,
    filterNonCredit,
  ]);

  const getStatusStyle = (status) => {
    const styles = {
      active: {
        bg: colors.success.light,
        color: colors.success.main,
        label: 'Active',
      },
      inactive: {
        bg: colors.warning.light,
        color: colors.warning.main,
        label: 'Inactive',
      },
      archived: {
        bg: colors.neutral[200],
        color: colors.neutral[600],
        label: 'Archived',
      },
    };
    return styles[status] || styles.inactive;
  };

  if (permissionsLoading)
    return (
      <div
        className="h-full flex items-center justify-center"
        style={{ backgroundColor: colors.neutral[50] }}
      >
        <Icons.Loader2
          size={32}
          className="animate-spin"
          style={{ color: colors.primary[500] }}
        />
      </div>
    );

  if (!hasReadPermission)
    return (
      <div
        className="h-full flex items-center justify-center"
        style={{ backgroundColor: colors.neutral[50] }}
      >
        <div className="rounded-xl p-8 text-center max-w-md bg-red-50">
          <Icons.Lock size={32} className="mx-auto mb-4 text-red-500" />
          <h2 className="text-2xl font-bold mb-2 text-red-600">
            Access Denied
          </h2>
          <p className="text-red-500">
            You don't have permission to view departments.
          </p>
        </div>
      </div>
    );

  return (
    <div
      className="h-full flex flex-col overflow-hidden min-w-0"
      style={{ backgroundColor: colors.neutral[50] }}
    >
      {/* Toast Message */}
      {message && (
        <div
          className="fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-2xl border-l-4 animate-slide-in max-w-sm"
          style={{
            backgroundColor:
              message.type === 'success'
                ? colors.success.light
                : colors.error.light,
            borderLeftColor:
              message.type === 'success'
                ? colors.success.main
                : colors.error.main,
          }}
        >
          <div className="flex items-center gap-3">
            {message.type === 'success' ? (
              <Icons.CheckCircle
                size={20}
                style={{ color: colors.success.main }}
              />
            ) : (
              <Icons.AlertCircle
                size={20}
                style={{ color: colors.error.main }}
              />
            )}
            <div>
              <span
                className="font-semibold text-sm block"
                style={{ color: colors.neutral[700] }}
              >
                {message.title}
              </span>
              <p className="text-xs" style={{ color: colors.neutral[600] }}>
                {message.text}
              </p>
            </div>
            <button onClick={() => setMessage(null)}>
              <Icons.X size={18} style={{ color: colors.neutral[400] }} />
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div
        className="flex-shrink-0 z-30 shadow-sm bg-white"
        style={{ borderBottom: `1px solid ${colors.primary[100]}` }}
      >
        <div
          className="h-1"
          style={{
            background: 'linear-gradient(90deg, #FDB53F, #F76B2F, #BF2146)',
          }}
        />
        <div className="px-3 sm:px-4 lg:px-6 py-3 sm:py-4">
          <div
            className="flex items-center gap-2 text-xs sm:text-sm mb-1"
            style={{ color: colors.neutral[500] }}
          >
            <span>🏠</span>
            <span>/</span>
            <span style={{ color: colors.primary[600] }}>
              Department Management
            </span>
          </div>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h1
                className="text-lg sm:text-xl font-bold"
                style={{ color: colors.primary[600] }}
              >
                Department Management
              </h1>
              <p
                className="text-xs sm:text-sm mt-0.5"
                style={{ color: colors.neutral[500] }}
              >
                {showRecentOnly && recentDepartment
                  ? `Showing: ${recentDepartment.name}`
                  : `Total: ${pagination.totalItems} departments`}
              </p>
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <button
                onClick={handleRefresh}
                className="flex-1 sm:flex-none px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-medium border flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: colors.primary[50],
                  color: colors.primary[600],
                  borderColor: colors.primary[200],
                }}
              >
                <Icons.RefreshCw size={16} />
                Refresh All
              </button>
              {hasCreatePermission && (
                <button
                  onClick={() => {
                    setSelectedDepartment(null);
                    setShowAddModal(true);
                  }}
                  className="flex-1 sm:flex-none px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-white flex items-center justify-center gap-1.5"
                  style={{
                    background: 'linear-gradient(135deg, #f97316, #ef4444)',
                  }}
                >
                  <Icons.Plus size={16} />
                  Add
                </button>
              )}
            </div>
          </div>
          {showRecentOnly && recentDepartment && (
            <div className="mt-3 px-4 py-2 bg-green-50 border border-green-200 rounded-xl flex items-center gap-2 text-sm">
              <Icons.CheckCircle
                size={16}
                className="text-green-500 flex-shrink-0"
              />
              <span className="text-green-700">
                ✅ <strong>{recentDepartment.name}</strong> saved successfully!
              </span>
              <button
                onClick={handleRefresh}
                className="ml-auto text-xs text-amber-600 underline font-medium hover:text-amber-700"
              >
                Show All
              </button>
            </div>
          )}
          {!showRecentOnly && (
            <div className="mt-3 flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Icons.Search
                  className="absolute left-3 top-1/2 -translate-y-1/2"
                  size={16}
                  style={{ color: colors.neutral[400] }}
                />
                <input
                  type="text"
                  placeholder="Search departments..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm border rounded-xl"
                  style={{ borderColor: colors.primary[200] }}
                />
              </div>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-3 py-2 text-sm border rounded-xl"
                style={{ borderColor: colors.primary[200] }}
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Department Table */}
      <div className="flex-1 overflow-y-auto custom-scrollbar min-w-0">
        <div className="p-3 sm:p-4 lg:p-6 min-w-0">
          <div
            className="rounded-xl shadow-sm overflow-hidden bg-white border min-w-0"
            style={{ borderColor: colors.primary[100] }}
          >
            {isLoading && departments.length === 0 ? (
              <div className="p-6 space-y-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="animate-pulse flex items-center gap-4 p-4"
                  >
                    <div
                      className="w-10 h-10 rounded-xl"
                      style={{ backgroundColor: colors.primary[100] }}
                    />
                    <div className="flex-1 space-y-2">
                      <div
                        className="h-4 rounded w-1/3"
                        style={{ backgroundColor: colors.neutral[100] }}
                      />
                      <div
                        className="h-3 rounded w-1/2"
                        style={{ backgroundColor: colors.neutral[100] }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-auto max-h-[calc(100vh-280px)] min-w-0 w-full">
                  <table className="w-full text-sm table-fixed min-w-0">
                    <thead
                      className="sticky top-0 z-20 bg-white"
                      style={{
                        borderBottom: `2px solid ${colors.primary[200]}`,
                      }}
                    >
                      <tr style={{ backgroundColor: colors.primary[50] }}>
                        <th
                          className="px-4 py-3 text-xs font-semibold uppercase text-left w-[25%]"
                          style={{ color: colors.primary[700] }}
                        >
                          Department
                        </th>
                        <th
                          className="px-4 py-3 text-xs font-semibold uppercase text-left w-[10%]"
                          style={{ color: colors.primary[700] }}
                        >
                          Code
                        </th>
                        <th
                          className="px-4 py-3 text-xs font-semibold uppercase text-left w-[15%]"
                          style={{ color: colors.primary[700] }}
                        >
                          Head
                        </th>
                        <th
                          className="px-4 py-3 text-xs font-semibold uppercase text-center w-[8%]"
                          style={{ color: colors.primary[700] }}
                        >
                          Users
                        </th>
                        <th
                          className="px-4 py-3 text-xs font-semibold uppercase text-center w-[12%]"
                          style={{ color: colors.primary[700] }}
                        >
                          Courses
                        </th>
                        <th
                          className="px-4 py-3 text-xs font-semibold uppercase text-center w-[10%]"
                          style={{ color: colors.primary[700] }}
                        >
                          Status
                        </th>
                        <th
                          className="px-4 py-3 text-xs font-semibold uppercase text-center w-[20%]"
                          style={{ color: colors.primary[700] }}
                        >
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {departments.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="text-center py-12"
                            style={{ color: colors.neutral[500] }}
                          >
                            <Icons.Building2
                              size={40}
                              className="mx-auto mb-3"
                              style={{ color: colors.primary[300] }}
                            />
                            <p className="text-lg font-medium">
                              No departments found
                            </p>
                          </td>
                        </tr>
                      ) : (
                        departments.map((department) => {
                          const ss = getStatusStyle(department.status);
                          const isNew = recentDepartment?.id === department.id;
                          return (
                            <tr
                              key={department.id}
                              className={`transition-colors hover:bg-orange-50 ${
                                isNew ? 'bg-green-50/50' : ''
                              }`}
                              style={{
                                borderBottom: `1px solid ${colors.primary[100]}`,
                              }}
                            >
                              <td className="px-4 py-4">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div
                                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white flex-shrink-0 shadow-md"
                                    style={{
                                      background:
                                        'linear-gradient(135deg, #f97316, #ef4444)',
                                    }}
                                  >
                                    <Icons.Building2 size={18} />
                                  </div>
                                  <div className="min-w-0">
                                    <p
                                      className="font-medium truncate flex items-center gap-1.5"
                                      style={{ color: '#1c1917' }}
                                    >
                                      {department.name || 'N/A'}
                                      {isNew && (
                                        <span className="px-1.5 py-0.5 text-[10px] bg-green-100 text-green-700 rounded-full font-medium">
                                          New
                                        </span>
                                      )}
                                    </p>
                                    {department.description && (
                                      <p
                                        className="text-xs truncate"
                                        style={{ color: colors.neutral[500] }}
                                      >
                                        {department.description}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-4">
                                <span
                                  className="font-mono text-xs px-2 py-1 rounded-lg"
                                  style={{
                                    backgroundColor: colors.primary[50],
                                    color: colors.primary[700],
                                  }}
                                >
                                  {department.code}
                                </span>
                              </td>
                              <td
                                className="px-4 py-4 truncate"
                                style={{ color: colors.neutral[600] }}
                              >
                                {department.headOfDepartment?.name ||
                                  'Not Assigned'}
                              </td>
                              <td className="px-4 py-4 text-center">
                                <span
                                  className="font-semibold"
                                  style={{ color: colors.primary[600] }}
                                >
                                  {department._count?.users || 0}
                                </span>
                              </td>
                              <td className="px-4 py-4 text-center">
                                {hasCourseReadPermission ? (
                                  <button
                                    onClick={() =>
                                      handleCoursesClick(department)
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
                                    style={{
                                      backgroundColor: colors.primary[50],
                                      color: colors.primary[600],
                                    }}
                                  >
                                    <Icons.BookOpen size={14} />
                                    {department._count?.courses || 0} Courses
                                  </button>
                                ) : (
                                  <span
                                    className="text-xs"
                                    style={{ color: colors.neutral[400] }}
                                  >
                                    {department._count?.courses || 0} courses
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-4 text-center">
                                <button
                                  onClick={() => handleToggleStatus(department)}
                                  className="inline-block px-2 py-1 text-xs rounded-full font-medium"
                                  style={{
                                    backgroundColor: ss.bg,
                                    color: ss.color,
                                  }}
                                >
                                  {ss.label}
                                </button>
                              </td>
                              <td className="px-4 py-4">
                                <div className="flex gap-1 justify-center">
                                  <button
                                    onClick={() => {
                                      setSelectedDepartment(department);
                                      setShowViewModal(true);
                                    }}
                                    className="p-2 rounded-lg hover:bg-orange-100"
                                    style={{ color: colors.primary[500] }}
                                  >
                                    <Icons.Eye size={16} />
                                  </button>
                                  {hasUpdatePermission && (
                                    <button
                                      onClick={() => {
                                        setSelectedDepartment(department);
                                        setShowEditModal(true);
                                      }}
                                      className="p-2 rounded-lg hover:bg-blue-100"
                                      style={{ color: colors.info.main }}
                                    >
                                      <Icons.Edit size={16} />
                                    </button>
                                  )}
                                  {hasDeletePermission && (
                                    <button
                                      onClick={() => {
                                        setSelectedDepartment(department);
                                        setShowDeleteModal(true);
                                      }}
                                      className="p-2 rounded-lg hover:bg-red-100"
                                      style={{ color: colors.error.main }}
                                    >
                                      <Icons.Trash2 size={16} />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                {/* Mobile view - simplified for brevity */}
                <div className="md:hidden p-3 space-y-3 max-h-[calc(100vh-280px)] overflow-y-auto">
                  {departments.length === 0 ? (
                    <div
                      className="text-center py-12"
                      style={{ color: colors.neutral[500] }}
                    >
                      <Icons.Building2
                        size={40}
                        className="mx-auto mb-3"
                        style={{ color: colors.primary[300] }}
                      />
                      <p className="text-lg font-medium">
                        No departments found
                      </p>
                    </div>
                  ) : (
                    departments.map((department) => {
                      const ss = getStatusStyle(department.status);
                      const isNew = recentDepartment?.id === department.id;
                      return (
                        <div
                          key={department.id}
                          className={`rounded-xl p-4 border shadow-sm bg-white ${
                            isNew ? 'border-green-400 bg-green-50/30' : ''
                          }`}
                          style={{
                            borderColor: isNew
                              ? '#4ade80'
                              : colors.primary[100],
                          }}
                        >
                          <div className="flex items-center gap-3 mb-3">
                            <div
                              className="w-12 h-12 rounded-xl flex items-center justify-center text-white flex-shrink-0 shadow-lg"
                              style={{
                                background:
                                  'linear-gradient(135deg, #f97316, #ef4444)',
                              }}
                            >
                              <Icons.Building2 size={22} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-semibold text-gray-800 truncate flex items-center gap-1.5">
                                {department.name || 'N/A'}
                                {isNew && (
                                  <span className="px-1.5 py-0.5 text-[10px] bg-green-100 text-green-700 rounded-full font-medium">
                                    New
                                  </span>
                                )}
                              </h3>
                              <p
                                className="text-sm truncate"
                                style={{ color: colors.neutral[500] }}
                              >
                                {department.code}
                              </p>
                            </div>
                          </div>
                          <div className="space-y-2 mb-3">
                            <div className="flex justify-between text-sm">
                              <span style={{ color: colors.neutral[500] }}>
                                Head
                              </span>
                              <span style={{ color: colors.neutral[700] }}>
                                {department.headOfDepartment?.name ||
                                  'Not Assigned'}
                              </span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span style={{ color: colors.neutral[500] }}>
                                Users
                              </span>
                              <span style={{ color: colors.neutral[700] }}>
                                {department._count?.users || 0}
                              </span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span style={{ color: colors.neutral[500] }}>
                                Status
                              </span>
                              <span
                                className="inline-block px-2 py-0.5 text-xs rounded-full font-medium"
                                style={{
                                  backgroundColor: ss.bg,
                                  color: ss.color,
                                }}
                              >
                                {ss.label}
                              </span>
                            </div>
                          </div>
                          <div
                            className="flex gap-2 pt-3 border-t"
                            style={{ borderColor: colors.primary[100] }}
                          >
                            <button
                              onClick={() => {
                                setSelectedDepartment(department);
                                setShowViewModal(true);
                              }}
                              className="flex-1 py-2 rounded-lg text-sm flex items-center justify-center gap-1"
                              style={{
                                backgroundColor: colors.primary[50],
                                color: colors.primary[600],
                              }}
                            >
                              <Icons.Eye size={14} />
                              View
                            </button>
                            {hasUpdatePermission && (
                              <button
                                onClick={() => {
                                  setSelectedDepartment(department);
                                  setShowEditModal(true);
                                }}
                                className="flex-1 py-2 rounded-lg text-sm flex items-center justify-center gap-1"
                                style={{
                                  backgroundColor: colors.info.light,
                                  color: colors.info.main,
                                }}
                              >
                                <Icons.Edit size={14} />
                                Edit
                              </button>
                            )}
                            {hasDeletePermission && (
                              <button
                                onClick={() => {
                                  setSelectedDepartment(department);
                                  setShowDeleteModal(true);
                                }}
                                className="flex-1 py-2 rounded-lg text-sm flex items-center justify-center gap-1"
                                style={{
                                  backgroundColor: colors.error.light,
                                  color: colors.error.main,
                                }}
                              >
                                <Icons.Trash2 size={14} />
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
            {!showRecentOnly && pagination.totalPages > 1 && (
              <div
                className="px-4 py-3 flex justify-between items-center bg-white border-t"
                style={{ borderColor: colors.primary[100] }}
              >
                <span
                  className="text-xs"
                  style={{ color: colors.neutral[600] }}
                >
                  Page {pagination.currentPage} of {pagination.totalPages} (
                  {pagination.totalItems} departments)
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => fetchDepartments(pagination.currentPage - 1)}
                    disabled={pagination.currentPage === 1}
                    className="px-3 py-1.5 border rounded-xl text-xs disabled:opacity-50"
                    style={{ borderColor: colors.primary[200] }}
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => fetchDepartments(pagination.currentPage + 1)}
                    disabled={pagination.currentPage === pagination.totalPages}
                    className="px-3 py-1.5 border rounded-xl text-xs disabled:opacity-50"
                    style={{ borderColor: colors.primary[200] }}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <DepartmentFormModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSubmit={handleCreateDepartment}
        initialData={null}
        loading={formLoading}
      />
      <DepartmentFormModal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setSelectedDepartment(null);
        }}
        onSubmit={handleUpdateDepartment}
        initialData={selectedDepartment}
        loading={formLoading}
      />

      {/* View Modal */}
      {showViewModal && selectedDepartment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowViewModal(false)}
          />
          <div
            className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border"
            style={{ borderColor: colors.primary[100] }}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Department Details</h3>
              <button
                onClick={() => setShowViewModal(false)}
                className="p-1 rounded-lg hover:bg-gray-100"
              >
                <Icons.X size={20} />
              </button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    className="text-xs font-medium"
                    style={{ color: colors.neutral[500] }}
                  >
                    Name
                  </label>
                  <p className="font-semibold">{selectedDepartment.name}</p>
                </div>
                <div>
                  <label
                    className="text-xs font-medium"
                    style={{ color: colors.neutral[500] }}
                  >
                    Code
                  </label>
                  <p
                    className="font-mono"
                    style={{ color: colors.primary[600] }}
                  >
                    {selectedDepartment.code}
                  </p>
                </div>
                <div>
                  <label
                    className="text-xs font-medium"
                    style={{ color: colors.neutral[500] }}
                  >
                    Status
                  </label>
                  <span
                    className="inline-block px-2 py-0.5 text-xs rounded-full font-medium"
                    style={{
                      backgroundColor: getStatusStyle(selectedDepartment.status)
                        .bg,
                      color: getStatusStyle(selectedDepartment.status).color,
                    }}
                  >
                    {getStatusStyle(selectedDepartment.status).label}
                  </span>
                </div>
                <div>
                  <label
                    className="text-xs font-medium"
                    style={{ color: colors.neutral[500] }}
                  >
                    Head
                  </label>
                  <p>
                    {selectedDepartment.headOfDepartment?.name ||
                      'Not Assigned'}
                  </p>
                </div>
              </div>
              <div
                className="grid grid-cols-3 gap-4 pt-4 border-t"
                style={{ borderColor: colors.primary[100] }}
              >
                <div
                  className="text-center p-3 rounded-xl"
                  style={{ backgroundColor: colors.primary[50] }}
                >
                  <p
                    className="text-2xl font-bold"
                    style={{ color: colors.primary[600] }}
                  >
                    {selectedDepartment._count?.users || 0}
                  </p>
                  <p className="text-xs">Users</p>
                </div>
                <div
                  className="text-center p-3 rounded-xl"
                  style={{ backgroundColor: colors.success.light }}
                >
                  <p
                    className="text-2xl font-bold"
                    style={{ color: colors.success.main }}
                  >
                    {selectedDepartment._count?.courses || 0}
                  </p>
                  <p className="text-xs">Courses</p>
                </div>
                <div
                  className="text-center p-3 rounded-xl"
                  style={{ backgroundColor: '#fef2f2' }}
                >
                  <p
                    className="text-2xl font-bold"
                    style={{ color: '#dc2626' }}
                  >
                    {selectedDepartment._count?.preadmissions || 0}
                  </p>
                  <p className="text-xs">Preadmissions</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && selectedDepartment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowDeleteModal(false)}
          />
          <div
            className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border"
            style={{ borderColor: colors.primary[100] }}
          >
            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: colors.error.light }}
              >
                <Icons.AlertTriangle
                  size={24}
                  style={{ color: colors.error.main }}
                />
              </div>
              <div>
                <h3 className="text-lg font-bold">Delete Department</h3>
                <p className="text-sm" style={{ color: colors.neutral[500] }}>
                  This action cannot be undone
                </p>
              </div>
            </div>
            <p className="mb-6 text-sm">
              Delete <strong>{selectedDepartment.name}</strong>?
              {selectedDepartment._count?.users > 0 && (
                <span
                  className="block mt-2"
                  style={{ color: colors.error.main }}
                >
                  Warning: {selectedDepartment._count.users} user(s) assigned.
                </span>
              )}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 border rounded-xl text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteDepartment}
                className="px-4 py-2 text-white rounded-xl text-sm"
                style={{
                  background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Courses Modal */}
      {showCoursesModal && selectedDepartment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowCoursesModal(false)}
          />
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col border"
            style={{ borderColor: colors.primary[100] }}
          >
            <div
              className="flex justify-between items-center px-4 sm:px-6 py-4 border-b"
              style={{ borderColor: colors.primary[100] }}
            >
              <div>
                <h2
                  className="text-lg font-bold"
                  style={{ color: colors.primary[600] }}
                >
                  Courses - {selectedDepartment.name}
                </h2>
                <p className="text-xs" style={{ color: colors.neutral[500] }}>
                  {showRecentCourseOnly && recentCourse
                    ? 'Showing: 1 course'
                    : `${filteredCourses.length} of ${courses.length} course(s)`}
                </p>
              </div>
              <button
                onClick={() => setShowCoursesModal(false)}
                className="p-2 rounded-lg hover:bg-orange-50"
              >
                <Icons.X size={20} />
              </button>
            </div>
            {/* Course recent banner */}
            {showRecentCourseOnly && recentCourse && (
              <div className="px-4 sm:px-6 py-2 bg-green-50 border-b border-green-200 flex items-center gap-2 text-sm">
                <Icons.CheckCircle
                  size={14}
                  className="text-green-500 flex-shrink-0"
                />
                <span className="text-green-700">
                  ✅ <strong>{recentCourse.name}</strong> saved successfully!
                </span>
                <button
                  onClick={handleRefreshCourses}
                  className="ml-auto text-xs text-amber-600 underline font-medium hover:text-amber-700"
                >
                  Show All Courses
                </button>
              </div>
            )}
            {!showRecentCourseOnly && (
              <div
                className="flex flex-col sm:flex-row gap-2 px-4 sm:px-6 py-3 border-b"
                style={{
                  borderColor: colors.primary[100],
                  backgroundColor: colors.primary[50],
                }}
              >
                <div className="relative flex-1">
                  <Icons.Search
                    className="absolute left-3 top-1/2 -translate-y-1/2"
                    size={14}
                    style={{ color: colors.neutral[400] }}
                  />
                  <input
                    type="text"
                    placeholder="Search..."
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 text-xs border rounded-xl bg-white"
                    style={{ borderColor: colors.primary[200] }}
                  />
                </div>
                <select
                  value={filterSemester}
                  onChange={(e) => setFilterSemester(e.target.value)}
                  className="px-3 py-2 text-xs border rounded-xl bg-white"
                  style={{
                    borderColor: colors.primary[200],
                    minWidth: '140px',
                  }}
                >
                  <option value="all">All Semesters</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={`semester${s}`}>
                      Semester {s}
                    </option>
                  ))}
                </select>
                <select
                  value={filterCourseType}
                  onChange={(e) => setFilterCourseType(e.target.value)}
                  className="px-3 py-2 text-xs border rounded-xl bg-white"
                  style={{
                    borderColor: colors.primary[200],
                    minWidth: '120px',
                  }}
                >
                  <option value="all">All Types</option>
                  <option value="core">Core</option>
                  <option value="elective">Elective</option>
                </select>
                <select
                  value={filterNonCredit}
                  onChange={(e) => setFilterNonCredit(e.target.value)}
                  className="px-3 py-2 text-xs border rounded-xl bg-white"
                  style={{
                    borderColor: colors.primary[200],
                    minWidth: '120px',
                  }}
                >
                  <option value="all">All Courses</option>
                  <option value="yes">Non-Credit</option>
                  <option value="no">Credit</option>
                </select>
                {(courseSearch ||
                  filterSemester !== 'all' ||
                  filterCourseType !== 'all' ||
                  filterNonCredit !== 'all') && (
                  <button
                    onClick={() => {
                      setCourseSearch('');
                      setFilterSemester('all');
                      setFilterCourseType('all');
                      setFilterNonCredit('all');
                    }}
                    className="px-3 py-2 text-xs font-medium rounded-xl border flex items-center gap-1"
                    style={{
                      borderColor: colors.error.main,
                      color: colors.error.main,
                      backgroundColor: colors.error.light,
                    }}
                  >
                    <Icons.X size={12} />
                    Clear
                  </button>
                )}
                {hasCourseCreatePermission && (
                  <button
                    onClick={() => {
                      setSelectedCourse(null);
                      setShowCourseFormModal(true);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-medium text-white flex items-center gap-1.5"
                    style={{
                      background: 'linear-gradient(135deg,#f97316,#ef4444)',
                    }}
                  >
                    <Icons.Plus size={14} />
                    Add Course
                  </button>
                )}
              </div>
            )}
            <div className="flex-1 overflow-y-auto p-4">
              {loadingCourses ? (
                <div className="flex justify-center py-12">
                  <Icons.Loader2
                    size={32}
                    className="animate-spin"
                    style={{ color: colors.primary[500] }}
                  />
                </div>
              ) : filteredCourses.length === 0 ? (
                <div
                  className="text-center py-12"
                  style={{ color: colors.neutral[500] }}
                >
                  <Icons.BookOpen
                    size={40}
                    className="mx-auto mb-3"
                    style={{ color: colors.primary[300] }}
                  />
                  <p className="text-lg font-medium">
                    {courses.length === 0
                      ? 'No courses found'
                      : 'No courses match filters'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredCourses.map((course) => {
                    const ts = getCourseTypeStyle(course.courseType);
                    const isNewCourse = recentCourse?.id === course.id;
                    return (
                      <div
                        key={course.id}
                        className={`flex items-center justify-between p-4 rounded-xl border hover:bg-orange-50 transition-colors ${
                          isNewCourse ? 'bg-green-50 border-green-300' : ''
                        }`}
                        style={{
                          borderColor: isNewCourse
                            ? '#86efac'
                            : colors.primary[100],
                        }}
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md flex-shrink-0"
                            style={{
                              background:
                                'linear-gradient(135deg,#f97316,#ef4444)',
                            }}
                          >
                            <Icons.BookOpen size={16} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-semibold text-sm truncate">
                                {course.name}
                                {isNewCourse && (
                                  <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-green-100 text-green-700 rounded-full font-medium">
                                    New
                                  </span>
                                )}
                              </h4>
                              <span
                                className="text-xs font-mono px-2 py-0.5 rounded-full"
                                style={{
                                  backgroundColor: colors.primary[50],
                                  color: colors.primary[600],
                                }}
                              >
                                {course.code}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              {course.credits && (
                                <span className="text-xs">
                                  <Icons.Award
                                    size={10}
                                    className="inline mr-0.5"
                                  />
                                  {course.credits} credits
                                </span>
                              )}
                              <span
                                className="text-xs px-1.5 py-0.5 rounded-full"
                                style={{
                                  backgroundColor: ts.bg,
                                  color: ts.color,
                                }}
                              >
                                {course.courseType}
                              </span>
                              <span className="text-xs">
                                {getSemesterLabel(course.semester)}
                              </span>
                              {course.noncredit && (
                                <span
                                  className="text-xs px-1.5 py-0.5 rounded-full"
                                  style={{
                                    backgroundColor: colors.warning.light,
                                    color: colors.warning.main,
                                  }}
                                >
                                  Non-Credit
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        {(hasCourseUpdatePermission ||
                          hasCourseDeletePermission) && (
                          <div className="flex items-center gap-1 ml-3">
                            {hasCourseUpdatePermission && (
                              <button
                                onClick={() => {
                                  setSelectedCourse(course);
                                  setShowCourseFormModal(true);
                                }}
                                className="p-2 rounded-lg hover:bg-blue-100"
                                style={{ color: colors.info.main }}
                              >
                                <Icons.Edit size={14} />
                              </button>
                            )}
                            {hasCourseDeletePermission && (
                              <button
                                onClick={() => {
                                  setDeletingCourse(course);
                                  setShowDeleteCourseModal(true);
                                }}
                                className="p-2 rounded-lg hover:bg-red-100"
                                style={{ color: colors.error.main }}
                              >
                                <Icons.Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <CourseFormModal
        isOpen={showCourseFormModal}
        onClose={() => {
          setShowCourseFormModal(false);
          setSelectedCourse(null);
        }}
        onSubmit={handleSaveCourse}
        initialData={selectedCourse}
        loading={formLoading}
        departmentId={selectedDepartment?.id}
        departments={allDepartments}
      />

      {/* Delete Course Modal */}
      {showDeleteCourseModal && deletingCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => {
              setShowDeleteCourseModal(false);
              setDeletingCourse(null);
            }}
          />
          <div
            className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border"
            style={{ borderColor: colors.primary[100] }}
          >
            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: colors.error.light }}
              >
                <Icons.AlertTriangle
                  size={24}
                  style={{ color: colors.error.main }}
                />
              </div>
              <div>
                <h3 className="text-lg font-bold">Delete Course</h3>
                <p className="text-sm" style={{ color: colors.neutral[500] }}>
                  This action cannot be undone
                </p>
              </div>
            </div>
            <p className="mb-6 text-sm">
              Delete <strong>{deletingCourse.name}</strong> (
              {deletingCourse.code})?
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => {
                  setShowDeleteCourseModal(false);
                  setDeletingCourse(null);
                }}
                className="px-4 py-2 border rounded-xl text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteCourse}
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

      <style jsx>{`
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
        .animate-slide-in {
          animation: slide-in 0.3s ease-out;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #fff5f0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: linear-gradient(180deg, #fdb53f, #f76b2f);
          border-radius: 10px;
        }
      `}</style>
    </div>
  );
}
