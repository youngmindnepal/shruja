// components/dashboard/Sidebar.jsx
'use client';

import Link from 'next/link';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import * as Icons from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { menuConfig, filterMenuByPermissions } from '@/config/menus';

// ============================================
// CACHE CONFIGURATION
// ============================================
const STORAGE_KEYS = {
  OPEN_MENUS: 'sidebar_open_menus',
  COLLAPSED: 'sidebar_collapsed',
};

// In-memory cache for filtered menus (avoids recalculating)
let menuCache = {
  permissions: null,
  userRole: null,
  result: null,
  timestamp: 0,
};

const MENU_CACHE_TTL = 60000; // 1 minute

// Cache for icon rendering
const iconCache = new Map();

// Read from localStorage with error handling
function readFromStorage(key, defaultValue) {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : defaultValue;
  } catch {
    return defaultValue;
  }
}

// Write to localStorage with debounce
const storageWriteQueue = new Map();
let storageWriteTimeout = null;

function writeToStorage(key, value) {
  storageWriteQueue.set(key, value);

  if (storageWriteTimeout) clearTimeout(storageWriteTimeout);

  storageWriteTimeout = setTimeout(() => {
    try {
      storageWriteQueue.forEach((val, k) => {
        localStorage.setItem(k, JSON.stringify(val));
      });
      storageWriteQueue.clear();
    } catch (error) {
      console.error('Error writing to localStorage:', error);
    }
    storageWriteTimeout = null;
  }, 300);
}

