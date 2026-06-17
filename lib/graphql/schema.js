// lib/graphql/schema.js - Replace the duplicate types with this clean version
export const typeDefs = `
enum Status { active inactive }
enum DepartmentStatus { active inactive archived }
enum BatchStatus { active inactive completed }
enum Semester { semester1 semester2 semester3 semester4 semester5 semester6 semester7 semester8 }
enum CourseType { core elective }
enum FacultyStatus { active inactive }

type User {
  id: Int!
  name: String
  email: String!
  phone: String
  address: String
  profilePicture: String
  status: String!
  needsPasswordReset: Boolean!
  createdAt: String!
  role: Role
  userPermissionOverrides: [UserPermissionOverride!]
}

type BatchPreference {
  id: Int!
  batchId: Int!
  batch: Batch
  selectedSemester: String
  statusFilter: String
  classroomStatusFilter: String 
  updatedAt: String!
}

type Role {
  id: Int!
  name: String!
  description: String
  permissions: [RolePermission!]
  _count: RoleCount
  createdAt: String!
}

type RoleCount { users: Int! }
type RolePermission { permission: Permission! }

type Permission {
  id: Int!
  name: String!
  description: String
  resource: String!
  action: String!
  category: String
  _count: PermissionCount
}

type PermissionCount { roles: Int! }
type UserPermissionOverride { permission: Permission! isGranted: Boolean! }

type Department {
  id: Int!
  name: String!
  code: String!
  description: String
  status: DepartmentStatus!
  headOfDepartment: User
  headOfDepartmentId: Int
  createdAt: String!
  updatedAt: String!
  _count: DepartmentCount
  courses: [Course!]
  users: [User!]
  preadmissions: [Preadmission!]
}

type DepartmentCount { users: Int! courses: Int! preadmissions: Int! }
type DepartmentPagination { currentPage: Int! totalPages: Int! totalItems: Int! itemsPerPage: Int! }
type DepartmentResponse { departments: [Department!]! pagination: DepartmentPagination! }

type Course {
  id: Int!
  name: String!
  code: String!
  credits: Int
  semester: Semester
  courseType: CourseType
  nonCredit: Boolean
  departmentId: Int!
  department: Department
  createdAt: String!
  updatedAt: String!
}

type Batch {
  id: Int!
  name: String!
  startDate: String!
  endDate: String!
  status: BatchStatus!
  departments: [Department!]
  studentCount: Int
  activeStudentCount: Int
  classroomCount: Int
  activeClassroomCount: Int
  inactiveClassroomCount: Int
  archivedClassroomCount: Int
  createdAt: String!
  updatedAt: String!
}

type BatchListResponse { batches: [Batch!]! }

type Student {
  id: Int!
  name: String!
  email: String
  phone: String
  rollNo: String
  enrollmentNo: String
  address: String
  dateOfBirth: String
  gender: String
  bloodGroup: String
  guardianName: String
  guardianContact: String
  guardianEmail: String
  emergencyContact: String
  examRollNumber: String
  status: String
  userId: Int
  department: Department
  batch: Batch
}

type BatchAttendanceSummary {
  classroomId: Int!
  classroomName: String!
  courseName: String
  totalSessions: Int!
  presentCount: Int!
  absentCount: Int!
  attendancePercentage: Float!
  lastSessionDate: String
}
type BatchStudentResponse { students: [Student!]! }

input StudentInput {
  name: String!
  email: String
  phone: String
  rollNo: String
  enrollmentNo: String
  address: String
  dateOfBirth: String
  gender: String
  bloodGroup: String
  guardianName: String
  guardianContact: String
  guardianEmail: String
  emergencyContact: String
  examRollNumber: String
  departmentId: Int
}

type Faculty {
  id: Int!
  name: String!
  email: String
  phone: String
  address: String
  designation: String
  qualification: String
  specialization: String
  status: FacultyStatus!
  joinedDate: String
  profilePicture: String
  cv: String
  userDepartment: UserDepartmentInfo

  createdAt: String!
  updatedAt: String!
}

type UserDepartmentInfo {
  id: Int!
  department: Department
}

type FacultyListResponse { faculty: [Faculty!]! }

type Classroom {
  id: Int!
  name: String!
  code: String
  capacity: Int
  status: String
  semester: String
  batchId: Int!
  batch: Batch
  department: Department
  course: Course 
  faculty: Faculty
  createdAt: String!
  updatedAt: String!
}

type ClassroomResponse {
  classrooms: [Classroom!]!
}

type BatchClassroomResponse {
  classrooms: [Classroom!]!
}

# ==================== Attendance Types (ONLY ONCE) ====================
type ClassroomEnrollmentResponse {
  enrollments: [ClassroomEnrollment!]!
}

type ClassroomEnrollment {
  id: Int!
  studentId: Int!
  status: String!
  enrolledAt: String!
  student: Student!
}

type AttendanceSummaryType {
  studentId: Int!
  studentName: String!
  rollNumber: String
  totalSessions: Int!
  presentCount: Int!
  absentCount: Int!
  lateCount: Int!
  excusedCount: Int!
  percentage: Float!
}

type ClassSessionType {
  id: Int!
  date: String!
  title: String!
  syllabusCovered: String
  totalStudents: Int!
  presentCount: Int!
  absentCount: Int!
  lateCount: Int!
  attendances: [AttendanceRecord!]!
}

type AttendanceRecord {
  id: Int!
  studentId: Int!
  status: String!
  remarks: String
}

type Stats { videosWatched: Int! hoursLearned: Float! certificates: Int! skillLevel: String! }
type DashboardData { user: User! stats: Stats! }
type Pagination { currentPage: Int! totalPages: Int! totalItems: Int! itemsPerPage: Int! }
type UserList { users: [User!]! pagination: Pagination! }
type Preadmission { id: Int! }

# ==================== Query (ONLY ONCE per query) ====================
type Query {
  me: User
  dashboard: DashboardData
  users(page: Int! limit: Int! search: String status: String role: String): UserList!
  user(id: Int!): User
  roles: [Role!]!
  permissions: [Permission!]!
  permission(id: Int!): Permission
  departments(page: Int limit: Int search: String status: String): DepartmentResponse!
  department(id: Int!): Department
  allDepartments: [Department!]!
  courses(departmentId: Int! search: String semester: String courseType: String nonCredit: Boolean): [Course!]!
  course(id: Int!): Course
  batches(search: String status: String limit: Int): BatchListResponse
  batch(id: Int!): Batch
  batchStudents(batchId: Int!): BatchStudentResponse
  batchClassrooms(batchId: Int!): BatchClassroomResponse
  classrooms: ClassroomResponse!
  classroom(id: Int!): Classroom
  faculties(search: String status: String sortBy: String sortOrder: String limit: Int): FacultyListResponse
  faculty(id: Int!): Faculty
  batchPreferences(batchId: Int!): BatchPreference
  allBatchPreferences: [BatchPreference!]!
  classroomEnrollments(classroomId: Int!): ClassroomEnrollmentResponse!
  attendanceSummaries(classroomId: Int!): [AttendanceSummaryType!]!
  classSessions(classroomId: Int!): [ClassSessionType!]!
  batchAttendanceSummary(batchId: Int!): [BatchAttendanceSummary!]!
}

# Add these input types before the Mutation type
input AttendanceInput {
  classroomId: Int!
  date: String!
  title: String
  startTime: String
  endTime: String
  syllabusCovered: String
  attendances: [AttendanceEntryInput!]!
}

input AttendanceEntryInput {
  studentId: Int!
  status: String!
  remarks: String
}

input SessionUpdateInput {
  date: String
  title: String
  startTime: String
  endTime: String
  syllabusCovered: String
  attendances: [AttendanceEntryInput!]
}

type Mutation {
  updateProfile(name: String phone: String address: String profilePicture: String): User
  createUser(name: String! email: String! password: String! phone: String roleId: Int!): User!
  updateUser(id: Int! name: String email: String phone: String status: String roleId: Int): User!
  deleteUser(id: Int!): Boolean!
  permanentDeleteUser(id: Int!): Boolean!
  createRole(name: String! description: String): Role!
  updateRole(id: Int! name: String! description: String): Role!
  deleteRole(id: Int!): Boolean!
  updateRolePermissions(roleId: Int! permissionIds: [Int!]!): Boolean!
  createPermission(name: String! description: String resource: String! action: String! category: String): Permission!
  updatePermission(id: Int! name: String! description: String resource: String! action: String! category: String): Permission!
  deletePermission(id: Int!): Boolean!
  createDepartment(name: String! code: String! description: String headOfDepartmentId: Int): Department!
  updateDepartment(id: Int! name: String code: String description: String status: String headOfDepartmentId: Int): Department!
  deleteDepartment(id: Int!): Boolean!
  createCourse(name: String! code: String! credits: Int semester: String courseType: String nonCredit: Boolean departmentId: Int!): Course!
  updateCourse(id: Int! name: String code: String credits: Int semester: String courseType: String nonCredit: Boolean departmentId: Int): Course!
  deleteCourse(id: Int!): Boolean!
  createBatch(name: String! startDate: String! endDate: String! status: String departmentIds: [Int!]): Batch!
  updateBatch(id: Int! name: String startDate: String endDate: String status: String departmentIds: [Int!]): Batch!
  deleteBatch(id: Int!): Boolean!
  addStudentsToBatch(batchId: Int! students: [StudentInput!]!): BatchStudentResponse
  updateBatchStudent(batchId: Int! studentId: Int! name: String email: String phone: String rollNo: String enrollmentNo: String address: String dateOfBirth: String gender: String bloodGroup: String guardianName: String guardianContact: String guardianEmail: String emergencyContact: String examRollNumber: String status: String): Student
  deleteBatchStudent(batchId: Int! studentId: Int!): Boolean!
  createClassroom(batchId: Int! name: String! code: String capacity: Int departmentId: Int semester: String courseId: Int facultyId: Int): Classroom!
  updateClassroom(id: Int! name: String code: String capacity: Int status: String departmentId: Int semester: String courseId: Int facultyId: Int): Classroom!
  deleteClassroom(id: Int!): Boolean!
  toggleClassroomStatus(id: Int! status: String!): Classroom!
  createFaculty(name: String! email: String phone: String address: String designation: String qualification: String specialization: String status: String joinedDate: String profilePicture: String cv: String userDepartmentId: Int): Faculty!
  updateFaculty(id: Int! name: String email: String phone: String address: String designation: String qualification: String specialization: String status: String joinedDate: String profilePicture: String cv: String userDepartmentId: Int): Faculty!
  deleteFaculty(id: Int!): Boolean!
  
  saveAttendance(input: AttendanceInput!): ClassSessionType!
  updateClassSession(sessionId: Int!, input: SessionUpdateInput!): ClassSessionType!
  deleteClassSession(sessionId: Int!): Boolean!
  saveBatchPreference(batchId: Int! selectedSemester: String statusFilter: String classroomStatusFilter: String): BatchPreference!
}
`;
