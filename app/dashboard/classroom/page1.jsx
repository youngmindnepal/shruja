// app/classrooms/page.jsx - Classroom Management with Edit, Faculty & Scroll
'use client';

import React, {
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import * as Icons from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { useRouter } from 'next/navigation';

const GRAPHQL_URL = '/api/graphql';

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
  warning: { light: '#fefce8', main: '#f59e0b' },
  error: { light: '#fef2f2', main: '#ef4444' },
  accent: {
    orange: { light: '#fff7ed', main: '#f97316' },
    green: { light: '#f0fdf4', main: '#22c55e' },
    blue: { light: '#eff6ff', main: '#3b82f6' },
    red: { light: '#fef2f2', main: '#ef4444' },
  },
};

const SEMESTERS = [
  { key: 'semester1', label: 'Semester 1', short: 'Sem 1' },
  { key: 'semester2', label: 'Semester 2', short: 'Sem 2' },
  { key: 'semester3', label: 'Semester 3', short: 'Sem 3' },
  { key: 'semester4', label: 'Semester 4', short: 'Sem 4' },
  { key: 'semester5', label: 'Semester 5', short: 'Sem 5' },
  { key: 'semester6', label: 'Semester 6', short: 'Sem 6' },
  { key: 'semester7', label: 'Semester 7', short: 'Sem 7' },
  { key: 'semester8', label: 'Semester 8', short: 'Sem 8' },
];
const ALL_SEMESTER_KEYS = SEMESTERS.map((s) => s.key);