export default function Sidebar({ session: propSession }) {
  const { data: clientSession, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const {
    permissions,
    userRole,
    isLoading: permissionsLoading,
  } = usePermissions();
  const session = propSession || clientSession;

  // UI States
  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isMedium, setIsMedium] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [openMenus, setOpenMenus] = useState({});

  // Scroll position ref
  const scrollContainerRef = useRef(null);
  const scrollPositionRef = useRef(0);
  const shouldRestoreScroll = useRef(false);

  // Hover states
  const [hoveredMenu, setHoveredMenu] = useState(null);
  const [hoveredBottomItem, setHoveredBottomItem] = useState(null);
  const [submenuPosition, setSubmenuPosition] = useState({ top: 0, left: 0 });
  const [bottomTooltipPosition, setBottomTooltipPosition] = useState({
    top: 0,
    left: 0,
  });

  // Refs
  const menuRefs = useRef({});
  const bottomProfileRef = useRef(null);
  const bottomLogoutRef = useRef(null);
  const timeoutRef = useRef(null);
  const bottomTimeoutRef = useRef(null);
  const sidebarRef = useRef(null);
  const prevPathnameRef = useRef(pathname);

  // Derived state
  const isLargeScreen = !isMobile && !isMedium;
  const isOverlayMode = isMobile || isMedium;
  const sidebarWidth = collapsed && isLargeScreen ? 80 : 280;

  const userName = session?.user?.name || 'User';
  const userEmail = session?.user?.email || 'user@example.com';
  const userProfilePicture = session?.user?.profilePicture;

  // Safe display role name
  const displayRole = useMemo(() => {
    if (!userRole) return 'User';
    if (typeof userRole !== 'string') return 'User';
    return userRole.replace(/_/g, ' ');
  }, [userRole]);

  // Load localStorage values only after mount
  useEffect(() => {
    const savedOpenMenus = readFromStorage(STORAGE_KEYS.OPEN_MENUS, {});
    const savedCollapsed = readFromStorage(STORAGE_KEYS.COLLAPSED, false);

    setOpenMenus(savedOpenMenus);
    setCollapsed(savedCollapsed);
    setMounted(true);
    setHydrated(true);
  }, []);

  // Save openMenus to localStorage
  useEffect(() => {
    if (hydrated) {
      writeToStorage(STORAGE_KEYS.OPEN_MENUS, openMenus);
    }
  }, [openMenus, hydrated]);

  // Save collapsed state
  useEffect(() => {
    if (hydrated) {
      writeToStorage(STORAGE_KEYS.COLLAPSED, collapsed);
    }
  }, [collapsed, hydrated]);

  // Filter menus based on permissions
  const filteredMenus = useMemo(() => {
    if (permissionsLoading || !permissions || permissions.length === 0) {
      if (
        menuCache.result &&
        Date.now() - menuCache.timestamp < MENU_CACHE_TTL
      ) {
        return menuCache.result;
      }
      return [];
    }

    if (userRole === 'SYSTEM_ADMIN') {
      menuCache = {
        permissions,
        userRole,
        result: menuConfig,
        timestamp: Date.now(),
      };
      return menuConfig;
    }

    const permissionsKey = JSON.stringify(permissions);
    if (
      menuCache.permissions === permissionsKey &&
      menuCache.userRole === userRole &&
      Date.now() - menuCache.timestamp < MENU_CACHE_TTL
    ) {
      return menuCache.result;
    }

    const result = filterMenuByPermissions(menuConfig, permissions);
    menuCache = {
      permissions: permissionsKey,
      userRole,
      result,
      timestamp: Date.now(),
    };
    return result;
  }, [permissions, permissionsLoading, userRole]);

  // Screen size detection
  useEffect(() => {
    if (!mounted) return;

    let debounceTimer;
    const checkScreenSize = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        const width = window.innerWidth;
        setIsMobile(width < 768);
        setIsMedium(width >= 768 && width < 1024);
      }, 100);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => {
      window.removeEventListener('resize', checkScreenSize);
      clearTimeout(debounceTimer);
    };
  }, [mounted]);

  // Close sidebar on escape
  useEffect(() => {
    if (!mounted) return;

    const handleEsc = (e) => {
      if (e.key === 'Escape' && isSidebarOpen && isOverlayMode) {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOverlayMode, isSidebarOpen, mounted]);

  // Body scroll lock for mobile
  useEffect(() => {
    if (!mounted) return;

    if (isSidebarOpen && isOverlayMode) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isSidebarOpen, isOverlayMode, mounted]);

  // Auto-open parent menu on navigation
  useEffect(() => {
    if (!hydrated || filteredMenus.length === 0) return;
    if (prevPathnameRef.current === pathname) return;

    prevPathnameRef.current = pathname;

    setOpenMenus((prev) => {
      const updated = { ...prev };
      let changed = false;

      filteredMenus.forEach((menu) => {
        if (menu.children?.length > 0) {
          const isActive = menu.children.some(
            (child) =>
              pathname === child.path || pathname.startsWith(child.path + '/')
          );
          if (isActive && !updated[menu.id]) {
            updated[menu.id] = true;
            changed = true;
          }
        }
      });

      return changed ? updated : prev;
    });
  }, [pathname, hydrated, filteredMenus]);

  // Save scroll position
  const saveScrollPosition = useCallback(() => {
    if (scrollContainerRef.current) {
      scrollPositionRef.current = scrollContainerRef.current.scrollTop;
      shouldRestoreScroll.current = true;
    }
  }, []);

  // Restore scroll position
  useEffect(() => {
    if (shouldRestoreScroll.current && scrollContainerRef.current) {
      requestAnimationFrame(() => {
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = scrollPositionRef.current;
          shouldRestoreScroll.current = false;
        }
      });
    }
  });

  const handleToggleCollapse = useCallback(() => {
    saveScrollPosition();
    setCollapsed((prev) => !prev);
  }, [saveScrollPosition]);

  const toggleMenu = useCallback(
    (menuId) => {
      saveScrollPosition();
      setOpenMenus((prev) => ({
        ...prev,
        [menuId]: !prev[menuId],
      }));
    },
    [saveScrollPosition]
  );

  const handleLogout = useCallback(async () => {
    localStorage.removeItem(STORAGE_KEYS.OPEN_MENUS);
    localStorage.removeItem(STORAGE_KEYS.COLLAPSED);
    menuCache = {
      permissions: null,
      userRole: null,
      result: null,
      timestamp: 0,
    };
    iconCache.clear();

    await signOut({ redirect: false });
    router.push('/login');
  }, [router]);

  // Memoized icon renderer with cache
  const renderIcon = useCallback((iconName, size = 20) => {
    if (!iconName) return <Icons.Circle size={size} />;

    const cacheKey = `${iconName}:${size}`;
    if (iconCache.has(cacheKey)) {
      const Icon = iconCache.get(cacheKey);
      return <Icon size={size} strokeWidth={1.5} />;
    }

    const Icon = Icons[iconName];
    if (Icon) {
      iconCache.set(cacheKey, Icon);
      return <Icon size={size} strokeWidth={1.5} />;
    }
    return <Icons.Circle size={size} />;
  }, []);

  // Memoized position calculators
  const calculateSubmenuPosition = useCallback((menuElement) => {
    if (!menuElement) return { top: 0, left: 0 };
    const rect = menuElement.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const submenuHeight = 400;

    let leftPosition = rect.right + 12;
    let topPosition = rect.top - 8;

    if (leftPosition + 280 > viewportWidth - 10) {
      leftPosition = rect.left - 280 - 12;
    }
    if (topPosition + submenuHeight > viewportHeight - 20) {
      topPosition = viewportHeight - submenuHeight - 20;
    }
    if (topPosition < 10) topPosition = 10;

    return { top: topPosition, left: leftPosition };
  }, []);

  const calculateTooltipPosition = useCallback(
    (element, tooltipWidth, tooltipHeight) => {
      if (!element) return { top: 0, left: 0 };
      const rect = element.getBoundingClientRect();
      const viewportHeight = window.innerHeight;

      let leftPosition = rect.right + 12;
      let topPosition = rect.top + rect.height / 2 - tooltipHeight / 2;

      if (leftPosition + tooltipWidth > window.innerWidth - 10) {
        leftPosition = rect.left - tooltipWidth - 12;
      }
      if (topPosition + tooltipHeight > viewportHeight - 10) {
        topPosition = viewportHeight - tooltipHeight - 10;
      }
      if (topPosition < 10) topPosition = 10;

      return { top: topPosition, left: leftPosition };
    },
    []
  );

  const handleMouseEnter = useCallback(
    (menuId, hasChildren) => {
      if (collapsed && isLargeScreen) {
        if (hasChildren) {
          clearTimeout(timeoutRef.current);
          const menuElement = menuRefs.current[menuId];
          if (menuElement) {
            setSubmenuPosition(calculateSubmenuPosition(menuElement));
            setHoveredMenu(menuId);
          }
        } else {
          setHoveredMenu(null);
        }
      }
    },
    [collapsed, isLargeScreen, calculateSubmenuPosition]
  );

  const handleMouseLeave = useCallback(() => {
    if (collapsed && isLargeScreen) {
      timeoutRef.current = setTimeout(() => setHoveredMenu(null), 200);
    }
  }, [collapsed, isLargeScreen]);

  const handleSubmenuMouseEnter = useCallback(
    () => clearTimeout(timeoutRef.current),
    []
  );
  const handleSubmenuMouseLeave = useCallback(() => setHoveredMenu(null), []);

  const handleProfileMouseEnter = useCallback(() => {
    if (collapsed && isLargeScreen && bottomProfileRef.current) {
      clearTimeout(bottomTimeoutRef.current);
      setBottomTooltipPosition(
        calculateTooltipPosition(bottomProfileRef.current, 224, 200)
      );
      setHoveredBottomItem('profile');
    }
  }, [collapsed, isLargeScreen, calculateTooltipPosition]);

  const handleLogoutMouseEnter = useCallback(() => {
    if (collapsed && isLargeScreen && bottomLogoutRef.current) {
      clearTimeout(bottomTimeoutRef.current);
      setBottomTooltipPosition(
        calculateTooltipPosition(bottomLogoutRef.current, 192, 140)
      );
      setHoveredBottomItem('logout');
    }
  }, [collapsed, isLargeScreen, calculateTooltipPosition]);

  const handleBottomMouseLeave = useCallback(() => {
    if (collapsed && isLargeScreen) {
      bottomTimeoutRef.current = setTimeout(
        () => setHoveredBottomItem(null),
        200
      );
    }
  }, [collapsed, isLargeScreen]);

  const handleTooltipMouseEnter = useCallback(
    () => clearTimeout(bottomTimeoutRef.current),
    []
  );
  const handleTooltipMouseLeave = useCallback(
    () => setHoveredBottomItem(null),
    []
  );

  const handleNavigation = useCallback(
    (path) => {
      saveScrollPosition();
      if (isOverlayMode) setIsSidebarOpen(false);
      router.push(path);
    },
    [isOverlayMode, router, saveScrollPosition]
  );

  const handleMenuClick = useCallback(
    (menu) => {
      if (collapsed && isLargeScreen) {
        if (!menu.children || menu.children.length === 0) {
          handleNavigation(menu.path);
        }
      } else {
        if (menu.children?.length > 0) {
          toggleMenu(menu.id);
        } else {
          handleNavigation(menu.path);
        }
      }
    },
    [collapsed, isLargeScreen, handleNavigation, toggleMenu]
  );

  // Loading state
  if (!mounted || status === 'loading' || permissionsLoading) {
    return (
      <div
        className="h-screen flex flex-col bg-white border-r border-orange-100"
        style={{ width: 280 }}
      >
        <div className="p-4">
          <div className="animate-pulse bg-orange-100 h-10 w-32 rounded-xl" />
        </div>
        <div className="flex-1 p-3 space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="animate-pulse bg-orange-50 h-10 rounded-xl"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!session) return null;

  // Logo Section
  const LogoSection = () => (
    <div className="flex items-center justify-between p-4 border-b border-orange-100">
      {(!collapsed || !isLargeScreen) && (
        <div
          className="cursor-pointer flex items-center gap-3"
          onClick={() => handleNavigation('/dashboard')}
        >
          <div className="relative w-12 h-12 flex-shrink-0">
            <Image
              src="/sruja.png"
              alt="Shruja Solutions"
              fill
              className="rounded-xl object-contain"
              priority
            />
          </div>
          <div>
            <span className="text-lg font-bold text-orange-600">
              SHRUJA SOLUTIONS
            </span>
            <p className="text-xs text-orange-400">Admin Panel</p>
          </div>
        </div>
      )}
      {isLargeScreen && (
        <button
          onClick={handleToggleCollapse}
          className={`p-2 rounded-xl hover:bg-orange-50 transition-all duration-200 ${
            collapsed ? 'mx-auto' : ''
          }`}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <Icons.ChevronRight size={20} className="text-orange-400" />
          ) : (
            <Icons.ChevronLeft size={20} className="text-orange-400" />
          )}
        </button>
      )}
    </div>
  );

  // Menu Item Component
  const MenuItem = ({ menu }) => {
    const hasChildren = menu.children?.length > 0;
    const isActive = !hasChildren && pathname === menu.path;
    const isParentActive =
      hasChildren &&
      menu.children.some(
        (child) =>
          pathname === child.path || pathname.startsWith(child.path + '/')
      );
    const isOpen = openMenus[menu.id];

    const MenuWrapper = ({ children: wrapperChildren }) => {
      if (collapsed && isLargeScreen && !hasChildren && menu.path) {
        return (
          <Link href={menu.path} className="block">
            {wrapperChildren}
          </Link>
        );
      }
      return <>{wrapperChildren}</>;
    };

    return (
      <div>
        <MenuWrapper>
          <div
            ref={(el) => {
              if (el) menuRefs.current[menu.id] = el;
            }}
            onMouseEnter={() => handleMouseEnter(menu.id, hasChildren)}
            onMouseLeave={handleMouseLeave}
            className={`relative flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all duration-200 ${
              isActive || (isParentActive && !collapsed)
                ? 'bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-lg shadow-orange-500/20'
                : 'text-gray-600 hover:text-orange-600 hover:bg-orange-50'
            }`}
            onClick={() => handleMenuClick(menu)}
          >
            {(isActive || (isParentActive && !collapsed)) && (
              <motion.div
                layoutId={`active-${menu.id}`}
                className="absolute left-0 w-1 h-8 bg-gradient-to-b from-orange-400 to-yellow-400 rounded-r-full"
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
              />
            )}
            <div className="transition-transform duration-200 group-hover:scale-110 flex-shrink-0">
              {renderIcon(menu.icon, 20)}
            </div>
            {(!collapsed || !isLargeScreen) && (
              <>
                <span className="text-sm font-medium flex-1 truncate">
                  {menu.name}
                </span>
                {hasChildren && (
                  <motion.div
                    animate={{ rotate: isOpen ? 90 : 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Icons.ChevronRight size={16} className="opacity-40" />
                  </motion.div>
                )}
              </>
            )}
          </div>
        </MenuWrapper>

        <AnimatePresence>
          {(!collapsed || !isLargeScreen) && isOpen && hasChildren && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="ml-9 mt-1 space-y-1 overflow-hidden"
            >
              {menu.children.map((child) => {
                const isChildActive = pathname === child.path;
                return (
                  <div
                    key={child.id}
                    onClick={() => handleNavigation(child.path)}
                    className={`flex items-center gap-3 py-2 px-3 rounded-lg cursor-pointer transition-all duration-200 ${
                      isChildActive
                        ? 'text-orange-600 bg-orange-50 font-medium'
                        : 'text-gray-500 hover:text-orange-500 hover:bg-orange-50/50'
                    }`}
                  >
                    {renderIcon(child.icon, 16)}
                    <span className="text-sm truncate">{child.name}</span>
                    {isChildActive && (
                      <span className="w-1.5 h-1.5 bg-orange-500 rounded-full ml-auto flex-shrink-0" />
                    )}
                  </div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  // Sidebar Content
  const SidebarContent = () => (
    <motion.aside
      ref={sidebarRef}
      initial={false}
      animate={{ width: sidebarWidth }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="relative h-full flex flex-col shadow-xl overflow-hidden bg-white border-r border-orange-100"
    >
      <div className="absolute inset-0 opacity-[0.03]">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
            repeating-linear-gradient(0deg, transparent, transparent 59px, #FDB53F 59px, #FDB53F 60px),
            repeating-linear-gradient(90deg, transparent, transparent 59px, #FDB53F 59px, #FDB53F 60px)
          `,
          }}
        />
      </div>

      <div
        className="absolute top-0 left-0 right-0 h-1"
        style={{
          background: 'linear-gradient(90deg, #FDB53F, #F76B2F, #BF2146)',
        }}
      />

      {/* Role Badge - FIXED: use displayRole which is already safe */}
      {!collapsed && userRole && (
        <div className="px-4 py-2 mx-4 mt-3 rounded-lg bg-orange-50 border border-orange-200 flex-shrink-0">
          <div className="text-xs text-orange-400">Role</div>
          <div className="text-sm font-medium text-gray-700 truncate">
            {displayRole}
          </div>
        </div>
      )}

      <div className="relative z-10 flex-shrink-0">
        <LogoSection />
      </div>

      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-1 relative z-10 custom-scrollbar"
      >
        {filteredMenus.length === 0 ? (
          <div className="text-center py-8">
            <Icons.Lock size={40} className="text-orange-200 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">No accessible menus</p>
          </div>
        ) : (
          filteredMenus.map((menu) => <MenuItem key={menu.id} menu={menu} />)
        )}
      </div>

      <div className="relative z-10 flex-shrink-0 border-t border-orange-100 p-4">
        {!collapsed || !isLargeScreen ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 p-2 rounded-xl bg-orange-50/50">
              <div className="relative flex-shrink-0">
                {userProfilePicture ? (
                  <img
                    src={userProfilePicture}
                    alt={userName}
                    className="w-10 h-10 rounded-xl object-cover ring-2 ring-orange-200"
                  />
                ) : (
                  <div className="w-10 h-10 bg-gradient-to-br from-orange-400 to-red-500 rounded-xl flex items-center justify-center text-white font-semibold shadow-lg shadow-orange-500/20">
                    {userName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full ring-2 ring-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-700 truncate">
                  {userName}
                </p>
                <p className="text-xs text-gray-400 truncate">{userEmail}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 p-2 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 hover:text-red-600 transition-all duration-200"
            >
              <Icons.LogOut size={18} />
              <span className="text-sm font-medium">Logout</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div
              ref={bottomProfileRef}
              className="relative w-12 h-12 mx-auto cursor-pointer"
              onMouseEnter={handleProfileMouseEnter}
              onMouseLeave={handleBottomMouseLeave}
            >
              {userProfilePicture ? (
                <img
                  src={userProfilePicture}
                  alt={userName}
                  className="w-12 h-12 rounded-xl object-cover ring-2 ring-orange-200"
                />
              ) : (
                <div className="w-12 h-12 bg-gradient-to-br from-orange-400 to-red-500 rounded-xl flex items-center justify-center text-white font-semibold text-lg mx-auto shadow-lg shadow-orange-500/20">
                  {userName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full ring-2 ring-white" />
            </div>
            <div
              ref={bottomLogoutRef}
              onMouseEnter={handleLogoutMouseEnter}
              onMouseLeave={handleBottomMouseLeave}
            >
              <button
                onClick={handleLogout}
                className="w-full p-2 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 hover:text-red-600 transition-all duration-200 flex justify-center"
              >
                <Icons.LogOut size={18} />
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.aside>
  );

  return (
    <>
      {mounted && isOverlayMode && !isSidebarOpen && (
        <button
          onClick={() => setIsSidebarOpen(true)}
          className="fixed left-4 top-1/2 -translate-y-1/2 z-50 p-3 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl shadow-2xl shadow-orange-500/30 hover:scale-110 transition-transform"
          aria-label="Open menu"
        >
          <Icons.ChevronRight size={20} className="text-white" />
        </button>
      )}

      {isLargeScreen && <SidebarContent />}

      {mounted && isOverlayMode && (
        <AnimatePresence>
          {isSidebarOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setIsSidebarOpen(false)}
                className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
              />
              <motion.div
                initial={{ x: -300, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -300, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 400, damping: 40 }}
                className="fixed left-0 top-0 h-screen z-50 shadow-2xl"
                style={{ width: 280 }}
              >
                <SidebarContent />
              </motion.div>
            </>
          )}
        </AnimatePresence>
      )}

      {/* Hover Submenu for Collapsed Mode */}
      <AnimatePresence>
        {collapsed &&
          isLargeScreen &&
          hoveredMenu !== null &&
          (() => {
            const hoveredMenuItem = filteredMenus.find(
              (m) => m.id === hoveredMenu
            );
            if (!hoveredMenuItem?.children?.length) return null;

            return (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, x: -10 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.95, x: -10 }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                className="fixed w-80 z-[100]"
                style={{ top: submenuPosition.top, left: submenuPosition.left }}
                onMouseEnter={handleSubmenuMouseEnter}
                onMouseLeave={handleSubmenuMouseLeave}
              >
                <div className="bg-white rounded-2xl shadow-2xl shadow-orange-500/10 border border-orange-200 overflow-hidden">
                  <div className="px-5 py-4 bg-gradient-to-r from-orange-500 to-red-500 border-b border-orange-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                        {renderIcon(hoveredMenuItem.icon, 20)}
                      </div>
                      <p className="font-bold text-white">
                        {hoveredMenuItem.name}
                      </p>
                    </div>
                  </div>
                  <div className="py-2 max-h-[calc(100vh-200px)] overflow-y-auto">
                    {hoveredMenuItem.children.map((child) => {
                      const isChildActive = pathname === child.path;
                      return (
                        <Link key={child.id} href={child.path}>
                          <div
                            className={`mx-2 my-1 flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer ${
                              isChildActive
                                ? 'bg-orange-50 text-orange-600'
                                : 'text-gray-600 hover:bg-orange-50 hover:text-orange-500'
                            }`}
                          >
                            {renderIcon(child.icon, 18)}
                            <span className="text-sm font-medium">
                              {child.name}
                            </span>
                            {isChildActive && (
                              <span className="w-2 h-2 bg-orange-500 rounded-full ml-auto" />
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            );
          })()}
      </AnimatePresence>

      {/* Profile Tooltip - FIXED: use displayRole */}
      <AnimatePresence>
        {collapsed && isLargeScreen && hoveredBottomItem === 'profile' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, x: -5 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9, x: -5 }}
            className="fixed z-[100] w-56"
            style={{
              top: bottomTooltipPosition.top,
              left: bottomTooltipPosition.left,
            }}
            onMouseEnter={handleTooltipMouseEnter}
            onMouseLeave={handleTooltipMouseLeave}
          >
            <div className="bg-white rounded-xl shadow-2xl shadow-orange-500/10 border border-orange-200 overflow-hidden">
              <div className="px-4 py-3 bg-gradient-to-r from-orange-50 to-red-50 border-b border-orange-100">
                <span className="text-xs font-semibold text-orange-600">
                  User Profile
                </span>
              </div>
              <div className="px-4 py-3 space-y-2">
                <div>
                  <p className="text-xs text-gray-400">Name</p>
                  <p className="text-sm font-medium text-gray-700">
                    {userName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Email</p>
                  <p className="text-xs text-gray-500">{userEmail}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Role</p>
                  <p className="text-xs font-medium text-orange-600">
                    {displayRole}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Logout Tooltip */}
      <AnimatePresence>
        {collapsed && isLargeScreen && hoveredBottomItem === 'logout' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, x: -5 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9, x: -5 }}
            className="fixed z-[100] w-48"
            style={{
              top: bottomTooltipPosition.top,
              left: bottomTooltipPosition.left,
            }}
            onMouseEnter={handleTooltipMouseEnter}
            onMouseLeave={handleTooltipMouseLeave}
          >
            <div className="bg-white rounded-xl shadow-2xl shadow-red-500/10 border border-red-200 overflow-hidden">
              <div className="px-4 py-3 bg-gradient-to-r from-red-50 to-red-100 border-b border-red-100">
                <span className="text-xs font-semibold text-red-500">
                  Logout
                </span>
              </div>
              <div className="px-4 py-3">
                <p className="text-xs text-gray-500 mb-3">
                  Are you sure you want to logout?
                </p>
                <button
                  onClick={handleLogout}
                  className="w-full px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white text-xs font-medium rounded-lg transition-colors"
                >
                  Confirm Logout
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #fff5f0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: linear-gradient(180deg, #fdb53f, #f76b2f);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(180deg, #f76b2f, #bf2146);
        }
      `}</style>
    </>
  );
}
