// app/dashboard/batches/page.jsx
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';
import * as Icons from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import BatchFormModal from '@/components/batch/BatchFormModal';
import StudentFormModal from '@/components/batch/StudentFormModal';
import ClassroomModal from '@/components/batch/ClassroomModal';
import ClassroomViewModal from '@/components/batch/ClassroomViewModal';

// ==================== GraphQL Queries ====================
const BATCHES_QUERY = `
  query GetBatches($search: String, $status: String, $limit: Int) {
    batches(search: $search, status: $status, limit: $limit) {
      batches {
        id name startDate endDate status
        studentCount activeStudentCount
        classroomCount activeClassroomCount inactiveClassroomCount archivedClassroomCount
        departments { id name code }
      }
    }
  }
`;

const BATCH_STUDENTS_QUERY = `
  query GetBatchStudents($batchId: Int!) {
    batchStudents(batchId: $batchId) {
      students {
        id name email phone rollNo enrollmentNo address
        dateOfBirth gender bloodGroup status
        guardianName guardianContact guardianEmail emergencyContact examRollNumber
        department { id name code }
      }
    }
  }
`;

const BATCH_CLASSROOMS_QUERY = `
  query GetBatchClassrooms($batchId: Int!) {
    batchClassrooms(batchId: $batchId) {
      classrooms {
        id name code capacity status
        department { id name code }
      }
    }
  }
`;

// ==================== GraphQL Mutations ====================
const CREATE_BATCH_MUTATION = `
  mutation CreateBatch($name: String!, $startDate: String!, $endDate: String!, $status: String, $departmentIds: [Int!]) {
    createBatch(name: $name, startDate: $startDate, endDate: $endDate, status: $status, departmentIds: $departmentIds) { id name status }
  }
`;

const UPDATE_BATCH_MUTATION = `
  mutation UpdateBatch($id: Int!, $name: String, $startDate: String, $endDate: String, $status: String, $departmentIds: [Int!]) {
    updateBatch(id: $id, name: $name, startDate: $startDate, endDate: $endDate, status: $status, departmentIds: $departmentIds) { id name status }
  }
`;

const DELETE_BATCH_MUTATION = `
  mutation DeleteBatch($id: Int!) { deleteBatch(id: $id) }
`;

// app/dashboard/batches/page.jsx
// Fix the UPDATE_BATCH_STUDENT_MUTATION

// app/dashboard/batches/page.jsx
// Update the UPDATE_BATCH_STUDENT_MUTATION:

const UPDATE_BATCH_STUDENT_MUTATION = `
  mutation UpdateBatchStudent(
    $batchId: Int!, $studentId: Int!, $name: String, $email: String, $phone: String, 
    $rollNo: String, $enrollmentNo: String, $address: String, $dateOfBirth: String,
    $gender: String, $bloodGroup: String, $guardianName: String, $guardianContact: String,
    $guardianEmail: String, $emergencyContact: String, $examRollNumber: String, $status: String
  ) {
    updateBatchStudent(
      batchId: $batchId, studentId: $studentId, name: $name, email: $email, phone: $phone,
      rollNo: $rollNo, enrollmentNo: $enrollmentNo, address: $address, dateOfBirth: $dateOfBirth,
      gender: $gender, bloodGroup: $bloodGroup, guardianName: $guardianName, 
      guardianContact: $guardianContact, guardianEmail: $guardianEmail,
      emergencyContact: $emergencyContact, examRollNumber: $examRollNumber, status: $status
    ) { 
      id name email phone rollNo enrollmentNo address dateOfBirth gender bloodGroup 
      guardianName guardianContact guardianEmail emergencyContact examRollNumber status 
      department { id name code } 
    }
  }
`;

// Update handleSaveEditStudent to send all fields:
const handleSaveEditStudent = async () => {
  if (!editingStudent || !selectedBatch) return;
  setSavingEditStudent(true);
  try {
    const result = await gql(UPDATE_BATCH_STUDENT_MUTATION, {
      batchId: parseInt(selectedBatch.id),
      studentId: parseInt(editingStudent.id),
      ...editStudentForm,
    });
    showMessage('success', 'Updated', 'Student updated');
    setShowEditStudentModal(false);
    setEditingStudent(null);
    if (result?.updateBatchStudent) {
      setRecentStudents([result.updateBatchStudent]);
      setShowRecentStudentsOnly(true);
    }
    fetchBatchStudents(selectedBatch.id);
    fetchBatches(search, selectedStatus).then(() => {
      setBatches((prev) => {
        const updatedBatch = prev.find((b) => b.id === selectedBatch?.id);
        if (updatedBatch) {
          setRecentBatch(updatedBatch);
          setShowRecentOnly(true);
          return [updatedBatch];
        }
        return prev;
      });
    });
  } catch (e) {
    showMessage('error', 'Error', e.message);
  } finally {
    setSavingEditStudent(false);
  }
};
const DELETE_BATCH_STUDENT_MUTATION = `
  mutation DeleteBatchStudent($batchId: Int!, $studentId: Int!) { deleteBatchStudent(batchId: $batchId, studentId: $studentId) }
`;

const DELETE_CLASSROOM_MUTATION = `
  mutation DeleteClassroom($id: Int!) { deleteClassroom(id: $id) }
`;

const UPDATE_CLASSROOM_MUTATION = `
  mutation UpdateClassroom($id: Int!, $name: String, $code: String, $capacity: Int, $status: String, $departmentId: Int) {
    updateClassroom(id: $id, name: $name, code: $code, capacity: $capacity, status: $status, departmentId: $departmentId) { id name }
  }
`;

const TOGGLE_CLASSROOM_STATUS_MUTATION = `
  mutation ToggleClassroomStatus($id: Int!, $status: String!) { toggleClassroomStatus(id: $id, status: $status) { id status } }
`;

