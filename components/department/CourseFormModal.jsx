// components/department/CourseFormModal.jsx
'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import * as Icons from 'lucide-react';
import * as XLSX from 'xlsx';
import { usePermissions } from '@/hooks/usePermissions';

const ALL_DEPARTMENTS_QUERY = `
  query GetAllDepartmentsForDropdown {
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

const CREATE_COURSE_MUTATION = `
  mutation CreateCourse($name: String!, $code: String!, $credits: Int, $semester: String, $courseType: String, $nonCredit: Boolean, $departmentId: Int!) {
    createCourse(name: $name, code: $code, credits: $credits, semester: $semester, courseType: $courseType, nonCredit: $nonCredit, departmentId: $departmentId) {
      id
      name
      code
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
    800: '#292524',
    900: '#1c1917',
  },
};

export default function CourseFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  loading,
  departmentId,
  departments = [],
}) {
  const { can } = usePermissions();

  const hasCreatePermission = can('courses', 'create');
  const hasUpdatePermission = can('courses', 'update');
  const hasDeletePermission = can('courses', 'delete');
  const hasReadPermission = can('courses', 'read');

  const canViewContent =
    hasReadPermission ||
    hasCreatePermission ||
    hasUpdatePermission ||
    hasDeletePermission;

  const [activeTab, setActiveTab] = useState('course');
  const [form, setForm] = useState({
    name: '',
    code: '',
    credits: '',
    description: '',
    lecture: '',
    tutorial: '',
    practical: '',
    noncredit: false,
    courseType: 'core',
    semester: 'semester1',
    syllabus: '',
    departmentId: '',
  });
  const [errors, setErrors] = useState({});
  const [courses, setCourses] = useState([]);
  const [excelErrors, setExcelErrors] = useState([]);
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
  const [parsing, setParsing] = useState(false);
  const fileInputRef = useRef(null);
  const [searchName, setSearchName] = useState('');
  const [searchSemester, setSearchSemester] = useState('all');
  const [searchCourseType, setSearchCourseType] = useState('all');
  const [localDepartments, setLocalDepartments] = useState(departments);
  const [fetchingDepts, setFetchingDepts] = useState(false);

  const selectedDepartmentName = departmentId
    ? localDepartments.find((d) => d.id.toString() === departmentId.toString())
        ?.name || ''
    : '';

  useEffect(() => {
    if (isOpen && departments.length === 0) {
      fetchDepartments();
    } else {
      setLocalDepartments(departments);
    }
  }, [isOpen, departments]);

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

  const fetchDepartments = async () => {
    setFetchingDepts(true);
    try {
      const data = await gql(ALL_DEPARTMENTS_QUERY);
      setLocalDepartments(data.departments?.departments || []);
    } catch (error) {
      console.error('Error fetching departments:', error);
    } finally {
      setFetchingDepts(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const deptId = initialData?.departmentId || departmentId || '';
    setForm({
      name: initialData?.name || '',
      code: initialData?.code || '',
      credits: initialData?.credits?.toString() || '',
      description: initialData?.description || '',
      lecture: initialData?.lecture?.toString() || '',
      tutorial: initialData?.tutorial?.toString() || '',
      practical: initialData?.practical?.toString() || '',
      noncredit: initialData?.noncredit || false,
      courseType: initialData?.courseType || 'core',
      semester: initialData?.semester || 'semester1',
      syllabus: initialData?.syllabus || '',
      departmentId: deptId ? deptId.toString() : '',
    });
    setErrors({});
    setCourses([]);
    setExcelErrors([]);
    setShowPreview(false);
    setFileName('');
    setUploadProgress({ current: 0, total: 0, status: '', stage: '' });
    setImportProgress({ current: 0, total: 0 });
    setParsing(false);
    setImporting(false);
    setActiveTab('course');
    setSearchName('');
    setSearchSemester('all');
    setSearchCourseType('all');
  }, [isOpen, initialData, departmentId]);

  const isBusy = loading || importing || parsing;

  const getSemesterNumber = (semesterStr) => {
    if (!semesterStr) return null;
    const match = String(semesterStr).match(/(\d+)/);
    return match ? parseInt(match[1]) : null;
  };

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (searchName) {
        const s = searchName.toLowerCase();
        if (
          !c.name?.toLowerCase().includes(s) &&
          !c.code?.toLowerCase().includes(s)
        )
          return false;
      }
      if (searchSemester !== 'all') {
        const cn = getSemesterNumber(c.semester);
        const fn = getSemesterNumber(searchSemester);
        if (cn !== fn) return false;
      }
      if (searchCourseType !== 'all' && c.courseType !== searchCourseType)
        return false;
      return true;
    });
  }, [courses, searchName, searchSemester, searchCourseType]);

  const validate = () => {
    const e = {};
    if (!form.name?.trim()) e.name = 'Name is required';
    if (!form.code?.trim()) e.code = 'Code is required';
    if (!form.departmentId) e.departmentId = 'Department is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate() || isBusy) return;
    if (initialData && !hasUpdatePermission) return;
    if (!initialData && !hasCreatePermission) return;
    onSubmit({
      ...form,
      credits: form.credits ? parseInt(form.credits) : null,
      lecture: form.lecture ? parseInt(form.lecture) : null,
      tutorial: form.tutorial ? parseInt(form.tutorial) : null,
      practical: form.practical ? parseInt(form.practical) : null,
      departmentId: form.departmentId ? parseInt(form.departmentId) : null,
    });
  };

  const handleChange = (field, value) => {
    if (isBusy) return;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const u = { ...prev };
        delete u[field];
        return u;
      });
    }
  };

  const matchDepartment = (searchStr) => {
    if (!searchStr || !localDepartments.length) return null;
    const search = searchStr.toLowerCase().trim();
    let match =
      localDepartments.find((d) => d.id.toString() === search) ||
      localDepartments.find((d) => d.name.toLowerCase().trim() === search) ||
      localDepartments.find((d) => d.code?.toLowerCase().trim() === search);
    if (match) return match;
    const norm = (s) =>
      s
        .toLowerCase()
        .replace(/[\.\,\-\s]+/g, ' ')
        .trim();
    const ns = norm(search);
    match = localDepartments.find(
      (d) => norm(d.name) === ns || norm(d.code || '') === ns
    );
    if (match) return match;
    match = localDepartments.find((d) => {
      const n = d.name.toLowerCase(),
        c = (d.code || '').toLowerCase();
      return n.includes(search) || search.includes(n) || c.includes(search);
    });
    return match;
  };

  const parseSemester = (val) => {
    const s = String(val || '')
      .toLowerCase()
      .trim();
    const num = s.match(/\d+/);
    if (num) {
      const n = parseInt(num[0]);
      if (n >= 1 && n <= 8) return `semester${n}`;
    }
    return 'semester1';
  };

  const parseExcelFile = (file) => {
    if (isBusy || !hasCreatePermission) return;
    setFileName(file.name);
    setParsing(true);
    setExcelErrors([]);
    setShowPreview(false);
    setCourses([]);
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
          setExcelErrors(['Need header + data rows']);
          setParsing(false);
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
          name: ['name', 'course name', 'course', 'title'],
          code: ['code', 'course code', 'course no', 'course number'],
          credits: ['credits', 'credit', 'credit hours'],
          description: ['description', 'desc'],
          lecture: ['lecture', 'lecture hours', 'lec'],
          tutorial: ['tutorial', 'tutorial hours', 'tut'],
          practical: ['practical', 'practical hours', 'prac', 'lab'],
          courseType: ['course type', 'type', 'category'],
          semester: ['semester', 'sem', 'term'],
          noncredit: ['non credit', 'non-credit', 'noncredit', 'audit'],
          syllabus: ['syllabus', 'syllabus url'],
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

        if (cols.name === undefined || cols.code === undefined) {
          setExcelErrors([
            `Missing Name/Code columns. Found: ${headers.join(', ')}`,
          ]);
          setParsing(false);
          return;
        }

        const total = json.length - 1;
        const parsed = [];
        const errors = [];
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

          const course = {
            id: Date.now() + i,
            name: '',
            code: '',
            credits: '',
            description: '',
            lecture: '',
            tutorial: '',
            practical: '',
            noncredit: false,
            courseType: 'core',
            semester: 'semester1',
            syllabus: '',
            departmentId: departmentId?.toString() || '',
            departmentName: selectedDepartmentName,
          };

          Object.entries(cols).forEach(([field, idx]) => {
            const val = row[idx];
            if (val === undefined || val === null || val === '') return;
            const s = String(val).trim();

            switch (field) {
              case 'name':
                course.name = s;
                break;
              case 'code':
                course.code = s;
                break;
              case 'credits':
              case 'lecture':
              case 'tutorial':
              case 'practical':
                course[field] = s;
                break;
              case 'description':
              case 'syllabus':
                course[field] = s;
                break;
              case 'courseType':
                course.courseType = ['elective', 'e'].includes(s.toLowerCase())
                  ? 'elective'
                  : 'core';
                break;
              case 'semester':
                course.semester = parseSemester(s);
                break;
              case 'noncredit':
                course.noncredit = ['yes', 'true', 'y', '1', '✓'].includes(
                  s.toLowerCase()
                );
                break;
              case 'department': {
                const dept = matchDepartment(s);
                if (dept) {
                  course.departmentId = dept.id.toString();
                  course.departmentName = dept.name;
                  matched++;
                } else {
                  course.departmentName = s;
                  errors.push(`Row ${i + 1}: "${s}" not found`);
                }
                break;
              }
            }
          });

          if (!course.departmentId && departmentId) {
            course.departmentId = departmentId.toString();
            course.departmentName = selectedDepartmentName;
            matched++;
          }

          if (!course.name) {
            errors.push(`Row ${i + 1}: Name required`);
            continue;
          }
          if (!course.code) {
            errors.push(`Row ${i + 1}: Code required`);
            continue;
          }
          parsed.push(course);
        }

        if (matched) errors.unshift(`✅ ${matched} auto-matched`);
        const valid = parsed.filter((c) => c.name?.trim() && c.code?.trim());

        if (!valid.length) {
          setExcelErrors(['No valid courses']);
          setParsing(false);
          return;
        }

        setCourses(valid);
        setExcelErrors(errors);
        setShowPreview(true);
        setParsing(false);
        setUploadProgress({ current: 0, total: 0, status: '', stage: '' });

        if (
          valid.filter((c) => !c.departmentId).length === 0 &&
          hasCreatePermission
        ) {
          doImport(valid);
        }
      } catch (err) {
        setExcelErrors(['Parse error: ' + err.message]);
        setParsing(false);
      }
    };

    reader.onerror = () => {
      setExcelErrors(['Failed to read file']);
      setParsing(false);
    };
    reader.readAsArrayBuffer(file);
  };

  const handleFileUpload = (e) => {
    if (isBusy || !hasCreatePermission) return;
    const f = e.target.files[0];
    if (f) parseExcelFile(f);
  };

  // Bulk import with progress tracking
  const doImport = async (list) => {
    if (!hasCreatePermission) return;

    const validCourses = list.filter(
      (c) => c.name?.trim() && c.code?.trim() && c.departmentId
    );

    if (validCourses.length === 0) {
      setExcelErrors(['No valid courses to import']);
      return;
    }

    setImporting(true);
    setImportProgress({ current: 0, total: validCourses.length });

    let successCount = 0;
    let failCount = 0;
    const importErrors = [];

    for (let i = 0; i < validCourses.length; i++) {
      const course = validCourses[i];
      try {
        await gql(CREATE_COURSE_MUTATION, {
          name: course.name.trim(),
          code: course.code.trim(),
          credits: course.credits ? parseInt(course.credits) : null,
          semester: course.semester || 'semester1',
          courseType: course.courseType || 'core',
          nonCredit: course.noncredit || false,
          departmentId: parseInt(course.departmentId),
        });
        successCount++;
      } catch (err) {
        failCount++;
        importErrors.push(`${course.name}: ${err.message}`);
      }
      setImportProgress({ current: i + 1, total: validCourses.length });
    }

    const resultMessages = [];
    if (successCount > 0)
      resultMessages.push(`✅ ${successCount} imported successfully`);
    if (failCount > 0) resultMessages.push(`❌ ${failCount} failed`);
    setExcelErrors([resultMessages.join(', '), ...importErrors.slice(0, 10)]);

    setTimeout(() => {
      if (successCount > 0) {
        setCourses([]);
        setShowPreview(false);
        setFileName('');
      }
      setImporting(false);
      setImportProgress({ current: 0, total: 0 });
      if (successCount > 0) {
        onSubmit({ isCourseImport: true, courses: [] }); // Trigger parent refresh
      }
    }, 500);
  };

  const handleManualImport = async () => {
    if (isBusy || !hasCreatePermission) return;

    const valid = filteredCourses.filter(
      (c) => c.name?.trim() && c.code?.trim()
    );

    if (!valid.length) return setExcelErrors(['No valid courses']);

    const missing = valid.filter((c) => !c.departmentId);
    if (missing.length) {
      return setExcelErrors([`${missing.length} course(s) need a department`]);
    }

    setImporting(true);
    setImportProgress({ current: 0, total: valid.length });

    let successCount = 0;
    let failCount = 0;
    const importErrors = [];

    for (let i = 0; i < valid.length; i++) {
      const course = valid[i];
      try {
        await gql(CREATE_COURSE_MUTATION, {
          name: course.name.trim(),
          code: course.code.trim(),
          credits: course.credits ? parseInt(course.credits) : null,
          semester: course.semester || 'semester1',
          courseType: course.courseType || 'core',
          nonCredit: course.noncredit || false,
          departmentId: parseInt(course.departmentId),
        });
        successCount++;
      } catch (err) {
        failCount++;
        importErrors.push(`${course.name}: ${err.message}`);
      }
      setImportProgress({ current: i + 1, total: valid.length });
    }

    const resultMessages = [];
    if (successCount > 0) resultMessages.push(`✅ ${successCount} imported`);
    if (failCount > 0) resultMessages.push(`❌ ${failCount} failed`);
    setExcelErrors([resultMessages.join(', '), ...importErrors.slice(0, 10)]);

    if (successCount > 0) {
      setCourses([]);
      setShowPreview(false);
      setFileName('');
    }

    setImporting(false);
    setImportProgress({ current: 0, total: 0 });
    if (successCount > 0) {
      onSubmit({ isCourseImport: true, courses: [] });
    }
  };

  const handleCourseChange = (id, field, value) => {
    if (isBusy) return;
    setCourses((prev) => {
      const u = [...prev];
      const idx = u.findIndex((c) => c.id === id);
      if (idx === -1) return prev;
      u[idx] = { ...u[idx], [field]: value };
      if (field === 'departmentId') {
        u[idx].departmentName =
          localDepartments.find((d) => d.id === parseInt(value))?.name || '';
      }
      return u;
    });
  };

  const removeCourse = (id) => {
    if (isBusy || !hasDeletePermission) return;
    setCourses((prev) => prev.filter((c) => c.id !== id));
  };

  const addCourseRow = () => {
    if (isBusy || !hasCreatePermission) return;
    setCourses((prev) => [
      ...prev,
      {
        id: Date.now(),
        name: '',
        code: '',
        credits: '',
        description: '',
        lecture: '',
        tutorial: '',
        practical: '',
        noncredit: false,
        courseType: 'core',
        semester: 'semester1',
        syllabus: '',
        departmentId: departmentId?.toString() || '',
        departmentName: selectedDepartmentName,
      },
    ]);
  };

  const downloadTemplate = () => {
    if (isBusy) return;
    const deptName = selectedDepartmentName || 'Department';
    const data = [
      [
        'Name',
        'Code',
        'Credits',
        'Lecture (hrs)',
        'Tutorial (hrs)',
        'Practical (hrs)',
        'Course Type',
        'Semester',
        'Non Credit',
        'Department',
      ],
      [
        'Data Structures',
        'CS201',
        '3',
        '3',
        '1',
        '2',
        'core',
        'Semester 3',
        'No',
        deptName,
      ],
      [
        'Database Systems',
        'CS301',
        '4',
        '3',
        '1',
        '2',
        'core',
        'Semester 5',
        'No',
        deptName,
      ],
    ];
    const ws = XLSX.utils.aoa_to_sheet(data);
    ws['!cols'] = [35, 12, 8, 12, 12, 12, 12, 12, 10, 25].map((w) => ({
      wch: w,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Courses');
    XLSX.writeFile(wb, 'course_template.xlsx');
  };

  if (!isOpen) return null;

  if (!canViewContent) {
    return (
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-2 sm:p-4">
        <div
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          onClick={onClose}
        />
        <div
          className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 border text-center"
          style={{ borderColor: colors.primary[100] }}
        >
          <Icons.Lock
            size={48}
            className="mx-auto mb-4"
            style={{ color: colors.error.main }}
          />
          <h2
            className="text-xl font-bold mb-2"
            style={{ color: colors.error.main }}
          >
            Access Denied
          </h2>
          <p className="text-sm mb-4" style={{ color: colors.neutral[600] }}>
            You don't have permission to manage courses.
          </p>
          <button
            onClick={onClose}
            className="px-6 py-2 border rounded-xl text-sm"
            style={{ borderColor: colors.neutral[300] }}
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const progressPct =
    uploadProgress.total > 0
      ? Math.round((uploadProgress.current / uploadProgress.total) * 100)
      : 0;
  const importPct =
    importProgress.total > 0
      ? Math.round((importProgress.current / importProgress.total) * 100)
      : 0;
  const hasActions = hasDeletePermission;
  const totalCols = hasActions ? 9 : 8;
  const showImportProgress = importing && importProgress.total > 0;
  const isImporting = importing;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-2 sm:p-4">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={isBusy ? undefined : onClose}
      />
      <div
        className={`relative bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-y-auto border ${
          isBusy ? 'pointer-events-none' : ''
        }`}
        style={{ borderColor: colors.primary[100] }}
      >
        {/* Loading/Progress Overlay */}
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
                {showImportProgress
                  ? `Importing Courses...`
                  : uploadProgress.stage === 'read'
                  ? 'Reading File...'
                  : uploadProgress.stage === 'parse'
                  ? 'Parsing Data...'
                  : uploadProgress.stage === 'process'
                  ? 'Processing Rows...'
                  : 'Please wait...'}
              </h3>
              <p
                className="text-sm mb-4"
                style={{ color: colors.neutral[500] }}
              >
                {showImportProgress
                  ? `${importProgress.current} of ${importProgress.total} courses imported`
                  : uploadProgress.status}
              </p>
              {(showImportProgress || uploadProgress.total > 0) && (
                <div className="w-full bg-gray-200 rounded-full h-3 mb-2">
                  <div
                    className="h-3 rounded-full transition-all duration-300"
                    style={{
                      width: `${showImportProgress ? importPct : progressPct}%`,
                      background: 'linear-gradient(90deg, #f97316, #ef4444)',
                    }}
                  />
                </div>
              )}
              <p
                className="text-xs font-medium"
                style={{ color: colors.neutral[600] }}
              >
                {showImportProgress
                  ? `${importPct}%`
                  : progressPct > 0
                  ? `${progressPct}%`
                  : ''}
              </p>
            </div>
          </div>
        )}

        {/* Header */}
        <div
          className="flex justify-between items-center px-4 sm:px-6 py-4 border-b sticky top-0 bg-white z-10"
          style={{ borderColor: colors.primary[100] }}
        >
          <div>
            <h2
              className="text-lg font-bold"
              style={{ color: colors.primary[600] }}
            >
              {initialData ? 'Edit Course' : 'Add Course'}
            </h2>
            <p className="text-xs" style={{ color: colors.neutral[500] }}>
              {selectedDepartmentName ? (
                <span>
                  Dept:{' '}
                  <strong style={{ color: colors.primary[600] }}>
                    {selectedDepartmentName}
                  </strong>
                </span>
              ) : fetchingDepts ? (
                'Loading departments...'
              ) : (
                `${localDepartments.length} departments`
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
        {!initialData && (
          <div
            className="flex border-b"
            style={{ borderColor: colors.primary[100] }}
          >
            <button
              onClick={() => !isBusy && setActiveTab('course')}
              disabled={isBusy}
              className={`flex-1 py-3 text-sm font-medium ${
                activeTab === 'course'
                  ? 'border-b-2 -mb-[1px]'
                  : 'text-gray-500'
              } ${isBusy ? 'opacity-50' : ''}`}
              style={
                activeTab === 'course'
                  ? {
                      borderBottomColor: colors.primary[500],
                      color: colors.primary[600],
                    }
                  : {}
              }
            >
              <Icons.BookOpen size={16} className="inline mr-2" />
              Single Course
            </button>
            {hasCreatePermission && (
              <button
                onClick={() => !isBusy && setActiveTab('import')}
                disabled={isBusy}
                className={`flex-1 py-3 text-sm font-medium ${
                  activeTab === 'import'
                    ? 'border-b-2 -mb-[1px]'
                    : 'text-gray-500'
                } ${isBusy ? 'opacity-50' : ''}`}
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
                Import Courses
              </button>
            )}
          </div>
        )}

        {/* Single Course Tab */}
        {activeTab === 'course' && (
          <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1">
                Department <span className="text-red-500">*</span>
              </label>
              {departmentId && !initialData ? (
                <div
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50 font-medium"
                  style={{
                    borderColor: colors.primary[200],
                    color: colors.primary[700],
                  }}
                >
                  {selectedDepartmentName}
                </div>
              ) : (
                <div className="relative">
                  <select
                    value={form.departmentId}
                    onChange={(e) =>
                      handleChange('departmentId', e.target.value)
                    }
                    className={`w-full px-3 py-2 border rounded-lg text-sm appearance-none ${
                      errors.departmentId ? 'border-red-300 bg-red-50' : ''
                    } ${
                      isBusy || fetchingDepts ? 'opacity-50 bg-gray-50' : ''
                    }`}
                    disabled={
                      isBusy ||
                      fetchingDepts ||
                      (!hasCreatePermission && !hasUpdatePermission)
                    }
                  >
                    <option value="">
                      {fetchingDepts
                        ? 'Loading departments...'
                        : 'Select Department'}
                    </option>
                    {localDepartments.map((d) => (
                      <option key={d.id} value={d.id.toString()}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                  {fetchingDepts ? (
                    <Icons.Loader2
                      className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin"
                      size={14}
                      style={{ color: colors.primary[400] }}
                    />
                  ) : (
                    <Icons.ChevronDown
                      className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      size={14}
                      style={{ color: colors.neutral[400] }}
                    />
                  )}
                </div>
              )}
              {errors.departmentId && (
                <p className="text-xs text-red-500 mt-1">
                  {errors.departmentId}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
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
                  placeholder="Course name"
                  disabled={
                    isBusy || (!hasCreatePermission && !hasUpdatePermission)
                  }
                />
                {errors.name && (
                  <p className="text-xs text-red-500 mt-1">{errors.name}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Code <span className="text-red-500">*</span>
                </label>
                <input
                  value={form.code}
                  onChange={(e) => handleChange('code', e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${
                    errors.code ? 'border-red-300 bg-red-50' : ''
                  } ${isBusy ? 'opacity-50 bg-gray-50' : ''}`}
                  placeholder="e.g., CS201"
                  disabled={
                    isBusy || (!hasCreatePermission && !hasUpdatePermission)
                  }
                />
                {errors.code && (
                  <p className="text-xs text-red-500 mt-1">{errors.code}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Description
              </label>
              <textarea
                value={form.description}
                onChange={(e) => handleChange('description', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg text-sm ${
                  isBusy ? 'opacity-50 bg-gray-50' : ''
                }`}
                rows={2}
                placeholder="Optional"
                disabled={
                  isBusy || (!hasCreatePermission && !hasUpdatePermission)
                }
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              {['credits', 'lecture', 'tutorial'].map((f) => (
                <div key={f}>
                  <label className="block text-xs font-medium mb-1 capitalize">
                    {f} (hrs)
                  </label>
                  <input
                    type="number"
                    value={form[f]}
                    onChange={(e) => handleChange(f, e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg text-sm ${
                      isBusy ? 'opacity-50 bg-gray-50' : ''
                    }`}
                    placeholder="0"
                    min="0"
                    disabled={
                      isBusy || (!hasCreatePermission && !hasUpdatePermission)
                    }
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Practical (hrs)
                </label>
                <input
                  type="number"
                  value={form.practical}
                  onChange={(e) => handleChange('practical', e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${
                    isBusy ? 'opacity-50 bg-gray-50' : ''
                  }`}
                  placeholder="0"
                  min="0"
                  disabled={
                    isBusy || (!hasCreatePermission && !hasUpdatePermission)
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Semester
                </label>
                <select
                  value={form.semester}
                  onChange={(e) => handleChange('semester', e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${
                    isBusy ? 'opacity-50 bg-gray-50' : ''
                  }`}
                  disabled={
                    isBusy || (!hasCreatePermission && !hasUpdatePermission)
                  }
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={`semester${s}`}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Type</label>
                <select
                  value={form.courseType}
                  onChange={(e) => handleChange('courseType', e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-sm ${
                    isBusy ? 'opacity-50 bg-gray-50' : ''
                  }`}
                  disabled={
                    isBusy || (!hasCreatePermission && !hasUpdatePermission)
                  }
                >
                  <option value="core">Core</option>
                  <option value="elective">Elective</option>
                </select>
              </div>
              <div className="flex items-center pt-6">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.noncredit}
                    onChange={(e) =>
                      handleChange('noncredit', e.target.checked)
                    }
                    className="rounded"
                    disabled={
                      isBusy || (!hasCreatePermission && !hasUpdatePermission)
                    }
                  />{' '}
                  Non-Credit
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Syllabus URL
              </label>
              <input
                value={form.syllabus}
                onChange={(e) => handleChange('syllabus', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg text-sm ${
                  isBusy ? 'opacity-50 bg-gray-50' : ''
                }`}
                placeholder="https://..."
                disabled={
                  isBusy || (!hasCreatePermission && !hasUpdatePermission)
                }
              />
            </div>

            <div
              className="flex gap-3 pt-2 border-t"
              style={{ borderColor: colors.primary[100] }}
            >
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 border rounded-xl text-sm"
                style={{ borderColor: colors.neutral[300] }}
                disabled={isBusy}
              >
                Cancel
              </button>
              {(initialData ? hasUpdatePermission : hasCreatePermission) && (
                <button
                  type="submit"
                  disabled={isBusy}
                  className="flex-1 px-4 py-2 text-white rounded-xl text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                  style={{
                    background: 'linear-gradient(135deg,#f97316,#ef4444)',
                  }}
                >
                  {loading ? (
                    <>
                      <Icons.Loader2 size={14} className="animate-spin" />{' '}
                      Saving...
                    </>
                  ) : (
                    <>
                      <Icons.Save size={14} /> {initialData ? 'Update' : 'Add'}
                    </>
                  )}
                </button>
              )}
            </div>
          </form>
        )}

        {/* Import Tab */}
        {activeTab === 'import' && hasCreatePermission && (
          <div className="p-4 sm:p-6 space-y-4">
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
                    Required: <strong>Name, Code</strong>. Optional:{' '}
                    <strong>Department</strong>.
                    {selectedDepartmentName && (
                      <span>
                        {' '}
                        Will auto-assign to{' '}
                        <strong>{selectedDepartmentName}</strong>.
                      </span>
                    )}
                  </p>
                  <button
                    onClick={downloadTemplate}
                    disabled={isBusy}
                    className="mt-2 text-xs flex items-center gap-1 underline disabled:opacity-50"
                    style={{ color: colors.info.main }}
                  >
                    <Icons.Download size={12} /> Download Template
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
                disabled={isBusy || !hasCreatePermission}
              />
              <label
                htmlFor="excelFileInput"
                className={`w-full flex flex-col items-center justify-center gap-2 px-4 py-8 border-2 border-dashed rounded-xl transition-colors ${
                  isBusy || !hasCreatePermission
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
                <span
                  className="text-xs"
                  style={{ color: colors.neutral[400] }}
                >
                  {isBusy ? 'Processing...' : 'Auto-import on selection'}
                </span>
              </label>
            </div>

            {excelErrors.length > 0 && (
              <div
                className="p-3 rounded-lg max-h-40 overflow-y-auto"
                style={{ backgroundColor: colors.error.light }}
              >
                {excelErrors.map((err, i) => (
                  <p
                    key={i}
                    className={`text-xs flex items-center gap-1 ${
                      err.startsWith('✅')
                        ? 'font-medium text-green-600'
                        : err.startsWith('❌') || err.includes('failed')
                        ? 'text-red-600'
                        : 'text-red-600'
                    }`}
                  >
                    <Icons.AlertCircle size={12} /> {err}
                  </p>
                ))}
              </div>
            )}

            {showPreview && courses.length > 0 && !isImporting && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Icons.Search
                      className="absolute left-3 top-1/2 -translate-y-1/2"
                      size={14}
                      style={{ color: colors.neutral[400] }}
                    />
                    <input
                      type="text"
                      value={searchName}
                      onChange={(e) => setSearchName(e.target.value)}
                      placeholder="Search..."
                      className="w-full pl-9 pr-3 py-2 text-xs border rounded-lg bg-white"
                      style={{ borderColor: colors.primary[200] }}
                      disabled={isBusy}
                    />
                  </div>
                  <select
                    value={searchSemester}
                    onChange={(e) => setSearchSemester(e.target.value)}
                    className="px-3 py-2 text-xs border rounded-lg bg-white"
                    style={{
                      borderColor: colors.primary[200],
                      minWidth: '140px',
                    }}
                    disabled={isBusy}
                  >
                    <option value="all">All Semesters</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={`semester${s}`}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                  <select
                    value={searchCourseType}
                    onChange={(e) => setSearchCourseType(e.target.value)}
                    className="px-3 py-2 text-xs border rounded-lg bg-white"
                    style={{
                      borderColor: colors.primary[200],
                      minWidth: '110px',
                    }}
                    disabled={isBusy}
                  >
                    <option value="all">All Types</option>
                    <option value="core">Core</option>
                    <option value="elective">Elective</option>
                  </select>
                  {hasCreatePermission && (
                    <button
                      onClick={addCourseRow}
                      disabled={isBusy}
                      className="px-3 py-2 text-xs font-medium rounded-lg flex items-center gap-1 whitespace-nowrap bg-white border"
                      style={{
                        borderColor: colors.primary[200],
                        color: colors.primary[600],
                      }}
                    >
                      <Icons.Plus size={12} /> Add Row
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <p className="text-xs" style={{ color: colors.neutral[500] }}>
                    Showing <strong>{filteredCourses.length}</strong> of{' '}
                    <strong>{courses.length}</strong> courses
                    {(searchName ||
                      searchSemester !== 'all' ||
                      searchCourseType !== 'all') && (
                      <button
                        onClick={() => {
                          setSearchName('');
                          setSearchSemester('all');
                          setSearchCourseType('all');
                        }}
                        className="ml-2 text-xs underline"
                        style={{ color: colors.primary[500] }}
                      >
                        Clear
                      </button>
                    )}
                  </p>
                </div>

                <div
                  className="overflow-auto max-h-[40vh] border rounded-xl"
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
                          'Code',
                          departmentId ? null : 'Dept',
                          'Credits',
                          'Type',
                          'Sem',
                          'N/C',
                          hasDeletePermission ? '' : null,
                        ]
                          .filter(Boolean)
                          .map((h) => (
                            <th
                              key={h}
                              className="px-2 py-2 text-left font-semibold whitespace-nowrap"
                              style={{ color: colors.primary[700] }}
                            >
                              {h}
                            </th>
                          ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredCourses.length === 0 ? (
                        <tr>
                          <td
                            colSpan={totalCols}
                            className="text-center py-8"
                            style={{ color: colors.neutral[400] }}
                          >
                            No courses match your search
                          </td>
                        </tr>
                      ) : (
                        filteredCourses.map((c, i) => (
                          <tr
                            key={c.id}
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
                                value={c.name}
                                onChange={(e) =>
                                  handleCourseChange(
                                    c.id,
                                    'name',
                                    e.target.value
                                  )
                                }
                                className="w-full px-1.5 py-1 border rounded text-xs"
                                disabled={isBusy || !hasUpdatePermission}
                              />
                            </td>
                            <td className="px-1 py-1">
                              <input
                                value={c.code}
                                onChange={(e) =>
                                  handleCourseChange(
                                    c.id,
                                    'code',
                                    e.target.value
                                  )
                                }
                                className="w-full px-1.5 py-1 border rounded text-xs font-mono"
                                disabled={isBusy || !hasUpdatePermission}
                              />
                            </td>
                            {!departmentId && (
                              <td className="px-1 py-1 min-w-[120px]">
                                <select
                                  value={c.departmentId || ''}
                                  onChange={(e) =>
                                    handleCourseChange(
                                      c.id,
                                      'departmentId',
                                      e.target.value
                                    )
                                  }
                                  className={`w-full px-1.5 py-1 border rounded text-xs ${
                                    !c.departmentId
                                      ? 'border-red-300 bg-red-50'
                                      : ''
                                  }`}
                                  disabled={isBusy || !hasUpdatePermission}
                                >
                                  <option value="">--</option>
                                  {localDepartments.map((d) => (
                                    <option key={d.id} value={d.id.toString()}>
                                      {d.name}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            )}
                            <td className="px-1 py-1">
                              <input
                                type="number"
                                value={c.credits}
                                onChange={(e) =>
                                  handleCourseChange(
                                    c.id,
                                    'credits',
                                    e.target.value
                                  )
                                }
                                className="w-14 px-1.5 py-1 border rounded text-xs"
                                disabled={isBusy || !hasUpdatePermission}
                              />
                            </td>
                            <td className="px-1 py-1">
                              <select
                                value={c.courseType}
                                onChange={(e) =>
                                  handleCourseChange(
                                    c.id,
                                    'courseType',
                                    e.target.value
                                  )
                                }
                                className="w-full px-1.5 py-1 border rounded text-xs"
                                disabled={isBusy || !hasUpdatePermission}
                              >
                                <option value="core">Core</option>
                                <option value="elective">Elective</option>
                              </select>
                            </td>
                            <td className="px-1 py-1">
                              <select
                                value={c.semester}
                                onChange={(e) =>
                                  handleCourseChange(
                                    c.id,
                                    'semester',
                                    e.target.value
                                  )
                                }
                                className="w-full px-1.5 py-1 border rounded text-xs"
                                disabled={isBusy || !hasUpdatePermission}
                              >
                                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                                  <option key={s} value={`semester${s}`}>
                                    S{s}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-1 py-1 text-center">
                              <input
                                type="checkbox"
                                checked={c.noncredit}
                                onChange={(e) =>
                                  handleCourseChange(
                                    c.id,
                                    'noncredit',
                                    e.target.checked
                                  )
                                }
                                disabled={isBusy || !hasUpdatePermission}
                              />
                            </td>
                            {hasDeletePermission && (
                              <td className="px-1 py-1 text-center">
                                <button
                                  onClick={() => removeCourse(c.id)}
                                  className="p-1 rounded hover:bg-red-100"
                                  style={{ color: colors.error.main }}
                                  disabled={isBusy}
                                >
                                  <Icons.Trash2 size={12} />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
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
                  {hasCreatePermission && (
                    <button
                      onClick={handleManualImport}
                      disabled={isBusy || filteredCourses.length === 0}
                      className="flex-1 px-4 py-2 text-white rounded-xl text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                      style={{
                        background: 'linear-gradient(135deg,#22c55e,#16a34a)',
                      }}
                    >
                      {importing ? (
                        <>
                          <Icons.Loader2 size={16} className="animate-spin" />{' '}
                          Importing...
                        </>
                      ) : (
                        <>
                          <Icons.FileSpreadsheet size={16} /> Import{' '}
                          {
                            filteredCourses.filter(
                              (c) => c.name?.trim() && c.code?.trim()
                            ).length
                          }{' '}
                          Courses
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
