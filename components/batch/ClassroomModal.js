// components/batch/ClassroomModal.jsx
'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import * as Icons from 'lucide-react';

// ==================== GraphQL Queries & Mutations ====================
const ALL_DEPARTMENTS_QUERY = `
  query GetAllDepartments {
    departments(page: 1, limit: 200, status: "all") {
      departments { id name code status }
    }
  }
`;

const COURSES_QUERY = `
  query GetCourses($departmentId: Int!) {
    courses(departmentId: $departmentId) {
      id name code credits semester courseType noncredit
    }
  }
`;

const FACULTIES_QUERY = `
  query GetFaculties {
    users(page: 1, limit: 500, role: "FACULTY") {
      users {
        id name email phone
        faculty { id designation department { id name } }
      }
    }
  }
`;

const CREATE_CLASSROOM_MUTATION = `
  mutation CreateClassroom($batchId: Int!, $name: String!, $code: String, $capacity: Int, $departmentId: Int) {
    createClassroom(batchId: $batchId, name: $name, code: $code, capacity: $capacity, departmentId: $departmentId) {
      id name
    }
  }
`;

// Department capacity mapping
const DEPARTMENT_CAPACITY = {
  CSIT: 48,
  BCA: 35,
  BBM: 44,
  BBS: 40,
  BA: 40,
  BSc: 35,
  BEd: 35,
  MBS: 30,
  MA: 30,
  MSc: 25,
  MCA: 30,
};

