// lib/graphql/resolvers.js
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';

// ==================== Select Constants ====================
const USER_SELECT_FULL = {
  id: true,
  name: true,
  email: true,
  phone: true,
  address: true,
  profilePicture: true,
  status: true,
  needsPasswordReset: true,
  createdAt: true,
  role: {
    select: {
      id: true,
      name: true,
      permissions: {
        select: {
          permission: {
            select: {
              id: true,
              name: true,
              resource: true,
              action: true,
              category: true,
            },
          },
        },
      },
    },
  },
  userPermissionOverrides: {
    select: {
      permission: { select: { resource: true, action: true } },
      isGranted: true,
    },
  },
};

const USER_SELECT_BASIC = {
  id: true,
  name: true,
  email: true,
  phone: true,
  profilePicture: true,
  status: true,
  createdAt: true,
  role: { select: { id: true, name: true } },
};

const DEPARTMENT_INCLUDE = {
  headOfDepartment: { select: { id: true, name: true, email: true } },
  _count: {
    select: {
      userDepartments: true,
      courses: true,
      preadmissionDepartments: true,
    },
  },
};

const DEPARTMENT_INCLUDE_BASIC = {
  headOfDepartment: { select: { id: true, name: true } },
  _count: {
    select: {
      userDepartments: true,
      courses: true,
      preadmissionDepartments: true,
    },
  },
};

const FACULTY_INCLUDE = {
  userDepartment: {
    include: {
      department: { select: { id: true, name: true, code: true } },
    },
  },
};

const CLASSROOM_INCLUDE = {
  batch: {
    select: {
      id: true,
      name: true,
      status: true,
      departments: { select: { id: true, name: true, code: true } },
    },
  },
  department: { select: { id: true, name: true, code: true } },
  course: { select: { id: true, name: true, code: true } },
  faculty: { select: { id: true, name: true, email: true } },
};

// ==================== Utility Functions ====================
const requireAuth = (ctx) => {
  if (!ctx.user) throw new Error('Not authenticated');
};

const normalize = (s) => s?.toLowerCase().trim();

const transformDepartmentCount = (dept) => ({
  ...dept,
  _count: {
    users: dept._count?.userDepartments || 0,
    courses: dept._count?.courses || 0,
    preadmissions: dept._count?.preadmissionDepartments || 0,
  },
});

const parseIntSafe = (value) => {
  if (value === null || value === undefined) return null;
  const parsed = parseInt(value);
  return isNaN(parsed) ? null : parsed;
};

const handleError = (context, error) => {
  console.error(`${context}:`, error);
  throw new Error(error.message || `Failed to ${context}`);
};

// ==================== Helper Functions ====================
const batchAttendanceSummary = async (parent, { batchId }, { prisma }) => {
  try {
    // Get all classrooms for this batch
    const classrooms = await prisma.classroom.findMany({
      where: { batchId: parseInt(batchId) },
      include: {
        course: {
          select: { name: true },
        },
      },
    });

    // Get attendance summaries for each classroom
    const summaries = await Promise.all(
      classrooms.map(async (classroom) => {
        // Get all sessions for this classroom
        const sessions = await prisma.classSession.findMany({
          where: { classroomId: classroom.id },
          include: {
            attendances: true,
          },
        });

        const totalSessions = sessions.length;
        let presentCount = 0;
        let absentCount = 0;

        sessions.forEach((session) => {
          session.attendances.forEach((att) => {
            if (att.status === 'present') presentCount++;
            else if (att.status === 'absent') absentCount++;
          });
        });

        // Get last session date
        const lastSession =
          sessions.length > 0
            ? sessions.reduce((latest, session) =>
                new Date(session.date) > new Date(latest.date)
                  ? session
                  : latest
              )
            : null;

        const totalAttendance = presentCount + absentCount;

        return {
          classroomId: classroom.id,
          classroomName: classroom.name,
          courseName: classroom.course?.name || null,
          totalSessions,
          presentCount,
          absentCount,
          attendancePercentage:
            totalAttendance > 0 ? (presentCount / totalAttendance) * 100 : 0,
          lastSessionDate: lastSession?.date
            ? lastSession.date.toISOString()
            : null,
        };
      })
    );

    return summaries;
  } catch (error) {
    console.error('batchAttendanceSummary error:', error);
    return [];
  }
};

