// app/dashboard/classroom/[id]/page.jsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { usePermissions } from '@/hooks/usePermissions';
import * as Icons from 'lucide-react';
import ClassroomAttendanceView from '@/components/classroom/ClassroomAttendanceView';

const GRAPHQL_URL = '/api/graphql';

export default function ClassroomDetailsPage({ params: paramsPromise }) {
  const { data: session } = useSession();
  const { can } = usePermissions();
  const [params, setParams] = useState(null);
  const [classroom, setClassroom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const unwrap = async () => {
      const p = await paramsPromise;
      setParams(p);
    };
    unwrap();
  }, [paramsPromise]);

  const gql = useCallback(async (query, variables = {}) => {
    const res = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ query, variables }),
    });
    const data = await res.json();
    if (data.errors)
      throw new Error(data.errors.map((e) => e.message).join(', '));
    return data.data;
  }, []);

  useEffect(() => {
    if (!params) return;
    (async () => {
      try {
        const cid = parseInt(params.id);
        const [classroomRes] = await Promise.all([
          gql(
            `query($id:Int!){classroom(id:$id){id name code capacity status semester batchId course{id name code}batch{id name status departments{id name code}}department{id name code}faculty{id name email}}}`,
            { id: cid }
          ),
        ]);
        if (!classroomRes?.classroom) {
          setError('not_found');
          return;
        }
        const cls = classroomRes.classroom;
        let students = [];
        if (cls.batchId) {
          try {
            const bRes = await gql(
              `query($bid:Int!){batchStudents(batchId:$bid){students{id name email phone rollNo status department{id name code}}}}`,
              { bid: cls.batchId }
            );
            students = (bRes?.batchStudents?.students || [])
              .filter((s) => s.status === 'active')
              .map((s) => ({
                id: s.id,
                name: s.name || 'Unknown',
                email: s.email || '',
                phone: s.phone || '',
                rollNo: s.rollNo || '-',
                status: s.status,
                department: s.department || null,
              }))
              .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
          } catch (e) {
            console.warn('Batch students failed:', e);
          }
        }
        setClassroom({ ...cls, students });
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [params, gql]);

  if (loading)
    return (
      <div className="h-full flex items-center justify-center">
        <Icons.Loader2 size={32} className="animate-spin text-orange-500" />
      </div>
    );
  if (error === 'not_found')
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <Icons.AlertCircle
            size={48}
            className="mx-auto mb-4 text-orange-200"
          />
          <p className="text-gray-500">Classroom not found</p>
        </div>
      </div>
    );
  if (error)
    return (
      <div className="h-full flex items-center justify-center">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8 max-w-md text-center">
          <Icons.Lock size={32} className="mx-auto mb-4 text-red-500" />
          <h2 className="text-xl font-bold text-red-700">Error</h2>
          <p className="text-red-600">{error}</p>
        </div>
      </div>
    );

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Link
          href="/dashboard/classroom"
          className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-800 bg-white px-4 py-2 rounded-lg shadow-sm mb-6"
        >
          <Icons.ArrowLeft size={20} /> Back to Classrooms
        </Link>
        {classroom && (
          <ClassroomAttendanceView classroom={classroom} theme="orange" />
        )}
      </div>
    </div>
  );
}