// ==================== SEARCHABLE SELECT COMPONENT (unchanged) ====================
function SearchableSelect({
  value,
  onChange,
  options,
  placeholder,
  label,
  disabled,
  loading,
  emptyMessage,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const query = search.toLowerCase();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(query) ||
        (opt.subLabel && opt.subLabel.toLowerCase().includes(query))
    );
  }, [options, search]);

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const handleSelect = (optionValue) => {
    onChange(optionValue);
    setIsOpen(false);
    setSearch('');
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {label && (
        <label className="block text-xs font-medium mb-1">
          {label}
          {loading && (
            <span className="ml-2 inline-flex items-center text-gray-400">
              <Icons.Loader2 size={10} className="animate-spin mr-1" />
              Loading...
            </span>
          )}
        </label>
      )}
      <button
        type="button"
        onClick={() => {
          if (!disabled) {
            setIsOpen(!isOpen);
            if (!isOpen) setSearch('');
          }
        }}
        disabled={disabled}
        className={`w-full px-3 py-2 border rounded-lg text-sm text-left focus:outline-none focus:ring-2 focus:ring-orange-500 transition-colors ${
          disabled
            ? 'bg-gray-50 cursor-not-allowed text-gray-400'
            : 'bg-white hover:border-gray-400'
        }`}
      >
        <div className="flex items-center justify-between">
          <span
            className={
              selectedOption ? 'text-gray-900 truncate' : 'text-gray-400'
            }
          >
            {selectedOption ? selectedOption.label : placeholder || 'Select...'}
          </span>
          <Icons.ChevronDown
            size={16}
            className={`text-gray-400 transition-transform flex-shrink-0 ml-2 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-hidden">
          <div className="sticky top-0 bg-white border-b border-gray-100 p-2">
            <div className="relative">
              <Icons.Search
                size={14}
                className="absolute left-2.5 top-1/2 transform -translate-y-1/2 text-gray-400"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full pl-8 pr-8 py-1.5 text-xs border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-orange-500"
                onClick={(e) => e.stopPropagation()}
              />
              {search && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearch('');
                  }}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <Icons.X size={14} />
                </button>
              )}
            </div>
          </div>
          <div className="overflow-y-auto max-h-44">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleSelect(option.value)}
                  className={`w-full px-3 py-2 text-left hover:bg-orange-50 transition-colors flex items-center justify-between ${
                    option.value === value
                      ? 'bg-orange-50 text-orange-700 font-medium'
                      : 'text-gray-700'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <span className="text-sm block truncate">
                      {option.label}
                    </span>
                    {option.subLabel && (
                      <span className="text-xs text-gray-400 block truncate">
                        {option.subLabel}
                      </span>
                    )}
                  </div>
                  {option.value === value && (
                    <Icons.Check
                      size={14}
                      className="text-orange-600 flex-shrink-0 ml-2"
                    />
                  )}
                </button>
              ))
            ) : (
              <div className="px-3 py-4 text-xs text-gray-500 text-center">
                {emptyMessage || 'No results found'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ==================== MAIN COMPONENT ====================
export default function ClassroomModal({
  isOpen,
  onClose,
  batchId,
  batchName,
  batchDepartments,
  onSaved,
  showMessage,
}) {
  const [mode, setMode] = useState('manual');
  const [loading, setLoading] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [loadingFaculties, setLoadingFaculties] = useState(false);
  const [departmentMap, setDepartmentMap] = useState({});

  const [allDepartmentCourses, setAllDepartmentCourses] = useState([]);
  const [filteredCourses, setFilteredCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(false);

  const [manualForm, setManualForm] = useState({
    name: '',
    departmentId: '',
    semester: '1',
    courseId: '',
    facultyId: '',
    startDate: '',
    endDate: '',
    capacity: '',
  });
  const [semesterForm, setSemesterForm] = useState({
    departmentId: '',
    semester: '1',
    facultyId: '',
    startDate: '',
    endDate: '',
  });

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

  // Build department map
  useEffect(() => {
    const map = {};
    if (batchDepartments?.length > 0) {
      batchDepartments.forEach((d) => {
        map[d.id] = { code: d.code, name: d.name };
      });
    }
    setDepartmentMap(map);
    setDepartments(batchDepartments || []);
  }, [batchDepartments]);

  // Fetch faculty when modal opens
  useEffect(() => {
    if (isOpen) fetchFaculties();
  }, [isOpen]);

  // Reset forms
  useEffect(() => {
    if (isOpen) {
      setManualForm({
        name: '',
        departmentId: '',
        semester: '1',
        courseId: '',
        facultyId: '',
        startDate: '',
        endDate: '',
        capacity: '',
      });
      setSemesterForm({
        departmentId: '',
        semester: '1',
        facultyId: '',
        startDate: '',
        endDate: '',
      });
      setAllDepartmentCourses([]);
      setFilteredCourses([]);
    }
  }, [isOpen]);

  // Fetch courses when department changes
  useEffect(() => {
    if (manualForm.departmentId)
      fetchDepartmentCourses(parseInt(manualForm.departmentId));
    else {
      setAllDepartmentCourses([]);
      setFilteredCourses([]);
    }
  }, [manualForm.departmentId]);
  useEffect(() => {
    if (allDepartmentCourses.length > 0 && manualForm.semester)
      filterCoursesBySemester(parseInt(manualForm.semester));
  }, [manualForm.semester, allDepartmentCourses]);
  useEffect(() => {
    if (semesterForm.departmentId && mode === 'semester')
      fetchDepartmentCourses(parseInt(semesterForm.departmentId));
  }, [semesterForm.departmentId, mode]);
  useEffect(() => {
    if (
      allDepartmentCourses.length > 0 &&
      semesterForm.semester &&
      mode === 'semester'
    )
      filterCoursesBySemester(parseInt(semesterForm.semester));
  }, [semesterForm.semester, allDepartmentCourses, mode]);

  // Auto-generate classroom name
  useEffect(() => {
    if (manualForm.courseId && manualForm.departmentId && batchName) {
      const selectedCourse = allDepartmentCourses.find(
        (c) => c.id === parseInt(manualForm.courseId)
      );
      const deptInfo = departmentMap[manualForm.departmentId];
      if (selectedCourse && deptInfo) {
        const generatedName =
          `${selectedCourse.name}-${batchName}-S${manualForm.semester}`.toUpperCase();
        setManualForm((p) => ({ ...p, name: generatedName }));
        const deptCode = deptInfo.code?.toUpperCase();
        const defaultCapacity = DEPARTMENT_CAPACITY[deptCode] || 40;
        if (!manualForm.capacity)
          setManualForm((p) => ({
            ...p,
            capacity: defaultCapacity.toString(),
          }));
      }
    }
  }, [manualForm.courseId, manualForm.departmentId, manualForm.semester]);

  // Auto-set capacity
  useEffect(() => {
    if (manualForm.departmentId) {
      const deptInfo = departmentMap[manualForm.departmentId];
      if (deptInfo) {
        const deptCode = deptInfo.code?.toUpperCase();
        const defaultCapacity = DEPARTMENT_CAPACITY[deptCode] || 40;
        setManualForm((p) => ({ ...p, capacity: defaultCapacity.toString() }));
      }
    }
  }, [manualForm.departmentId]);

  const getDepartmentCapacity = (deptId) => {
    const deptInfo = departmentMap[deptId];
    if (!deptInfo) return 40;
    return DEPARTMENT_CAPACITY[deptInfo.code?.toUpperCase()] || 40;
  };

  // Faculty options
  const facultyOptions = useMemo(() => {
    return faculties.map((f) => {
      const name = f.name || f.faculty?.name || 'Unknown';
      const designation = f.faculty?.designation || '';
      const departmentName = f.faculty?.department?.name || '';
      const subLabels = [designation, departmentName, f.phone].filter(Boolean);
      return {
        value: String(f.id),
        label: name,
        subLabel: subLabels.join(' • ') || undefined,
      };
    });
  }, [faculties]);

  // Course options
  const courseOptions = useMemo(() => {
    return filteredCourses.map((c) => ({
      value: String(c.id),
      label: `${c.code} - ${c.name}`,
      subLabel: `${c.credits} credits • ${c.courseType}`,
    }));
  }, [filteredCourses]);

  // Fetch faculty via GraphQL
  const fetchFaculties = async () => {
    setLoadingFaculties(true);
    try {
      const data = await gql(FACULTIES_QUERY);
      setFaculties(data.users?.users || []);
    } catch (err) {
      console.error('Failed to fetch faculty:', err);
      setFaculties([]);
    } finally {
      setLoadingFaculties(false);
    }
  };

  // Fetch courses via GraphQL
  const fetchDepartmentCourses = async (departmentId) => {
    setLoadingCourses(true);
    try {
      const data = await gql(COURSES_QUERY, { departmentId });
      setAllDepartmentCourses(data.courses || []);
    } catch (err) {
      setAllDepartmentCourses([]);
    } finally {
      setLoadingCourses(false);
    }
  };

  const filterCoursesBySemester = (semester) => {
    const semesterKey = `semester${semester}`;
    setFilteredCourses(
      allDepartmentCourses.filter(
        (c) =>
          c.semester === semesterKey && c.courseType === 'core' && !c.noncredit
      )
    );
  };

  const getDisplayCourses = () =>
    mode === 'semester' ? filteredCourses : filteredCourses;

  // Create single classroom via GraphQL
  const handleCreateManual = async () => {
    if (!manualForm.courseId) {
      showMessage('error', 'Error', 'Course is required');
      return;
    }
    setLoading(true);
    try {
      await gql(CREATE_CLASSROOM_MUTATION, {
        batchId: parseInt(batchId),
        name: manualForm.name,
        departmentId: manualForm.departmentId
          ? parseInt(manualForm.departmentId)
          : null,
        capacity: manualForm.capacity ? parseInt(manualForm.capacity) : null,
      });
      showMessage('success', 'Created', 'Classroom created successfully');
      onSaved();
      onClose();
    } catch (err) {
      showMessage('error', 'Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  // Create semester-wise classrooms via GraphQL
  const handleCreateSemesterWise = async () => {
    if (!semesterForm.departmentId) {
      showMessage('error', 'Error', 'Department is required');
      return;
    }
    setLoading(true);
    try {
      const deptCapacity = getDepartmentCapacity(semesterForm.departmentId);
      for (const course of displayCourses) {
        const classroomName =
          `${course.name}-${batchName}-S${semesterForm.semester}`.toUpperCase();
        await gql(CREATE_CLASSROOM_MUTATION, {
          batchId: parseInt(batchId),
          name: classroomName,
          code: course.code,
          capacity: deptCapacity,
          departmentId: parseInt(semesterForm.departmentId),
        });
      }
      showMessage(
        'success',
        'Created',
        `${displayCourses.length} classroom(s) created for Sem ${semesterForm.semester}`
      );
      onSaved();
      onClose();
    } catch (err) {
      showMessage('error', 'Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  // Auto-create all via GraphQL
  const handleAutoCreateAll = async () => {
    setLoading(true);
    try {
      for (const dept of departments) {
        for (let sem = 1; sem <= 8; sem++) {
          const deptCourses = await gql(COURSES_QUERY, {
            departmentId: parseInt(dept.id),
          });
          const coreCourses = (deptCourses.courses || []).filter(
            (c) =>
              c.semester === `semester${sem}` &&
              c.courseType === 'core' &&
              !c.noncredit
          );
          const deptCapacity = getDepartmentCapacity(dept.id);
          for (const course of coreCourses) {
            const classroomName =
              `${course.name}-${batchName}-S${sem}`.toUpperCase();
            await gql(CREATE_CLASSROOM_MUTATION, {
              batchId: parseInt(batchId),
              name: classroomName,
              code: course.code,
              capacity: deptCapacity,
              departmentId: parseInt(dept.id),
            });
          }
        }
      }
      showMessage('success', 'Created', 'All classrooms created successfully');
      onSaved();
      onClose();
    } catch (err) {
      showMessage('error', 'Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDepartmentChange = (deptId, formType) => {
    if (formType === 'manual')
      setManualForm((p) => ({
        ...p,
        departmentId: deptId,
        courseId: '',
        name: '',
      }));
    else setSemesterForm((p) => ({ ...p, departmentId: deptId }));
  };

  const handleSemesterChange = (semester, formType) => {
    if (formType === 'manual')
      setManualForm((p) => ({ ...p, semester, courseId: '', name: '' }));
    else setSemesterForm((p) => ({ ...p, semester }));
  };

  const handleFormChange = (formType, field, value) => {
    if (formType === 'manual') setManualForm((p) => ({ ...p, [field]: value }));
    else setSemesterForm((p) => ({ ...p, [field]: value }));
  };

  if (!isOpen) return null;

  const displayCourses = getDisplayCourses();

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className="relative bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 border max-h-[90vh] overflow-y-auto"
        style={{ borderColor: '#fed7aa' }}
      >
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-lg font-bold" style={{ color: '#ea580c' }}>
              Manage Classrooms
            </h3>
            <p className="text-xs" style={{ color: '#78716c' }}>
              Batch: <strong>{batchName}</strong>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-orange-50"
            disabled={loading}
          >
            <Icons.X size={20} />
          </button>
        </div>

        {/* Mode Selection */}
        <div className="flex gap-2 mb-4">
          {[
            { key: 'manual', label: 'Single', icon: Icons.Plus },
            { key: 'semester', label: 'Full Semester', icon: Icons.LayoutGrid },
            { key: 'auto', label: 'Auto All', icon: Icons.Zap },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setMode(key)}
              className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
                mode === key ? 'text-white' : 'border hover:bg-orange-50'
              }`}
              style={
                mode === key
                  ? { background: 'linear-gradient(135deg,#f97316,#ef4444)' }
                  : { borderColor: '#fed7aa', color: '#ea580c' }
              }
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        {/* ==================== MANUAL ==================== */}
        {mode === 'manual' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Department *
                </label>
                <select
                  value={manualForm.departmentId}
                  onChange={(e) =>
                    handleDepartmentChange(e.target.value, 'manual')
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-orange-500"
                  disabled={loading}
                >
                  <option value="">Select Department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
                {manualForm.departmentId && (
                  <p className="text-xs mt-1 text-gray-500">
                    Capacity: {getDepartmentCapacity(manualForm.departmentId)}{' '}
                    students
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Semester *
                </label>
                <select
                  value={manualForm.semester}
                  onChange={(e) =>
                    handleSemesterChange(e.target.value, 'manual')
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-orange-500"
                  disabled={loading}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Sem {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {manualForm.departmentId && (
              <SearchableSelect
                value={manualForm.courseId}
                onChange={(v) => handleFormChange('manual', 'courseId', v)}
                options={courseOptions}
                placeholder="Select Course"
                label="Course *"
                disabled={loading}
                loading={loadingCourses}
                emptyMessage="No core courses found for this semester"
              />
            )}
            <div>
              <label className="block text-xs font-medium mb-1">
                Classroom Name (Auto-generated)
              </label>
              <input
                value={manualForm.name}
                readOnly
                className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50 text-gray-600 font-mono cursor-not-allowed"
                placeholder="Select course to auto-generate..."
                disabled={loading}
              />
            </div>
            <SearchableSelect
              value={manualForm.facultyId}
              onChange={(v) => handleFormChange('manual', 'facultyId', v)}
              options={facultyOptions}
              placeholder="Select Faculty (Optional)"
              label="Faculty"
              disabled={loading}
              loading={loadingFaculties}
              emptyMessage="No faculty found"
            />
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={manualForm.startDate}
                  onChange={(e) =>
                    handleFormChange('manual', 'startDate', e.target.value)
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-orange-500"
                  disabled={loading}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={manualForm.endDate}
                  onChange={(e) =>
                    handleFormChange('manual', 'endDate', e.target.value)
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-orange-500"
                  disabled={loading}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Capacity
                </label>
                <input
                  type="number"
                  value={manualForm.capacity}
                  onChange={(e) =>
                    handleFormChange('manual', 'capacity', e.target.value)
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-orange-500"
                  placeholder={getDepartmentCapacity(
                    manualForm.departmentId
                  ).toString()}
                  min="1"
                  disabled={loading}
                />
              </div>
            </div>
            <button
              onClick={handleCreateManual}
              disabled={loading || !manualForm.courseId}
              className="w-full px-4 py-2.5 text-white rounded-xl text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#f97316,#ef4444)' }}
            >
              {loading ? (
                <>
                  <Icons.Loader2 size={14} className="animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Icons.Plus size={14} />
                  Create Classroom
                </>
              )}
            </button>
          </div>
        )}

        {/* ==================== FULL SEMESTER ==================== */}
        {mode === 'semester' && (
          <div className="space-y-3">
            <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
              <p className="text-xs text-blue-700">
                <Icons.Info size={12} className="inline mr-1" />
                Creates one classroom for each core course in the selected
                semester.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Department *
                </label>
                <select
                  value={semesterForm.departmentId}
                  onChange={(e) =>
                    handleDepartmentChange(e.target.value, 'semester')
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-orange-500"
                  disabled={loading}
                >
                  <option value="">Select Department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code}) - Cap: {getDepartmentCapacity(d.id)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Semester *
                </label>
                <select
                  value={semesterForm.semester}
                  onChange={(e) =>
                    handleSemesterChange(e.target.value, 'semester')
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-orange-500"
                  disabled={loading}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Sem {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <SearchableSelect
              value={semesterForm.facultyId}
              onChange={(v) => handleFormChange('semester', 'facultyId', v)}
              options={facultyOptions}
              placeholder="Select Faculty (Optional)"
              label="Faculty (applied to all)"
              disabled={loading}
              loading={loadingFaculties}
              emptyMessage="No faculty found"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={semesterForm.startDate}
                  onChange={(e) =>
                    handleFormChange('semester', 'startDate', e.target.value)
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-orange-500"
                  disabled={loading}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={semesterForm.endDate}
                  onChange={(e) =>
                    handleFormChange('semester', 'endDate', e.target.value)
                  }
                  className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-orange-500"
                  disabled={loading}
                />
              </div>
            </div>
            {semesterForm.departmentId && (
              <>
                {loadingCourses ? (
                  <div className="flex items-center justify-center py-4">
                    <Icons.Loader2
                      size={20}
                      className="animate-spin text-blue-500"
                    />
                    <span className="ml-2 text-sm text-gray-500">
                      Loading courses...
                    </span>
                  </div>
                ) : displayCourses.length > 0 ? (
                  <div
                    className="p-3 rounded-lg border"
                    style={{
                      backgroundColor: '#eff6ff',
                      borderColor: '#bfdbfe',
                    }}
                  >
                    <p
                      className="text-xs font-medium mb-2"
                      style={{ color: '#1e40af' }}
                    >
                      Will create{' '}
                      <strong>{displayCourses.length} classroom(s)</strong> for
                      Sem {semesterForm.semester}:
                    </p>
                    <div className="max-h-32 overflow-y-auto space-y-1">
                      {displayCourses.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center gap-2 text-xs p-1 rounded bg-white/50"
                          style={{ color: '#3b82f6' }}
                        >
                          <Icons.BookOpen size={12} />
                          <span className="font-mono">{c.code}</span>
                          <span>- {c.name}</span>
                          <span className="text-gray-400 ml-auto">
                            {c.credits}cr
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-yellow-50 border border-yellow-200">
                    <p className="text-xs text-yellow-700">
                      No core courses found for Sem {semesterForm.semester}.
                    </p>
                  </div>
                )}
              </>
            )}
            <button
              onClick={handleCreateSemesterWise}
              disabled={
                loading ||
                !semesterForm.departmentId ||
                displayCourses.length === 0
              }
              className="w-full px-4 py-2.5 text-white rounded-xl text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#f97316,#ef4444)' }}
            >
              {loading ? (
                <>
                  <Icons.Loader2 size={14} className="animate-spin" />
                  Creating {displayCourses.length} Classrooms...
                </>
              ) : (
                <>
                  <Icons.LayoutGrid size={14} />
                  Create {displayCourses.length} Classroom
                  {displayCourses.length !== 1 ? 's' : ''} for Sem{' '}
                  {semesterForm.semester}
                </>
              )}
            </button>
          </div>
        )}

        {/* ==================== AUTO ALL ==================== */}
        {mode === 'auto' && (
          <div className="space-y-3">
            <div
              className="p-4 rounded-lg"
              style={{
                backgroundColor: '#fef3c7',
                border: '1px solid #fcd34d',
              }}
            >
              <div className="flex items-start gap-3">
                <Icons.Zap size={20} style={{ color: '#92400e' }} />
                <div>
                  <p
                    className="text-sm font-medium"
                    style={{ color: '#92400e' }}
                  >
                    Automatic Classroom Creation
                  </p>
                  <p className="text-xs mt-1" style={{ color: '#a16207' }}>
                    Creates classrooms for <strong>ALL core courses</strong>{' '}
                    across <strong>Sem 1 - Sem 8</strong> for{' '}
                    <strong>ALL departments</strong>.
                  </p>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 rounded-lg p-3 border space-y-2">
              <p className="text-xs font-medium text-gray-700">
                Batch Summary:
              </p>
              <div className="text-xs space-y-1" style={{ color: '#78716c' }}>
                <p>
                  <strong>Batch:</strong> {batchName}
                </p>
                <p>
                  <strong>Departments:</strong>{' '}
                  {departments.length > 0
                    ? departments.map((d) => `${d.name} (${d.code})`).join(', ')
                    : 'None'}
                </p>
                <p>
                  <strong>Scope:</strong> Sem 1 - Sem 8 per department
                </p>
              </div>
            </div>
            <button
              onClick={handleAutoCreateAll}
              disabled={loading}
              className="w-full px-4 py-3 text-white rounded-xl text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#8b5cf6,#6366f1)' }}
            >
              {loading ? (
                <>
                  <Icons.Loader2 size={14} className="animate-spin" />
                  Creating All...
                </>
              ) : (
                <>
                  <Icons.Zap size={14} />
                  Auto-Create All Classrooms
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
