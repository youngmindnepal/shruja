// components/dashboard/DashboardShell.jsx
'use client';

import Sidebar from './Sidebar';

export default function DashboardShell({ children }) {
  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">{children}</div>
    </div>
  );
}
