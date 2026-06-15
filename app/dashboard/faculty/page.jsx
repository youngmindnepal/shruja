// app/dashboard/faculty/page.jsx
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';
import * as Icons from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import FacultyFormModal from '@/components/faculty/FacultyFormModal';
import * as XLSX from 'xlsx';

// GraphQL Queries & Mutations
const FACULTIES_QUERY = `
  query GetFaculties($search: String, $status: String, $sortBy: String, $sortOrder: String, $limit: Int) {
    faculties(search: $search, status: $status, sortBy: $sortBy, sortOrder: $sortOrder, limit: $limit) {
      faculty { id name email phone address designation qualification specialization status joinedDate profilePicture cv userDepartment { department { id name code } } }
    }
  }
`;

const CREATE_FACULTY_MUTATION = `
  mutation CreateFaculty(
    $name: String!, 
    $email: String, 
    $phone: String, 
    $address: String, 
    $designation: String, 
    $qualification: String, 
    $specialization: String, 
    $status: String, 
    $joinedDate: String
  ) {
    createFaculty(
      name: $name, 
      email: $email, 
      phone: $phone, 
      address: $address, 
      designation: $designation, 
      qualification: $qualification, 
      specialization: $specialization, 
      status: $status, 
      joinedDate: $joinedDate
    ) { 
      id 
      name 
      email
      phone
      address
      designation
      qualification
      specialization
      status
      joinedDate
      profilePicture
      cv
      userDepartment {
        department {
          id
          name
          code
        }
      }
    }
  }
`;

const UPDATE_FACULTY_MUTATION = `
  mutation UpdateFaculty(
    $id: Int!,
    $name: String, 
    $email: String, 
    $phone: String, 
    $address: String, 
    $designation: String, 
    $qualification: String, 
    $specialization: String, 
    $status: String, 
    $joinedDate: String
  ) {
    updateFaculty(
      id: $id,
      name: $name, 
      email: $email, 
      phone: $phone, 
      address: $address, 
      designation: $designation, 
      qualification: $qualification, 
      specialization: $specialization, 
      status: $status, 
      joinedDate: $joinedDate
    ) { 
      id 
      name 
      email
      phone
      address
      designation
      qualification
      specialization
      status
      joinedDate
      profilePicture
      cv
      userDepartment {
        department {
          id
          name
          code
        }
      }
    }
  }
`;

const DELETE_FACULTY_MUTATION = `
  mutation DeleteFaculty($id: Int!) { deleteFaculty(id: $id) }
`;

