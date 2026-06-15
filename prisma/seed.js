#!/usr/bin/env node

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { PrismaClient } = require('@prisma/client');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const bcrypt = require('bcryptjs');

if (!process.env.DATABASE_URL) {
  console.error('❌ DATABASE_URL is missing in .env');
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// ============================================================
// CONFIGURATION
// ============================================================

const ROLES = [
  {
    name: 'SYSTEM_ADMIN',
    description: 'Full system access with all permissions',
  },
  { name: 'ADMIN', description: 'Administrator with extensive permissions' },
  { name: 'COORDINATOR', description: 'Department coordinator' },
  { name: 'COUNSELOR', description: 'Student counselor' },
  { name: 'TU_ADMIN', description: 'TU administrator' },
  { name: 'FACILITY_ADMIN', description: 'Facility manager' },
  { name: 'IT_ADMIN', description: 'IT department administrator' },
  { name: 'LIBRARIAN', description: 'Library manager' },
  { name: 'GENERAL_STAFF', description: 'General staff member' },
  { name: 'STUDENT', description: 'Student user' },
  { name: 'FACULTY', description: 'Teaching faculty' },
  { name: 'PARENT', description: 'Student parent/guardian' },
];

const PERMISSIONS = [
  // Dashboard
  {
    name: 'dashboard:read',
    resource: 'dashboard',
    action: 'read',
    description: 'View dashboard',
    category: 'Dashboard',
  },

  // Users
  {
    name: 'users:read',
    resource: 'users',
    action: 'read',
    description: 'View users',
    category: 'User Management',
  },
  {
    name: 'users:create',
    resource: 'users',
    action: 'create',
    description: 'Create users',
    category: 'User Management',
  },
  {
    name: 'users:update',
    resource: 'users',
    action: 'update',
    description: 'Update users',
    category: 'User Management',
  },
  {
    name: 'users:delete',
    resource: 'users',
    action: 'delete',
    description: 'Delete users',
    category: 'User Management',
  },

  // Roles
  {
    name: 'roles:read',
    resource: 'roles',
    action: 'read',
    description: 'View roles',
    category: 'Role Management',
  },
  {
    name: 'roles:create',
    resource: 'roles',
    action: 'create',
    description: 'Create roles',
    category: 'Role Management',
  },
  {
    name: 'roles:update',
    resource: 'roles',
    action: 'update',
    description: 'Update roles',
    category: 'Role Management',
  },
  {
    name: 'roles:delete',
    resource: 'roles',
    action: 'delete',
    description: 'Delete roles',
    category: 'Role Management',
  },

  // Permissions
  {
    name: 'permissions:read',
    resource: 'permissions',
    action: 'read',
    description: 'View permissions',
    category: 'Permission Management',
  },
  {
    name: 'permissions:create',
    resource: 'permissions',
    action: 'create',
    description: 'Create permissions',
    category: 'Permission Management',
  },
  {
    name: 'permissions:update',
    resource: 'permissions',
    action: 'update',
    description: 'Update permissions',
    category: 'Permission Management',
  },
  {
    name: 'permissions:delete',
    resource: 'permissions',
    action: 'delete',
    description: 'Delete permissions',
    category: 'Permission Management',
  },

  // Departments
  {
    name: 'departments:read',
    resource: 'departments',
    action: 'read',
    description: 'View departments',
    category: 'Department Management',
  },
  {
    name: 'departments:create',
    resource: 'departments',
    action: 'create',
    description: 'Create departments',
    category: 'Department Management',
  },
  {
    name: 'departments:update',
    resource: 'departments',
    action: 'update',
    description: 'Update departments',
    category: 'Department Management',
  },
  {
    name: 'departments:delete',
    resource: 'departments',
    action: 'delete',
    description: 'Delete departments',
    category: 'Department Management',
  },

  // Batches
  {
    name: 'batches:read',
    resource: 'batches',
    action: 'read',
    description: 'View batches',
    category: 'Batch Management',
  },
  {
    name: 'batches:create',
    resource: 'batches',
    action: 'create',
    description: 'Create batches',
    category: 'Batch Management',
  },
  {
    name: 'batches:update',
    resource: 'batches',
    action: 'update',
    description: 'Update batches',
    category: 'Batch Management',
  },
  {
    name: 'batches:delete',
    resource: 'batches',
    action: 'delete',
    description: 'Delete batches',
    category: 'Batch Management',
  },

  // Faculty
  {
    name: 'faculty:read',
    resource: 'faculty',
    action: 'read',
    description: 'View faculty',
    category: 'Faculty Management',
  },
  {
    name: 'faculty:create',
    resource: 'faculty',
    action: 'create',
    description: 'Create faculty',
    category: 'Faculty Management',
  },
  {
    name: 'faculty:update',
    resource: 'faculty',
    action: 'update',
    description: 'Update faculty',
    category: 'Faculty Management',
  },
  {
    name: 'faculty:delete',
    resource: 'faculty',
    action: 'delete',
    description: 'Delete faculty',
    category: 'Faculty Management',
  },

  // Exams
  {
    name: 'exam:read',
    resource: 'exam',
    action: 'read',
    description: 'View exams',
    category: 'Exam Management',
  },
  {
    name: 'exam:create',
    resource: 'exam',
    action: 'create',
    description: 'Create exams',
    category: 'Exam Management',
  },
  {
    name: 'exam:update',
    resource: 'exam',
    action: 'update',
    description: 'Update exams',
    category: 'Exam Management',
  },
  {
    name: 'exam:delete',
    resource: 'exam',
    action: 'delete',
    description: 'Delete exams',
    category: 'Exam Management',
  },
  {
    name: 'exam:results',
    resource: 'exam',
    action: 'manage',
    description: 'Manage exam results',
    category: 'Exam Management',
  },
  {
    name: 'internal_exam:read',
    resource: 'internal exam',
    action: 'read',
    description: 'View internal exams',
    category: 'Exam Management',
  },

  // Admission
  {
    name: 'admission:read',
    resource: 'admission',
    action: 'read',
    description: 'View admissions',
    category: 'Admission Management',
  },
  {
    name: 'admission:create',
    resource: 'admission',
    action: 'create',
    description: 'Create admissions',
    category: 'Admission Management',
  },
  {
    name: 'admission:update',
    resource: 'admission',
    action: 'update',
    description: 'Update admissions',
    category: 'Admission Management',
  },
  {
    name: 'admission:delete',
    resource: 'admission',
    action: 'delete',
    description: 'Delete admissions',
    category: 'Admission Management',
  },
  {
    name: 'admission:status',
    resource: 'admission',
    action: 'manage',
    description: 'Manage application status',
    category: 'Admission Management',
  },

  // Reports
  {
    name: 'report:read',
    resource: 'report',
    action: 'read',
    description: 'View reports',
    category: 'Reports',
  },
  {
    name: 'report:create',
    resource: 'report',
    action: 'create',
    description: 'Create reports',
    category: 'Reports',
  },

  // Settings
  {
    name: 'settings:read',
    resource: 'settings',
    action: 'read',
    description: 'View settings',
    category: 'Settings',
  },
  {
    name: 'settings:update',
    resource: 'settings',
    action: 'update',
    description: 'Update settings',
    category: 'Settings',
  },
  {
    name: 'system:manage',
    resource: 'system',
    action: 'manage',
    description: 'Manage system',
    category: 'Settings',
  },

  // Profile
  {
    name: 'own_data:read',
    resource: 'own_data',
    action: 'read',
    description: 'View own data',
    category: 'Profile',
  },
  {
    name: 'own_data:update',
    resource: 'own_data',
    action: 'update',
    description: 'Update own data',
    category: 'Profile',
  },
];

const ROLE_PERMISSIONS = {
  SYSTEM_ADMIN: PERMISSIONS.map((p) => p.name),

  ADMIN: [
    'dashboard:read',
    'users:read',
    'users:create',
    'users:update',
    'roles:read',
    'permissions:read',
    'departments:read',
    'departments:create',
    'departments:update',
    'batches:read',
    'batches:create',
    'batches:update',
    'faculty:read',
    'faculty:create',
    'faculty:update',
    'exam:read',
    'admission:read',
    'report:read',
    'report:create',
    'settings:read',
    'settings:update',
    'own_data:read',
    'own_data:update',
  ],

  COORDINATOR: [
    'dashboard:read',
    'departments:read',
    'departments:create',
    'departments:update',
    'batches:read',
    'batches:create',
    'batches:update',
    'batches:delete',
    'faculty:read',
    'report:read',
    'own_data:read',
    'own_data:update',
  ],

  COUNSELOR: [
    'dashboard:read',
    'admission:read',
    'admission:create',
    'admission:update',
    'admission:status',
    'report:read',
    'own_data:read',
    'own_data:update',
  ],

  TU_ADMIN: [
    'dashboard:read',
    'exam:read',
    'exam:create',
    'exam:update',
    'exam:delete',
    'exam:results',
    'internal_exam:read',
    'report:read',
    'report:create',
    'own_data:read',
    'own_data:update',
  ],

  FACILITY_ADMIN: [
    'dashboard:read',
    'departments:read',
    'batches:read',
    'report:read',
    'own_data:read',
    'own_data:update',
  ],

  IT_ADMIN: [
    'dashboard:read',
    'users:read',
    'users:update',
    'report:read',
    'settings:read',
    'settings:update',
    'system:manage',
    'own_data:read',
    'own_data:update',
  ],

  LIBRARIAN: [
    'dashboard:read',
    'report:read',
    'own_data:read',
    'own_data:update',
  ],

  GENERAL_STAFF: ['dashboard:read', 'own_data:read', 'own_data:update'],

  STUDENT: ['dashboard:read', 'own_data:read', 'own_data:update'],

  FACULTY: [
    'dashboard:read',
    'faculty:read',
    'own_data:read',
    'own_data:update',
  ],

  PARENT: ['dashboard:read', 'own_data:read', 'own_data:update'],
};

const USERS = [
  {
    name: 'System Administrator',
    email: 'admin@example.com',
    password: 'Admin@123',
    phone: '+1 (555) 000-0001',
    address: '123 Admin Tower, NY',
    profilePicture:
      'https://ui-avatars.com/api/?name=System+Admin&background=6366f1&color=fff',
    role: 'SYSTEM_ADMIN',
  },
  {
    name: 'John Coordinator',
    email: 'coordinator@example.com',
    password: 'Coordinator@123',
    phone: '+1 (555) 000-0002',
    address: '200 Academic Hall, Boston',
    profilePicture:
      'https://ui-avatars.com/api/?name=John+Coordinator&background=10b981&color=fff',
    role: 'COORDINATOR',
  },
  {
    name: 'Sarah Counselor',
    email: 'counselor@example.com',
    password: 'Counselor@123',
    phone: '+1 (555) 000-0003',
    address: '300 Student Center, Chicago',
    profilePicture:
      'https://ui-avatars.com/api/?name=Sarah+Counselor&background=3b82f6&color=fff',
    role: 'COUNSELOR',
  },
  {
    name: 'Robert TU Admin',
    email: 'tuadmin@example.com',
    password: 'TUAdmin@123',
    phone: '+1 (555) 000-0004',
    address: '400 TU Building, Seattle',
    profilePicture:
      'https://ui-avatars.com/api/?name=Robert+TU&background=ef4444&color=fff',
    role: 'TU_ADMIN',
  },
  {
    name: 'Jennifer Facility',
    email: 'facilityadmin@example.com',
    password: 'Facility@123',
    phone: '+1 (555) 000-0005',
    address: '500 Facility Center, Denver',
    profilePicture:
      'https://ui-avatars.com/api/?name=Jennifer+Facility&background=f59e0b&color=fff',
    role: 'FACILITY_ADMIN',
  },
  {
    name: 'David IT Admin',
    email: 'itadmin@example.com',
    password: 'ITAdmin@123',
    phone: '+1 (555) 000-0006',
    address: '600 IT Building, Portland',
    profilePicture:
      'https://ui-avatars.com/api/?name=David+IT&background=8b5cf6&color=fff',
    role: 'IT_ADMIN',
  },
  {
    name: 'Lisa Librarian',
    email: 'librarian@example.com',
    password: 'Librarian@123',
    phone: '+1 (555) 000-0007',
    address: '700 Library, Miami',
    profilePicture:
      'https://ui-avatars.com/api/?name=Lisa+Librarian&background=ec4899&color=fff',
    role: 'LIBRARIAN',
  },
  {
    name: 'James Faculty',
    email: 'faculty@example.com',
    password: 'Faculty@123',
    phone: '+1 (555) 000-0008',
    address: '800 Faculty Office, Atlanta',
    profilePicture:
      'https://ui-avatars.com/api/?name=James+Faculty&background=14b8a6&color=fff',
    role: 'FACULTY',
  },
  {
    name: 'Mary Student',
    email: 'student@example.com',
    password: 'Student@123',
    phone: '+1 (555) 000-0009',
    address: '900 Dormitory, Las Vegas',
    profilePicture:
      'https://ui-avatars.com/api/?name=Mary+Student&background=6b7280&color=fff',
    role: 'STUDENT',
  },
  {
    name: 'David Parent',
    email: 'parent@example.com',
    password: 'Parent@123',
    phone: '+1 (555) 000-0010',
    address: '1000 Family Home, Phoenix',
    profilePicture:
      'https://ui-avatars.com/api/?name=David+Parent&background=6366f1&color=fff',
    role: 'PARENT',
  },
  {
    name: 'Staff User',
    email: 'staff@example.com',
    password: 'Staff@123',
    phone: '+1 (555) 000-0011',
    address: '1100 Staff Office, SF',
    profilePicture:
      'https://ui-avatars.com/api/?name=Staff+User&background=8b5cf6&color=fff',
    role: 'GENERAL_STAFF',
  },
];

// ============================================================
// HELPER FUNCTIONS
// ============================================================

async function createRoles() {
  console.log('\n📝 Creating roles...');
  for (const role of ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role,
    });
    console.log(`  ✅ ${role.name}`);
  }
  console.log(`  📊 Total: ${await prisma.role.count()} roles`);
}