// ==================== Main Resolvers ====================
export const resolvers = {
  Query: {
    // ==================== User Queries ====================
    me: async (_, __, ctx) => {
      if (!ctx.user) return null;
      return prisma.user.findUnique({
        where: { id: parseInt(ctx.user.id) },
        select: USER_SELECT_FULL,
      });
    },

    dashboard: async (_, __, ctx) => {
      requireAuth(ctx);
      const user = await prisma.user.findUnique({
        where: { id: parseInt(ctx.user.id) },
        select: USER_SELECT_FULL,
      });
      return {
        user,
        stats: {
          videosWatched: 24,
          hoursLearned: 47.5,
          certificates: 3,
          skillLevel: 'Advanced',
        },
      };
    },

    users: async (_, { page = 1, limit = 10, search, status, role }, ctx) => {
      requireAuth(ctx);
      const where = {};
      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ];
      }
      if (status && status !== 'all') where.status = status;
      if (role && role !== 'all') where.role = { name: role };

      const [users, total] = await Promise.all([
        prisma.user.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: USER_SELECT_BASIC,
        }),
        prisma.user.count({ where }),
      ]);

      return {
        users,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          itemsPerPage: limit,
        },
      };
    },

    user: async (_, { id }, ctx) => {
      requireAuth(ctx);
      return prisma.user.findUnique({
        where: { id },
        select: USER_SELECT_BASIC,
      });
    },

    // ==================== Role Queries ====================
    roles: async () =>
      prisma.role.findMany({
        include: {
          permissions: {
            include: { permission: { select: { id: true, name: true } } },
          },
          _count: { select: { users: true } },
        },
      }),

    // ==================== Permission Queries ====================
    permissions: async () =>
      prisma.permission.findMany({
        include: { _count: { select: { roles: true } } },
      }),

    permission: async (_, { id }) =>
      prisma.permission.findUnique({
        where: { id },
        include: { _count: { select: { roles: true } } },
      }),

    // ==================== Department Queries ====================
    departments: async (_, { page = 1, limit = 10, search, status }) => {
      try {
        const where = {};
        if (search) {
          where.OR = [
            { name: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ];
        }
        if (status && status !== 'all') where.status = status;

        const [departments, totalItems] = await Promise.all([
          prisma.department.findMany({
            where,
            skip: (page - 1) * limit,
            take: limit,
            include: DEPARTMENT_INCLUDE,
            orderBy: { createdAt: 'desc' },
          }),
          prisma.department.count({ where }),
        ]);

        return {
          departments: departments.map(transformDepartmentCount),
          pagination: {
            currentPage: page,
            totalPages: Math.ceil(totalItems / limit),
            totalItems,
            itemsPerPage: limit,
          },
        };
      } catch (error) {
        handleError('fetch departments', error);
      }
    },

    department: async (_, { id }) => {
      try {
        const dept = await prisma.department.findUnique({
          where: { id },
          include: DEPARTMENT_INCLUDE,
        });
        if (!dept) throw new Error('Department not found');
        return transformDepartmentCount(dept);
      } catch (error) {
        handleError('fetch department', error);
      }
    },

    allDepartments: async () => {
      try {
        return await prisma.department.findMany({
          select: { id: true, name: true, code: true, status: true },
          orderBy: { name: 'asc' },
        });
      } catch (error) {
        handleError('fetch all departments', error);
      }
    },

    // ==================== Course Queries ====================
    courses: async (
      _,
      { departmentId, search, semester, courseType, nonCredit }
    ) => {
      try {
        const where = { departmentId: parseInt(departmentId) };
        if (search) {
          where.OR = [
            { name: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
          ];
        }
        if (semester && semester !== 'all') where.semester = semester;
        if (courseType && courseType !== 'all') where.courseType = courseType;
        if (nonCredit !== undefined && nonCredit !== null)
          where.noncredit = nonCredit;

        return await prisma.course.findMany({
          where,
          include: {
            department: { select: { id: true, name: true, code: true } },
          },
          orderBy: [{ semester: 'asc' }, { name: 'asc' }],
        });
      } catch (error) {
        handleError('fetch courses', error);
      }
    },

    course: async (_, { id }) => {
      try {
        const course = await prisma.course.findUnique({
          where: { id },
          include: {
            department: { select: { id: true, name: true, code: true } },
          },
        });
        if (!course) throw new Error('Course not found');
        return course;
      } catch (error) {
        handleError('fetch course', error);
      }
    },

    // ==================== Batch Queries ====================
    batches: async (_, { search, status, limit = 500 }) => {
      try {
        const where = {};
        if (search) where.name = { contains: search, mode: 'insensitive' };
        if (status && status !== 'all') where.status = status;

        const batches = await prisma.batch.findMany({
          where,
          take: limit,
          include: {
            departments: { select: { id: true, name: true, code: true } },
          },
          orderBy: { createdAt: 'desc' },
        });

        const batchesWithCounts = await Promise.all(
          batches.map(async (batch) => {
            try {
              const [studentCount, activeStudentCount] = await Promise.all([
                prisma.student.count({ where: { batchId: batch.id } }),
                prisma.student.count({
                  where: { batchId: batch.id, status: 'active' },
                }),
              ]);

              return {
                ...batch,
                studentCount,
                activeStudentCount,
              };
            } catch {
              return {
                ...batch,
                studentCount: 0,
                activeStudentCount: 0,
              };
            }
          })
        );

        return { batches: batchesWithCounts };
      } catch (error) {
        console.error('Batches error:', error.message);
        return { batches: [] };
      }
    },

    batch: async (_, { id }) => {
      try {
        const batch = await prisma.batch.findUnique({
          where: { id },
          include: {
            departments: { select: { id: true, name: true, code: true } },
          },
        });
        if (!batch) throw new Error('Batch not found');
        return batch;
      } catch (error) {
        handleError('fetch batch', error);
      }
    },

    batchStudents: async (_, { batchId }) => {
      try {
        const students = await prisma.student.findMany({
          where: { batchId },
          include: {
            department: { select: { id: true, name: true, code: true } },
          },
          orderBy: { rollNo: 'asc' },
        });
        return { students };
      } catch (error) {
        console.error('batchStudents error:', error.message);
        return { students: [] };
      }
    },

    batchClassrooms: async (_, { batchId }) => {
      try {
        const classrooms = await prisma.classroom.findMany({
          where: { batchId: parseInt(batchId) },
          include: CLASSROOM_INCLUDE,
          orderBy: { createdAt: 'desc' },
        });
        return { classrooms };
      } catch (error) {
        console.error('batchClassrooms error:', error.message);
        return { classrooms: [] };
      }
    },

    // ==================== Classroom Queries ====================
    classrooms: async () => {
      try {
        const classrooms = await prisma.classroom.findMany({
          include: CLASSROOM_INCLUDE,
          orderBy: { createdAt: 'desc' },
        });
        return { classrooms };
      } catch (error) {
        handleError('fetch classrooms', error);
      }
    },

    classroom: async (_, { id }) => {
      try {
        const classroom = await prisma.classroom.findUnique({
          where: { id: parseInt(id) },
          include: CLASSROOM_INCLUDE,
        });
        if (!classroom) throw new Error('Classroom not found');
        return classroom;
      } catch (error) {
        handleError('fetch classroom', error);
      }
    },

    // ==================== Faculty Queries ====================
    faculties: async (
      _,
      { search, status, sortBy = 'name', sortOrder = 'asc', limit = 500 }
    ) => {
      try {
        const where = {};
        if (search) {
          where.OR = [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search, mode: 'insensitive' } },
          ];
        }
        if (status && status !== 'all') where.status = status;

        const orderBy = { [sortBy]: sortOrder };

        const faculty = await prisma.faculty.findMany({
          where,
          take: limit,
          orderBy,
          include: FACULTY_INCLUDE,
        });

        return { faculty };
      } catch (error) {
        console.error('Faculties error:', error.message);
        return { faculty: [] };
      }
    },

    faculty: async (_, { id }) => {
      try {
        const faculty = await prisma.faculty.findUnique({
          where: { id: parseInt(id) },
          include: FACULTY_INCLUDE,
        });
        if (!faculty) throw new Error('Faculty not found');
        return faculty;
      } catch (error) {
        handleError('fetch faculty', error);
      }
    },

    // ==================== Batch Preferences Queries ====================
    batchPreferences: async (_, { batchId }) => {
      return prisma.batchPreference.findUnique({ where: { batchId } });
    },

    allBatchPreferences: async () => {
      return prisma.batchPreference.findMany();
    },

    // ==================== Attendance Queries ====================
    batchAttendanceSummary,

    classroomEnrollments: async (_, { classroomId }) => {
      try {
        const enrollments = await prisma.classroomEnrollment.findMany({
          where: { classroomId },
          include: {
            student: {
              include: {
                user: {
                  select: { id: true },
                },
              },
            },
          },
          orderBy: { student: { rollNo: 'asc' } },
        });

        const mappedEnrollments = enrollments.map((enrollment) => ({
          ...enrollment,
          student: {
            ...enrollment.student,
            userId: enrollment.student?.user?.id || null,
          },
        }));

        return { enrollments: mappedEnrollments };
      } catch (error) {
        console.error('classroomEnrollments error:', error);
        return { enrollments: [] };
      }
    },

    attendanceSummaries: async (_, { classroomId }) => {
      try {
        const summaries = await prisma.attendanceSummary.findMany({
          where: { classroomId },
          include: { student: { include: { user: true } } },
        });
        return summaries.map((s) => ({
          studentId: s.studentId,
          studentName: s.student.user?.name || s.student.name || 'Unknown',
          rollNumber: s.student.rollNo || '-',
          totalSessions: s.totalSessions || 0,
          presentCount: s.presentCount || 0,
          absentCount: s.absentCount || 0,
          lateCount: s.lateCount || 0,
          excusedCount: s.excusedCount || 0,
          percentage: s.percentage || 0,
        }));
      } catch (error) {
        console.error('attendanceSummaries error:', error);
        return [];
      }
    },

    classSessions: async (_, { classroomId }) => {
      try {
        const sessions = await prisma.classSession.findMany({
          where: { classroomId },
          orderBy: { date: 'desc' },
          include: { attendances: true },
        });
        return sessions.map((s) => ({
          id: s.id,
          date: s.date.toISOString(),
          title:
            s.title || `Session on ${new Date(s.date).toLocaleDateString()}`,
          syllabusCovered: s.syllabusCovered || '',
          totalStudents: s.attendances?.length || 0,
          presentCount:
            s.attendances?.filter((a) => a?.status === 'present').length || 0,
          absentCount:
            s.attendances?.filter((a) => a?.status === 'absent').length || 0,
          lateCount:
            s.attendances?.filter((a) => a?.status === 'late').length || 0,
          attendances:
            s.attendances?.map((a) => ({
              id: a.id,
              studentId: a.studentId,
              status: a.status,
              remarks: a.remarks || '',
            })) || [],
        }));
      } catch (error) {
        console.error('classSessions error:', error);
        return [];
      }
    },
  },

  Mutation: {
    // ==================== User Mutations ====================
    updateProfile: async (_, args, ctx) => {
      requireAuth(ctx);
      const updateData = {};
      if (args.name !== undefined) updateData.name = args.name;
      if (args.phone !== undefined) updateData.phone = args.phone;
      if (args.address !== undefined) updateData.address = args.address;
      if (args.profilePicture !== undefined)
        updateData.profilePicture = args.profilePicture;

      return prisma.user.update({
        where: { id: parseInt(ctx.user.id) },
        data: updateData,
        select: USER_SELECT_BASIC,
      });
    },

    createUser: async (_, { name, email, password, phone, roleId }, ctx) => {
      requireAuth(ctx);
      const normalizedEmail = normalize(email);
      const exists = await prisma.user.findFirst({
        where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        select: { id: true },
      });
      if (exists) throw new Error('A user with this email already exists');

      return prisma.user.create({
        data: {
          name,
          email: normalizedEmail,
          password: await bcrypt.hash(password, 10),
          phone,
          roleId,
        },
        select: USER_SELECT_BASIC,
      });
    },

    updateUser: async (_, { id, ...data }, ctx) => {
      requireAuth(ctx);
      if (data.email) {
        const normalizedEmail = normalize(data.email);
        const exists = await prisma.user.findFirst({
          where: {
            email: { equals: normalizedEmail, mode: 'insensitive' },
            id: { not: id },
          },
          select: { id: true },
        });
        if (exists) throw new Error('A user with this email already exists');
        data.email = normalizedEmail;
      }
      return prisma.user.update({
        where: { id },
        data,
        select: USER_SELECT_BASIC,
      });
    },

    deleteUser: async (_, { id }, ctx) => {
      requireAuth(ctx);
      await prisma.user.update({ where: { id }, data: { status: 'inactive' } });
      return true;
    },

    permanentDeleteUser: async (_, { id }, ctx) => {
      requireAuth(ctx);
      await prisma.userPermissionOverride.deleteMany({ where: { userId: id } });
      await prisma.userDepartment.deleteMany({ where: { userId: id } });
      await prisma.user.delete({ where: { id } });
      return true;
    },

    // ==================== Role Mutations ====================
    createRole: async (_, { name, description }) => {
      const existing = await prisma.role.findUnique({ where: { name } });
      if (existing) throw new Error(`Role "${name}" already exists`);
      return prisma.role.create({
        data: { name, description },
        include: {
          permissions: {
            include: { permission: { select: { id: true, name: true } } },
          },
          _count: { select: { users: true } },
        },
      });
    },

    updateRole: async (_, { id, name, description }) => {
      const existing = await prisma.role.findFirst({
        where: { name, id: { not: id } },
      });
      if (existing) throw new Error(`Role "${name}" already exists`);
      return prisma.role.update({
        where: { id },
        data: { name, description },
        include: {
          permissions: {
            include: { permission: { select: { id: true, name: true } } },
          },
          _count: { select: { users: true } },
        },
      });
    },

    deleteRole: async (_, { id }) => {
      await prisma.role.delete({ where: { id } });
      return true;
    },

    updateRolePermissions: async (_, { roleId, permissionIds }) => {
      await prisma.rolePermission.deleteMany({ where: { roleId } });
      if (permissionIds.length > 0) {
        await prisma.rolePermission.createMany({
          data: permissionIds.map((pid) => ({ roleId, permissionId: pid })),
        });
      }
      return true;
    },

    // ==================== Permission Mutations ====================
    createPermission: async (_, args) => {
      const existing = await prisma.permission.findUnique({
        where: { name: args.name },
      });
      if (existing)
        throw new Error(`Permission "${args.name}" already exists.`);
      return prisma.permission.create({
        data: args,
        include: { _count: { select: { roles: true } } },
      });
    },

    updatePermission: async (_, { id, ...data }) => {
      if (data.name) {
        const existing = await prisma.permission.findFirst({
          where: { name: data.name, id: { not: id } },
        });
        if (existing)
          throw new Error(`Permission "${data.name}" already exists.`);
      }
      return prisma.permission.update({
        where: { id },
        data,
        include: { _count: { select: { roles: true } } },
      });
    },

    deletePermission: async (_, { id }) => {
      await prisma.permission.delete({ where: { id } });
      return true;
    },

    // ==================== Department Mutations ====================
    createDepartment: async (
      _,
      { name, code, description, headOfDepartmentId }
    ) => {
      try {
        const existing = await prisma.department.findUnique({
          where: { code },
        });
        if (existing) throw new Error('Department code already exists');
        const dept = await prisma.department.create({
          data: {
            name,
            code,
            description,
            headOfDepartmentId: parseIntSafe(headOfDepartmentId),
          },
          include: DEPARTMENT_INCLUDE_BASIC,
        });
        return transformDepartmentCount(dept);
      } catch (error) {
        throw new Error(error.message || 'Failed to create department');
      }
    },

    updateDepartment: async (_, { id, ...data }) => {
      try {
        const departmentId = parseInt(id);
        const existing = await prisma.department.findUnique({
          where: { id: departmentId },
        });
        if (!existing) throw new Error('Department not found');
        if (data.code && data.code !== existing.code) {
          const codeExists = await prisma.department.findUnique({
            where: { code: data.code },
          });
          if (codeExists) throw new Error('Department code already exists');
        }
        const updateData = {};
        if (data.name !== undefined) updateData.name = data.name;
        if (data.code !== undefined) updateData.code = data.code;
        if (data.description !== undefined)
          updateData.description = data.description;
        if (data.status !== undefined) updateData.status = data.status;
        if (data.headOfDepartmentId !== undefined)
          updateData.headOfDepartmentId = parseIntSafe(data.headOfDepartmentId);
        const dept = await prisma.department.update({
          where: { id: departmentId },
          data: updateData,
          include: DEPARTMENT_INCLUDE_BASIC,
        });
        return transformDepartmentCount(dept);
      } catch (error) {
        throw new Error(error.message || 'Failed to update department');
      }
    },

    deleteDepartment: async (_, { id }) => {
      try {
        const departmentId = parseInt(id);
        const dept = await prisma.department.findUnique({
          where: { id: departmentId },
          include: {
            _count: { select: { userDepartments: true, courses: true } },
          },
        });
        if (!dept) throw new Error('Department not found');
        if (dept._count?.userDepartments > 0 || dept._count?.courses > 0) {
          throw new Error(
            'Cannot delete department with existing users or courses'
          );
        }
        await prisma.preadmissionDepartment.deleteMany({
          where: { departmentId },
        });
        await prisma.courseList.deleteMany({ where: { departmentId } });
        await prisma.department.delete({ where: { id: departmentId } });
        return true;
      } catch (error) {
        throw new Error(error.message || 'Failed to delete department');
      }
    },

    // ==================== Course Mutations ====================
    createCourse: async (
      _,
      { name, code, credits, semester, courseType, nonCredit, departmentId }
    ) => {
      try {
        const existing = await prisma.course.findUnique({ where: { code } });
        if (existing) throw new Error('Course code already exists');
        const dept = await prisma.department.findUnique({
          where: { id: parseInt(departmentId) },
        });
        if (!dept) throw new Error('Department not found');
        return await prisma.course.create({
          data: {
            name,
            code,
            credits: parseIntSafe(credits),
            semester,
            courseType,
            noncredit: nonCredit !== undefined ? nonCredit : false,
            departmentId: parseInt(departmentId),
          },
          include: {
            department: { select: { id: true, name: true, code: true } },
          },
        });
      } catch (error) {
        throw new Error(error.message || 'Failed to create course');
      }
    },

    updateCourse: async (_, { id, ...data }) => {
      try {
        const courseId = parseInt(id);
        const existing = await prisma.course.findUnique({
          where: { id: courseId },
        });
        if (!existing) throw new Error('Course not found');
        if (data.code && data.code !== existing.code) {
          const codeExists = await prisma.course.findUnique({
            where: { code: data.code },
          });
          if (codeExists) throw new Error('Course code already exists');
        }
        const updateData = {};
        if (data.name !== undefined) updateData.name = data.name;
        if (data.code !== undefined) updateData.code = data.code;
        if (data.credits !== undefined)
          updateData.credits = parseIntSafe(data.credits);
        if (data.semester !== undefined) updateData.semester = data.semester;
        if (data.courseType !== undefined)
          updateData.courseType = data.courseType;
        if (data.nonCredit !== undefined) updateData.noncredit = data.nonCredit;
        if (data.departmentId !== undefined)
          updateData.departmentId = parseIntSafe(data.departmentId);
        return await prisma.course.update({
          where: { id: courseId },
          data: updateData,
          include: {
            department: { select: { id: true, name: true, code: true } },
          },
        });
      } catch (error) {
        throw new Error(error.message || 'Failed to update course');
      }
    },

    deleteCourse: async (_, { id }) => {
      try {
        const courseId = parseInt(id);
        await prisma.courseList.deleteMany({ where: { courseId } });
        await prisma.course.delete({ where: { id: courseId } });
        return true;
      } catch (error) {
        throw new Error(error.message || 'Failed to delete course');
      }
    },

    // ==================== Batch Mutations ====================
    createBatch: async (
      _,
      { name, startDate, endDate, status, departmentIds }
    ) => {
      try {
        const batch = await prisma.batch.create({
          data: {
            name,
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            status: status || 'active',
            departments:
              departmentIds?.length > 0
                ? { connect: departmentIds.map((id) => ({ id: parseInt(id) })) }
                : undefined,
          },
          include: {
            departments: { select: { id: true, name: true, code: true } },
          },
        });
        return {
          ...batch,
          studentCount: 0,
          activeStudentCount: 0,
        };
      } catch (error) {
        throw new Error(error.message || 'Failed to create batch');
      }
    },

    updateBatch: async (_, { id, departmentIds, ...data }) => {
      try {
        const batchId = parseInt(id);
        const updateData = {};
        if (data.name !== undefined) updateData.name = data.name;
        if (data.startDate !== undefined)
          updateData.startDate = new Date(data.startDate);
        if (data.endDate !== undefined)
          updateData.endDate = new Date(data.endDate);
        if (data.status !== undefined) updateData.status = data.status;
        if (departmentIds !== undefined) {
          updateData.departments = {
            set: departmentIds.map((id) => ({ id: parseInt(id) })),
          };
        }
        return await prisma.batch.update({
          where: { id: batchId },
          data: updateData,
          include: {
            departments: { select: { id: true, name: true, code: true } },
          },
        });
      } catch (error) {
        throw new Error(error.message || 'Failed to update batch');
      }
    },

    deleteBatch: async (_, { id }) => {
      try {
        const batchId = parseInt(id);
        await prisma.student.updateMany({
          where: { batchId },
          data: { batchId: null },
        });
        await prisma.classroom.deleteMany({ where: { batchId } });
        await prisma.courseList.deleteMany({ where: { batchId } });
        await prisma.batch.delete({ where: { id: batchId } });
        return true;
      } catch (error) {
        throw new Error(error.message || 'Failed to delete batch');
      }
    },

    // ==================== Student Mutations ====================
    addStudentsToBatch: async (_, { batchId, students }) => {
      try {
        const batchIdInt = parseInt(batchId);
        const created = [];
        for (const student of students) {
          const newStudent = await prisma.student.create({
            data: {
              batchId: batchIdInt,
              name: student.name,
              email: student.email || null,
              phone: student.phone || null,
              rollNo: student.rollNo || null,
              enrollmentNo: student.enrollmentNo || null,
              address: student.address || null,
              dateOfBirth: student.dateOfBirth
                ? new Date(student.dateOfBirth)
                : null,
              gender: student.gender || null,
              bloodGroup: student.bloodGroup || null,
              guardianName: student.guardianName || null,
              guardianContact: student.guardianContact || null,
              guardianEmail: student.guardianEmail || null,
              emergencyContact: student.emergencyContact || null,
              examRollNumber: student.examRollNumber || null,
              departmentId: parseIntSafe(student.departmentId),
            },
            include: {
              department: { select: { id: true, name: true, code: true } },
            },
          });
          created.push(newStudent);
        }
        return { students: created };
      } catch (error) {
        console.error('addStudentsToBatch error:', error.message);
        return { students: [] };
      }
    },

    updateBatchStudent: async (_, { batchId, studentId, ...data }) => {
      try {
        const updateData = {};
        const fields = [
          'name',
          'email',
          'phone',
          'rollNo',
          'enrollmentNo',
          'address',
          'gender',
          'bloodGroup',
          'guardianName',
          'guardianContact',
          'guardianEmail',
          'emergencyContact',
          'examRollNumber',
        ];
        fields.forEach((field) => {
          if (data[field] !== undefined)
            updateData[field] = data[field] || null;
        });
        if (data.dateOfBirth !== undefined)
          updateData.dateOfBirth = data.dateOfBirth
            ? new Date(data.dateOfBirth)
            : null;
        if (data.status !== undefined) updateData.status = data.status;
        return await prisma.student.update({
          where: { id: parseInt(studentId) },
          data: updateData,
          include: {
            department: { select: { id: true, name: true, code: true } },
          },
        });
      } catch (error) {
        console.error('updateBatchStudent error:', error.message);
        return null;
      }
    },

    deleteBatchStudent: async (_, { batchId, studentId }) => {
      try {
        await prisma.student.delete({ where: { id: parseInt(studentId) } });
        return true;
      } catch (error) {
        throw new Error(error.message || 'Failed to delete student');
      }
    },

    // ==================== Classroom Mutations ====================
    createClassroom: async (
      _,
      {
        batchId,
        name,
        code,
        capacity,
        departmentId,
        semester,
        courseId,
        facultyId,
      }
    ) => {
      try {
        const data = {
          batchId: parseInt(batchId),
          name,
          code: code || '',
          capacity: parseIntSafe(capacity),
          semester: semester || 'semester1',
          status: 'inactive',
        };

        if (departmentId) {
          data.department = { connect: { id: parseInt(departmentId) } };
        }

        if (courseId) {
          data.course = { connect: { id: parseInt(courseId) } };
        }

        if (facultyId) {
          data.faculty = { connect: { id: parseInt(facultyId) } };
        }

        return await prisma.classroom.create({
          data,
          include: CLASSROOM_INCLUDE,
        });
      } catch (error) {
        console.error('createClassroom error:', error);
        throw new Error(error.message || 'Failed to create classroom');
      }
    },

    updateClassroom: async (_, { id, ...data }) => {
      try {
        const updateData = {};
        if (data.name !== undefined) updateData.name = data.name;
        if (data.code !== undefined) updateData.code = data.code;
        if (data.capacity !== undefined)
          updateData.capacity = parseInt(data.capacity);
        if (data.status !== undefined) updateData.status = data.status;
        if (data.semester !== undefined) updateData.semester = data.semester;

        if (data.departmentId !== undefined) {
          if (data.departmentId) {
            updateData.department = {
              connect: { id: parseInt(data.departmentId) },
            };
          } else {
            updateData.department = { disconnect: true };
          }
        }

        if (data.courseId !== undefined) {
          if (data.courseId) {
            updateData.course = { connect: { id: parseInt(data.courseId) } };
          } else {
            updateData.course = { disconnect: true };
          }
        }

        if (data.facultyId !== undefined) {
          if (data.facultyId) {
            updateData.faculty = { connect: { id: parseInt(data.facultyId) } };
          } else {
            updateData.faculty = { disconnect: true };
          }
        }

        return await prisma.classroom.update({
          where: { id: parseInt(id) },
          data: updateData,
          include: CLASSROOM_INCLUDE,
        });
      } catch (error) {
        throw new Error(error.message || 'Failed to update classroom');
      }
    },

    deleteClassroom: async (_, { id }) => {
      try {
        await prisma.classroom.delete({ where: { id: parseInt(id) } });
        return true;
      } catch (error) {
        throw new Error(error.message || 'Failed to delete classroom');
      }
    },

    toggleClassroomStatus: async (_, { id, status }) => {
      try {
        return await prisma.classroom.update({
          where: { id: parseInt(id) },
          data: { status },
          include: CLASSROOM_INCLUDE,
        });
      } catch (error) {
        throw new Error(error.message || 'Failed to update classroom status');
      }
    },

    // ==================== Faculty Mutations ====================
    createFaculty: async (_, args) => {
      try {
        return await prisma.faculty.create({
          data: {
            name: args.name,
            email: args.email || null,
            phone: args.phone || null,
            address: args.address || null,
            designation: args.designation || null,
            qualification: args.qualification || null,
            specialization: args.specialization || null,
            status: args.status || 'active',
            joinedDate: args.joinedDate
              ? new Date(args.joinedDate)
              : new Date(),
            profilePicture: args.profilePicture || null,
            cv: args.cv || null,
            userDepartmentId: parseIntSafe(args.userDepartmentId),
          },
          include: FACULTY_INCLUDE,
        });
      } catch (error) {
        throw new Error(error.message || 'Failed to create faculty');
      }
    },

    updateFaculty: async (_, { id, ...data }) => {
      try {
        const updateData = {};
        const fields = [
          'name',
          'email',
          'phone',
          'address',
          'designation',
          'qualification',
          'specialization',
          'profilePicture',
          'cv',
        ];
        fields.forEach((field) => {
          if (data[field] !== undefined)
            updateData[field] = data[field] || null;
        });
        if (data.status !== undefined) updateData.status = data.status;
        if (data.joinedDate !== undefined)
          updateData.joinedDate = new Date(data.joinedDate);
        if (data.userDepartmentId !== undefined)
          updateData.userDepartmentId = parseIntSafe(data.userDepartmentId);
        return await prisma.faculty.update({
          where: { id: parseInt(id) },
          data: updateData,
          include: FACULTY_INCLUDE,
        });
      } catch (error) {
        throw new Error(error.message || 'Failed to update faculty');
      }
    },

    deleteFaculty: async (_, { id }) => {
      try {
        const facultyId = parseInt(id);
        const faculty = await prisma.faculty.findUnique({
          where: { id: facultyId },
        });
        if (!faculty) throw new Error('Faculty not found');
        if (faculty.userId) {
          await prisma.user
            .delete({ where: { id: faculty.userId } })
            .catch(() => {});
        }
        await prisma.faculty.delete({ where: { id: facultyId } });
        return true;
      } catch (error) {
        throw new Error(error.message || 'Failed to delete faculty');
      }
    },

    // ==================== Batch Preferences Mutations ====================
    saveBatchPreference: async (
      _,
      { batchId, selectedSemester, statusFilter, classroomStatusFilter }
    ) => {
      return prisma.batchPreference.upsert({
        where: { batchId },
        update: { selectedSemester, statusFilter, classroomStatusFilter },
        create: {
          batchId,
          selectedSemester,
          statusFilter,
          classroomStatusFilter,
        },
      });
    },

    // ==================== Attendance Mutations ====================
    saveAttendance: async (_, { input }) => {
      try {
        const {
          classroomId,
          date,
          title,
          startTime,
          endTime,
          syllabusCovered,
          attendances,
        } = input;

        const cid = parseInt(classroomId);

        const session = await prisma.classSession.create({
          data: {
            classroom: { connect: { id: cid } },
            date: new Date(date),
            title: title || `Session - ${new Date(date).toLocaleDateString()}`,
            syllabusCovered: syllabusCovered || '',
            startTime: startTime || null,
            endTime: endTime || null,
            attendances: {
              createMany: {
                data: attendances.map((a) => ({
                  studentId: parseInt(a.studentId),
                  classroomId: cid,
                  status: a.status,
                  remarks: a.remarks || '',
                })),
              },
            },
          },
          include: {
            attendances: true,
          },
        });

        const presentCount = attendances.filter(
          (a) => a.status === 'present'
        ).length;
        const absentCount = attendances.filter(
          (a) => a.status === 'absent'
        ).length;
        const lateCount = attendances.filter((a) => a.status === 'late').length;

        return {
          id: session.id,
          date: session.date.toISOString(),
          title: session.title,
          syllabusCovered: session.syllabusCovered,
          totalStudents: attendances.length,
          presentCount,
          absentCount,
          lateCount,
          attendances: session.attendances.map((a) => ({
            id: a.id,
            studentId: a.studentId,
            status: a.status,
            remarks: a.remarks || '',
          })),
        };
      } catch (error) {
        console.error('saveAttendance error:', error);
        throw new Error(error.message || 'Failed to save attendance');
      }
    },

    updateClassSession: async (_, { sessionId, input }) => {
      try {
        const {
          date,
          title,
          startTime,
          endTime,
          syllabusCovered,
          attendances,
        } = input;
        const sid = parseInt(sessionId);

        const existingSession = await prisma.classSession.findUnique({
          where: { id: sid },
          select: { classroomId: true },
        });

        const updateData = {};
        if (date !== undefined) updateData.date = new Date(date);
        if (title !== undefined) updateData.title = title;
        if (startTime !== undefined) updateData.startTime = startTime;
        if (endTime !== undefined) updateData.endTime = endTime;
        if (syllabusCovered !== undefined)
          updateData.syllabusCovered = syllabusCovered;

        if (attendances) {
          await prisma.attendance.deleteMany({
            where: { classSessionId: sid },
          });

          updateData.attendances = {
            createMany: {
              data: attendances.map((a) => ({
                studentId: parseInt(a.studentId),
                classroomId: existingSession.classroomId,
                status: a.status,
                remarks: a.remarks || '',
              })),
            },
          };
        }

        const session = await prisma.classSession.update({
          where: { id: sid },
          data: updateData,
          include: { attendances: true },
        });

        const presentCount =
          session.attendances?.filter((a) => a.status === 'present').length ||
          0;
        const absentCount =
          session.attendances?.filter((a) => a.status === 'absent').length || 0;
        const lateCount =
          session.attendances?.filter((a) => a.status === 'late').length || 0;

        return {
          id: session.id,
          date: session.date.toISOString(),
          title: session.title,
          syllabusCovered: session.syllabusCovered,
          totalStudents: session.attendances?.length || 0,
          presentCount,
          absentCount,
          lateCount,
          attendances: session.attendances.map((a) => ({
            id: a.id,
            studentId: a.studentId,
            status: a.status,
            remarks: a.remarks || '',
          })),
        };
      } catch (error) {
        console.error('updateClassSession error:', error);
        throw new Error(error.message || 'Failed to update session');
      }
    },

    deleteClassSession: async (_, { sessionId }) => {
      try {
        await prisma.classSession.delete({
          where: { id: parseInt(sessionId) },
        });
        return true;
      } catch (error) {
        console.error('deleteClassSession error:', error);
        throw new Error(error.message || 'Failed to delete session');
      }
    },
  },
};
