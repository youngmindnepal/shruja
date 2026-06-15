// components/dashboard/DashboardContent.jsx
'use client';

import { useState } from 'react';
import { signOut } from 'next-auth/react';
import Sidebar from './Sidebar';

export default function DashboardContent({ dashboard }) {
  const { user, stats } = dashboard;
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white shadow-sm border-b border-gray-200 flex-shrink-0">
          <div className="px-6 py-4 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
              <p className="text-sm text-gray-500">
                Welcome, {user.name || user.email?.split('@')[0]}
              </p>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-6 py-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">
            Hello{user.name ? `, ${user.name.split(' ')[0]}` : ''}! 👋
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-lg shadow-sm p-6 border">
              <p className="text-sm text-gray-500">Videos Watched</p>
              <p className="text-2xl font-semibold mt-1">
                {stats.videosWatched}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow-sm p-6 border">
              <p className="text-sm text-gray-500">Hours Learned</p>
              <p className="text-2xl font-semibold mt-1">
                {stats.hoursLearned}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow-sm p-6 border">
              <p className="text-sm text-gray-500">Certificates</p>
              <p className="text-2xl font-semibold mt-1">
                {stats.certificates}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow-sm p-6 border">
              <p className="text-sm text-gray-500">Skill Level</p>
              <p className="text-2xl font-semibold mt-1">{stats.skillLevel}</p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
