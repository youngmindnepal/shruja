// components/dashboard/DashboardHome.jsx
'use client';

export default function DashboardHome({ dashboard }) {
  const { user, stats } = dashboard;

  const statCards = [
    { label: 'Videos Watched', value: stats.videosWatched, color: 'indigo' },
    { label: 'Hours Learned', value: stats.hoursLearned, color: 'green' },
    { label: 'Certificates', value: stats.certificates, color: 'yellow' },
    { label: 'Skill Level', value: stats.skillLevel, color: 'purple' },
  ];

  return (
    <div className="flex-1 overflow-y-auto">
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="px-6 py-4">
          <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500">
            Welcome, {user.name || user.email?.split('@')[0]}
          </p>
        </div>
      </header>

      <main className="p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">
          Hello{user.name ? `, ${user.name.split(' ')[0]}` : ''}! 👋
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((stat, i) => (
            <div key={i} className="bg-white rounded-lg shadow-sm p-6 border">
              <div
                className={`w-10 h-10 rounded-lg bg-${stat.color}-100 flex items-center justify-center mb-3`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-${stat.color}-500 opacity-50`}
                />
              </div>
              <p className="text-sm text-gray-500">{stat.label}</p>
              <p className="text-2xl font-semibold text-gray-900 mt-1">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
