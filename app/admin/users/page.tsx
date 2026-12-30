'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar, { UserRole } from '../../../components/Sidebar';
import { supabase } from '../../../lib/supabase';

interface Profile {
  id: string;
  full_name: string | null;
  email: string;
  role: UserRole;
  employee_code: string | null;
  department: string | null;
}

const roleBadge: Record<UserRole, string> = {
  admin: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  dispatcher: 'bg-sky-500/10 text-sky-300 border-sky-500/20',
  agent: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
  employee: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20',
};

export default function AdminUsersPage() {
  const router = useRouter();
  const [authLoading, setAuthLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState('');
  const [currentUserEmail, setCurrentUserEmail] = useState('');
  const [users, setUsers] = useState<Profile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  async function fetchUsers() {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, role, employee_code, department')
      .order('employee_code', { ascending: true });

    if (error) {
      setToast({ type: 'error', text: 'Failed to load users: ' + error.message });
    } else if (data) {
      setUsers(data as Profile[]);
    }
  }

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();

      if (profile?.role !== 'admin') {
        router.replace('/');
        return;
      }

      setCurrentUserId(user.id);
      setCurrentUserEmail(user.email || '');
      await fetchUsers();
      setAuthLoading(false);
    }
    init();
  }, [router]);

  async function changeRole(target: Profile, nextRole: UserRole) {
    if (target.id === currentUserId) {
      setToast({ type: 'error', text: 'You cannot change your own admin role.' });
      return;
    }

    setUpdatingId(target.id);
    setToast(null);

    const { error } = await supabase
      .from('profiles')
      .update({ role: nextRole })
      .eq('id', target.id);

    if (error) {
      setToast({ type: 'error', text: 'Role update failed: ' + error.message });
    } else {
      setToast({
        type: 'success',
        text: `${target.full_name || target.email} updated to ${nextRole}.`,
      });
      await fetchUsers();
    }
    setUpdatingId(null);
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0A0B0F] text-zinc-400 flex items-center justify-center text-sm gap-2.5">
        <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
        Loading users...
      </div>
    );
  }

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.toLowerCase();
    return (
      (u.full_name || '').toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.employee_code || '').toLowerCase().includes(q) ||
      (u.department || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#0A0B0F] text-zinc-100 flex flex-col md:flex-row relative overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 right-[-10%] w-[600px] h-[420px] rounded-full bg-indigo-600/[0.12] blur-[120px]" />
        <div className="absolute top-32 left-[15%] w-[420px] h-[300px] rounded-full bg-violet-600/[0.07] blur-[110px]" />
      </div>

      <Sidebar role="admin" email={currentUserEmail} />

      <main className="flex-1 min-w-0 flex flex-col relative z-10">
        <header className="h-16 border-b border-white/[0.06] px-6 lg:px-8 flex items-center justify-between bg-[#0A0B0F]/60 backdrop-blur-xl sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold text-zinc-100 tracking-tight">
              Users & Role Management
            </h1>
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-400/20 text-indigo-300 tabular-nums">
              {users.length} {users.length === 1 ? 'user' : 'users'}
            </span>
          </div>
        </header>

        <div className="p-6 lg:p-8 space-y-6 max-w-6xl w-full mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                Access Control (RBAC)
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Manage ITIL support roles across employees, L1 dispatchers, L2 specialists, and admins.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <svg
                className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search EMP-ID, name, email..."
                className="w-full bg-white/[0.03] border border-white/[0.08] rounded-xl pl-9 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20 transition"
              />
            </div>
          </div>

          {toast && (
            <div
              className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between backdrop-blur-md ${
                toast.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                  : 'bg-rose-500/10 border-rose-500/25 text-rose-200'
              }`}
            >
              <span>{toast.text}</span>
              <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
                Dismiss
              </button>
            </div>
          )}

          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] backdrop-blur-sm overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500 bg-white/[0.02]">
                    <th className="py-3.5 px-4">Employee ID</th>
                    <th className="py-3.5 px-4">Name</th>
                    <th className="py-3.5 px-4">Email</th>
                    <th className="py-3.5 px-4">Department</th>
                    <th className="py-3.5 px-4">Current Role</th>
                    <th className="py-3.5 px-4 text-right">Change Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05] text-sm">
                  {filteredUsers.map((user) => {
                    const isSelf = user.id === currentUserId;
                    return (
                      <tr key={user.id} className="hover:bg-white/[0.035] transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs text-indigo-300/80 whitespace-nowrap">
                          {user.employee_code || '—'}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-zinc-100 whitespace-nowrap">
                          {user.full_name || '—'}
                          {isSelf && (
                            <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-400/25">
                              You
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-400">{user.email}</td>
                        <td className="py-3.5 px-4 text-xs text-zinc-400">{user.department || '—'}</td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`text-[10px] px-2.5 py-0.5 rounded-full border font-semibold uppercase tracking-wide ${roleBadge[user.role]}`}
                          >
                            {user.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <select
                            disabled={isSelf || updatingId === user.id}
                            value={user.role}
                            onChange={(e) => changeRole(user, e.target.value as UserRole)}
                            className="bg-[#131620] border border-white/[0.09] rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-40"
                          >
                            <option value="employee">Employee</option>
                            <option value="dispatcher">Help Desk (L1)</option>
                            <option value="agent">IT Specialist (L2)</option>
                            <option value="admin">IT Admin</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}