export default function FacultyPage() {
  const { data: session } = useSession();
  const { can, isLoading: permissionsLoading } = usePermissions();

  const hasReadPermission = can('faculty', 'read');
  const hasCreatePermission = can('faculty', 'create');
  const hasUpdatePermission = can('faculty', 'update');
  const hasDeletePermission = can('faculty', 'delete');

  const [faculty, setFaculty] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');

  const [showFormModal, setShowFormModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [editingFaculty, setEditingFaculty] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({
    current: 0,
    total: 0,
    status: '',
  });
  const [importErrors, setImportErrors] = useState([]);
  const fileInputRef = useRef(null);
  const [message, setMessage] = useState(null);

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
      800: '#292524',
      900: '#1c1917',
    },
  };

  const showMessage = useCallback((type, title, text, duration = 4000) => {
    setMessage({ type, title, text });
    if (duration) setTimeout(() => setMessage(null), duration);
  }, []);

  const gql = useCallback(async (query, variables = {}) => {
    const res = await fetch('/api/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ query, variables }),
    });
    const data = await res.json();
    if (data.errors)
      throw new Error(data.errors[0]?.message || 'GraphQL Error');
    return data.data;
  }, []);

  const fetchFaculty = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setIsRefreshing(true);
      else setIsLoading(true);
      try {
        const data = await gql(FACULTIES_QUERY, {
          search: search || undefined,
          status: selectedStatus !== 'all' ? selectedStatus : undefined,
          sortBy,
          sortOrder,
          limit: 500,
        });
        setFaculty(data.faculties?.faculty || []);
      } catch (err) {
        showMessage('error', 'Error', err.message);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [search, selectedStatus, sortBy, sortOrder, gql, showMessage]
  );

  useEffect(() => {
    if (hasReadPermission) fetchFaculty();
  }, [fetchFaculty, hasReadPermission]);

  const handleSort = (field) => {
    if (sortBy === field)
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };
  const getSortIcon = (field) =>
    sortBy !== field ? (
      <Icons.ChevronUp size={14} className="text-gray-300" />
    ) : sortOrder === 'asc' ? (
      <Icons.ChevronUp size={14} className="text-orange-500" />
    ) : (
      <Icons.ChevronDown size={14} className="text-orange-500" />
    );

  const getStatusStyle = (status) => {
    const styles = {
      active: {
        bg: colors.success.light,
        color: colors.success.main,
        label: 'Active',
      },
      inactive: {
        bg: colors.error.light,
        color: colors.error.main,
        label: 'Inactive',
      },
      on_leave: {
        bg: colors.warning.light,
        color: colors.warning.main,
        label: 'On Leave',
      },
      retired: {
        bg: colors.neutral[200],
        color: colors.neutral[600],
        label: 'Retired',
      },
    };
    return styles[status] || styles.active;
  };

  const formatDate = (d) =>
    d
      ? new Date(d).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : 'N/A';

  // app/dashboard/faculty/page.jsx

  const handleCreate = async (formData) => {
    setFormLoading(true);
    try {
      const result = await gql(CREATE_FACULTY_MUTATION, {
        name: formData.name,
        email: formData.email || null,
        phone: formData.phone || null,
        address: formData.address || null,
        designation: formData.designation || null,
        qualification: formData.qualification || null,
        specialization: formData.specialization || null,
        status: formData.status || 'active',
        joinedDate:
          formData.joinedDate || new Date().toISOString().split('T')[0],
      });

      showMessage('success', 'Created', 'Faculty created successfully');
      setShowFormModal(false);

      // Refresh the list
      await fetchFaculty(true);

      // Show the newly created faculty in view modal
      if (result?.createFaculty) {
        setSelectedFaculty(result.createFaculty);
        setShowViewModal(true);
      }
    } catch (err) {
      showMessage('error', 'Error', err.message);
    } finally {
      setFormLoading(false);
    }
  };

  // Update handleUpdate to show updated faculty
  const handleUpdate = async (formData) => {
    if (!editingFaculty) return;
    setFormLoading(true);
    try {
      const result = await gql(UPDATE_FACULTY_MUTATION, {
        id: parseInt(editingFaculty.id),
        name: formData.name,
        email: formData.email || null,
        phone: formData.phone || null,
        address: formData.address || null,
        designation: formData.designation || null,
        qualification: formData.qualification || null,
        specialization: formData.specialization || null,
        status: formData.status || 'active',
        joinedDate: formData.joinedDate,
      });

      showMessage('success', 'Updated', 'Faculty updated successfully');
      setShowFormModal(false);
      setEditingFaculty(null);

      // Refresh the list
      await fetchFaculty(true);

      // Show the updated faculty in view modal
      if (result?.updateFaculty) {
        setSelectedFaculty(result.updateFaculty);
        setShowViewModal(true);
      }
    } catch (err) {
      showMessage('error', 'Error', err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedFaculty) return;
    setDeleting(true);
    try {
      await gql(DELETE_FACULTY_MUTATION, { id: parseInt(selectedFaculty.id) });
      showMessage('success', 'Deleted', 'Faculty deleted');
      setShowDeleteModal(false);
      setSelectedFaculty(null);
      fetchFaculty(true);
    } catch (err) {
      showMessage('error', 'Error', err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file && file.name.match(/\.(xlsx|xls)$/)) {
      setImportFile(file);
      setImportErrors([]);
    } else showMessage('error', 'Error', 'Please select an Excel file');
  };

  const handleImport = async () => {
    if (!importFile) return;
    setImporting(true);
    setImportProgress({ current: 0, total: 0, status: 'Reading file...' });
    try {
      const data = await importFile.arrayBuffer();
      const wb = XLSX.read(data, { type: 'array' });
      const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
      if (!json.length) {
        setImportErrors(['No data found']);
        setImporting(false);
        return;
      }
      const errors = [];
      let success = 0,
        failed = 0;
      setImportProgress({
        current: 0,
        total: json.length,
        status: 'Importing...',
      });
      for (let i = 0; i < json.length; i++) {
        const row = json[i];
        setImportProgress({
          current: i + 1,
          total: json.length,
          status: `Importing ${i + 1} of ${json.length}...`,
        });
        const name = row['Name'] || row['Full Name'] || row['name'] || '';
        const email = row['Email'] || row['email'] || '';
        const phone = String(row['Phone'] || row['phone'] || '').replace(
          /\D/g,
          ''
        );
        if (!name || !email) {
          errors.push(`Row ${i + 2}: Missing required fields`);
          failed++;
          continue;
        }
        try {
          await gql(CREATE_FACULTY_MUTATION, {
            name: String(name).trim(),
            email: String(email).trim().toLowerCase(),
            phone: phone || null,
            designation: row['Designation'] || row['designation'] || null,
            qualification: row['Qualification'] || row['qualification'] || null,
            specialization:
              row['Specialization'] || row['specialization'] || null,
            status: ['active', 'inactive', 'on_leave', 'retired'].includes(
              String(row['Status'] || row['status'] || 'active').toLowerCase()
            )
              ? String(row['Status'] || row['status'] || 'active').toLowerCase()
              : 'active',
            joinedDate: new Date().toISOString().split('T')[0],
          });
          success++;
        } catch (err) {
          errors.push(`Row ${i + 2}: ${err.message}`);
          failed++;
        }
      }
      setImportErrors(errors);
      showMessage(
        success > 0 ? 'success' : 'error',
        'Import Complete',
        `${success} imported, ${failed} failed`
      );
      if (success > 0) {
        setShowImportModal(false);
        setImportFile(null);
        fetchFaculty(true);
      }
    } catch (err) {
      showMessage('error', 'Error', err.message);
    } finally {
      setImporting(false);
      setImportProgress({ current: 0, total: 0, status: '' });
    }
  };

  const downloadTemplate = () => {
    const d = [
      [
        'Name',
        'Email',
        'Phone',
        'Designation',
        'Qualification',
        'Specialization',
        'Status',
        'Address',
      ],
      [
        'John Doe',
        'john@example.com',
        '9801234567',
        'Professor',
        'PhD',
        'AI',
        'active',
        'Kathmandu',
      ],
    ];
    const ws = XLSX.utils.aoa_to_sheet(d);
    ws['!cols'] = [25, 30, 15, 20, 25, 20, 12, 30].map((w) => ({ wch: w }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Faculty');
    XLSX.writeFile(wb, 'faculty_template.xlsx');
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
        <div
          className="rounded-xl p-8 text-center max-w-md"
          style={{ backgroundColor: colors.error.light }}
        >
          <Icons.Lock
            size={32}
            className="mx-auto mb-4"
            style={{ color: colors.error.main }}
          />
          <h2
            className="text-2xl font-bold mb-2"
            style={{ color: colors.error.main }}
          >
            Access Denied
          </h2>
          <p style={{ color: colors.error.main }}>
            You don't have permission to view faculty.
          </p>
        </div>
      </div>
    );

  return (
    <div
      className="h-screen flex flex-col overflow-hidden"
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
            <span style={{ color: colors.primary[600] }}>
              Faculty Management
            </span>
          </div>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h1
                className="text-lg sm:text-xl font-bold"
                style={{ color: colors.primary[600] }}
              >
                Faculty Management
              </h1>
              <p
                className="text-xs mt-0.5"
                style={{ color: colors.neutral[500] }}
              >
                Total: {faculty.length}
                {isRefreshing && (
                  <span className="ml-2">
                    <Icons.Loader2
                      size={12}
                      className="animate-spin inline mr-1"
                    />
                    Refreshing...
                  </span>
                )}
              </p>
            </div>
            <div className="flex gap-2 w-full sm:w-auto flex-wrap">
              <button
                onClick={() => fetchFaculty(true)}
                disabled={isRefreshing}
                className="flex-1 sm:flex-none px-3 py-2 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: colors.primary[50],
                  color: colors.primary[600],
                  borderColor: colors.primary[200],
                }}
              >
                <Icons.RefreshCw
                  size={14}
                  className={isRefreshing ? 'animate-spin' : ''}
                />
                Refresh
              </button>
              <button
                onClick={downloadTemplate}
                className="flex-1 sm:flex-none px-3 py-2 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: colors.info.light,
                  color: colors.info.main,
                  borderColor: colors.info.main,
                }}
              >
                <Icons.Download size={14} />
                Template
              </button>
              <button
                onClick={() => setShowImportModal(true)}
                className="flex-1 sm:flex-none px-3 py-2 rounded-xl text-xs font-medium text-white flex items-center justify-center gap-1.5"
                style={{
                  background: 'linear-gradient(135deg,#22c55e,#16a34a)',
                }}
              >
                <Icons.Upload size={14} />
                Import
              </button>
              {hasCreatePermission && (
                <button
                  onClick={() => {
                    setEditingFaculty(null);
                    setShowFormModal(true);
                  }}
                  className="flex-1 sm:flex-none px-3 py-2 rounded-xl text-xs font-medium text-white flex items-center justify-center gap-1.5"
                  style={{
                    background: 'linear-gradient(135deg,#f97316,#ef4444)',
                  }}
                >
                  <Icons.Plus size={14} />
                  Add Faculty
                </button>
              )}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Icons.Search
                className="absolute left-3 top-1/2 -translate-y-1/2"
                size={14}
                style={{ color: colors.neutral[400] }}
              />
              <input
                type="text"
                placeholder="Search faculty..."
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
              <option value="on_leave">On Leave</option>
              <option value="retired">Retired</option>
            </select>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="p-4 lg:p-6">
          {isLoading && faculty.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="animate-pulse rounded-xl p-5 border bg-white"
                  style={{ borderColor: colors.primary[100] }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-full"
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
          ) : faculty.length === 0 ? (
            <div
              className="text-center py-16"
              style={{ color: colors.neutral[500] }}
            >
              <Icons.Users
                size={48}
                className="mx-auto mb-4"
                style={{ color: colors.primary[300] }}
              />
              <p className="text-lg font-medium">No faculty found</p>
            </div>
          ) : (
            <div
              className="rounded-xl shadow-sm overflow-hidden bg-white border"
              style={{ borderColor: colors.primary[100] }}
            >
              <div className="overflow-auto max-h-[calc(100vh-260px)]">
                <table className="w-full text-sm">
                  <thead
                    className="sticky top-0 z-20 bg-white"
                    style={{ borderBottom: `2px solid ${colors.primary[200]}` }}
                  >
                    <tr style={{ backgroundColor: colors.primary[50] }}>
                      {[
                        { label: 'Faculty', field: 'name' },
                        { label: 'Designation', field: 'designation' },
                        { label: 'Qualification', field: 'qualification' },
                        { label: 'Contact', field: null },
                        { label: 'Status', field: 'status' },
                        { label: 'Joined', field: 'joinedDate' },
                        { label: 'Actions', field: null },
                      ].map((h) => (
                        <th
                          key={h.label}
                          className="px-4 py-3 text-xs font-semibold uppercase whitespace-nowrap"
                          style={{ color: colors.primary[700] }}
                        >
                          <div className="flex items-center gap-1">
                            {h.label}
                            {h.field && (
                              <button
                                onClick={() => handleSort(h.field)}
                                className="p-0.5"
                              >
                                {getSortIcon(h.field)}
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {faculty.map((f) => {
                      const st = getStatusStyle(f.status);
                      return (
                        <tr
                          key={f.id}
                          className="transition-colors hover:bg-orange-50"
                          style={{
                            borderBottom: `1px solid ${colors.primary[100]}`,
                          }}
                        >
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-3">
                              <div
                                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold"
                                style={{
                                  background:
                                    'linear-gradient(135deg,#f97316,#ef4444)',
                                }}
                              >
                                {f.name?.charAt(0)?.toUpperCase()}
                              </div>
                              <div>
                                <span
                                  className="font-medium"
                                  style={{ color: colors.neutral[900] }}
                                >
                                  {f.name}
                                </span>
                                <p
                                  className="text-xs"
                                  style={{ color: colors.neutral[500] }}
                                >
                                  {f.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td
                            className="px-4 py-4 text-xs"
                            style={{ color: colors.neutral[600] }}
                          >
                            {f.designation || '-'}
                          </td>
                          <td
                            className="px-4 py-4 text-xs"
                            style={{ color: colors.neutral[600] }}
                          >
                            {f.qualification || '-'}
                          </td>
                          <td
                            className="px-4 py-4 text-xs"
                            style={{ color: colors.neutral[600] }}
                          >
                            {f.phone || '-'}
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className="inline-block px-2 py-0.5 text-xs rounded-full font-medium"
                              style={{
                                backgroundColor: st.bg,
                                color: st.color,
                              }}
                            >
                              {st.label}
                            </span>
                          </td>
                          <td
                            className="px-4 py-4 text-xs"
                            style={{ color: colors.neutral[600] }}
                          >
                            {formatDate(f.joinedDate)}
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex gap-1">
                              <button
                                onClick={() => {
                                  setSelectedFaculty(f);
                                  setShowViewModal(true);
                                }}
                                className="p-2 rounded-lg hover:bg-orange-50"
                                style={{ color: colors.primary[500] }}
                              >
                                <Icons.Eye size={15} />
                              </button>
                              {hasUpdatePermission && (
                                <button
                                  onClick={() => {
                                    setEditingFaculty(f);
                                    setShowFormModal(true);
                                  }}
                                  className="p-2 rounded-lg hover:bg-blue-50"
                                  style={{ color: colors.info.main }}
                                >
                                  <Icons.Edit size={15} />
                                </button>
                              )}
                              {hasDeletePermission && (
                                <button
                                  onClick={() => {
                                    setSelectedFaculty(f);
                                    setShowDeleteModal(true);
                                  }}
                                  className="p-2 rounded-lg hover:bg-red-50"
                                  style={{ color: colors.error.main }}
                                >
                                  <Icons.Trash2 size={15} />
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
          )}
        </div>
      </div>

      <FacultyFormModal
        isOpen={showFormModal}
        onClose={() => {
          setShowFormModal(false);
          setEditingFaculty(null);
        }}
        onSubmit={editingFaculty ? handleUpdate : handleCreate}
        initialData={editingFaculty}
        loading={formLoading}
      />

      {showViewModal && selectedFaculty && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowViewModal(false)}
          />
          <div
            className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border"
            style={{ borderColor: colors.primary[100] }}
          >
            <div className="flex justify-between items-center mb-4">
              <h3
                className="text-lg font-bold"
                style={{ color: colors.primary[600] }}
              >
                {selectedFaculty.name}
              </h3>
              <button
                onClick={() => setShowViewModal(false)}
                className="p-1 rounded-lg hover:bg-gray-100"
              >
                <Icons.X size={20} />
              </button>
            </div>
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center text-white text-xl font-bold"
                  style={{
                    background: 'linear-gradient(135deg,#f97316,#ef4444)',
                  }}
                >
                  {selectedFaculty.name?.charAt(0)?.toUpperCase()}
                </div>
                <div>
                  <p className="text-sm" style={{ color: colors.neutral[600] }}>
                    {selectedFaculty.email}
                  </p>
                  <p className="text-sm" style={{ color: colors.neutral[600] }}>
                    {selectedFaculty.phone || 'N/A'}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className="text-xs font-medium"
                    style={{ color: colors.neutral[500] }}
                  >
                    Designation
                  </label>
                  <p className="text-sm">
                    {selectedFaculty.designation || '-'}
                  </p>
                </div>
                <div>
                  <label
                    className="text-xs font-medium"
                    style={{ color: colors.neutral[500] }}
                  >
                    Qualification
                  </label>
                  <p className="text-sm">
                    {selectedFaculty.qualification || '-'}
                  </p>
                </div>
                <div>
                  <label
                    className="text-xs font-medium"
                    style={{ color: colors.neutral[500] }}
                  >
                    Specialization
                  </label>
                  <p className="text-sm">
                    {selectedFaculty.specialization || '-'}
                  </p>
                </div>
                <div>
                  <label
                    className="text-xs font-medium"
                    style={{ color: colors.neutral[500] }}
                  >
                    Joined Date
                  </label>
                  <p className="text-sm">
                    {formatDate(selectedFaculty.joinedDate)}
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
                      backgroundColor: getStatusStyle(selectedFaculty.status)
                        .bg,
                      color: getStatusStyle(selectedFaculty.status).color,
                    }}
                  >
                    {getStatusStyle(selectedFaculty.status).label}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDeleteModal && selectedFaculty && (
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
                <h3 className="text-lg font-bold">Delete Faculty</h3>
                <p className="text-sm" style={{ color: colors.neutral[500] }}>
                  This will also delete the associated user account
                </p>
              </div>
            </div>
            <p className="mb-6 text-sm">
              Delete <strong>{selectedFaculty.name}</strong>?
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
                disabled={deleting}
                className="px-4 py-2 text-white rounded-xl text-sm flex items-center gap-2"
                style={{
                  background: 'linear-gradient(135deg,#ef4444,#dc2626)',
                }}
              >
                {deleting ? (
                  <>
                    <Icons.Loader2 size={14} className="animate-spin" />
                    Deleting...
                  </>
                ) : (
                  'Delete'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showImportModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => !importing && setShowImportModal(false)}
          />
          <div
            className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border"
            style={{ borderColor: colors.primary[100] }}
          >
            <div className="flex justify-between items-center mb-4">
              <h3
                className="text-lg font-bold"
                style={{ color: colors.primary[600] }}
              >
                Import Faculty
              </h3>
              <button
                onClick={() => !importing && setShowImportModal(false)}
                className="p-1 rounded-lg hover:bg-gray-100"
              >
                <Icons.X size={20} />
              </button>
            </div>
            <div className="space-y-4">
              {importProgress.status && (
                <div
                  className="p-3 rounded-lg"
                  style={{ backgroundColor: colors.info.light }}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Icons.Loader2
                      size={16}
                      className="animate-spin"
                      style={{ color: colors.info.main }}
                    />
                    <span
                      className="text-xs font-medium"
                      style={{ color: colors.info.main }}
                    >
                      {importProgress.status}
                    </span>
                  </div>
                  {importProgress.total > 0 && (
                    <div className="w-full bg-blue-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all"
                        style={{
                          width: `${
                            (importProgress.current / importProgress.total) *
                            100
                          }%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              )}
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileSelect}
                  className="hidden"
                  id="importFileInput"
                  disabled={importing}
                />
                <label
                  htmlFor="importFileInput"
                  className="w-full flex flex-col items-center justify-center gap-2 px-4 py-8 border-2 border-dashed rounded-xl cursor-pointer hover:bg-orange-50"
                  style={{ borderColor: colors.primary[200] }}
                >
                  <Icons.Upload
                    size={32}
                    style={{ color: colors.primary[400] }}
                  />
                  <span
                    className="text-sm font-medium"
                    style={{ color: colors.primary[600] }}
                  >
                    {importFile
                      ? importFile.name
                      : 'Click to select Excel file'}
                  </span>
                </label>
              </div>
              {importErrors.length > 0 && (
                <div
                  className="p-3 rounded-lg max-h-32 overflow-y-auto"
                  style={{ backgroundColor: colors.error.light }}
                >
                  {importErrors.map((e, i) => (
                    <p key={i} className="text-xs text-red-600">
                      <Icons.AlertCircle size={12} className="inline mr-1" />
                      {e}
                    </p>
                  ))}
                </div>
              )}
              <div className="flex gap-3">
                <button
                  onClick={() => setShowImportModal(false)}
                  className="flex-1 px-4 py-2 border rounded-xl text-sm"
                  disabled={importing}
                >
                  Cancel
                </button>
                <button
                  onClick={handleImport}
                  disabled={!importFile || importing}
                  className="flex-1 px-4 py-2 text-white rounded-xl text-sm flex items-center justify-center gap-2"
                  style={{
                    background: 'linear-gradient(135deg,#22c55e,#16a34a)',
                  }}
                >
                  {importing ? (
                    <>
                      <Icons.Loader2 size={14} className="animate-spin" />
                      Importing...
                    </>
                  ) : (
                    'Import'
                  )}
                </button>
              </div>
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
