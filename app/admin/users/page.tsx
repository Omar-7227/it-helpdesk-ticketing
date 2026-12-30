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
  employee: 'bg-zinc-900 text-zinc-300 border-zinc-700',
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
      <div className="min-h-screen bg-[#09090b] text-zinc-400 flex items-center justify-center text-sm">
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
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col md:flex-row">
      <Sidebar role="admin" email={currentUserEmail} />

      <main className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-zinc-800/80 px-6 flex items-center justify-between bg-zinc-950/50 backdrop-blur">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold text-zinc-100">Users & Role Management</h1>
            <span className="text-xs px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
              {users.length} users
            </span>
          </div>
        </header>

        <div className="p-6 space-y-5 max-w-6xl w-full mx-auto">
          {toast && (
            <div
              className={`px-4 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between ${
                toast.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
              }`}
            >
              <span>{toast.text}</span>
              <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">
                Dismiss
              </button>
            </div>
          )}

          <div className="flex justify-end">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search EMP-ID, name, email, dept..."
              className="bg-zinc-900/70 border border-zinc-800 rounded-md px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600 w-full sm:w-72"
            />
          </div>

          <div className="border border-zinc-800/80 rounded-xl overflow-hidden bg-zinc-950/40">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800/80 text-[11px] uppercase tracking-wider text-zinc-500 bg-zinc-900/30">
                    <th className="py-3 px-4 font-medium">Employee ID</th>
                    <th className="py-3 px-4 font-medium">Name</th>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium">Department</th>
                    <th className="py-3 px-4 font-medium">Current Role</th>
                    <th className="py-3 px-4 font-medium text-right">Change Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-sm">
                  {filteredUsers.map((user) => {
                    const isSelf = user.id === currentUserId;
                    return (
                      <tr key={user.id} className="hover:bg-zinc-900/40 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs text-zinc-400 whitespace-nowrap">
                          {user.employee_code || '—'}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-zinc-200 whitespace-nowrap">
                          {user.full_name || '—'}
                          {isSelf && (
                            <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700">
                              You
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-400">{user.email}</td>
                        <td className="py-3.5 px-4 text-xs text-zinc-400">{user.department || '—'}</td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className={`text-[11px] px-2 py-0.5 rounded-md border font-medium uppercase ${roleBadge[user.role]}`}>
                            {user.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <select
                            disabled={isSelf || updatingId === user.id}
                            value={user.role}
                            onChange={(e) => changeRole(user, e.target.value as UserRole)}
                            className="bg-zinc-900 border border-zinc-700 rounded-md px-2.5 py-1 text-xs text-zinc-200 focus:outline-none focus:border-zinc-500 disabled:opacity-40"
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