async function createPermissions() {
  console.log('\n🔐 Creating permissions...');
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { name: perm.name },
      update: {
        description: perm.description,
        resource: perm.resource,
        action: perm.action,
        category: perm.category,
      },
      create: perm,
    });
  }
  console.log(`  ✅ ${await prisma.permission.count()} permissions created`);
}

async function assignPermissionsToRoles() {
  console.log('\n🔗 Assigning permissions to roles...');
  const roles = await prisma.role.findMany();
  const permissions = await prisma.permission.findMany();

  const permMap = {};
  permissions.forEach((p) => {
    permMap[p.name] = p;
  });

  for (const role of roles) {
    const permNames = ROLE_PERMISSIONS[role.name] || [
      'dashboard:read',
      'own_data:read',
    ];
    let count = 0;

    for (const name of permNames) {
      const perm = permMap[name];
      if (perm) {
        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: { roleId: role.id, permissionId: perm.id },
          },
          update: {},
          create: { roleId: role.id, permissionId: perm.id },
        });
        count++;
      }
    }
    console.log(`  ✅ ${role.name}: ${count} permissions`);
  }
}

async function createUsers() {
  console.log('\n👥 Creating users...');
  const roles = await prisma.role.findMany();
  const roleMap = {};
  roles.forEach((r) => {
    roleMap[r.name] = r;
  });

  for (const u of USERS) {
    const role = roleMap[u.role];
    if (!role) {
      console.error(`  ❌ Role ${u.role} not found`);
      continue;
    }

    const hashedPassword = await bcrypt.hash(u.password, 12);

    await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        phone: u.phone,
        address: u.address,
        profilePicture: u.profilePicture,
        roleId: role.id,
      },
      create: {
        name: u.name,
        email: u.email,
        password: hashedPassword,
        phone: u.phone,
        address: u.address,
        profilePicture: u.profilePicture,
        status: 'active',
        roleId: role.id,
      },
    });
    console.log(`  ✅ ${u.name} (${u.email}) - ${u.role}`);
  }
  console.log(`  📊 Total: ${await prisma.user.count()} users`);
}

async function displayLoginInfo() {
  console.log('\n' + '='.repeat(60));
  console.log('📋 LOGIN CREDENTIALS');
  console.log('='.repeat(60));

  for (const u of USERS) {
    console.log(`  ${u.email} / ${u.password} → ${u.role}`);
  }

  console.log('='.repeat(60));
}

// ============================================================
// MAIN
// ============================================================

async function main() {
  console.log('🌱 Starting seed...\n' + '='.repeat(50));

  await createRoles();
  await createPermissions();
  await assignPermissionsToRoles();
  await createUsers();

  console.log('\n' + '='.repeat(50));
  console.log('✅ Seed completed!');
  console.log('='.repeat(50));

  await displayLoginInfo();
}

main()
  .catch((e) => {
    console.error('\n❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
