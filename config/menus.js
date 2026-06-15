// config/menus.js
export const menuConfig = [
  {
    id: 1,
    name: 'Dashboard',
    path: '/dashboard',
    icon: 'LayoutDashboard',
    permission: { resource: 'dashboard', action: 'read' },
    children: [],
  },
  {
    id: 2,
    name: 'User Management',
    path: '/dashboard/users',
    icon: 'Users',
    permission: { resource: 'users', action: 'read' },
    children: [],
  },
  {
    id: 3,
    name: 'Roles',
    path: '/dashboard/roles',
    icon: 'Shield',
    description: 'Manage user roles and permissions',
    permission: { resource: 'roles', action: 'read' },
  },
  {
    id: 4,
    name: 'Permissions',
    path: '/dashboard/permissions',
    icon: 'Key',
    description: 'Manage system permissions',
    permission: { resource: 'permissions', action: 'read' },
  },
  {
    id: 5,
    name: 'Departments',
    path: '/dashboard/departments',
    icon: 'Folder',
    description: 'Manage Departments',
    permission: { resource: 'departments', action: 'read' },
  },
  {
    id: 6,
    name: 'Batches',
    path: '/dashboard/batches',
    icon: 'Group',
    description: 'Manage Batches',
    permission: { resource: 'batches', action: 'read' },
  },

  {
    id: 8,
    name: 'Faculty',
    path: '/dashboard/faculty',
    icon: 'User',
    description: 'Manage Faculty',
    permission: { resource: 'faculty', action: 'read' },
  },
  {
    id: 11,
    name: 'Classroom',
    path: '/dashboard/classroom',
    icon: 'User',
    description: 'Manage Classroom',
    permission: { resource: 'classroom', action: 'read' },
  },
  {
    id: 9,
    name: 'Exam Management',
    path: '#',
    icon: 'FileText',
    permission: { resource: 'exam', action: 'read' },
    children: [
      {
        id: 91,
        name: 'Internal Exams',
        path: '/dashboard/exams/internal',
        icon: 'FileText',
        description: 'View all admission applications',
        permission: { resource: 'internal exam', action: 'read' },
      },
    ],
  },

  {
    id: 10,
    name: 'Admission Management',
    path: '#',
    icon: 'Admission',
    permission: { resource: 'admission', action: 'read' },
    children: [
      {
        id: 101,
        name: 'Preadmission Applications',
        path: '/dashboard/admission/preadmission',
        icon: 'FileText',
        description: 'View all admission applications',
        permission: { resource: 'admission', action: 'read' },
      },
    ],
  },
];

/**
 * Check if user has permission for a menu item
 * @param {Array} userPermissions - Array of permission strings (e.g., ['users:read', 'roles:create'])
 * @param {Object} menuPermission - Permission object with resource and action
 * @returns {boolean} - True if user has permission
 */
export function hasMenuPermission(userPermissions, menuPermission) {
  if (!menuPermission) return true;
  if (!userPermissions || !Array.isArray(userPermissions)) return false;

  const requiredPermission = `${menuPermission.resource}:${menuPermission.action}`;
  return userPermissions.includes(requiredPermission);
}

/**
 * Filter menu based on user permissions
 * @param {Array} menu - Menu configuration array
 * @param {Array} userPermissions - Array of permission strings
 * @returns {Array} - Filtered menu array
 */
export function filterMenuByPermissions(menu, userPermissions) {
  // Debug logging
  console.log('filterMenuByPermissions called with:', {
    menuLength: menu?.length,
    userPermissions,
  });

  if (!menu || !Array.isArray(menu)) {
    console.log('Menu is not an array');
    return [];
  }

  if (!userPermissions || !Array.isArray(userPermissions)) {
    console.log('User permissions is not an array');
    return [];
  }

  const filtered = menu
    .map((item) => {
      // Create a copy to avoid mutating original
      const itemCopy = { ...item };

      // Check if user has permission for this menu item
      const hasPermission = hasMenuPermission(
        userPermissions,
        itemCopy.permission
      );

      if (!hasPermission) {
        console.log(`User lacks permission for menu: ${itemCopy.name}`);
        return null;
      }

      // If item has children, filter them too
      if (itemCopy.children && itemCopy.children.length > 0) {
        const filteredChildren = itemCopy.children
          .map((child) => {
            const childCopy = { ...child };
            const hasChildPermission = hasMenuPermission(
              userPermissions,
              childCopy.permission
            );
            return hasChildPermission ? childCopy : null;
          })
          .filter(Boolean);

        // Only include parent if it has visible children
        if (filteredChildren.length > 0) {
          return { ...itemCopy, children: filteredChildren };
        }

        // If parent has no accessible children, don't show it
        console.log(`Parent menu ${itemCopy.name} has no accessible children`);
        return null;
      }

      return itemCopy;
    })
    .filter(Boolean);

  console.log(
    'Filtered menus result:',
    filtered.map((m) => m.name)
  );
  return filtered;
}