export default function ClassroomPage() {
  const router = useRouter();
  const { can, isLoading: permissionsLoading } = usePermissions();

  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [batchStatusFilter, setBatchStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('card');
  const [batches, setBatches] = useState([]);
  const [allDepartments, setAllDepartments] = useState([]);
  const [allFaculties, setAllFaculties] = useState([]);
  const [allClassrooms, setAllClassrooms] = useState([]);
  const [expandedBatch, setExpandedBatch] = useState(null);
  const [message, setMessage] = useState(null);
  const [selectedSemester, setSelectedSemester] = useState({});
  const [statusFilter, setStatusFilter] = useState({});
  // Local-only classroom status filter per batch (all/active/inactive)
  const [classroomStatusFilter, setClassroomStatusFilter] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('classroomStatusFilter_v3');
        return saved ? JSON.parse(saved) : {};
      } catch {
        return {};
      }
    }
    return {};
  });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingClassroom, setEditingClassroom] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    code: '',
    capacity: '',
    status: 'active',
    semester: 'semester1',
    departmentId: '',
    courseId: '',
    facultyId: '',
  });
  const [editCourses, setEditCourses] = useState([]);
  const [facultySearchQuery, setFacultySearchQuery] = useState('');
  const [showFacultyDropdown, setShowFacultyDropdown] = useState(false);
  const facultyDropdownRef = useRef(null);
  const [createConfig, setCreateConfig] = useState({
    batchId: null,
    batchName: '',
    semester: '',
    departments: [],
    selectedDepartmentId: null,
  });
  const [creatingClassrooms, setCreatingClassrooms] = useState(false);
  const [createMode, setCreateMode] = useState('semester');
  const [departmentCourses, setDepartmentCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [selectAllCourses, setSelectAllCourses] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState({});
  const [showAttendanceReport, setShowAttendanceReport] = useState(false);
  const [attendanceReportData, setAttendanceReportData] = useState(null);
  const [attendanceReportBatch, setAttendanceReportBatch] = useState(null);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [batchAttendanceSummaries, setBatchAttendanceSummaries] = useState({});
  const [studentAttendanceData, setStudentAttendanceData] = useState([]);
  const [reportViewTab, setReportViewTab] = useState('classroom');
  const [absenteesByDate, setAbsenteesByDate] = useState({});
  const [expandedDate, setExpandedDate] = useState(null);
  const [editingRemarks, setEditingRemarks] = useState({});
  const [savingAllRemarks, setSavingAllRemarks] = useState(false);
  const [absenteesStudentFilter, setAbsenteesStudentFilter] = useState('all');
  const batchRefs = useRef({});
  const scrollContainerRef = useRef(null);
  const [editFormErrors, setEditFormErrors] = useState({});
  const [loadingEditCourses, setLoadingEditCourses] = useState(false);

  const hasRead = can('classroom', 'read');
  const hasCreate = can('classroom', 'create');
  const hasUpdate = can('classroom', 'update');
  const hasDelete = can('classroom', 'delete');

  const gql = useCallback(async (query, variables = {}) => {
    const res = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ query, variables }),
    });
    const data = await res.json();
    if (data.errors)
      throw new Error(
        data.errors.map((e) => e.message).join(', ') || 'GraphQL Error'
      );
    return data.data;
  }, []);

  const showMessage = useCallback((type, title, text) => {
    setMessage({ type, title, text: String(text || '') });
    setTimeout(() => setMessage(null), type === 'error' ? 5000 : 3000);
  }, []);

  const formatDate = (d) => {
    if (!d) return 'N/A';
    try {
      let dt;
      if (typeof d === 'number') dt = new Date(d > 9999999999 ? d : d * 1000);
      else if (typeof d === 'string') {
        dt = new Date(d);
        if (isNaN(dt.getTime())) {
          const num = parseInt(d);
          if (!isNaN(num)) dt = new Date(num > 9999999999 ? num : num * 1000);
        }
      } else dt = new Date(d);
      if (isNaN(dt.getTime())) return 'N/A';
      return dt.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return 'N/A';
    }
  };

  const getStatusStyle = (s) =>
    ({
      active: { bg: '#dcfce7', color: '#16a34a', label: 'Active' },
      inactive: { bg: '#fef2f2', color: '#dc2626', label: 'Inactive' },
      archived: { bg: '#f1f5f9', color: '#64748b', label: 'Archived' },
    }[s] || { bg: '#fef2f2', color: '#dc2626', label: 'Inactive' });

  const getClassroomsForBatch = useCallback(
    (bid) => allClassrooms.filter((c) => c.batchId === bid),
    [allClassrooms]
  );

  const getClassroomsForSemester = useCallback(
    (bid, sem) =>
      getClassroomsForBatch(bid).filter(
        (c) => (c.semester || 'semester1') === sem
      ),
    [getClassroomsForBatch]
  );

  const isBatchFullyCreated = useCallback(
    (bid) => {
      const c = getClassroomsForBatch(bid);
      if (!c.length) return false;
      return ALL_SEMESTER_KEYS.every((s) =>
        new Set(c.map((x) => x.semester)).has(s)
      );
    },
    [getClassroomsForBatch]
  );

  const totalActiveClassrooms = useMemo(
    () => allClassrooms.filter((c) => c.status === 'active').length,
    [allClassrooms]
  );

  const totalInactiveClassrooms = useMemo(
    () => allClassrooms.filter((c) => c.status !== 'active').length,
    [allClassrooms]
  );

  const totalClassrooms = useMemo(() => allClassrooms.length, [allClassrooms]);

  const getBatchActiveCount = useCallback(
    (bid) =>
      getClassroomsForBatch(bid).filter((c) => c.status === 'active').length,
    [getClassroomsForBatch]
  );

  const getBatchTotalCount = useCallback(
    (bid) => getClassroomsForBatch(bid).length,
    [getClassroomsForBatch]
  );

  const getBatchInactiveCount = useCallback(
    (bid) =>
      getClassroomsForBatch(bid).filter((c) => c.status !== 'active').length,
    [getClassroomsForBatch]
  );

  // Get counts for a specific semester
  const getSemesterCounts = useCallback(
    (bid, sem) => {
      const classrooms = getClassroomsForSemester(bid, sem);
      return {
        total: classrooms.length,
        active: classrooms.filter((c) => c.status === 'active').length,
        inactive: classrooms.filter((c) => c.status !== 'active').length,
      };
    },
    [getClassroomsForSemester]
  );

  const getAttendanceColor = useCallback((p) => {
    if (p >= 75) return '#16a34a';
    if (p >= 60) return '#f59e0b';
    if (p >= 40) return '#f97316';
    return '#dc2626';
  }, []);

  const filteredFaculties = useMemo(() => {
    if (!facultySearchQuery.trim()) return allFaculties;
    const query = facultySearchQuery.toLowerCase();
    return allFaculties.filter(
      (f) =>
        f.name?.toLowerCase().includes(query) ||
        f.email?.toLowerCase().includes(query) ||
        f.designation?.toLowerCase().includes(query)
    );
  }, [allFaculties, facultySearchQuery]);

  const validateEditForm = useCallback(() => {
    const errors = {};
    if (!editForm.name?.trim()) errors.name = 'Name is required';
    if (!editForm.code?.trim()) errors.code = 'Code is required';
    if (
      editForm.capacity &&
      (isNaN(editForm.capacity) || parseInt(editForm.capacity) < 1)
    ) {
      errors.capacity = 'Invalid capacity';
    }
    setEditFormErrors(errors);
    return Object.keys(errors).length === 0;
  }, [editForm]);

  const fetchEditCourses = useCallback(
    async (departmentId) => {
      if (!departmentId) {
        setEditCourses([]);
        return;
      }
      setLoadingEditCourses(true);
      try {
        const data = await gql(
          `query($deptId:Int!){department(id:$deptId){courses{id name code semester}}}`,
          { deptId: parseInt(departmentId) }
        );
        setEditCourses(data?.department?.courses || []);
      } catch (err) {
        console.error('Failed to fetch edit courses:', err);
        try {
          const data = await gql(
            `query{courses{courses{id name code semester department{id}}}}`
          );
          const allCourses = data?.courses?.courses || [];
          const filtered = allCourses.filter(
            (c) => c.department?.id === parseInt(departmentId)
          );
          setEditCourses(filtered);
        } catch (err2) {
          console.error('Failed to fetch all courses:', err2);
          setEditCourses([]);
        }
      } finally {
        setLoadingEditCourses(false);
      }
    },
    [gql]
  );

  const absenteesStudentList = useMemo(() => {
    if (!absenteesByDate || !Object.keys(absenteesByDate).length) return [];
    const studentSet = new Map();
    Object.values(absenteesByDate).forEach((info) => {
      info.absentees.forEach((a) => {
        if (!studentSet.has(a.studentId)) {
          studentSet.set(a.studentId, {
            studentId: a.studentId,
            studentName: a.studentName,
            rollNumber: a.rollNumber,
          });
        }
      });
    });
    return Array.from(studentSet.values()).sort((a, b) =>
      a.studentName.localeCompare(b.studentName)
    );
  }, [absenteesByDate]);

  const filteredAbsenteesByDate = useMemo(() => {
    if (!absenteesByDate || !Object.keys(absenteesByDate).length) return {};
    if (absenteesStudentFilter === 'all') return absenteesByDate;

    const studentId = parseInt(absenteesStudentFilter);
    const filtered = {};
    Object.entries(absenteesByDate).forEach(([date, info]) => {
      const matchedAbsentees = info.absentees.filter(
        (a) => a.studentId === studentId
      );
      if (matchedAbsentees.length > 0) {
        filtered[date] = { ...info, absentees: matchedAbsentees };
      }
    });
    return filtered;
  }, [absenteesByDate, absenteesStudentFilter]);

  const computeDetailedAttendanceSummary = useCallback(
    async (bid, semester) => {
      const batchClassrooms = getClassroomsForSemester(
        bid,
        semester || 'semester1'
      );
      const activeClassrooms = batchClassrooms.filter(
        (c) => c.status === 'active'
      );
      const classroomSummaries = [];
      const studentMap = {};
      const absenteesByDateMap = {};
      let batchStudents = [];
      try {
        const d = await gql(
          `query($bid:Int!){batchStudents(batchId:$bid){students{id name rollNo status}}}`,
          { bid: parseInt(bid) }
        );
        batchStudents = (d?.batchStudents?.students || []).filter(
          (s) => s.status === 'active'
        );
        batchStudents.forEach((s) => {
          studentMap[s.id] = {
            studentId: s.id,
            studentName: s.name || 'Unknown',
            rollNumber: s.rollNo || '-',
            classrooms: {},
          };
        });
      } catch (err) {
        console.error('Failed to fetch batch students:', err);
      }
      for (const classroom of activeClassrooms) {
        try {
          const d = await gql(
            `query($cid:Int!){classSessions(classroomId:$cid){id date presentCount absentCount attendances{id studentId status remarks}}}`,
            { cid: classroom.id }
          );
          const sessions = d?.classSessions || [];
          const totalSessions = sessions.length;
          let presentCount = 0,
            absentCount = 0;
          batchStudents.forEach((s) => {
            if (studentMap[s.id])
              studentMap[s.id].classrooms[classroom.id] = {
                classroomId: classroom.id,
                classroomName: classroom.name,
                courseName: classroom.course?.name || classroom.name,
                present: 0,
                total: totalSessions,
                percentage: 0,
              };
          });
          sessions.forEach((session) => {
            const isoDate = new Date(session.date).toISOString().split('T')[0];
            if (!absenteesByDateMap[isoDate])
              absenteesByDateMap[isoDate] = {
                displayDate: new Date(session.date).toLocaleDateString(),
                absentees: [],
              };
            (session.attendances || []).forEach((att) => {
              if (att.status === 'present') presentCount++;
              else if (att.status === 'absent') {
                absentCount++;
                const st = studentMap[att.studentId];
                absenteesByDateMap[isoDate].absentees.push({
                  studentId: att.studentId,
                  studentName: st?.studentName || 'Unknown',
                  rollNumber: st?.rollNumber || '-',
                  classroomName: classroom.name,
                  courseName: classroom.course?.name || classroom.name,
                  remarks: att.remarks || '',
                  classroomId: classroom.id,
                  sessionId: session.id,
                  attendanceId: att.id,
                });
              }
              if (
                studentMap[att.studentId]?.classrooms[classroom.id] &&
                att.status === 'present'
              )
                studentMap[att.studentId].classrooms[classroom.id].present++;
            });
          });
          Object.values(studentMap).forEach((s) => {
            const cr = s.classrooms[classroom.id];
            if (cr && cr.total > 0)
              cr.percentage = (cr.present / cr.total) * 100;
          });
          classroomSummaries.push({
            classroomId: classroom.id,
            classroomName: classroom.name,
            courseName: classroom.course?.name || null,
            totalSessions,
            presentCount,
            absentCount,
            attendancePercentage:
              totalSessions > 0
                ? (presentCount / (presentCount + absentCount)) * 100
                : 0,
            lastSessionDate:
              sessions.length > 0
                ? sessions.reduce((latest, s) =>
                    new Date(s.date) > new Date(latest.date) ? s : latest
                  ).date
                : null,
            studentCount: batchStudents.length,
          });
        } catch {
          classroomSummaries.push({
            classroomId: classroom.id,
            classroomName: classroom.name,
            courseName: classroom.course?.name || null,
            totalSessions: 0,
            presentCount: 0,
            absentCount: 0,
            attendancePercentage: 0,
            lastSessionDate: null,
            studentCount: 0,
          });
        }
      }
      const studentSummaries = Object.values(studentMap)
        .filter((s) => Object.keys(s.classrooms).length > 0)
        .map((s) => {
          let tp = 0,
            ts = 0;
          Object.values(s.classrooms).forEach((cr) => {
            tp += cr.present;
            ts += cr.total;
          });
          return {
            ...s,
            totalPresent: tp,
            totalSessions: ts,
            overallPercentage: ts > 0 ? (tp / ts) * 100 : 0,
            subjectDetails: Object.values(s.classrooms),
            activeSubjects: Object.keys(s.classrooms).length,
          };
        })
        .sort((a, b) =>
          (a.studentName || '').localeCompare(b.studentName || '')
        );
      const sorted = {};
      Object.keys(absenteesByDateMap)
        .sort((a, b) => new Date(b) - new Date(a))
        .forEach((d) => {
          sorted[d] = absenteesByDateMap[d];
        });
      return { classroomSummaries, studentSummaries, absenteesByDate: sorted };
    },
    [gql, getClassroomsForSemester]
  );

  const fetchBatchAttendanceSummary = useCallback(
    async (bid, semester) => {
      const key = `${bid}-${semester}`;
      setLoadingAttendance(true);
      try {
        const s = await computeDetailedAttendanceSummary(bid, semester);
        setBatchAttendanceSummaries((p) => ({ ...p, [key]: s }));
        return s;
      } catch {
        return {
          classroomSummaries: [],
          studentSummaries: [],
          absenteesByDate: {},
        };
      } finally {
        setLoadingAttendance(false);
      }
    },
    [computeDetailedAttendanceSummary]
  );

  const getBatchAttendanceOverview = useCallback(
    (bid, semester) => {
      const s = batchAttendanceSummaries[`${bid}-${semester}`];
      if (!s?.classroomSummaries?.length) return null;
      const tp = s.classroomSummaries.reduce(
        (sum, i) => sum + (i.presentCount || 0),
        0
      );
      const ts = s.classroomSummaries.reduce(
        (sum, i) => sum + (i.totalSessions || 0),
        0
      );
      return {
        totalClassrooms: s.classroomSummaries.length,
        totalPresent: tp,
        totalSessions: ts,
        avgPercentage: ts > 0 ? (tp / ts) * 100 : 0,
        summary: s.classroomSummaries,
        studentCount: s.studentSummaries.length,
        absenteesByDate: s.absenteesByDate || {},
      };
    },
    [batchAttendanceSummaries]
  );

  const saveAllRemarks = useCallback(
    async (isoDate) => {
      const info = absenteesByDate[isoDate];
      if (!info?.absentees?.length) return;
      const updates = [];
      info.absentees.forEach((a) => {
        const key = `${a.attendanceId}_${a.sessionId}`;
        const newRemark = editingRemarks[key];
        if (newRemark !== undefined && newRemark !== (a.remarks || ''))
          updates.push({ ...a, newRemark });
      });
      if (updates.length === 0) {
        showMessage('warning', 'No Changes', 'No remarks were modified');
        return;
      }
      setAbsenteesByDate((prev) => ({
        ...prev,
        [isoDate]: {
          ...prev[isoDate],
          absentees: prev[isoDate].absentees.map((a) => {
            const key = `${a.attendanceId}_${a.sessionId}`;
            const newRemark = editingRemarks[key];
            return newRemark !== undefined && newRemark !== (a.remarks || '')
              ? { ...a, remarks: newRemark }
              : a;
          }),
        },
      }));
      setExpandedDate(null);
      setEditingRemarks({});
      setSavingAllRemarks(true);
      try {
        const bySession = {};
        updates.forEach((u) => {
          if (!bySession[u.sessionId]) bySession[u.sessionId] = [];
          bySession[u.sessionId].push(u);
        });
        for (const [sessionId, sessionUpdates] of Object.entries(bySession)) {
          const sessionData = await gql(
            `query($cid:Int!){classSessions(classroomId:$cid){id date attendances{id studentId status remarks}}}`,
            { cid: sessionUpdates[0].classroomId }
          );
          const session = (sessionData?.classSessions || []).find(
            (s) => s.id === parseInt(sessionId)
          );
          if (!session?.attendances) continue;
          const updatedAttendances = session.attendances.map((att) => {
            const update = sessionUpdates.find(
              (u) => u.studentId === att.studentId
            );
            return {
              studentId: parseInt(att.studentId),
              status: att.status,
              remarks: update ? update.newRemark : att.remarks || '',
            };
          });
          await gql(
            `mutation($sid:Int!,$input:SessionUpdateInput!){updateClassSession(sessionId:$sid,input:$input){id}}`,
            {
              sid: parseInt(sessionId),
              input: { date: isoDate, attendances: updatedAttendances },
            }
          );
        }
        showMessage('success', 'Saved', `${updates.length} remark(s) updated`);
        if (attendanceReportBatch) {
          const cacheKey = `${attendanceReportBatch.id}-${attendanceReportBatch.selectedSemester}`;
          setBatchAttendanceSummaries((prev) => {
            const next = { ...prev };
            delete next[cacheKey];
            return next;
          });
          const summary = await fetchBatchAttendanceSummary(
            attendanceReportBatch.id,
            attendanceReportBatch.selectedSemester
          );
          setAttendanceReportData(summary.classroomSummaries);
          setStudentAttendanceData(summary.studentSummaries);
          setAbsenteesByDate(summary.absenteesByDate || {});
        }
      } catch (e) {
        showMessage('error', 'Error', e.message);
      } finally {
        setSavingAllRemarks(false);
      }
    },
    [
      absenteesByDate,
      editingRemarks,
      gql,
      showMessage,
      attendanceReportBatch,
      fetchBatchAttendanceSummary,
      batchAttendanceSummaries,
    ]
  );

  const exportToCSV = useCallback(
    (data, filename) => {
      if (!data?.length) {
        showMessage('error', 'Error', 'No data');
        return;
      }
      const headers = Object.keys(data[0]);
      const csv = [
        headers.join(','),
        ...data.map((r) =>
          headers
            .map((h) => {
              const v = r[h] != null ? String(r[h]) : '';
              return v.includes(',') ? `"${v}"` : v;
            })
            .join(',')
        ),
      ].join('\n');
      const b = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const l = document.createElement('a');
      l.href = URL.createObjectURL(b);
      l.download = `${filename}.csv`;
      l.click();
      URL.revokeObjectURL(l.href);
      showMessage('success', 'Exported', `${filename}.csv downloaded`);
    },
    [showMessage]
  );

  const exportClassroomReportToCSV = useCallback(() => {
    if (!attendanceReportData?.length) return;
    exportToCSV(
      attendanceReportData.map((i) => ({
        Classroom: i.classroomName,
        Course: i.courseName || '-',
        Sessions: i.totalSessions,
        Present: i.presentCount,
        Absent: i.absentCount,
        '%': `${(i.attendancePercentage || 0).toFixed(1)}%`,
        Students: i.studentCount,
        'Last Session': formatDate(i.lastSessionDate),
      })),
      `${attendanceReportBatch?.name || 'Batch'}_${
        SEMESTERS.find((s) => s.key === attendanceReportBatch?.selectedSemester)
          ?.label || 'Sem'
      }_Classroom`
    );
  }, [attendanceReportData, attendanceReportBatch, exportToCSV, formatDate]);

  const exportStudentReportToCSV = useCallback(() => {
    if (!studentAttendanceData?.length || !attendanceReportData?.length) return;
    exportToCSV(
      studentAttendanceData.map((s) => {
        const r = { Student: s.studentName, 'Roll No': s.rollNumber };
        (attendanceReportData || []).forEach((cr) => {
          const sd = s.subjectDetails?.find(
            (x) => x.classroomId === cr.classroomId
          );
          r[`${cr.courseName || cr.classroomName} (P/T)`] = sd
            ? `${sd.present}/${sd.total}`
            : '-';
        });
        r.Present = s.totalPresent;
        r.Total = s.totalSessions;
        r['%'] = `${s.overallPercentage.toFixed(1)}%`;
        return r;
      }),
      `${attendanceReportBatch?.name || 'Batch'}_${
        SEMESTERS.find((s) => s.key === attendanceReportBatch?.selectedSemester)
          ?.label || 'Sem'
      }_Students`
    );
  }, [
    studentAttendanceData,
    attendanceReportData,
    attendanceReportBatch,
    exportToCSV,
  ]);

  const exportAbsenteesToCSV = useCallback(() => {
    const data = [];
    Object.entries(filteredAbsenteesByDate).forEach(([d, info]) => {
      info.absentees.forEach((a) => {
        data.push({
          Date: info.displayDate,
          Student: a.studentName,
          'Roll No': a.rollNumber,
          Subject: a.courseName || a.classroomName,
          Remarks: a.remarks || '',
        });
      });
    });
    if (!data.length) {
      showMessage('error', 'Error', 'No data');
      return;
    }
    exportToCSV(
      data,
      `${attendanceReportBatch?.name || 'Batch'}_${
        SEMESTERS.find((s) => s.key === attendanceReportBatch?.selectedSemester)
          ?.label || 'Sem'
      }_Absentees`
    );
  }, [filteredAbsenteesByDate, attendanceReportBatch, exportToCSV]);

  const printReport = useCallback(() => {
    const w = window.open('', '_blank', 'width=1200,height=800');
    if (!w) return;
    const bn = attendanceReportBatch?.name || 'Batch';
    const sn =
      SEMESTERS.find((s) => s.key === attendanceReportBatch?.selectedSemester)
        ?.label || 'Sem';
    let h = `<html><head><title>${bn} - ${sn}</title><style>body{font-family:Arial;padding:20px;font-size:11px}h1{color:#ea580c}table{width:100%;border-collapse:collapse;margin-top:10px}th{background:#fff7ed;color:#c2410c;padding:6px 8px}td{padding:5px 8px;border-bottom:1px solid #e5e7eb}.g{color:#16a34a}.b{color:#dc2626}@media print{body{padding:0}}</style></head><body><h1>📊 ${bn} - ${sn}</h1>`;
    if (reportViewTab === 'classroom' && attendanceReportData?.length)
      h += `<table><tr><th>Classroom</th><th>Course</th><th>Sess</th><th>P</th><th>A</th><th>%</th></tr>${attendanceReportData
        .map(
          (i) =>
            `<tr><td>${i.classroomName}</td><td>${
              i.courseName || '-'
            }</td><td>${i.totalSessions}</td><td class="g">${
              i.presentCount
            }</td><td class="b">${i.absentCount}</td><td>${(
              i.attendancePercentage || 0
            ).toFixed(1)}%</td></tr>`
        )
        .join('')}</table>`;
    else if (reportViewTab === 'absentees')
      Object.entries(filteredAbsenteesByDate).forEach(([d, info]) => {
        h += `<h3>📅 ${info.displayDate} (${
          info.absentees.length
        })</h3><table><tr><th>Student</th><th>Roll</th><th>Subject</th><th>Remarks</th></tr>${info.absentees
          .map(
            (a) =>
              `<tr><td>${a.studentName}</td><td>${a.rollNumber}</td><td>${
                a.courseName || a.classroomName
              }</td><td>${a.remarks || '-'}</td></tr>`
          )
          .join('')}</table>`;
      });
    h += '</body></html>';
    w.document.write(h);
    w.document.close();
    setTimeout(() => w.print(), 500);
  }, [
    attendanceReportData,
    attendanceReportBatch,
    reportViewTab,
    filteredAbsenteesByDate,
  ]);

  const toggleDate = useCallback(
    (d) => setExpandedDate((p) => (p === d ? null : d)),
    []
  );

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [cr, ba, de, fa] = await Promise.all([
        gql(
          `query{classrooms{classrooms{id name code capacity status semester batchId batch{id name status departments{id name code}}course{id name code}department{id name code}faculty{id name email}}}}`
        ),
        gql(
          `query GetBatches($search:String,$status:String,$limit:Int){batches(search:$search,status:$status,limit:$limit){batches{id name startDate endDate status studentCount activeStudentCount departments{id name code}}}}`,
          {
            limit: 500,
            status: batchStatusFilter !== 'all' ? batchStatusFilter : undefined,
            search: searchTerm || undefined,
          }
        ),
        gql(`query{allDepartments{id name code}}`),
        gql(
          `query{faculties{faculty{id name email designation userDepartment{department{id name code}}}}}`
        ),
      ]);
      setAllClassrooms(cr?.classrooms?.classrooms || []);
      setBatches(ba?.batches?.batches || []);
      setAllDepartments(de?.allDepartments || []);
      setAllFaculties(fa?.faculties?.faculty || []);
    } catch (e) {
      showMessage('error', 'Error', e);
    } finally {
      setLoading(false);
    }
  }, [gql, searchTerm, batchStatusFilter, showMessage]);

  const fetchPreferences = useCallback(async () => {
    try {
      const p =
        (
          await gql(
            `query{allBatchPreferences{id batchId selectedSemester statusFilter}}`
          )
        )?.allBatchPreferences || [];
      const sm = {},
        fm = {};
      p.forEach((x) => {
        if (x.selectedSemester) sm[x.batchId] = x.selectedSemester;
        if (x.statusFilter) fm[x.batchId] = x.statusFilter;
      });
      setSelectedSemester(sm);
      setStatusFilter(fm);
    } catch {}
  }, [gql]);

  const savePreference = useCallback(
    async (bid, sem, filter) => {
      try {
        await gql(
          `mutation SaveBatchPreference($batchId:Int!,$selectedSemester:String,$statusFilter:String){saveBatchPreference(batchId:$batchId,selectedSemester:$selectedSemester,statusFilter:$statusFilter){id}}`,
          { batchId: bid, selectedSemester: sem, statusFilter: filter }
        );
      } catch {}
    },
    [gql]
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        'classroomStatusFilter_v3',
        JSON.stringify(classroomStatusFilter)
      );
    }
  }, [classroomStatusFilter]);
  useEffect(() => {
    if (hasRead) {
      fetchAllData();
      fetchPreferences();
    }
  }, [hasRead, fetchAllData, fetchPreferences]);
  useEffect(() => {
    const h = (e) => {
      if (
        facultyDropdownRef.current &&
        !facultyDropdownRef.current.contains(e.target)
      ) {
        setShowFacultyDropdown(false);
        setFacultySearchQuery('');
      }
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const filteredBatches = useMemo(() => {
    let r = batches;
    if (departmentFilter !== 'all')
      r = r.filter((b) =>
        b.departments?.some((d) => d.id === parseInt(departmentFilter))
      );
    return r;
  }, [batches, departmentFilter]);
  const activeBatches = useMemo(
    () => filteredBatches.filter((b) => b.status === 'active').length,
    [filteredBatches]
  );
  const inactiveBatches = useMemo(
    () => filteredBatches.filter((b) => b.status !== 'active').length,
    [filteredBatches]
  );

  const scrollToBatch = useCallback((bid) => {
    setTimeout(() => {
      const el = batchRefs.current[bid];
      const con = scrollContainerRef.current;
      if (el && con) {
        const cr = con.getBoundingClientRect();
        const er = el.getBoundingClientRect();
        con.scrollTo({
          top: con.scrollTop + er.top - cr.top - cr.height / 2 + er.height / 2,
          behavior: 'smooth',
        });
      }
    }, 150);
  }, []);
  const toggleBatch = useCallback(
    (bid) => {
      setExpandedBatch((p) => {
        const ne = p === bid ? null : bid;
        if (ne) scrollToBatch(bid);
        return ne;
      });
    },
    [scrollToBatch]
  );

  const openAttendanceReport = useCallback(
    async (batch, semester) => {
      setAttendanceReportBatch({ ...batch, selectedSemester: semester });
      setLoadingAttendance(true);
      setShowAttendanceReport(true);
      setReportViewTab('classroom');
      setExpandedDate(null);
      setAbsenteesStudentFilter('all');
      const s = await fetchBatchAttendanceSummary(batch.id, semester);
      setAttendanceReportData(s.classroomSummaries);
      setStudentAttendanceData(s.studentSummaries);
      setAbsenteesByDate(s.absenteesByDate || {});
      setEditingRemarks({});
      setLoadingAttendance(false);
    },
    [fetchBatchAttendanceSummary]
  );

  const handleSelectSemester = useCallback(
    (bid, sem) => {
      setSelectedSemester((p) => {
        const ns = p[bid] === sem ? null : sem;
        savePreference(bid, ns, statusFilter[bid] || 'all');
        return { ...p, [bid]: ns };
      });
    },
    [savePreference, statusFilter]
  );
  const handleStatusFilter = useCallback(
    (bid, f) => {
      setStatusFilter((p) => {
        const nf = p[bid] === f ? 'all' : f;
        savePreference(bid, selectedSemester[bid] || null, nf);
        return { ...p, [bid]: nf };
      });
    },
    [savePreference, selectedSemester]
  );
  const handleClassroomStatusFilter = useCallback((bid, f) => {
    setClassroomStatusFilter((prev) => ({ ...prev, [bid]: f }));
  }, []);

  // Get filtered classrooms - showing all by default, filterable by status
  const getFilteredClassrooms = useCallback(
    (bid, sem) => {
      const c = getClassroomsForSemester(bid, sem);
      const batchFilter = statusFilter[bid] || 'all';
      const classroomFilter = classroomStatusFilter[bid] || 'all';
      let filtered = c;
      if (batchFilter !== 'all')
        filtered = filtered.filter((x) => x.status === batchFilter);
      if (classroomFilter !== 'all')
        filtered = filtered.filter((x) => x.status === classroomFilter);
      return filtered;
    },
    [getClassroomsForSemester, statusFilter, classroomStatusFilter]
  );

  const handleToggleClassroomStatus = useCallback(
    async (cls) => {
      const key = `s-${cls.id}`;
      if (updatingStatus[key]) return;
      const old = cls.status,
        ns =
          old === 'active'
            ? 'inactive'
            : old === 'inactive'
            ? 'archived'
            : 'active';
      setAllClassrooms((p) =>
        p.map((c) => (c.id === cls.id ? { ...c, status: ns } : c))
      );
      setUpdatingStatus((p) => ({ ...p, [key]: true }));
      try {
        await gql(
          `mutation($id:Int!,$status:String){updateClassroom(id:$id,status:$status){id}}`,
          { id: parseInt(cls.id), status: ns }
        );
      } catch (e) {
        setAllClassrooms((p) =>
          p.map((c) => (c.id === cls.id ? { ...c, status: old } : c))
        );
        showMessage('error', 'Error', e);
      } finally {
        setUpdatingStatus((p) => {
          const n = { ...p };
          delete n[key];
          return n;
        });
      }
    },
    [updatingStatus, gql, showMessage]
  );

  const handleDeleteClassroom = useCallback(
    async (cls) => {
      if (!confirm(`Delete "${cls.name}"?`)) return;
      const old = [...allClassrooms];
      setAllClassrooms((p) => p.filter((c) => c.id !== cls.id));
      try {
        await gql(
          `mutation DeleteClassroom($id:Int!){deleteClassroom(id:$id)}`,
          { id: parseInt(cls.id) }
        );
        showMessage('success', 'Deleted');
      } catch (e) {
        setAllClassrooms(old);
        showMessage('error', 'Error', e);
      }
    },
    [gql, showMessage, allClassrooms]
  );

  const handleDeleteAllClassrooms = useCallback(
    async (bid, bname) => {
      const cls = getClassroomsForBatch(bid);
      if (!confirm(`Delete ALL ${cls.length} classrooms in "${bname}"?`))
        return;
      const old = [...allClassrooms];
      setAllClassrooms((p) => p.filter((c) => c.batchId !== bid));
      try {
        await Promise.all(
          cls.map((c) =>
            gql(`mutation DeleteClassroom($id:Int!){deleteClassroom(id:$id)}`, {
              id: parseInt(c.id),
            })
          )
        );
        showMessage(
          'success',
          'Deleted',
          `All ${cls.length} classrooms deleted`
        );
      } catch (e) {
        setAllClassrooms(old);
        showMessage('error', 'Error', e);
      }
    },
    [gql, showMessage, allClassrooms, getClassroomsForBatch]
  );

  const openEditModal = useCallback(
    (cls) => {
      setEditingClassroom(cls);
      setEditForm({
        name: cls.name || '',
        code: cls.code || '',
        capacity: cls.capacity || '',
        status: cls.status || 'active',
        semester: cls.semester || 'semester1',
        departmentId: cls.department?.id || '',
        courseId: cls.course?.id || '',
        facultyId: cls.faculty?.id || '',
      });
      setEditFormErrors({});
      setFacultySearchQuery(cls.faculty?.name || '');
      setShowFacultyDropdown(false);
      setShowEditModal(true);
      if (cls.department?.id) {
        fetchEditCourses(cls.department.id);
      } else {
        setEditCourses([]);
      }
    },
    [fetchEditCourses]
  );

  const saveEdit = useCallback(async () => {
    if (!validateEditForm()) return;
    setSavingEdit(true);
    try {
      const result = await gql(
        `mutation($id:Int!,$name:String,$code:String,$capacity:Int,$status:String,$deptId:Int,$semester:String,$courseId:Int,$facultyId:Int){updateClassroom(id:$id,name:$name,code:$code,capacity:$capacity,status:$status,departmentId:$deptId,semester:$semester,courseId:$courseId,facultyId:$facultyId){id name code capacity status semester department{id name code}course{id name code}faculty{id name email}}}`,
        {
          id: parseInt(editingClassroom.id),
          name: editForm.name.trim(),
          code: editForm.code.trim(),
          capacity: editForm.capacity ? parseInt(editForm.capacity) : null,
          status: editForm.status,
          deptId: editForm.departmentId
            ? parseInt(editForm.departmentId)
            : null,
          semester: editForm.semester,
          courseId: editForm.courseId ? parseInt(editForm.courseId) : null,
          facultyId: editForm.facultyId ? parseInt(editForm.facultyId) : null,
        }
      );
      const updatedClassroom = result?.updateClassroom;
      if (updatedClassroom) {
        setAllClassrooms((prev) =>
          prev.map((c) =>
            c.id === editingClassroom.id ? { ...c, ...updatedClassroom } : c
          )
        );
      }
      showMessage('success', 'Updated', 'Classroom updated successfully');
      setShowEditModal(false);
    } catch (e) {
      showMessage('error', 'Error', e.message);
    } finally {
      setSavingEdit(false);
    }
  }, [gql, showMessage, editingClassroom, editForm, validateEditForm]);

  const handleEditFieldChange = useCallback(
    (field, value) => {
      setEditForm((prev) => ({ ...prev, [field]: value }));
      setEditFormErrors((prev) => ({ ...prev, [field]: undefined }));
      if (field === 'departmentId') {
        setEditForm((prev) => ({ ...prev, courseId: '' }));
        if (value) {
          fetchEditCourses(value);
        } else {
          setEditCourses([]);
        }
      }
    },
    [fetchEditCourses]
  );

  const openCreateModal = useCallback(
    (bid, bname, sem, depts, mode = 'semester') => {
      setCreateConfig({
        batchId: bid,
        batchName: bname,
        semester: sem,
        departments: depts || [],
        selectedDepartmentId: depts?.[0]?.id || null,
      });
      setCreateMode(mode);
      setShowCreateModal(true);
    },
    []
  );

  const handleCreateClassrooms = useCallback(async () => {
    if (!selectedCourses.length) {
      showMessage('error', 'Error', 'Select a course');
      return;
    }
    setCreatingClassrooms(true);
    try {
      const { batchId, selectedDepartmentId } = createConfig;
      const sems =
        createMode === 'all' ? ALL_SEMESTER_KEYS : [createConfig.semester];
      let created = 0;
      for (const sem of sems) {
        await Promise.all(
          departmentCourses
            .filter((c) => selectedCourses.includes(c.id) && c.semester === sem)
            .map((course) =>
              gql(
                `mutation CreateClassroom($batchId:Int!,$name:String!,$code:String,$capacity:Int,$departmentId:Int,$semester:String,$courseId:Int){createClassroom(batchId:$batchId,name:$name,code:$code,capacity:$capacity,departmentId:$departmentId,semester:$semester,courseId:$courseId){id}}`,
                {
                  batchId: parseInt(batchId),
                  name: course.name,
                  code: `${createConfig.batchName
                    ?.replace(/\s+/g, '')
                    .toUpperCase()}-${sem.replace('semester', 'S')}-${
                    course.code
                  }`,
                  capacity: 60,
                  departmentId: selectedDepartmentId
                    ? parseInt(selectedDepartmentId)
                    : null,
                  semester: sem,
                  courseId: parseInt(course.id),
                }
              )
                .then(() => created++)
                .catch((err) => console.error(`Failed: ${course.name}`, err))
            )
        );
      }
      showMessage('success', 'Created', `${created} classroom(s) created`);
      setShowCreateModal(false);
      fetchAllData();
    } catch (e) {
      showMessage('error', 'Error', e);
    } finally {
      setCreatingClassrooms(false);
    }
  }, [
    selectedCourses,
    createConfig,
    createMode,
    departmentCourses,
    gql,
    showMessage,
    fetchAllData,
  ]);

  const handleQuickAction = useCallback(
    (cls, action) => {
      const base = `/dashboard/classroom/${cls.id}`;
      if (action === 'attendance') router.push(base);
      else window.open(`${base}/${action}`, '_blank');
    },
    [router]
  );

  if (permissionsLoading)
    return (
      <div className="h-screen flex items-center justify-center bg-orange-50">
        <Icons.Loader2 size={32} className="animate-spin text-orange-500" />
      </div>
    );
  if (!hasRead)
    return (
      <div className="h-screen flex items-center justify-center bg-orange-50">
        <div className="rounded-xl p-8 text-center max-w-md bg-red-50">
          <Icons.Lock size={32} className="mx-auto mb-4 text-red-600" />
          <h2 className="text-2xl font-bold text-red-800">Access Denied</h2>
        </div>
      </div>
    );

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-orange-50">
      {message && (
        <div
          className={`fixed top-4 right-4 z-[100] px-4 py-3 rounded-xl shadow-2xl border-l-4 animate-slide-in max-w-sm ${
            message.type === 'success'
              ? 'bg-green-50 border-green-500'
              : message.type === 'warning'
              ? 'bg-yellow-50 border-yellow-500'
              : 'bg-red-50 border-red-500'
          }`}
        >
          <div className="flex items-center gap-3">
            {message.type === 'success' ? (
              <Icons.CheckCircle size={20} className="text-green-500" />
            ) : message.type === 'warning' ? (
              <Icons.AlertTriangle size={20} className="text-yellow-500" />
            ) : (
              <Icons.AlertCircle size={20} className="text-red-500" />
            )}
            <div className="flex-1">
              <span className="font-semibold text-sm block text-gray-800">
                {message.title}
              </span>
              <p className="text-xs text-gray-600">{message.text}</p>
            </div>
            <button onClick={() => setMessage(null)}>
              <Icons.X size={18} className="text-gray-400" />
            </button>
          </div>
        </div>
      )}
      {/* HEADER */}
      <div className="flex-shrink-0 z-30 shadow-sm bg-white border-b border-orange-100">
        <div className="h-1 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 bg-[length:200%_100%] animate-gradient-shift" />
        <div className="px-4 lg:px-6 py-3">
          <div className="flex items-center gap-2 text-xs mb-1 text-gray-500">
            <span>🏠</span>
            <span>/</span>
            <span className="text-orange-600">Classroom Management</span>
          </div>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-orange-600">
                Classroom Management
              </h1>
              <p className="text-xs mt-0.5 text-gray-500">
                Total: {totalActiveClassrooms} active /{' '}
                {totalInactiveClassrooms} inactive / {totalClassrooms} total
                classrooms
              </p>
            </div>
            <div className="flex gap-2">
              <div className="flex bg-gray-100 rounded-lg p-1">
                <button
                  onClick={() => setViewMode('card')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                    viewMode === 'card'
                      ? 'bg-white text-gray-800 shadow-sm'
                      : 'text-gray-500'
                  }`}
                >
                  <Icons.LayoutGrid size={14} className="inline mr-1" />
                  Cards
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                    viewMode === 'list'
                      ? 'bg-white text-gray-800 shadow-sm'
                      : 'text-gray-500'
                  }`}
                >
                  <Icons.List size={14} className="inline mr-1" />
                  List
                </button>
              </div>
              <button
                onClick={fetchAllData}
                className="px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 bg-orange-50 text-orange-600 border-orange-200"
              >
                <Icons.RefreshCw size={14} />
                Refresh
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-[180px]">
              <Icons.Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={14}
              />
              <input
                type="text"
                placeholder="Search batches..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-xs border border-orange-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-orange-200 rounded-xl"
            >
              <option value="all">All Departments</option>
              {allDepartments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1 rounded-lg p-1 bg-gray-100">
              {[
                {
                  key: 'all',
                  icon: Icons.Layers,
                  color: '#f97316',
                  label: 'All',
                },
                {
                  key: 'active',
                  icon: Icons.CheckCircle,
                  color: '#22c55e',
                  label: 'Active',
                },
                {
                  key: 'inactive',
                  icon: Icons.Archive,
                  color: '#ef4444',
                  label: 'Inactive',
                },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setBatchStatusFilter(t.key)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                    batchStatusFilter === t.key
                      ? 'text-white shadow-sm'
                      : 'hover:text-gray-800'
                  }`}
                  style={
                    batchStatusFilter === t.key
                      ? { backgroundColor: t.color }
                      : { color: '#57534e' }
                  }
                >
                  <t.icon size={12} className="inline mr-1" />
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* STATS */}
      <div className="flex-shrink-0 px-4 lg:px-6 py-3">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              icon: Icons.Layers,
              color: colors.accent.orange,
              label: 'Active Batches',
              value: activeBatches,
            },
            {
              icon: Icons.Archive,
              color: colors.accent.red,
              label: 'Inactive Batches',
              value: inactiveBatches,
            },
            {
              icon: Icons.BookOpen,
              color: colors.accent.blue,
              label: 'Active Classrooms',
              value: totalActiveClassrooms,
            },
            {
              icon: Icons.BookOpen,
              color: colors.accent.green,
              label: 'Total Classrooms',
              value: totalClassrooms,
            },
          ].map((s, i) => (
            <div
              key={i}
              className="bg-white rounded-xl p-4 shadow-sm border border-orange-100"
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: s.color.light }}
                >
                  <s.icon size={20} style={{ color: s.color.main }} />
                </div>
                <div>
                  <p className="text-xs text-gray-500">{s.label}</p>
                  <p className="text-lg font-bold text-gray-900">{s.value}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* BATCHES LIST */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto custom-scrollbar"
      >
        <div className="p-4 lg:p-6">
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="animate-pulse bg-white rounded-xl p-5 border border-orange-100"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-orange-100" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 rounded w-1/3 bg-gray-100" />
                      <div className="h-3 rounded w-1/2 bg-gray-100" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredBatches.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm border border-orange-100 p-12 text-center">
              <Icons.BookOpen
                size={48}
                className="mx-auto mb-4 text-orange-300"
              />
              <p className="text-lg font-medium text-gray-600">
                No batches found
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredBatches.map((batch) => {
                const isExpanded = expandedBatch === batch.id;
                const st = getStatusStyle(batch.status);
                const curSem = selectedSemester[batch.id] || 'semester1';
                const currentClassroomFilter =
                  classroomStatusFilter[batch.id] || 'all';
                const filteredClassrooms = getFilteredClassrooms(
                  batch.id,
                  curSem
                );
                const fullyCreated = isBatchFullyCreated(batch.id);
                const bActive = getBatchActiveCount(batch.id);
                const bTotal = getBatchTotalCount(batch.id);
                const bInactive = getBatchInactiveCount(batch.id);
                const attendanceOverview = getBatchAttendanceOverview(
                  batch.id,
                  curSem
                );
                return (
                  <div
                    key={batch.id}
                    ref={(el) => (batchRefs.current[batch.id] = el)}
                    className="bg-white rounded-xl shadow-sm overflow-hidden border border-orange-100"
                  >
                    <div
                      onClick={() => toggleBatch(batch.id)}
                      className="w-full px-5 py-4 flex items-center justify-between hover:bg-orange-50/50 transition-colors text-left cursor-pointer"
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ')
                          toggleBatch(batch.id);
                      }}
                    >
                      <div className="flex items-center gap-4">
                        <Icons.ChevronRight
                          size={18}
                          className="transition-transform duration-200 text-gray-400"
                          style={{
                            transform: isExpanded
                              ? 'rotate(90deg)'
                              : 'rotate(0deg)',
                          }}
                        />
                        <div>
                          <h3 className="font-semibold flex items-center gap-2 text-gray-900">
                            {batch.name}
                            {fullyCreated && (
                              <span className="px-2 py-0.5 text-[10px] bg-green-100 text-green-700 rounded-full font-medium">
                                Complete
                              </span>
                            )}
                          </h3>
                          <p className="text-xs mt-0.5 text-gray-500">
                            {batch.departments?.map((d) => d.name).join(', ') ||
                              'No Department'}{' '}
                            • {formatDate(batch.startDate)} -{' '}
                            {formatDate(batch.endDate)}
                          </p>
                          {attendanceOverview && (
                            <div className="mt-2 flex items-center gap-2">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openAttendanceReport(batch, curSem);
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors"
                              >
                                <Icons.BarChart3 size={12} />
                                {
                                  SEMESTERS.find((s) => s.key === curSem)?.short
                                }{' '}
                                Attendance:{' '}
                                {attendanceOverview.avgPercentage.toFixed(1)}%
                                <span className="text-[10px] text-blue-500">
                                  ({attendanceOverview.totalClassrooms} active,{' '}
                                  {attendanceOverview.studentCount} students)
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      <div
                        className="flex items-center gap-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-600">
                          {bActive} Active
                        </span>
                        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-red-50 text-red-600">
                          {bInactive} Inactive
                        </span>
                        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gray-200 text-gray-600">
                          {bTotal} Total
                        </span>
                        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-green-50 text-green-600">
                          {batch.studentCount || 0} Students
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                            batch.status === 'active'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {st.label}
                        </span>
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="border-t border-orange-100">
                        <div className="px-4 py-3 border-b border-orange-100 bg-gray-50">
                          <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-medium mr-1 text-gray-600">
                                Semester:
                              </span>
                              {SEMESTERS.map((sem) => {
                                const counts = getSemesterCounts(
                                  batch.id,
                                  sem.key
                                );
                                const isActive = curSem === sem.key;
                                const hasC = counts.total > 0;
                                return (
                                  <button
                                    key={sem.key}
                                    onClick={() =>
                                      handleSelectSemester(batch.id, sem.key)
                                    }
                                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200 flex items-center gap-2 ${
                                      isActive
                                        ? 'text-white shadow-md scale-105'
                                        : hasC
                                        ? 'hover:bg-orange-50 cursor-pointer'
                                        : 'opacity-40 cursor-not-allowed'
                                    }`}
                                    style={
                                      isActive
                                        ? {
                                            background:
                                              'linear-gradient(135deg, #f97316, #ef4444)',
                                          }
                                        : {
                                            color: '#57534e',
                                            backgroundColor: 'white',
                                            border: '1px solid #e7e5e4',
                                          }
                                    }
                                    disabled={!hasC}
                                  >
                                    <span className="font-semibold">
                                      {sem.short}
                                    </span>
                                    {hasC && (
                                      <span
                                        className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                                          isActive
                                            ? 'bg-white/20'
                                            : 'bg-gray-100'
                                        }`}
                                      >
                                        <span className="text-green-600">
                                          {counts.active}a
                                        </span>{' '}
                                        /{' '}
                                        <span className="text-red-600">
                                          {counts.inactive}i
                                        </span>{' '}
                                        /{' '}
                                        <span className="text-gray-600">
                                          {counts.total}t
                                        </span>
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                            <div className="flex gap-2">
                              {hasCreate && !fullyCreated && (
                                <>
                                  <button
                                    onClick={() =>
                                      openCreateModal(
                                        batch.id,
                                        batch.name,
                                        curSem,
                                        batch.departments,
                                        'semester'
                                      )
                                    }
                                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-white flex items-center gap-1 bg-gradient-to-r from-orange-500 to-red-500"
                                  >
                                    <Icons.Plus size={12} /> Create{' '}
                                    {
                                      SEMESTERS.find((s) => s.key === curSem)
                                        ?.short
                                    }
                                  </button>
                                  <button
                                    onClick={() =>
                                      openCreateModal(
                                        batch.id,
                                        batch.name,
                                        '',
                                        batch.departments,
                                        'all'
                                      )
                                    }
                                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-white flex items-center gap-1 bg-gradient-to-r from-green-500 to-green-600"
                                  >
                                    <Icons.Layers size={12} /> Create All
                                  </button>
                                </>
                              )}
                              {hasDelete && fullyCreated && bTotal > 0 && (
                                <button
                                  onClick={() =>
                                    handleDeleteAllClassrooms(
                                      batch.id,
                                      batch.name
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-white flex items-center gap-1 bg-gradient-to-r from-red-500 to-red-600"
                                >
                                  <Icons.Trash2 size={12} /> Delete All
                                </button>
                              )}
                              <button
                                onClick={() =>
                                  openAttendanceReport(batch, curSem)
                                }
                                className="px-3 py-1.5 rounded-lg text-xs font-medium text-white flex items-center gap-1 bg-gradient-to-r from-blue-500 to-blue-600"
                              >
                                <Icons.BarChart3 size={12} />{' '}
                                {SEMESTERS.find((s) => s.key === curSem)?.short}{' '}
                                Report
                              </button>
                            </div>
                          </div>
                          {/* Classroom Status Filter within Batch */}
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-xs font-medium text-gray-600">
                              Show:
                            </span>
                            <div className="flex items-center gap-1 rounded-lg p-1 bg-white border border-gray-200">
                              {[
                                {
                                  key: 'all',
                                  icon: Icons.Layers,
                                  color: '#f97316',
                                  label: 'All',
                                },
                                {
                                  key: 'active',
                                  icon: Icons.CheckCircle,
                                  color: '#22c55e',
                                  label: 'Active',
                                },
                                {
                                  key: 'inactive',
                                  icon: Icons.Archive,
                                  color: '#ef4444',
                                  label: 'Inactive',
                                },
                              ].map((t) => (
                                <button
                                  key={t.key}
                                  onClick={() =>
                                    handleClassroomStatusFilter(batch.id, t.key)
                                  }
                                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all ${
                                    currentClassroomFilter === t.key
                                      ? 'text-white shadow-sm'
                                      : 'hover:bg-gray-50 text-gray-600'
                                  }`}
                                  style={
                                    currentClassroomFilter === t.key
                                      ? { backgroundColor: t.color }
                                      : {}
                                  }
                                >
                                  <t.icon size={11} className="inline mr-1" />
                                  {t.label} (
                                  {t.key === 'all'
                                    ? bTotal
                                    : t.key === 'active'
                                    ? bActive
                                    : bInactive}
                                  )
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="transition-all duration-300">
                          {filteredClassrooms.length === 0 ? (
                            <div className="text-center py-8">
                              <Icons.BookOpen
                                size={32}
                                className="mx-auto mb-2 text-gray-300"
                              />
                              <p className="text-sm text-gray-500">
                                {currentClassroomFilter === 'active'
                                  ? 'No active classrooms'
                                  : currentClassroomFilter === 'inactive'
                                  ? 'No inactive classrooms'
                                  : 'No classrooms'}
                              </p>
                            </div>
                          ) : viewMode === 'card' ? (
                            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                              {filteredClassrooms.map((c) => {
                                const stl = getStatusStyle(c.status);
                                return (
                                  <div
                                    key={c.id}
                                    className="bg-white rounded-xl border border-orange-100 shadow-sm hover:shadow-md transition-all p-4 flex flex-col"
                                  >
                                    <div className="flex items-center justify-between mb-3">
                                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center">
                                        <Icons.BookOpen
                                          size={18}
                                          className="text-white"
                                        />
                                      </div>
                                      <div className="flex items-center gap-1">
                                        {hasUpdate && (
                                          <button
                                            onClick={() => openEditModal(c)}
                                            className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600"
                                            title="Edit Classroom"
                                          >
                                            <Icons.Edit2 size={14} />
                                          </button>
                                        )}
                                        <button
                                          onClick={() =>
                                            handleToggleClassroomStatus(c)
                                          }
                                          className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                                          style={{
                                            backgroundColor: stl.bg,
                                            color: stl.color,
                                          }}
                                        >
                                          {stl.label}
                                        </button>
                                      </div>
                                    </div>
                                    <h4 className="font-semibold text-sm mb-1 text-gray-900">
                                      {c.name}
                                    </h4>
                                    <p className="text-xs mb-1 text-orange-600">
                                      {c.course?.name || 'No Course'}
                                    </p>
                                    {c.faculty && (
                                      <p className="text-xs mb-1 text-gray-500">
                                        👨‍🏫 {c.faculty.name}
                                      </p>
                                    )}
                                    <p className="text-[10px] text-gray-400 mb-1">
                                      {SEMESTERS.find(
                                        (s) => s.key === c.semester
                                      )?.label || c.semester}
                                    </p>
                                    <div className="flex items-center gap-2 text-xs mb-3 text-gray-500">
                                      <span className="px-1.5 py-0.5 rounded bg-gray-100">
                                        {c.code || 'No Code'}
                                      </span>
                                      <span>Cap: {c.capacity || '-'}</span>
                                    </div>
                                    <div className="mt-auto pt-3 border-t border-orange-100">
                                      <p className="text-[10px] font-medium mb-2 text-gray-500">
                                        Quick Actions:
                                      </p>
                                      <div className="grid grid-cols-5 gap-1">
                                        {[
                                          {
                                            icon: Icons.CheckSquare,
                                            label: 'Att',
                                            action: 'attendance',
                                            color: '#22c55e',
                                          },
                                          {
                                            icon: Icons.CalendarDays,
                                            label: 'Cal',
                                            action: 'calendar',
                                            color: '#f59e0b',
                                          },
                                          {
                                            icon: Icons.Clock,
                                            label: 'Rou',
                                            action: 'routine',
                                            color: '#3b82f6',
                                          },
                                          {
                                            icon: Icons.FileText,
                                            label: 'Exam',
                                            action: 'exam',
                                            color: '#8b5cf6',
                                          },
                                          {
                                            icon: Icons.ClipboardList,
                                            label: 'Asgn',
                                            action: 'assignment',
                                            color: '#ef4444',
                                          },
                                        ].map((a) => (
                                          <button
                                            key={a.action}
                                            onClick={() =>
                                              handleQuickAction(c, a.action)
                                            }
                                            className="flex flex-col items-center gap-0.5 py-1.5 rounded-lg hover:bg-gray-50"
                                          >
                                            <a.icon
                                              size={14}
                                              style={{ color: a.color }}
                                            />
                                            <span className="text-[9px] font-medium text-gray-600">
                                              {a.label}
                                            </span>
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                    {hasDelete && (
                                      <button
                                        onClick={() => handleDeleteClassroom(c)}
                                        className="w-full mt-2 py-1.5 rounded-lg text-xs text-red-600 hover:bg-red-50"
                                      >
                                        <Icons.Trash2
                                          size={12}
                                          className="inline mr-1"
                                        />{' '}
                                        Delete
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="overflow-x-auto">
                              <table className="w-full">
                                <thead className="bg-orange-50">
                                  <tr>
                                    {[
                                      'Classroom',
                                      'Course',
                                      'Faculty',
                                      'Semester',
                                      'Code',
                                      'Status',
                                      'Actions',
                                    ].map((h) => (
                                      <th
                                        key={h}
                                        className="py-3 px-4 text-xs font-semibold text-orange-700"
                                        style={{
                                          textAlign:
                                            h === 'Classroom'
                                              ? 'left'
                                              : 'center',
                                        }}
                                      >
                                        {h}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-orange-100">
                                  {filteredClassrooms.map((c) => {
                                    const stl = getStatusStyle(c.status);
                                    const isUp = updatingStatus[`s-${c.id}`];
                                    return (
                                      <tr
                                        key={c.id}
                                        className="hover:bg-orange-50/30"
                                      >
                                        <td className="py-3 px-4">
                                          <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center">
                                              <Icons.BookOpen
                                                size={14}
                                                className="text-white"
                                              />
                                            </div>
                                            <p className="text-sm font-medium text-gray-900">
                                              {c.name}
                                            </p>
                                          </div>
                                        </td>
                                        <td className="py-3 px-4 text-center text-sm font-medium text-orange-600">
                                          {c.course?.name || '-'}
                                        </td>
                                        <td className="py-3 px-4 text-center text-sm text-gray-600">
                                          {c.faculty?.name || '-'}
                                        </td>
                                        <td className="py-3 px-4 text-center text-sm text-gray-600">
                                          {SEMESTERS.find(
                                            (s) => s.key === c.semester
                                          )?.short || c.semester}
                                        </td>
                                        <td className="py-3 px-4 text-center text-sm text-gray-600">
                                          {c.code || '-'}
                                        </td>
                                        <td className="py-3 px-4 text-center">
                                          <button
                                            onClick={() =>
                                              handleToggleClassroomStatus(c)
                                            }
                                            disabled={isUp}
                                            className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
                                              isUp ? 'opacity-50' : ''
                                            }`}
                                            style={{
                                              backgroundColor: stl.bg,
                                              color: stl.color,
                                            }}
                                          >
                                            {isUp ? (
                                              <Icons.Loader2
                                                size={10}
                                                className="animate-spin mr-1"
                                              />
                                            ) : null}
                                            {stl.label}
                                          </button>
                                        </td>
                                        <td className="py-3 px-4 text-center">
                                          <div className="flex items-center justify-center gap-1">
                                            {hasUpdate && (
                                              <button
                                                onClick={() => openEditModal(c)}
                                                className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600"
                                                title="Edit Classroom"
                                              >
                                                <Icons.Edit2 size={14} />
                                              </button>
                                            )}
                                            {hasDelete && (
                                              <button
                                                onClick={() =>
                                                  handleDeleteClassroom(c)
                                                }
                                                className="p-1.5 rounded-lg hover:bg-red-50 text-red-600"
                                                title="Delete Classroom"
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
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* EDIT CLASSROOM MODAL */}
      {showEditModal && editingClassroom && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowEditModal(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col border border-orange-100">
            <div className="flex-shrink-0 flex justify-between items-center px-6 py-4 border-b border-orange-100">
              <div>
                <h3 className="text-lg font-bold text-orange-600">
                  Edit Classroom
                </h3>
                <p className="text-xs text-gray-500">{editingClassroom.name}</p>
              </div>
              <button
                onClick={() => setShowEditModal(false)}
                className="p-1 rounded-lg hover:bg-gray-100"
              >
                <Icons.X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={editForm.name}
                    onChange={(e) =>
                      handleEditFieldChange('name', e.target.value)
                    }
                    className={`w-full px-3 py-2 text-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-200 ${
                      editFormErrors.name ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="Classroom name"
                  />
                  {editFormErrors.name && (
                    <p className="text-xs text-red-500 mt-1">
                      {editFormErrors.name}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Code *
                  </label>
                  <input
                    type="text"
                    value={editForm.code}
                    onChange={(e) =>
                      handleEditFieldChange('code', e.target.value)
                    }
                    className={`w-full px-3 py-2 text-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-200 ${
                      editFormErrors.code ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="Classroom code"
                  />
                  {editFormErrors.code && (
                    <p className="text-xs text-red-500 mt-1">
                      {editFormErrors.code}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Capacity
                  </label>
                  <input
                    type="number"
                    value={editForm.capacity}
                    onChange={(e) =>
                      handleEditFieldChange('capacity', e.target.value)
                    }
                    className={`w-full px-3 py-2 text-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-200 ${
                      editFormErrors.capacity
                        ? 'border-red-300'
                        : 'border-gray-300'
                    }`}
                    placeholder="Student capacity"
                    min="1"
                  />
                  {editFormErrors.capacity && (
                    <p className="text-xs text-red-500 mt-1">
                      {editFormErrors.capacity}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Department
                  </label>
                  <select
                    value={editForm.departmentId}
                    onChange={(e) =>
                      handleEditFieldChange('departmentId', e.target.value)
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-200"
                  >
                    <option value="">Select Department</option>
                    {allDepartments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name} ({dept.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Course
                  </label>
                  {loadingEditCourses ? (
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                      <Icons.Loader2 size={14} className="animate-spin" />{' '}
                      Loading courses...
                    </div>
                  ) : (
                    <select
                      value={editForm.courseId}
                      onChange={(e) =>
                        handleEditFieldChange('courseId', e.target.value)
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-200"
                    >
                      <option value="">Select Course</option>
                      {editCourses.map((course) => (
                        <option key={course.id} value={course.id}>
                          {course.name} ({course.code}) -{' '}
                          {
                            SEMESTERS.find((s) => s.key === course.semester)
                              ?.short
                          }
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Semester
                  </label>
                  <select
                    value={editForm.semester}
                    onChange={(e) =>
                      handleEditFieldChange('semester', e.target.value)
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-200"
                  >
                    {SEMESTERS.map((sem) => (
                      <option key={sem.key} value={sem.key}>
                        {sem.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      handleEditFieldChange('status', e.target.value)
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-200"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Faculty
                  </label>
                  <div className="relative" ref={facultyDropdownRef}>
                    <div className="relative">
                      <Icons.Search
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                        size={14}
                      />
                      <input
                        type="text"
                        value={facultySearchQuery}
                        onChange={(e) => {
                          setFacultySearchQuery(e.target.value);
                          setShowFacultyDropdown(true);
                          if (!e.target.value.trim()) {
                            handleEditFieldChange('facultyId', '');
                          }
                        }}
                        onFocus={() => setShowFacultyDropdown(true)}
                        className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-200"
                        placeholder="Search faculty..."
                      />
                    </div>
                    {showFacultyDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                        <button
                          onClick={() => {
                            handleEditFieldChange('facultyId', '');
                            setFacultySearchQuery('');
                            setShowFacultyDropdown(false);
                          }}
                          className="w-full px-4 py-2 text-sm text-left text-gray-500 hover:bg-gray-50"
                        >
                          No Faculty
                        </button>
                        {filteredFaculties.map((faculty) => (
                          <button
                            key={faculty.id}
                            onClick={() => {
                              handleEditFieldChange('facultyId', faculty.id);
                              setFacultySearchQuery(faculty.name);
                              setShowFacultyDropdown(false);
                            }}
                            className="w-full px-4 py-2 text-sm text-left hover:bg-orange-50 flex items-center justify-between"
                          >
                            <div>
                              <span className="font-medium text-gray-900">
                                {faculty.name}
                              </span>
                              {faculty.designation && (
                                <span className="text-xs text-gray-500 ml-2">
                                  ({faculty.designation})
                                </span>
                              )}
                            </div>
                            {editForm.facultyId === faculty.id && (
                              <Icons.Check
                                size={16}
                                className="text-green-500"
                              />
                            )}
                          </button>
                        ))}
                        {filteredFaculties.length === 0 && (
                          <div className="px-4 py-2 text-sm text-gray-500 text-center">
                            No faculty found
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  {editForm.facultyId && (
                    <p className="text-xs text-green-600 mt-1">
                      ✓ Faculty assigned
                    </p>
                  )}
                </div>
              </div>
            </div>
            <div className="flex-shrink-0 flex gap-3 px-6 py-4 border-t border-orange-100 bg-gray-50">
              <button
                onClick={() => setShowEditModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-xl text-sm hover:bg-white"
              >
                Cancel
              </button>
              <button
                onClick={saveEdit}
                disabled={savingEdit}
                className="flex-1 px-4 py-2 bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-xl text-sm font-medium hover:shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {savingEdit ? (
                  <>
                    <Icons.Loader2 size={14} className="animate-spin" />{' '}
                    Saving...
                  </>
                ) : (
                  'Save Changes'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ATTENDANCE REPORT MODAL */}
      {showAttendanceReport && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowAttendanceReport(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] flex flex-col border border-orange-100">
            <div className="flex-shrink-0 flex justify-between items-center px-6 py-4 border-b border-orange-100">
              <div>
                <h3 className="text-lg font-bold text-orange-600">
                  Attendance Summary Report
                </h3>
                <p className="text-xs text-gray-500">
                  {attendanceReportBatch?.name} -{' '}
                  {SEMESTERS.find(
                    (s) => s.key === attendanceReportBatch?.selectedSemester
                  )?.label || 'Semester 1'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex bg-gray-100 rounded-lg p-1 mr-2">
                  {['classroom', 'student', 'absentees'].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setReportViewTab(tab)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize ${
                        reportViewTab === tab
                          ? 'bg-white text-gray-800 shadow-sm'
                          : 'text-gray-500'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                <button
                  onClick={printReport}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 flex items-center gap-1"
                >
                  <Icons.Printer size={12} /> Print
                </button>
                <button
                  onClick={
                    reportViewTab === 'classroom'
                      ? exportClassroomReportToCSV
                      : reportViewTab === 'student'
                      ? exportStudentReportToCSV
                      : exportAbsenteesToCSV
                  }
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-green-50 text-green-700 hover:bg-green-100 border border-green-200 flex items-center gap-1"
                >
                  <Icons.Download size={12} /> Excel
                </button>
                <button
                  onClick={() => setShowAttendanceReport(false)}
                  className="p-1 rounded-lg hover:bg-gray-100"
                >
                  <Icons.X size={20} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {loadingAttendance ? (
                <div className="flex justify-center py-12">
                  <Icons.Loader2
                    size={32}
                    className="animate-spin text-orange-500"
                  />
                </div>
              ) : reportViewTab === 'classroom' ? (
                attendanceReportData?.length ? (
                  <div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                      {[
                        {
                          label: 'Active Classrooms',
                          value: attendanceReportData.length,
                          color: colors.accent.blue,
                          icon: Icons.BookOpen,
                        },
                        {
                          label: 'Total Sessions',
                          value: attendanceReportData.reduce(
                            (s, i) => s + i.totalSessions,
                            0
                          ),
                          color: colors.accent.orange,
                          icon: Icons.Calendar,
                        },
                        {
                          label: 'Total Present',
                          value: attendanceReportData.reduce(
                            (s, i) => s + i.presentCount,
                            0
                          ),
                          color: colors.accent.green,
                          icon: Icons.CheckCircle,
                        },
                        {
                          label: 'Avg Attendance',
                          value: `${(
                            attendanceReportData.reduce(
                              (s, i) => s + (i.attendancePercentage || 0),
                              0
                            ) / attendanceReportData.length
                          ).toFixed(1)}%`,
                          color: { light: '#fef3c7', main: '#f59e0b' },
                          icon: Icons.TrendingUp,
                        },
                      ].map((stat, i) => (
                        <div
                          key={i}
                          className="bg-white rounded-xl p-4 shadow-sm border border-orange-100"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="w-10 h-10 rounded-lg flex items-center justify-center"
                              style={{ backgroundColor: stat.color.light }}
                            >
                              <stat.icon
                                size={20}
                                style={{ color: stat.color.main }}
                              />
                            </div>
                            <div>
                              <p className="text-xs text-gray-500">
                                {stat.label}
                              </p>
                              <p className="text-lg font-bold text-gray-900">
                                {stat.value}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-orange-50">
                          <tr>
                            {[
                              'Classroom',
                              'Course',
                              'Sessions',
                              'Present',
                              'Absent',
                              '%',
                              'Students',
                              'Last Session',
                            ].map((h) => (
                              <th
                                key={h}
                                className="py-3 px-4 text-xs font-semibold text-orange-700 text-left"
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-orange-100">
                          {attendanceReportData.map((item, idx) => (
                            <tr key={idx} className="hover:bg-orange-50/30">
                              <td className="py-3 px-4 text-sm font-medium text-gray-900">
                                {item.classroomName}
                              </td>
                              <td className="py-3 px-4 text-sm text-orange-600">
                                {item.courseName || '-'}
                              </td>
                              <td className="py-3 px-4 text-sm text-gray-600">
                                {item.totalSessions || 0}
                              </td>
                              <td className="py-3 px-4 text-sm text-green-600 font-medium">
                                {item.presentCount || 0}
                              </td>
                              <td className="py-3 px-4 text-sm text-red-600 font-medium">
                                {item.absentCount || 0}
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2">
                                  <div className="flex-1 bg-gray-200 rounded-full h-2">
                                    <div
                                      className="h-2 rounded-full"
                                      style={{
                                        width: `${
                                          item.attendancePercentage || 0
                                        }%`,
                                        backgroundColor: getAttendanceColor(
                                          item.attendancePercentage || 0
                                        ),
                                      }}
                                    />
                                  </div>
                                  <span
                                    className="text-xs font-medium"
                                    style={{
                                      color: getAttendanceColor(
                                        item.attendancePercentage || 0
                                      ),
                                    }}
                                  >
                                    {(item.attendancePercentage || 0).toFixed(
                                      1
                                    )}
                                    %
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-sm text-gray-600">
                                {item.studentCount || 0}
                              </td>
                              <td className="py-3 px-4 text-sm text-gray-500">
                                {formatDate(item.lastSessionDate)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Icons.BarChart3
                      size={48}
                      className="mx-auto mb-4 text-gray-300"
                    />
                    <p className="text-gray-500">No attendance data</p>
                  </div>
                )
              ) : (
                <div className="text-center py-12">
                  <p className="text-gray-500">Select a tab to view data</p>
                </div>
              )}
            </div>
            <div className="flex-shrink-0 flex gap-3 px-6 py-4 border-t border-orange-100 bg-gray-50">
              <button
                onClick={() => setShowAttendanceReport(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-xl text-sm hover:bg-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes gradient-shift {
          0%,
          100% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
        }
        .animate-gradient-shift {
          animation: gradient-shift 4s ease infinite;
        }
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
