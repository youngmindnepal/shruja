// hooks/usePermissions.js
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';

export function usePermissions() {
  const { data: session, status } = useSession();
  const [permissions, setPermissions] = useState([]);
  const [userRole, setUserRole] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchPermissions() {
      if (status !== 'authenticated' || !session) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await fetch('/api/graphql', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: `
              query GetUserPermissions {
                me {
                  role {
                    name
                    permissions {
                      permission {
                        resource
                        action
                      }
                    }
                  }
                  userPermissionOverrides {
                    permission {
                      resource
                      action
                    }
                    isGranted
                  }
                }
              }
            `,
          }),
        });

        const result = await response.json();

        if (result.errors) {
          throw new Error(result.errors[0].message);
        }

        const userData = result.data?.me;

        if (userData) {
          setUserRole(userData.role?.name || null);

          const rolePermissions =
            userData.role?.permissions?.map(
              (rp) => `${rp.permission.resource}:${rp.permission.action}`
            ) || [];

          const overrides = userData.userPermissionOverrides || [];
          const overrideMap = new Map();

          overrides.forEach((override) => {
            const key = `${override.permission.resource}:${override.permission.action}`;
            overrideMap.set(key, override.isGranted);
          });

          const finalPermissions = new Set(rolePermissions);

          overrideMap.forEach((isGranted, permission) => {
            if (isGranted) {
              finalPermissions.add(permission);
            } else {
              finalPermissions.delete(permission);
            }
          });

          setPermissions(Array.from(finalPermissions));
        }
      } catch (error) {
        console.error('Failed to fetch permissions:', error);
        setPermissions([]);
        setUserRole(null);
      } finally {
        setIsLoading(false);
      }
    }

    fetchPermissions();
  }, [status, session]);

  const can = useCallback(
    (resource, action) => {
      if (userRole === 'SYSTEM_ADMIN') return true;
      return permissions.includes(`${resource}:${action}`);
    },
    [permissions, userRole]
  );

  return {
    permissions,
    userRole,
    isLoading,
    can,
    hasPermission: can,
  };
}
