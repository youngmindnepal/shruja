// components/batch/StudentFormModal.jsx
'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import * as Icons from 'lucide-react';
import * as XLSX from 'xlsx';
import { useSession } from 'next-auth/react';

// ==================== GraphQL Queries ====================
const ALL_DEPARTMENTS_QUERY = `
  query GetAllDepartments {
    departments(page: 1, limit: 200, status: "all") {
      departments { id name code status }
    }
  }
`;

const ADD_STUDENTS_MUTATION = `
  mutation AddStudentsToBatch($batchId: Int!, $students: [StudentInput!]!) {
    addStudentsToBatch(batchId: $batchId, students: $students) {
      students { id name email phone rollNo }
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

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  address: '',
  enrollmentNo: '',
  rollNo: '',
  dateOfBirth: '',
  gender: '',
  bloodGroup: '',
  guardianName: '',
  guardianContact: '',
  guardianEmail: '',
  emergencyContact: '',
  examRollNumber: '',
  departmentId: '',
};

const emptyStudent = {
  id: 0,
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
  departmentId: '',
  departmentName: '',
};

export default function StudentFormModal({
  isOpen,
  onClose,
  batchId,
  batchName,
  batchDepartments = [],
  onSaved,
  showMessage,
}) {
  const { data: session } = useSession();
  const userDepartmentIds = session?.user?.departmentIds || [];
  const userRole = session?.user?.role || '';
  const isSystemAdmin = userRole === 'SYSTEM_ADMIN' || userRole === 'ADMIN';

  const [activeTab, setActiveTab] = useState('single');
  const [form, setForm] = useState({ ...emptyForm });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [savedCount, setSavedCount] = useState(0);
  const [departments, setDepartments] = useState([]);
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [students, setStudents] = useState([]);
  const [importErrors, setImportErrors] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({
    current: 0,
    total: 0,
  });
  const [showPreview, setShowPreview] = useState(false);
  const [fileName, setFileName] = useState('');
  const [uploadProgress, setUploadProgress] = useState({
    current: 0,
    total: 0,
    status: '',
    stage: '',
  });
  const fileInputRef = useRef(null);
  const [searchName, setSearchName] = useState('');
  const isBusy = saving || importing;

  // GraphQL helper
  const gql = async (query, variables = {}) => {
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
  };

  // Build student input - converts empty strings to null for unique fields
  const buildStudentInput = (s) => ({
    name: String(s.name || '').trim(),
    email: s.email?.toString().trim() || null,
    phone: (s.phone || '').toString().replace(/\D/g, '') || null,
    rollNo: s.rollNo?.toString().trim() || null,
    enrollmentNo: s.enrollmentNo?.toString().trim() || null,
    address: s.address?.toString().trim() || null,
    dateOfBirth: s.dateOfBirth || null,
    gender: s.gender?.toString().trim() || null,
    bloodGroup: s.bloodGroup?.toString().trim() || null,
    guardianName: s.guardianName?.toString().trim() || null,
    guardianContact: s.guardianContact?.toString().trim() || null,
    guardianEmail: s.guardianEmail?.toString().trim() || null,
    emergencyContact: s.emergencyContact?.toString().trim() || null,
    examRollNumber: s.examRollNumber?.toString().trim() || null,
    departmentId: s.departmentId ? parseInt(s.departmentId) : null,
  });

  // Main effect when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setForm({ ...emptyForm });
    setErrors({});
    setSavedCount(0);
    setStudents([]);
    setImportErrors([]);
    setShowPreview(false);
    setFileName('');
    setImportProgress({ current: 0, total: 0 });
    setUploadProgress({ current: 0, total: 0, status: '', stage: '' });
    setActiveTab('single');
    setSearchName('');

    if (batchDepartments && batchDepartments.length > 0) {
      setDepartments(batchDepartments);
      setForm((prev) => ({
        ...prev,
        ...emptyForm,
        departmentId: batchDepartments[0].id.toString(),
      }));
      setLoadingDepts(false);
    } else {
      fetchDepartmentsFromGraphQL();
    }
  }, [isOpen]);

  const fetchDepartmentsFromGraphQL = async () => {
    setLoadingDepts(true);
    try {
      const data = await gql(ALL_DEPARTMENTS_QUERY);
      let deptList = data.departments?.departments || [];
      if (!isSystemAdmin && userDepartmentIds.length > 0) {
        deptList = deptList.filter((d) => userDepartmentIds.includes(d.id));
      }
      setDepartments(deptList);
      if (deptList.length > 0)
        setForm((prev) => ({
          ...prev,
          departmentId: deptList[0].id.toString(),
        }));
    } catch (err) {
      console.error('Failed to fetch departments:', err);
    } finally {
      setLoadingDepts(false);
    }
  };

  const validate = () => {
    const e = {};
    if (!form.name?.trim()) e.name = 'Name is required';
    if (!form.phone?.trim()) {
      e.phone = 'Phone is required';
    } else if (form.phone.replace(/\D/g, '').length < 10) {
      e.phone = 'Must be 10 digits';
    }
    if (!form.email?.trim()) {
      e.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(form.email)) {
      e.email = 'Invalid email';
    }
    if (!form.rollNo?.trim()) e.rollNo = 'Roll number is required';
    if (!form.departmentId) e.departmentId = 'Department is required';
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

  // Save single student
  const saveStudent = async (closeAfter = false) => {
    if (!batchId) return;
    if (!validate()) {
      showMessage('error', 'Validation Error', 'Please fix the errors');
      return;
    }
    setSaving(true);
    try {
      await gql(ADD_STUDENTS_MUTATION, {
        batchId: parseInt(batchId),
        students: [buildStudentInput(form)],
      });
      setSavedCount((prev) => prev + 1);
      showMessage('success', 'Saved', `${form.name} saved successfully`);
      setForm((prev) => ({ ...emptyForm, departmentId: prev.departmentId }));
      setErrors({});
      onSaved();
      if (closeAfter) onClose();
    } catch (err) {
      showMessage('error', 'Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const matchDepartment = (searchStr) => {
    if (!searchStr || !departments.length) return null;
    const search = searchStr.toLowerCase().trim();
    return (
      departments.find(
        (d) =>
          d.id.toString() === search ||
          d.name.toLowerCase().trim() === search ||
          d.code?.toLowerCase().trim() === search
      ) ||
      departments.find((d) => {
        const n = d.name.toLowerCase();
        return n.includes(search) || search.includes(n);
      }) ||
      null
    );
  };

  const parseExcel = (file) => {
    setFileName(file.name);
    setImportErrors([]);
    setShowPreview(false);
    setStudents([]);
    setUploadProgress({
      current: 0,
      total: 0,
      status: 'Reading file...',
      stage: 'read',
    });

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        setUploadProgress({
          current: 0,
          total: 0,
          status: 'Parsing...',
          stage: 'parse',
        });
        const wb = XLSX.read(new Uint8Array(event.target.result), {
          type: 'array',
        });
        const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {
          header: 1,
        });
        if (json.length < 2) {
          setImportErrors(['Need header + data rows']);
          setUploadProgress({ current: 0, total: 0, status: '', stage: '' });
          return;
        }

        const headers = json[0].map((h) =>
          String(h || '')
            .toLowerCase()
            .trim()
        );
        const findCol = (aliases) => {
          for (const a of aliases) {
            const i = headers.findIndex((h) => h === a || h.includes(a));
            if (i !== -1) return i;
          }
          return -1;
        };

        const cols = {};
        const colDefs = {
          name: ['name', 'student name', 'full name'],
          email: ['email', 'e-mail', 'mail'],
          phone: ['phone', 'mobile', 'contact', 'telephone'],
          rollNo: ['roll no', 'roll', 'roll number', 'rollno'],
          enrollmentNo: ['enrollment no', 'enrollment', 'enrollno'],
          address: ['address', 'location'],
          dateOfBirth: ['date of birth', 'dob', 'birth date'],
          gender: ['gender', 'sex'],
          bloodGroup: ['blood group', 'blood', 'bloodgroup'],
          guardianName: ['guardian name', 'guardian', 'parent name'],
          guardianContact: [
            'guardian contact',
            'guardian phone',
            'parent contact',
          ],
          guardianEmail: ['guardian email', 'parent email'],
          emergencyContact: ['emergency contact', 'emergency'],
          examRollNumber: ['exam roll number', 'exam roll no', 'exam roll'],
          department: [
            'department',
            'dept',
            'department id',
            'department name',
          ],
        };
        Object.entries(colDefs).forEach(([k, a]) => {
          const i = findCol(a);
          if (i !== -1) cols[k] = i;
        });
        if (cols.name === undefined) {
          setImportErrors([
            'Missing Name column. Found: ' + headers.join(', '),
          ]);
          setUploadProgress({ current: 0, total: 0, status: '', stage: '' });
          return;
        }

        const total = json.length - 1,
          parsed = [],
          errors = [];
        let matched = 0;

        for (let i = 1; i < json.length; i++) {
          const row = json[i];
          if (!row || row.every((c) => !c)) continue;
          setUploadProgress({
            current: i,
            total,
            status: `Row ${i} of ${total}`,
            stage: 'process',
          });
          const s = { ...emptyStudent, id: Date.now() + i };

          Object.entries(cols).forEach(([field, idx]) => {
            const val = row[idx];
            if (val === undefined || val === null || val === '') return;
            const str = String(val).trim();
            if (field === 'dateOfBirth' && typeof row[idx] === 'number') {
              const d = XLSX.SSF.parse_date_code(row[idx]);
              if (d)
                s[field] = `${d.y}-${String(d.m).padStart(2, '0')}-${String(
                  d.d
                ).padStart(2, '0')}`;
            } else if (field === 'department') {
              const dept = matchDepartment(str);
              if (dept) {
                s.departmentId = dept.id.toString();
                s.departmentName = dept.name;
                matched++;
              } else {
                s.departmentName = str;
                errors.push(`Row ${i + 1}: Department "${str}" not found`);
              }
            } else s[field] = str;
          });

          if (!s.departmentId && departments.length > 0) {
            s.departmentId = departments[0].id.toString();
            s.departmentName = departments[0].name;
            matched++;
          }
          if (!s.name) {
            errors.push(`Row ${i + 1}: Name required`);
            continue;
          }
          parsed.push(s);
        }

        if (matched) errors.unshift(`✅ ${matched} departments auto-matched`);
        setStudents(parsed);
        setImportErrors(errors);
        setShowPreview(true);
        setUploadProgress({ current: 0, total: 0, status: '', stage: '' });
      } catch (err) {
        setImportErrors(['Parse error: ' + err.message]);
        setUploadProgress({ current: 0, total: 0, status: '', stage: '' });
      }
    };
    reader.onerror = () => {
      setImportErrors(['Failed to read file']);
      setUploadProgress({ current: 0, total: 0, status: '', stage: '' });
    };
    reader.readAsArrayBuffer(file);
  };

  const handleFileUpload = (e) => {
    if (isBusy) return;
    const f = e.target.files[0];
    if (f) parseExcel(f);
  };

  const handleStudentChange = (id, field, value) => {
    setStudents((prev) => {
      const u = [...prev];
      const idx = u.findIndex((s) => s.id === id);
      if (idx === -1) return prev;
      u[idx] = { ...u[idx], [field]: value };
      if (field === 'departmentId')
        u[idx].departmentName =
          departments.find((d) => d.id.toString() === value.toString())?.name ||
          '';
      return u;
    });
  };

  const removeStudent = (id) =>
    setStudents((prev) => prev.filter((s) => s.id !== id));

  const filteredStudents = useMemo(() => {
    if (!searchName) return students;
    const s = searchName.toLowerCase();
    return students.filter(
      (st) =>
        st.name?.toLowerCase().includes(s) ||
        st.email?.toLowerCase().includes(s) ||
        st.rollNo?.toLowerCase().includes(s)
    );
  }, [students, searchName]);

  // Bulk import with progress
  const handleImportStudents = async () => {
    if (!batchId) return;
    const valid = students.filter((s) => s.name?.trim());
    if (!valid.length) {
      setImportErrors(['No valid students']);
      return;
    }

    setImporting(true);
    setImportProgress({ current: 0, total: valid.length });
    setUploadProgress({
      current: 0,
      total: valid.length,
      status: 'Importing...',
      stage: 'import',
    });

    let success = 0,
      failed = 0;
    const failErrors = [];

    for (let i = 0; i < valid.length; i++) {
      const s = valid[i];
      setImportProgress({ current: i + 1, total: valid.length });
      setUploadProgress({
        current: i + 1,
        total: valid.length,
        status: `Importing ${i + 1} of ${valid.length}...`,
        stage: 'import',
      });
      try {
        await gql(ADD_STUDENTS_MUTATION, {
          batchId: parseInt(batchId),
          students: [buildStudentInput(s)],
        });
        success++;
      } catch (err) {
        failed++;
        failErrors.push(`${s.name || 'Unknown'}: ${err.message}`);
      }
    }

    const resultMsg = [];
    if (success > 0) resultMsg.push(`✅ ${success} imported successfully`);
    if (failed > 0) resultMsg.push(`❌ ${failed} failed`);
    showMessage(
      success > 0 ? 'success' : 'error',
      'Import Complete',
      resultMsg.join(', ')
    );
    if (failErrors.length > 0)
      setImportErrors([resultMsg.join(', '), ...failErrors.slice(0, 10)]);
    else setImportErrors([]);

    setStudents([]);
    setShowPreview(false);
    setFileName('');
    setImporting(false);
    setImportProgress({ current: 0, total: 0 });
    setUploadProgress({ current: 0, total: 0, status: '', stage: '' });
    onSaved();
    if (success > 0) {
      onClose();
    }
  };

  const downloadTemplate = () => {
    const data = [
      [
        'Name',
        'Email',
        'Phone',
        'Roll No',
        'Enrollment No',
        'Address',
        'Date of Birth',
        'Gender',
        'Blood Group',
        'Guardian Name',
        'Guardian Contact',
        'Guardian Email',
        'Emergency Contact',
        'Exam Roll Number',
        'Department',
      ],
      [
        'John Doe',
        'john@example.com',
        '9801234567',
        'B001',
        'ENR001',
        'Kathmandu',
        '2000-01-15',
        'Male',
        'A+',
        'Jane Doe',
        '9801234568',
        'jane@example.com',
        '9801234569',
        'EXM001',
        departments[0]?.name || '',
      ],
    ];
    const ws = XLSX.utils.aoa_to_sheet(data);
    ws['!cols'] = [
      25, 30, 15, 12, 12, 25, 12, 8, 8, 25, 15, 30, 15, 15, 20,
    ].map((w) => ({ wch: w }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Students');
    XLSX.writeFile(wb, 'student_import_template.xlsx');
  };

  if (!isOpen) return null;

  const progressPct =
    uploadProgress.total > 0
      ? Math.round((uploadProgress.current / uploadProgress.total) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={isBusy ? undefined : onClose}
      />
      <div
        className={`relative bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col border ${
          isBusy ? 'pointer-events-none' : ''
        }`}
        style={{ borderColor: colors.primary[100] }}
      >
        {/* Loading Overlay */}
        {isBusy && (
          <div className="absolute inset-0 bg-white/60 z-50 flex items-center justify-center rounded-2xl">
            <div
              className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4 border text-center"
              style={{ borderColor: colors.primary[100] }}
            >
              <Icons.Loader2
                size={48}
                className="animate-spin mx-auto mb-4"
                style={{ color: colors.primary[500] }}
              />
              <h3
                className="text-lg font-bold mb-2"
                style={{ color: colors.primary[600] }}
              >
                {uploadProgress.stage === 'import'
                  ? `Importing Students (${importProgress.current}/${importProgress.total})`
                  : 'Saving...'}
              </h3>
              <p
                className="text-sm mb-4"
                style={{ color: colors.neutral[500] }}
              >
                {uploadProgress.status}
              </p>
              {uploadProgress.total > 0 && (
                <div className="w-full bg-gray-200 rounded-full h-3 mb-2">
                  <div
                    className="h-3 rounded-full transition-all"
                    style={{
                      width: `${progressPct}%`,
                      background: 'linear-gradient(90deg, #f97316, #ef4444)',
                    }}
                  />
                </div>
              )}
              <p
                className="text-xs font-medium"
                style={{ color: colors.neutral[600] }}
              >
                {progressPct}%
              </p>
            </div>
          </div>
        )}

        {/* Header */}
        <div
          className="flex justify-between items-center px-4 sm:px-6 py-4 border-b flex-shrink-0"
          style={{ borderColor: colors.primary[100] }}
        >
          <div>
            <h2
              className="text-lg font-bold"
              style={{ color: colors.primary[600] }}
            >
              Manage Students - {batchName || 'Batch'}
            </h2>
            <p className="text-xs" style={{ color: colors.neutral[500] }}>
              Departments: {departments.length} | Added: {savedCount}
              {batchDepartments.length > 0 && (
                <span className="ml-1" style={{ color: colors.primary[500] }}>
                  (from batch)
                </span>
              )}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-orange-50"
            disabled={isBusy}
          >
            <Icons.X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="flex border-b flex-shrink-0"
          style={{ borderColor: colors.primary[100] }}
        >
          <button
            onClick={() => !isBusy && setActiveTab('single')}
            disabled={isBusy}
            className={`flex-1 py-3 text-sm font-medium ${
              activeTab === 'single' ? 'border-b-2 -mb-[1px]' : 'text-gray-500'
            }`}
            style={
              activeTab === 'single'
                ? {
                    borderBottomColor: colors.primary[500],
                    color: colors.primary[600],
                  }
                : {}
            }
          >
            <Icons.UserPlus size={16} className="inline mr-2" />
            Single Student
          </button>
          <button
            onClick={() => !isBusy && setActiveTab('import')}
            disabled={isBusy}
            className={`flex-1 py-3 text-sm font-medium ${
              activeTab === 'import' ? 'border-b-2 -mb-[1px]' : 'text-gray-500'
            }`}
            style={
              activeTab === 'import'
                ? {
                    borderBottomColor: colors.primary[500],
                    color: colors.primary[600],
                  }
                : {}
            }
          >
            <Icons.FileSpreadsheet size={16} className="inline mr-2" />
            Import from Excel
          </button>
        </div>

        {/* Single Student Tab */}
        {activeTab === 'single' && (
          <div className="flex-1 overflow-y-auto">
            <div className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Department <span className="text-red-500">*</span>
                </label>
                {loadingDepts ? (
                  <div
                    className="flex items-center gap-2 text-xs"
                    style={{ color: colors.neutral[400] }}
                  >
                    <Icons.Loader2 size={12} className="animate-spin" />
                    Loading...
                  </div>
                ) : (
                  <select
                    value={form.departmentId}
                    onChange={(e) =>
                      handleChange('departmentId', e.target.value)
                    }
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${
                      errors.departmentId ? 'border-red-300 bg-red-50' : ''
                    } ${isBusy ? 'opacity-50 bg-gray-50' : ''}`}
                    disabled={isBusy}
                  >
                    <option value="">Select Department</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id.toString()}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                )}
                {errors.departmentId && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.departmentId}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    value={form.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${
                      errors.name ? 'border-red-300 bg-red-50' : ''
                    } ${isBusy ? 'opacity-50 bg-gray-50' : ''}`}
                    placeholder="Student name"
                    disabled={isBusy}
                  />
                  {errors.name && (
                    <p className="text-xs text-red-500 mt-1">{errors.name}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Phone <span className="text-red-500">*</span>
                  </label>
                  <input
                    value={form.phone}
                    onChange={(e) => handleChange('phone', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${
                      errors.phone ? 'border-red-300 bg-red-50' : ''
                    } ${isBusy ? 'opacity-50 bg-gray-50' : ''}`}
                    placeholder="10-digit number"
                    disabled={isBusy}
                  />
                  {errors.phone && (
                    <p className="text-xs text-red-500 mt-1">{errors.phone}</p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${
                      errors.email ? 'border-red-300 bg-red-50' : ''
                    } ${isBusy ? 'opacity-50 bg-gray-50' : ''}`}
                    placeholder="email@example.com"
                    disabled={isBusy}
                  />
                  {errors.email && (
                    <p className="text-xs text-red-500 mt-1">{errors.email}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Roll No <span className="text-red-500">*</span>
                  </label>
                  <input
                    value={form.rollNo}
                    onChange={(e) => handleChange('rollNo', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${
                      errors.rollNo ? 'border-red-300 bg-red-50' : ''
                    } ${isBusy ? 'opacity-50 bg-gray-50' : ''}`}
                    placeholder="Roll number"
                    disabled={isBusy}
                  />
                  {errors.rollNo && (
                    <p className="text-xs text-red-500 mt-1">{errors.rollNo}</p>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Address
                </label>
                <input
                  value={form.address}
                  onChange={(e) => handleChange('address', e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${
                    isBusy ? 'opacity-50 bg-gray-50' : ''
                  }`}
                  placeholder="Address"
                  disabled={isBusy}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Enrollment No
                  </label>
                  <input
                    value={form.enrollmentNo}
                    onChange={(e) =>
                      handleChange('enrollmentNo', e.target.value)
                    }
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${
                      isBusy ? 'opacity-50 bg-gray-50' : ''
                    }`}
                    placeholder="Enrollment number"
                    disabled={isBusy}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Exam Roll No
                  </label>
                  <input
                    value={form.examRollNumber}
                    onChange={(e) =>
                      handleChange('examRollNumber', e.target.value)
                    }
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${
                      isBusy ? 'opacity-50 bg-gray-50' : ''
                    }`}
                    placeholder="Exam roll number"
                    disabled={isBusy}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">DOB</label>
                  <input
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) =>
                      handleChange('dateOfBirth', e.target.value)
                    }
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${
                      isBusy ? 'opacity-50 bg-gray-50' : ''
                    }`}
                    disabled={isBusy}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Gender
                  </label>
                  <select
                    value={form.gender}
                    onChange={(e) => handleChange('gender', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${
                      isBusy ? 'opacity-50 bg-gray-50' : ''
                    }`}
                    disabled={isBusy}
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
                    value={form.bloodGroup}
                    onChange={(e) => handleChange('bloodGroup', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${
                      isBusy ? 'opacity-50 bg-gray-50' : ''
                    }`}
                    placeholder="e.g., A+"
                    disabled={isBusy}
                  />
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
                      value={form.guardianName}
                      onChange={(e) =>
                        handleChange('guardianName', e.target.value)
                      }
                      className={`w-full px-3 py-2 border rounded-lg text-sm ${
                        isBusy ? 'opacity-50 bg-gray-50' : ''
                      }`}
                      placeholder="Guardian name"
                      disabled={isBusy}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Guardian Contact
                    </label>
                    <input
                      value={form.guardianContact}
                      onChange={(e) =>
                        handleChange('guardianContact', e.target.value)
                      }
                      className={`w-full px-3 py-2 border rounded-lg text-sm ${
                        isBusy ? 'opacity-50 bg-gray-50' : ''
                      }`}
                      placeholder="Guardian contact"
                      disabled={isBusy}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Guardian Email
                    </label>
                    <input
                      type="email"
                      value={form.guardianEmail}
                      onChange={(e) =>
                        handleChange('guardianEmail', e.target.value)
                      }
                      className={`w-full px-3 py-2 border rounded-lg text-sm ${
                        isBusy ? 'opacity-50 bg-gray-50' : ''
                      }`}
                      placeholder="Guardian email"
                      disabled={isBusy}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Emergency Contact
                    </label>
                    <input
                      value={form.emergencyContact}
                      onChange={(e) =>
                        handleChange('emergencyContact', e.target.value)
                      }
                      className={`w-full px-3 py-2 border rounded-lg text-sm ${
                        isBusy ? 'opacity-50 bg-gray-50' : ''
                      }`}
                      placeholder="Emergency contact"
                      disabled={isBusy}
                    />
                  </div>
                </div>
              </div>
            </div>
            <div
              className="flex justify-between px-4 sm:px-6 py-4 border-t flex-shrink-0"
              style={{ borderColor: colors.primary[100] }}
            >
              <button
                onClick={onClose}
                className="px-4 py-2 border rounded-xl text-sm"
                style={{ borderColor: colors.neutral[300] }}
                disabled={isBusy}
              >
                Cancel
              </button>
              <div className="flex gap-3">
                <button
                  onClick={() => saveStudent(false)}
                  disabled={isBusy}
                  className="px-4 py-2 rounded-xl text-sm text-white flex items-center gap-2"
                  style={{
                    background: 'linear-gradient(135deg,#f97316,#ef4444)',
                  }}
                >
                  {saving ? (
                    <>
                      <Icons.Loader2 size={16} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Icons.Save size={16} />
                      Save & Add Next
                    </>
                  )}
                </button>
                <button
                  onClick={() => saveStudent(true)}
                  disabled={isBusy}
                  className="px-4 py-2 rounded-xl text-sm text-white flex items-center gap-2"
                  style={{
                    background: 'linear-gradient(135deg,#22c55e,#16a34a)',
                  }}
                >
                  <Icons.CheckCircle size={16} />
                  Save & Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Import Tab */}
        {activeTab === 'import' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div
              className="p-4 rounded-xl"
              style={{ backgroundColor: colors.info.light }}
            >
              <div className="flex items-start gap-3">
                <Icons.Info size={20} style={{ color: colors.info.main }} />
                <div>
                  <h3
                    className="text-sm font-semibold"
                    style={{ color: colors.info.main }}
                  >
                    Import from Excel
                  </h3>
                  <p
                    className="text-xs mt-1"
                    style={{ color: colors.neutral[600] }}
                  >
                    Required: <strong>Name</strong>.
                    {departments.length > 0 && (
                      <span>
                        {' '}
                        Auto-assign to <strong>{departments[0].name}</strong>.
                      </span>
                    )}
                  </p>
                  <button
                    onClick={downloadTemplate}
                    disabled={isBusy}
                    className="mt-2 text-xs flex items-center gap-1 underline"
                    style={{ color: colors.info.main }}
                  >
                    <Icons.Download size={12} />
                    Download Template
                  </button>
                </div>
              </div>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileUpload}
                className="hidden"
                id="excelFileInput"
                disabled={isBusy}
              />
              <label
                htmlFor="excelFileInput"
                className={`w-full flex flex-col items-center justify-center gap-2 px-4 py-8 border-2 border-dashed rounded-xl transition-colors ${
                  isBusy
                    ? 'cursor-not-allowed opacity-50'
                    : 'cursor-pointer hover:bg-orange-50'
                }`}
                style={{
                  borderColor: isBusy
                    ? colors.neutral[300]
                    : colors.primary[200],
                }}
              >
                {isBusy ? (
                  <Icons.Loader2
                    size={32}
                    className="animate-spin"
                    style={{ color: colors.primary[400] }}
                  />
                ) : (
                  <Icons.Upload
                    size={32}
                    style={{ color: colors.primary[400] }}
                  />
                )}
                <span
                  className="text-sm font-medium"
                  style={{ color: colors.primary[600] }}
                >
                  {fileName || 'Click to select Excel file'}
                </span>
              </label>
            </div>
            {importErrors.length > 0 && (
              <div
                className="p-3 rounded-lg max-h-32 overflow-y-auto"
                style={{ backgroundColor: colors.error.light }}
              >
                {importErrors.map((e, i) => (
                  <p
                    key={i}
                    className={`text-xs ${
                      e.startsWith('✅')
                        ? 'text-green-600 font-medium'
                        : 'text-red-600'
                    }`}
                  >
                    <Icons.AlertCircle size={12} className="inline mr-1" />
                    {e}
                  </p>
                ))}
              </div>
            )}
            {showPreview && students.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3
                    className="text-sm font-semibold"
                    style={{ color: colors.neutral[700] }}
                  >
                    {filteredStudents.length} of {students.length} students
                  </h3>
                  <div className="relative">
                    <Icons.Search
                      className="absolute left-2.5 top-1/2 -translate-y-1/2"
                      size={12}
                      style={{ color: colors.neutral[400] }}
                    />
                    <input
                      type="text"
                      value={searchName}
                      onChange={(e) => setSearchName(e.target.value)}
                      className="w-48 pl-7 pr-3 py-1.5 border rounded-lg text-xs"
                      placeholder="Search..."
                      disabled={isBusy}
                    />
                  </div>
                </div>
                <div
                  className="overflow-auto max-h-[35vh] border rounded-xl"
                  style={{ borderColor: colors.primary[100] }}
                >
                  <table className="w-full text-xs">
                    <thead
                      className="sticky top-0 z-10"
                      style={{ backgroundColor: colors.primary[50] }}
                    >
                      <tr>
                        {[
                          '#',
                          'Name',
                          'Email',
                          'Phone',
                          'Roll No',
                          'Dept',
                          'Gender',
                          '',
                        ].map((h) => (
                          <th
                            key={h}
                            className="px-2 py-2 text-left font-semibold"
                            style={{ color: colors.primary[700] }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.map((s, i) => (
                        <tr
                          key={s.id}
                          className="hover:bg-orange-50"
                          style={{
                            borderBottom: `1px solid ${colors.primary[100]}`,
                          }}
                        >
                          <td
                            className="px-2 py-1.5 text-center"
                            style={{ color: colors.neutral[400] }}
                          >
                            {i + 1}
                          </td>
                          <td className="px-1 py-1">
                            <input
                              value={s.name}
                              onChange={(e) =>
                                handleStudentChange(
                                  s.id,
                                  'name',
                                  e.target.value
                                )
                              }
                              className="w-full px-1.5 py-1 border rounded text-xs"
                              disabled={isBusy}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <input
                              value={s.email}
                              onChange={(e) =>
                                handleStudentChange(
                                  s.id,
                                  'email',
                                  e.target.value
                                )
                              }
                              className="w-full px-1.5 py-1 border rounded text-xs"
                              disabled={isBusy}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <input
                              value={s.phone}
                              onChange={(e) =>
                                handleStudentChange(
                                  s.id,
                                  'phone',
                                  e.target.value
                                )
                              }
                              className="w-full px-1.5 py-1 border rounded text-xs"
                              disabled={isBusy}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <input
                              value={s.rollNo}
                              onChange={(e) =>
                                handleStudentChange(
                                  s.id,
                                  'rollNo',
                                  e.target.value
                                )
                              }
                              className="w-full px-1.5 py-1 border rounded text-xs"
                              disabled={isBusy}
                            />
                          </td>
                          <td className="px-1 py-1 min-w-[100px]">
                            <select
                              value={s.departmentId || ''}
                              onChange={(e) =>
                                handleStudentChange(
                                  s.id,
                                  'departmentId',
                                  e.target.value
                                )
                              }
                              className="w-full px-1.5 py-1 border rounded text-xs"
                              disabled={isBusy}
                            >
                              <option value="">--</option>
                              {departments.map((d) => (
                                <option key={d.id} value={d.id.toString()}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-1 py-1">
                            <select
                              value={s.gender}
                              onChange={(e) =>
                                handleStudentChange(
                                  s.id,
                                  'gender',
                                  e.target.value
                                )
                              }
                              className="w-full px-1.5 py-1 border rounded text-xs"
                              disabled={isBusy}
                            >
                              <option value="">-</option>
                              <option value="M">M</option>
                              <option value="F">F</option>
                            </select>
                          </td>
                          <td className="px-1 py-1 text-center">
                            <button
                              onClick={() => removeStudent(s.id)}
                              className="p-1 rounded hover:bg-red-100"
                              style={{ color: colors.error.main }}
                              disabled={isBusy}
                            >
                              <Icons.Trash2 size={12} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={onClose}
                    className="flex-1 px-4 py-2 border rounded-xl text-sm"
                    style={{ borderColor: colors.neutral[300] }}
                    disabled={isBusy}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleImportStudents}
                    disabled={isBusy || students.length === 0}
                    className="flex-1 px-4 py-2 text-white rounded-xl text-sm flex items-center justify-center gap-2"
                    style={{
                      background: 'linear-gradient(135deg,#22c55e,#16a34a)',
                    }}
                  >
                    {importing ? (
                      <>
                        <Icons.Loader2 size={16} className="animate-spin" />
                        Importing...
                      </>
                    ) : (
                      <>
                        <Icons.FileSpreadsheet size={16} />
                        Import {
                          students.filter((s) => s.name?.trim()).length
                        }{' '}
                        Students
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