export default function Batches() {
  const { data: session } = useSession();
  const { can, isLoading: permissionsLoading, userRole } = usePermissions();

  const hasReadPermission = can('batches', 'read');
  const hasCreatePermission = can('batches', 'create');
  const hasUpdatePermission = can('batches', 'update');
  const hasDeletePermission = can('batches', 'delete');

  const [batches, setBatches] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [formLoading, setFormLoading] = useState(false);

  const [recentBatch, setRecentBatch] = useState(null);
  const [showRecentOnly, setShowRecentOnly] = useState(false);
  const [recentStudents, setRecentStudents] = useState([]);
  const [showRecentStudentsOnly, setShowRecentStudentsOnly] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [showBatchStudents, setShowBatchStudents] = useState(false);
  const [showEditStudentModal, setShowEditStudentModal] = useState(false);
  const [showDeleteStudentModal, setShowDeleteStudentModal] = useState(false);
  const [showClassroomModal, setShowClassroomModal] = useState(false);
  const [showBatchClassrooms, setShowBatchClassrooms] = useState(false);
  const [showEditClassroomModal, setShowEditClassroomModal] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [editingClassroom, setEditingClassroom] = useState(null);

  const [batchStudents, setBatchStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [deletingStudent, setDeletingStudent] = useState(null);
  const [savingEditStudent, setSavingEditStudent] = useState(false);
  const [editStudentForm, setEditStudentForm] = useState({
    name: '',
    email: '',
    phone: '',
    rollNo: '',
    enrollmentNo: '',
    address: '',
    dateOfBirth: '',
    gender: '',
    bloodGroup: '',
    guardianName: '',
    guardianContact: '',
    guardianEmail: '',
    emergencyContact: '',
    examRollNumber: '',
    status: 'active',
  });

  const [batchClassrooms, setBatchClassrooms] = useState([]);
  const [loadingClassrooms, setLoadingClassrooms] = useState(false);

  const userDepartmentIds = session?.user?.departmentIds || [];
  const isSystemAdmin = userRole === 'SYSTEM_ADMIN' || userRole === 'ADMIN';

  const initialLoadDone = useRef(false);
  const prevSearch = useRef(search);
  const prevStatus = useRef(selectedStatus);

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

  const formatDate = (d) => {
    if (!d) return 'N/A';
    try {
      const numValue = Number(d);
      let date;
      if (!isNaN(numValue) && numValue > 1000000000)
        date = new Date(numValue > 9999999999 ? numValue : numValue * 1000);
      else date = new Date(d);
      if (isNaN(date.getTime())) return 'N/A';
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return 'N/A';
    }
  };

  const getStatusStyle = (s) => {
    const m = {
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
      completed: {
        bg: colors.info.light,
        color: colors.info.main,
        label: 'Completed',
      },
    };
    return m[s] || m.inactive;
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
      const errorMessages = data.errors
        .map((e) => e.extensions?.originalError?.message || e.message)
        .join(' | ');
      throw new Error(errorMessages || 'GraphQL Error');
    }
    return data.data;
  }, []);

  const fetchBatches = useCallback(
    async (searchTerm, statusTerm) => {
      setIsLoading(true);
      try {
        const variables = { limit: 500 };
        if (searchTerm) variables.search = searchTerm;
        if (statusTerm && statusTerm !== 'all') variables.status = statusTerm;
        const data = await gql(BATCHES_QUERY, variables);
        let filtered = data.batches?.batches || [];
        if (userRole && !isSystemAdmin) {
          const deptIds = [...new Set(userDepartmentIds)];
          if (deptIds.length > 0)
            filtered = filtered.filter((b) =>
              b.departments?.some((d) => deptIds.includes(d.id))
            );
          else filtered = [];
        }
        setBatches(filtered);
      } catch (err) {
        showMessage('error', 'Error', err.message);
      } finally {
        setIsLoading(false);
      }
    },
    [gql, isSystemAdmin, userRole, userDepartmentIds, showMessage]
  );

  useEffect(() => {
    if (!permissionsLoading && !initialLoadDone.current) {
      initialLoadDone.current = true;
      fetchBatches(search, selectedStatus);
    }
  }, [permissionsLoading]);
  useEffect(() => {
    if (!initialLoadDone.current) return;
    if (
      search !== prevSearch.current ||
      selectedStatus !== prevStatus.current
    ) {
      prevSearch.current = search;
      prevStatus.current = selectedStatus;
      const timer = setTimeout(() => fetchBatches(search, selectedStatus), 300);
      return () => clearTimeout(timer);
    }
  }, [search, selectedStatus]);

  const fetchBatchStudents = async (batchId) => {
    setLoadingStudents(true);
    try {
      const data = await gql(BATCH_STUDENTS_QUERY, {
        batchId: parseInt(batchId),
      });
      setBatchStudents(data.batchStudents?.students || []);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoadingStudents(false);
    }
  };

  const fetchBatchClassrooms = async (batchId) => {
    setLoadingClassrooms(true);
    try {
      const data = await gql(BATCH_CLASSROOMS_QUERY, {
        batchId: parseInt(batchId),
      });
      setBatchClassrooms(data.batchClassrooms?.classrooms || []);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoadingClassrooms(false);
    }
  };

  const handleCreate = async (fd) => {
    setFormLoading(true);
    try {
      const data = await gql(CREATE_BATCH_MUTATION, {
        name: fd.name,
        startDate: fd.startDate,
        endDate: fd.endDate,
        status: fd.status,
        departmentIds: fd.departmentIds,
      });
      const newBatch = data.createBatch;
      if (newBatch) {
        setRecentBatch(newBatch);
        setShowRecentOnly(true);
        setBatches([
          {
            ...newBatch,
            studentCount: 0,
            activeStudentCount: 0,
            classroomCount: 0,
            activeClassroomCount: 0,
            inactiveClassroomCount: 0,
            archivedClassroomCount: 0,
            departments: fd.departmentIds?.map((id) => ({ id })) || [],
          },
        ]);
        showMessage('success', 'Created', 'Batch created successfully!');
        setShowAddModal(false);
      }
    } catch (e) {
      showMessage('error', 'Error', e.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleUpdate = async (fd) => {
    if (!selectedBatch) return;
    setFormLoading(true);
    try {
      const data = await gql(UPDATE_BATCH_MUTATION, {
        id: parseInt(selectedBatch.id),
        name: fd.name,
        startDate: fd.startDate,
        endDate: fd.endDate,
        status: fd.status,
        departmentIds: fd.departmentIds,
      });
      const updatedBatch = data.updateBatch;
      if (updatedBatch) {
        setRecentBatch(updatedBatch);
        setShowRecentOnly(true);
        setBatches((prev) => {
          const existing = prev.find((b) => b.id === updatedBatch.id);
          return [
            {
              ...(existing || {}),
              ...updatedBatch,
              departments:
                fd.departmentIds?.map((id) => ({ id })) ||
                existing?.departments ||
                [],
            },
          ];
        });
        showMessage('success', 'Updated', 'Batch updated successfully!');
        setShowEditModal(false);
        setSelectedBatch(null);
      }
    } catch (e) {
      showMessage('error', 'Error', e.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedBatch) return;
    try {
      await gql(DELETE_BATCH_MUTATION, { id: parseInt(selectedBatch.id) });
      showMessage('success', 'Deleted', 'Batch deleted');
      setShowDeleteModal(false);
      setSelectedBatch(null);
      handleRefresh();
    } catch (e) {
      showMessage('error', 'Error', e.message);
    }
  };
  const handleToggleStatus = async (b) => {
    try {
      const ns =
        b.status === 'active'
          ? 'inactive'
          : b.status === 'inactive'
          ? 'completed'
          : 'active';
      await gql(UPDATE_BATCH_MUTATION, { id: parseInt(b.id), status: ns });
      showMessage('success', 'Updated', `Status: ${ns}`);
      if (showRecentOnly)
        setBatches((prev) =>
          prev.map((batch) =>
            batch.id === b.id ? { ...batch, status: ns } : batch
          )
        );
      else fetchBatches(search, selectedStatus);
    } catch (e) {
      showMessage('error', 'Error', e.message);
    }
  };
  const handleRefresh = useCallback(() => {
    setShowRecentOnly(false);
    setRecentBatch(null);
    setSearch('');
    fetchBatches('', '');
  }, [fetchBatches]);
  const handleRefreshStudents = useCallback(() => {
    setShowRecentStudentsOnly(false);
    setRecentStudents([]);
    if (selectedBatch?.id) fetchBatchStudents(selectedBatch.id);
  }, [selectedBatch]);
  const canManageBatch = useCallback(
    (b) =>
      isSystemAdmin ||
      (b.departments || []).some((d) => userDepartmentIds.includes(d.id)),
    [isSystemAdmin, userDepartmentIds]
  );

  const handleStudentSaved = () => {
    if (selectedBatch?.id) {
      fetchBatchStudents(selectedBatch.id);
      setShowRecentStudentsOnly(true);
    }
    fetchBatches(search, selectedStatus).then(() => {
      setBatches((prev) => {
        const updatedBatch = prev.find((b) => b.id === selectedBatch?.id);
        if (updatedBatch) {
          setRecentBatch(updatedBatch);
          setShowRecentOnly(true);
          return [updatedBatch];
        }
        return prev;
      });
    });
  };
  const handleSaveEditStudent = async () => {
    if (!editingStudent || !selectedBatch) return;
    setSavingEditStudent(true);
    try {
      const result = await gql(UPDATE_BATCH_STUDENT_MUTATION, {
        batchId: parseInt(selectedBatch.id),
        studentId: parseInt(editingStudent.id),
        ...editStudentForm,
      });
      showMessage('success', 'Updated', 'Student updated');
      setShowEditStudentModal(false);
      setEditingStudent(null);
      if (result?.updateBatchStudent) {
        setRecentStudents([result.updateBatchStudent]);
        setShowRecentStudentsOnly(true);
      }
      fetchBatchStudents(selectedBatch.id);
      fetchBatches(search, selectedStatus).then(() => {
        setBatches((prev) => {
          const updatedBatch = prev.find((b) => b.id === selectedBatch?.id);
          if (updatedBatch) {
            setRecentBatch(updatedBatch);
            setShowRecentOnly(true);
            return [updatedBatch];
          }
          return prev;
        });
      });
    } catch (e) {
      showMessage('error', 'Error', e.message);
    } finally {
      setSavingEditStudent(false);
    }
  };

  const handleDeleteStudent = async () => {
    if (!deletingStudent || !selectedBatch) return;
    try {
      await gql(DELETE_BATCH_STUDENT_MUTATION, {
        batchId: parseInt(selectedBatch.id),
        studentId: parseInt(deletingStudent.id),
      });
      showMessage('success', 'Deleted', 'Student deleted');
      setShowDeleteStudentModal(false);
      setDeletingStudent(null);
      handleRefreshStudents();
      fetchBatches(search, selectedStatus).then(() => {
        setBatches((prev) => {
          const updatedBatch = prev.find((b) => b.id === selectedBatch?.id);
          if (updatedBatch) {
            setRecentBatch(updatedBatch);
            setShowRecentOnly(true);
            return [updatedBatch];
          }
          return prev;
        });
      });
    } catch (e) {
      showMessage('error', 'Error', e.message);
    }
  };

  const handleClassroomSaved = () => {
    if (selectedBatch?.id) fetchBatchClassrooms(selectedBatch.id);
    fetchBatches(search, selectedStatus);
  };
  const handleEditClassroom = (c) => {
    setEditingClassroom(c);
    setShowEditClassroomModal(true);
  };
  const handleUpdateClassroom = async (fd) => {
    if (!editingClassroom) return;
    setFormLoading(true);
    try {
      await gql(UPDATE_CLASSROOM_MUTATION, {
        id: parseInt(editingClassroom.id),
        ...fd,
      });
      showMessage('success', 'Updated', 'Classroom updated');
      setShowEditClassroomModal(false);
      setEditingClassroom(null);
      if (selectedBatch?.id) fetchBatchClassrooms(selectedBatch.id);
      fetchBatches(search, selectedStatus);
    } catch (e) {
      showMessage('error', 'Error', e.message);
    } finally {
      setFormLoading(false);
    }
  };
  const handleDeleteClassroom = async (c) => {
    try {
      await gql(DELETE_CLASSROOM_MUTATION, { id: parseInt(c.id) });
      showMessage('success', 'Deleted', 'Classroom deleted');
      if (selectedBatch?.id) fetchBatchClassrooms(selectedBatch.id);
      fetchBatches(search, selectedStatus);
    } catch (e) {
      showMessage('error', 'Error', e.message);
    }
  };
  const handleToggleClassroomStatus = async (c) => {
    try {
      const ns = c.status === 'active' ? 'inactive' : 'active';
      await gql(TOGGLE_CLASSROOM_STATUS_MUTATION, {
        id: parseInt(c.id),
        status: ns,
      });
      showMessage('success', 'Updated', `Status: ${ns}`);
      if (selectedBatch?.id) fetchBatchClassrooms(selectedBatch.id);
      fetchBatches(search, selectedStatus);
    } catch (e) {
      showMessage('error', 'Error', e.message);
    }
  };

  const DepartmentTags = ({ departments }) => {
    if (!departments?.length)
      return (
        <span className="text-xs italic" style={{ color: colors.neutral[400] }}>
          None
        </span>
      );
    return (
      <div className="flex flex-wrap gap-1">
        {departments.map((d) => (
          <span
            key={d.id}
            className="inline-block px-2 py-0.5 text-xs rounded-lg font-medium whitespace-nowrap"
            style={{
              backgroundColor: userDepartmentIds.includes(d.id)
                ? '#fef3c7'
                : colors.primary[50],
              color: userDepartmentIds.includes(d.id)
                ? '#92400e'
                : colors.primary[700],
              border: `1px solid ${
                userDepartmentIds.includes(d.id)
                  ? '#fcd34d'
                  : colors.primary[200]
              }`,
            }}
          >
            {typeof d.name === 'string' ? d.name : 'Unnamed'}
          </span>
        ))}
      </div>
    );
  };

  if (permissionsLoading)
    return (
      <div
        className="h-screen flex items-center justify-center"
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
        className="h-screen flex items-center justify-center"
        style={{ backgroundColor: colors.neutral[50] }}
      >
        <div className="rounded-xl p-8 text-center max-w-md bg-red-50">
          <Icons.Lock size={32} className="mx-auto mb-4 text-red-500" />
          <h2 className="text-2xl font-bold mb-2 text-red-600">
            Access Denied
          </h2>
          <p className="text-red-500">
            You don't have permission to view batches.
          </p>
        </div>
      </div>
    );

  return (
    <div
      className="h-full flex flex-col overflow-hidden"
      style={{ backgroundColor: colors.neutral[50] }}
    >
      {message && (
        <div
          className="fixed top-4 right-4 z-[100] px-4 py-3 rounded-xl shadow-2xl border-l-4 animate-slide-in max-w-sm"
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
          <div className="flex items-center justify-between gap-3">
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
            <div className="flex-1">
              <span
                className="font-semibold text-sm block"
                style={{ color: colors.neutral[800] }}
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

      <div
        className="flex-shrink-0 z-30 shadow-sm bg-white"
        style={{ borderBottom: `1px solid ${colors.primary[100]}` }}
      >
        <div
          className="h-1"
          style={{
            background: 'linear-gradient(90deg,#FDB53F,#F76B2F,#BF2146)',
          }}
        />
        <div className="px-4 lg:px-6 py-3">
          <div
            className="flex items-center gap-2 text-xs mb-1"
            style={{ color: colors.neutral[500] }}
          >
            <span>🏠</span>
            <span>/</span>
            <span style={{ color: colors.primary[600] }}>Batch Management</span>
          </div>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h1
                className="text-lg sm:text-xl font-bold"
                style={{ color: colors.primary[600] }}
              >
                Batch Management
              </h1>
              <p
                className="text-xs mt-0.5"
                style={{ color: colors.neutral[500] }}
              >
                {showRecentOnly && recentBatch ? (
                  `Showing: ${recentBatch.name}`
                ) : (
                  <>
                    <span
                      className="px-2 py-0.5 text-xs rounded-full font-medium"
                      style={{
                        backgroundColor: colors.primary[50],
                        color: colors.primary[600],
                      }}
                    >
                      {isSystemAdmin ? 'All Batches' : 'Department Batches'}
                    </span>
                    <span className="ml-2">Total: {batches.length}</span>
                  </>
                )}
              </p>
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <button
                onClick={handleRefresh}
                className="flex-1 sm:flex-none px-3 py-2 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: colors.primary[50],
                  color: colors.primary[600],
                  borderColor: colors.primary[200],
                }}
              >
                <Icons.RefreshCw size={14} />
                Refresh All
              </button>
              {hasCreatePermission && (
                <button
                  onClick={() => {
                    setSelectedBatch(null);
                    setShowAddModal(true);
                  }}
                  className="flex-1 sm:flex-none px-3 py-2 rounded-xl text-xs font-medium text-white flex items-center justify-center gap-1.5"
                  style={{
                    background: 'linear-gradient(135deg,#f97316,#ef4444)',
                  }}
                >
                  <Icons.Plus size={14} />
                  Add Batch
                </button>
              )}
            </div>
          </div>
          {showRecentOnly && recentBatch && (
            <div className="mt-3 px-4 py-2 bg-green-50 border border-green-200 rounded-xl flex items-center gap-2 text-sm">
              <Icons.CheckCircle
                size={16}
                className="text-green-500 flex-shrink-0"
              />
              <span className="text-green-700">
                ✅ <strong>{recentBatch.name}</strong> saved successfully!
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
                  size={14}
                  style={{ color: colors.neutral[400] }}
                />
                <input
                  type="text"
                  placeholder="Search batches..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-xs border rounded-xl"
                  style={{ borderColor: colors.primary[200] }}
                />
              </div>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-3 py-2 text-xs border rounded-xl"
                style={{ borderColor: colors.primary[200] }}
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="p-4 lg:p-6">
          {isLoading && batches.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="animate-pulse rounded-xl p-5 border bg-white"
                  style={{ borderColor: colors.primary[100] }}
                >
                  <div className="flex items-center gap-3">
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
                </div>
              ))}
            </div>
          ) : batches.length === 0 ? (
            <div
              className="text-center py-16"
              style={{ color: colors.neutral[500] }}
            >
              <Icons.Calendar
                size={48}
                className="mx-auto mb-4"
                style={{ color: colors.primary[300] }}
              />
              <p className="text-lg font-medium">No batches found</p>
            </div>
          ) : (
            <>
              <div
                className="hidden md:block rounded-xl shadow-sm overflow-hidden bg-white border"
                style={{ borderColor: colors.primary[100] }}
              >
                <div className="overflow-x-auto max-h-[calc(100vh-260px)]">
                  <table className="w-max min-w-full text-sm">
                    <thead className="sticky top-0 z-20">
                      <tr
                        style={{
                          backgroundColor: colors.primary[50],
                          borderBottom: `2px solid ${colors.primary[200]}`,
                        }}
                      >
                        <th
                          className="px-3 py-3 text-xs font-semibold uppercase text-left whitespace-nowrap sticky left-0"
                          style={{
                            backgroundColor: colors.primary[50],
                            color: colors.primary[700],
                          }}
                        >
                          Batch
                        </th>
                        <th
                          className="px-3 py-3 text-xs font-semibold uppercase text-left whitespace-nowrap"
                          style={{ color: colors.primary[700] }}
                        >
                          Duration
                        </th>
                        <th
                          className="px-3 py-3 text-xs font-semibold uppercase text-left whitespace-nowrap"
                          style={{ color: colors.primary[700] }}
                        >
                          Departments
                        </th>
                        <th
                          className="px-3 py-3 text-xs font-semibold uppercase text-center whitespace-nowrap"
                          style={{ color: colors.primary[700] }}
                        >
                          Students
                        </th>
                        <th
                          className="px-3 py-3 text-xs font-semibold uppercase text-center whitespace-nowrap"
                          style={{ color: colors.primary[700] }}
                        >
                          Classrooms
                        </th>
                        <th
                          className="px-3 py-3 text-xs font-semibold uppercase text-center whitespace-nowrap"
                          style={{ color: colors.primary[700] }}
                        >
                          Status
                        </th>
                        <th
                          className="px-3 py-3 text-xs font-semibold uppercase text-center whitespace-nowrap"
                          style={{ color: colors.primary[700] }}
                        >
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {batches.map((batch) => {
                        const st = getStatusStyle(batch.status);
                        const can = canManageBatch(batch);
                        const tc = batch.classroomCount || 0;
                        const isNew = recentBatch?.id === batch.id;
                        return (
                          <tr
                            key={batch.id}
                            className={`hover:bg-orange-50 transition-colors ${
                              isNew ? 'bg-green-50/50' : ''
                            }`}
                            style={{
                              borderBottom: `1px solid ${colors.primary[100]}`,
                            }}
                          >
                            <td className="px-3 py-3 whitespace-nowrap sticky left-0 bg-white">
                              <div className="flex items-center gap-2">
                                <div
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white flex-shrink-0"
                                  style={{
                                    background:
                                      'linear-gradient(135deg,#f97316,#ef4444)',
                                  }}
                                >
                                  <Icons.Calendar size={14} />
                                </div>
                                <span
                                  className="font-medium text-xs flex items-center gap-1.5"
                                  style={{ color: colors.neutral[900] }}
                                >
                                  {batch.name || 'Unnamed'}
                                  {isNew && (
                                    <span className="px-1.5 py-0.5 text-[10px] bg-green-100 text-green-700 rounded-full font-medium">
                                      New
                                    </span>
                                  )}
                                </span>
                              </div>
                            </td>
                            <td
                              className="px-3 py-3 text-xs whitespace-nowrap"
                              style={{ color: colors.neutral[600] }}
                            >
                              {formatDate(batch.startDate)} -{' '}
                              {formatDate(batch.endDate)}
                            </td>
                            <td className="px-3 py-3">
                              <DepartmentTags departments={batch.departments} />
                            </td>
                            <td className="px-3 py-3 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1.5">
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{
                                    backgroundColor: colors.success.main,
                                  }}
                                />
                                <span
                                  className="text-xs font-bold"
                                  style={{ color: colors.success.main }}
                                >
                                  {batch.activeStudentCount || 0}
                                </span>
                                {batch.studentCount > 0 && (
                                  <span
                                    className="text-xs px-1.5 py-0.5 rounded-full"
                                    style={{
                                      backgroundColor: colors.primary[50],
                                      color: colors.primary[600],
                                    }}
                                  >
                                    /{batch.studentCount}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-center whitespace-nowrap">
                              <div className="flex flex-col items-center gap-0.5">
                                <span
                                  className="text-xs font-bold cursor-pointer hover:underline"
                                  style={{ color: colors.primary[600] }}
                                  onClick={() => {
                                    if (tc > 0) {
                                      setSelectedBatch(batch);
                                      fetchBatchClassrooms(batch.id);
                                      setShowBatchClassrooms(true);
                                    }
                                  }}
                                >
                                  {tc}
                                </span>
                                {tc > 0 && (
                                  <div className="flex gap-1 text-xs">
                                    <span style={{ color: '#22c55e' }}>
                                      {batch.activeClassroomCount || 0}
                                    </span>
                                    <span style={{ color: '#f59e0b' }}>
                                      {batch.inactiveClassroomCount || 0}
                                    </span>
                                    <span style={{ color: '#78716c' }}>
                                      {batch.archivedClassroomCount || 0}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-center whitespace-nowrap">
                              <button
                                onClick={() => can && handleToggleStatus(batch)}
                                disabled={!can}
                                className="inline-block px-2 py-1 text-xs rounded-full font-medium"
                                style={{
                                  backgroundColor: st.bg,
                                  color: st.color,
                                }}
                              >
                                {st.label}
                              </button>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <div className="flex gap-1 justify-center">
                                {can && (
                                  <button
                                    onClick={() => {
                                      setSelectedBatch(batch);
                                      setShowStudentModal(true);
                                    }}
                                    className="p-1.5 rounded-lg hover:bg-green-100 flex-shrink-0"
                                    style={{ color: colors.success.main }}
                                    title="Add Student"
                                  >
                                    <Icons.UserPlus size={14} />
                                  </button>
                                )}
                                <button
                                  onClick={() => {
                                    setSelectedBatch(batch);
                                    fetchBatchStudents(batch.id);
                                    setShowBatchStudents(true);
                                    setShowRecentStudentsOnly(false);
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-amber-100 flex-shrink-0"
                                  style={{ color: colors.warning.main }}
                                  title="View Students"
                                >
                                  <Icons.Users size={14} />
                                </button>
                                {hasUpdatePermission && can && (
                                  <button
                                    onClick={() => {
                                      setSelectedBatch(batch);
                                      setShowEditModal(true);
                                    }}
                                    className="p-1.5 rounded-lg hover:bg-blue-100 flex-shrink-0"
                                    style={{ color: colors.info.main }}
                                    title="Edit"
                                  >
                                    <Icons.Edit size={14} />
                                  </button>
                                )}
                                {hasDeletePermission && can && (
                                  <button
                                    onClick={() => {
                                      setSelectedBatch(batch);
                                      setShowDeleteModal(true);
                                    }}
                                    className="p-1.5 rounded-lg hover:bg-red-100 flex-shrink-0"
                                    style={{ color: colors.error.main }}
                                    title="Delete"
                                  >
                                    <Icons.Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="md:hidden space-y-3">
                {batches.map((batch) => {
                  const st = getStatusStyle(batch.status);
                  const can = canManageBatch(batch);
                  const tc = batch.classroomCount || 0;
                  const isNew = recentBatch?.id === batch.id;
                  return (
                    <div
                      key={batch.id}
                      className={`rounded-xl p-4 border shadow-sm bg-white ${
                        isNew ? 'border-green-400 bg-green-50/30' : ''
                      }`}
                      style={{
                        borderColor: isNew ? '#4ade80' : colors.primary[100],
                      }}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-white flex-shrink-0"
                            style={{
                              background:
                                'linear-gradient(135deg,#f97316,#ef4444)',
                            }}
                          >
                            <Icons.Calendar size={14} />
                          </div>
                          <div>
                            <h3
                              className="font-semibold text-xs flex items-center gap-1.5"
                              style={{ color: colors.neutral[800] }}
                            >
                              {batch.name || 'Unnamed'}
                              {isNew && (
                                <span className="px-1.5 py-0.5 text-[10px] bg-green-100 text-green-700 rounded-full font-medium">
                                  New
                                </span>
                              )}
                            </h3>
                            <p
                              className="text-xs"
                              style={{ color: colors.neutral[500] }}
                            >
                              {formatDate(batch.startDate)} -{' '}
                              {formatDate(batch.endDate)}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => can && handleToggleStatus(batch)}
                          disabled={!can}
                          className="px-2 py-1 text-xs rounded-full font-medium flex-shrink-0"
                          style={{ backgroundColor: st.bg, color: st.color }}
                        >
                          {st.label}
                        </button>
                      </div>
                      <div className="mb-2">
                        <DepartmentTags departments={batch.departments} />
                      </div>
                      <div className="flex gap-3 mb-3 text-xs">
                        <div className="flex items-center gap-1">
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: colors.success.main }}
                          />
                          <span style={{ color: colors.neutral[700] }}>
                            <strong>{batch.activeStudentCount || 0}</strong>/
                            {batch.studentCount || 0} Students
                          </span>
                        </div>
                        <div
                          className="flex items-center gap-1 cursor-pointer"
                          onClick={() => {
                            if (tc > 0) {
                              setSelectedBatch(batch);
                              fetchBatchClassrooms(batch.id);
                              setShowBatchClassrooms(true);
                            }
                          }}
                        >
                          <Icons.Building
                            size={12}
                            style={{ color: colors.primary[500] }}
                          />
                          <span style={{ color: colors.neutral[700] }}>
                            <strong>{tc}</strong> Classrooms
                          </span>
                          {tc > 0 && (
                            <span
                              className="text-xs"
                              style={{ color: '#22c55e' }}
                            >
                              ({batch.activeClassroomCount || 0}A)
                            </span>
                          )}
                        </div>
                      </div>
                      <div
                        className="flex gap-2 pt-3 border-t"
                        style={{ borderColor: colors.primary[100] }}
                      >
                        {can && (
                          <button
                            onClick={() => {
                              setSelectedBatch(batch);
                              setShowStudentModal(true);
                            }}
                            className="flex-1 py-1.5 rounded-lg text-xs flex items-center justify-center gap-1"
                            style={{
                              backgroundColor: colors.success.light,
                              color: colors.success.main,
                            }}
                          >
                            <Icons.UserPlus size={12} />
                            Add Student
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setSelectedBatch(batch);
                            fetchBatchStudents(batch.id);
                            setShowBatchStudents(true);
                            setShowRecentStudentsOnly(false);
                          }}
                          className="flex-1 py-1.5 rounded-lg text-xs flex items-center justify-center gap-1"
                          style={{
                            backgroundColor: colors.warning.light,
                            color: colors.warning.main,
                          }}
                        >
                          <Icons.Users size={12} />
                          Students
                        </button>
                      </div>
                      <div className="flex gap-2 mt-1.5">
                        {hasUpdatePermission && can && (
                          <button
                            onClick={() => {
                              setSelectedBatch(batch);
                              setShowEditModal(true);
                            }}
                            className="flex-1 py-1.5 rounded-lg text-xs flex items-center justify-center gap-1"
                            style={{
                              backgroundColor: '#e0e7ff',
                              color: '#4f46e5',
                            }}
                          >
                            <Icons.Edit size={12} />
                            Edit
                          </button>
                        )}
                        {hasDeletePermission && can && (
                          <button
                            onClick={() => {
                              setSelectedBatch(batch);
                              setShowDeleteModal(true);
                            }}
                            className="flex-1 py-1.5 rounded-lg text-xs flex items-center justify-center gap-1"
                            style={{
                              backgroundColor: colors.error.light,
                              color: colors.error.main,
                            }}
                          >
                            <Icons.Trash2 size={12} />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modals */}
      <ClassroomModal
        isOpen={showClassroomModal}
        onClose={() => setShowClassroomModal(false)}
        batchId={selectedBatch?.id}
        batchName={selectedBatch?.name}
        batchDepartments={selectedBatch?.departments || []}
        onSaved={handleClassroomSaved}
        showMessage={showMessage}
      />
      <ClassroomViewModal
        isOpen={showBatchClassrooms}
        onClose={() => setShowBatchClassrooms(false)}
        batchName={selectedBatch?.name}
        classrooms={batchClassrooms}
        loading={loadingClassrooms}
        onEdit={handleEditClassroom}
        onDelete={handleDeleteClassroom}
        onToggleStatus={handleToggleClassroomStatus}
      />
      <ClassroomModal
        isOpen={showEditClassroomModal}
        onClose={() => {
          setShowEditClassroomModal(false);
          setEditingClassroom(null);
        }}
        batchId={selectedBatch?.id}
        batchName={selectedBatch?.name}
        batchDepartments={selectedBatch?.departments || []}
        initialData={editingClassroom}
        onSaved={handleUpdateClassroom}
        showMessage={showMessage}
      />
      <StudentFormModal
        isOpen={showStudentModal}
        onClose={() => setShowStudentModal(false)}
        batchId={selectedBatch?.id}
        batchName={selectedBatch?.name}
        batchDepartments={selectedBatch?.departments || []}
        onSaved={handleStudentSaved}
        showMessage={showMessage}
      />

      {/* Students Modal */}
      {showBatchStudents && selectedBatch && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => {
              setShowBatchStudents(false);
              setShowRecentStudentsOnly(false);
            }}
          />
          <div
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col border"
            style={{ borderColor: colors.primary[100] }}
          >
            <div
              className="flex justify-between items-center px-4 py-4 border-b"
              style={{ borderColor: colors.primary[100] }}
            >
              <div>
                <h2
                  className="text-lg font-bold"
                  style={{ color: colors.primary[600] }}
                >
                  Students in {selectedBatch.name}
                </h2>
                <p className="text-xs" style={{ color: colors.neutral[500] }}>
                  {showRecentStudentsOnly
                    ? 'Showing recently updated students'
                    : `${batchStudents.length} student(s)`}
                </p>
              </div>
              <button
                onClick={() => {
                  setShowBatchStudents(false);
                  setShowRecentStudentsOnly(false);
                }}
                className="p-2 rounded-lg hover:bg-orange-50"
              >
                <Icons.X size={20} />
              </button>
            </div>
            {showRecentStudentsOnly && recentStudents.length > 0 && (
              <div className="px-4 py-2 bg-green-50 border-b border-green-200 flex items-center gap-2 text-sm">
                <Icons.CheckCircle
                  size={14}
                  className="text-green-500 flex-shrink-0"
                />
                <span className="text-green-700">
                  ✅ {recentStudents.length} student(s) updated successfully!
                </span>
                <button
                  onClick={handleRefreshStudents}
                  className="ml-auto text-xs text-amber-600 underline font-medium hover:text-amber-700"
                >
                  Show All Students
                </button>
              </div>
            )}
            <div className="flex-1 overflow-auto p-4">
              {loadingStudents ? (
                <div className="flex justify-center py-12">
                  <Icons.Loader2
                    size={32}
                    className="animate-spin"
                    style={{ color: colors.primary[500] }}
                  />
                </div>
              ) : batchStudents.length === 0 ? (
                <div
                  className="text-center py-12"
                  style={{ color: colors.neutral[500] }}
                >
                  <Icons.Users
                    size={40}
                    className="mx-auto mb-3"
                    style={{ color: colors.primary[300] }}
                  />
                  <p className="text-lg font-medium">No students yet</p>
                </div>
              ) : (
                <div className="overflow-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ backgroundColor: colors.primary[50] }}>
                        <th
                          className="px-2 py-2 text-left font-semibold"
                          style={{ color: colors.primary[700] }}
                        >
                          #
                        </th>
                        <th
                          className="px-2 py-2 text-left font-semibold"
                          style={{ color: colors.primary[700] }}
                        >
                          Name
                        </th>
                        <th
                          className="px-2 py-2 text-left font-semibold"
                          style={{ color: colors.primary[700] }}
                        >
                          Roll No
                        </th>
                        <th
                          className="px-2 py-2 text-left font-semibold"
                          style={{ color: colors.primary[700] }}
                        >
                          Phone
                        </th>
                        <th
                          className="px-2 py-2 text-left font-semibold"
                          style={{ color: colors.primary[700] }}
                        >
                          Status
                        </th>
                        <th
                          className="px-2 py-2 text-left font-semibold"
                          style={{ color: colors.primary[700] }}
                        >
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(showRecentStudentsOnly && recentStudents.length > 0
                        ? recentStudents
                        : batchStudents
                      ).map((s, i) => {
                        const ss = {
                          active: { bg: '#dcfce7', color: '#16a34a' },
                          inactive: { bg: '#fef2f2', color: '#dc2626' },
                        };
                        const stl = ss[s.status] || ss.active;
                        const isRecent = recentStudents.some(
                          (rs) => rs.id === s.id
                        );
                        return (
                          <tr
                            key={s.id}
                            className={`hover:bg-orange-50 ${
                              isRecent ? 'bg-green-50/50' : ''
                            }`}
                            style={{
                              borderBottom: `1px solid ${colors.primary[100]}`,
                            }}
                          >
                            <td
                              className="px-2 py-1.5"
                              style={{ color: colors.neutral[400] }}
                            >
                              {i + 1}
                            </td>
                            <td
                              className="px-2 py-1.5 font-medium flex items-center gap-1.5"
                              style={{ color: colors.neutral[800] }}
                            >
                              {s.name}
                              {isRecent && (
                                <span className="px-1.5 py-0.5 text-[10px] bg-green-100 text-green-700 rounded-full font-medium">
                                  Updated
                                </span>
                              )}
                            </td>
                            <td
                              className="px-2 py-1.5 font-medium"
                              style={{ color: colors.primary[600] }}
                            >
                              {s.rollNo || '-'}
                            </td>
                            <td className="px-2 py-1.5">{s.phone || '-'}</td>
                            <td className="px-2 py-1.5">
                              <span
                                className="px-1.5 py-0.5 text-xs rounded-full"
                                style={{
                                  backgroundColor: stl.bg,
                                  color: stl.color,
                                }}
                              >
                                {s.status}
                              </span>
                            </td>
                            <td className="px-2 py-1.5">
                              <div className="flex gap-1">
                                <button
                                  onClick={() => {
                                    setEditingStudent(s);
                                    setEditStudentForm({
                                      name: s.name || '',
                                      email: s.email || '',
                                      phone: s.phone || '',
                                      rollNo: s.rollNo || '',
                                      enrollmentNo: s.enrollmentNo || '',
                                      address: s.address || '',
                                      dateOfBirth: s.dateOfBirth || '',
                                      gender: s.gender || '',
                                      bloodGroup: s.bloodGroup || '',
                                      guardianName: s.guardianName || '',
                                      guardianContact: s.guardianContact || '',
                                      guardianEmail: s.guardianEmail || '',
                                      emergencyContact:
                                        s.emergencyContact || '',
                                      examRollNumber: s.examRollNumber || '',
                                      status: s.status || 'active',
                                    });
                                    setShowEditStudentModal(true);
                                  }}
                                  className="p-1 rounded hover:bg-blue-100"
                                  style={{ color: colors.info.main }}
                                >
                                  <Icons.Edit size={12} />
                                </button>
                                <button
                                  onClick={() => {
                                    setDeletingStudent(s);
                                    setShowDeleteStudentModal(true);
                                  }}
                                  className="p-1 rounded hover:bg-red-100"
                                  style={{ color: colors.error.main }}
                                >
                                  <Icons.Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Student Modal - FULL FIELDS */}
      {showEditStudentModal && editingStudent && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => !savingEditStudent && setShowEditStudentModal(false)}
          />
          <div
            className="relative bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 border max-h-[90vh] overflow-y-auto"
            style={{ borderColor: colors.primary[100] }}
          >
            <div className="flex justify-between items-center mb-4">
              <h3
                className="text-lg font-bold"
                style={{ color: colors.primary[600] }}
              >
                Edit Student
              </h3>
              <button
                onClick={() => setShowEditStudentModal(false)}
                className="p-1 rounded-lg hover:bg-orange-50"
                disabled={savingEditStudent}
              >
                <Icons.X size={18} />
              </button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Name *
                  </label>
                  <input
                    value={editStudentForm.name}
                    onChange={(e) =>
                      setEditStudentForm((p) => ({
                        ...p,
                        name: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    disabled={savingEditStudent}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Phone *
                  </label>
                  <input
                    value={editStudentForm.phone}
                    onChange={(e) =>
                      setEditStudentForm((p) => ({
                        ...p,
                        phone: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    disabled={savingEditStudent}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    value={editStudentForm.email}
                    onChange={(e) =>
                      setEditStudentForm((p) => ({
                        ...p,
                        email: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    disabled={savingEditStudent}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Roll No *
                  </label>
                  <input
                    value={editStudentForm.rollNo}
                    onChange={(e) =>
                      setEditStudentForm((p) => ({
                        ...p,
                        rollNo: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    disabled={savingEditStudent}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Enrollment No
                  </label>
                  <input
                    value={editStudentForm.enrollmentNo}
                    onChange={(e) =>
                      setEditStudentForm((p) => ({
                        ...p,
                        enrollmentNo: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    disabled={savingEditStudent}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Exam Roll No
                  </label>
                  <input
                    value={editStudentForm.examRollNumber}
                    onChange={(e) =>
                      setEditStudentForm((p) => ({
                        ...p,
                        examRollNumber: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    disabled={savingEditStudent}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Address
                </label>
                <input
                  value={editStudentForm.address}
                  onChange={(e) =>
                    setEditStudentForm((p) => ({
                      ...p,
                      address: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  disabled={savingEditStudent}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">DOB</label>
                  <input
                    type="date"
                    value={editStudentForm.dateOfBirth}
                    onChange={(e) =>
                      setEditStudentForm((p) => ({
                        ...p,
                        dateOfBirth: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    disabled={savingEditStudent}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Gender
                  </label>
                  <select
                    value={editStudentForm.gender}
                    onChange={(e) =>
                      setEditStudentForm((p) => ({
                        ...p,
                        gender: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    disabled={savingEditStudent}
                  >
                    <option value="">Select</option>
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                    <option value="O">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Blood Group
                  </label>
                  <input
                    value={editStudentForm.bloodGroup}
                    onChange={(e) =>
                      setEditStudentForm((p) => ({
                        ...p,
                        bloodGroup: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    placeholder="e.g., A+"
                    disabled={savingEditStudent}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Status
                  </label>
                  <select
                    value={editStudentForm.status}
                    onChange={(e) =>
                      setEditStudentForm((p) => ({
                        ...p,
                        status: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    disabled={savingEditStudent}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div
                className="border-t pt-4"
                style={{ borderColor: colors.primary[100] }}
              >
                <h3
                  className="text-sm font-semibold mb-3"
                  style={{ color: colors.primary[600] }}
                >
                  Guardian Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Guardian Name
                    </label>
                    <input
                      value={editStudentForm.guardianName}
                      onChange={(e) =>
                        setEditStudentForm((p) => ({
                          ...p,
                          guardianName: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      disabled={savingEditStudent}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Guardian Contact
                    </label>
                    <input
                      value={editStudentForm.guardianContact}
                      onChange={(e) =>
                        setEditStudentForm((p) => ({
                          ...p,
                          guardianContact: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      disabled={savingEditStudent}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Guardian Email
                    </label>
                    <input
                      type="email"
                      value={editStudentForm.guardianEmail}
                      onChange={(e) =>
                        setEditStudentForm((p) => ({
                          ...p,
                          guardianEmail: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      disabled={savingEditStudent}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Emergency Contact
                    </label>
                    <input
                      value={editStudentForm.emergencyContact}
                      onChange={(e) =>
                        setEditStudentForm((p) => ({
                          ...p,
                          emergencyContact: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      disabled={savingEditStudent}
                    />
                  </div>
                </div>
              </div>
            </div>
            <div
              className="flex gap-3 mt-6 pt-4 border-t"
              style={{ borderColor: colors.primary[100] }}
            >
              <button
                onClick={() => setShowEditStudentModal(false)}
                className="flex-1 px-4 py-2 border rounded-xl text-sm"
                style={{ borderColor: colors.neutral[300] }}
                disabled={savingEditStudent}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEditStudent}
                disabled={savingEditStudent}
                className="flex-1 px-4 py-2 text-white rounded-xl text-sm flex items-center justify-center gap-2"
                style={{
                  background: 'linear-gradient(135deg,#f97316,#ef4444)',
                }}
              >
                {savingEditStudent ? (
                  <>
                    <Icons.Loader2 size={14} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Icons.Save size={14} />
                    Save
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Student Modal */}
      {showDeleteStudentModal && deletingStudent && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => {
              setShowDeleteStudentModal(false);
              setDeletingStudent(null);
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
                <h3 className="text-lg font-bold">Delete Student</h3>
                <p className="text-sm" style={{ color: colors.neutral[500] }}>
                  This action cannot be undone
                </p>
              </div>
            </div>
            <p className="mb-6 text-sm">
              Delete <strong>{deletingStudent.name}</strong>?
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => {
                  setShowDeleteStudentModal(false);
                  setDeletingStudent(null);
                }}
                className="px-4 py-2 border rounded-xl text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteStudent}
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

      {/* Delete Batch Modal */}
      {showDeleteModal && selectedBatch && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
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
                <h3 className="text-lg font-bold">Delete Batch</h3>
                <p className="text-sm" style={{ color: colors.neutral[500] }}>
                  This will delete all classrooms
                </p>
              </div>
            </div>
            <p className="mb-6 text-sm">
              Delete <strong>{selectedBatch.name}</strong>?
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 border rounded-xl text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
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

      <BatchFormModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSubmit={handleCreate}
        initialData={null}
        loading={formLoading}
      />
      <BatchFormModal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setSelectedBatch(null);
        }}
        onSubmit={handleUpdate}
        initialData={selectedBatch}
        loading={formLoading}
      />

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
