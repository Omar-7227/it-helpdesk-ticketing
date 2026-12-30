'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar, { UserRole } from '../../components/Sidebar';
import { supabase } from '../../lib/supabase';

interface Profile {
  id: string;
  full_name: string | null;
  email: string;
  role: UserRole;
  employee_code: string | null;
  department: string | null;
  phone: string | null;
}

const roleDisplay: Record<UserRole, { label: string; className: string }> = {
  admin: {
    label: 'IT Admin',
    className: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  },
  dispatcher: {
    label: 'Help Desk (L1)',
    className: 'bg-sky-500/10 text-sky-300 border-sky-500/20',
  },
  agent: {
    label: 'IT Specialist (L2)',
    className: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
  },
  employee: {
    label: 'Employee',
    className: 'bg-zinc-900 text-zinc-300 border-zinc-700',
  },
};

export default function ProfilePage() {
  const router = useRouter();
  const [authLoading, setAuthLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);

  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [stats, setStats] = useState({ total: 0, open: 0, resolved: 0, resolvedThisMonth: 0 });
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }

      const { data: profileData } = await supabase
        .from('profiles')
        .select('id, full_name, email, role, employee_code, department, phone')
        .eq('id', user.id)
        .single();

      if (profileData) {
        const p = profileData as Profile;
        setProfile(p);
        setFullName(p.full_name || '');
        setDepartment(p.department || '');
        setPhone(p.phone || '');

        const { data: myTickets } = await supabase
          .from('tickets')
          .select('status')
          .eq('employee_id', user.id);

        const total = myTickets?.length || 0;
        const open = myTickets?.filter((t) => t.status === 'Open' || t.status === 'In Progress').length || 0;
        const resolved = myTickets?.filter((t) => t.status === 'Resolved').length || 0;

        let resolvedThisMonth = 0;
        if (p.role !== 'employee') {
          const startOfMonth = new Date();
          startOfMonth.setDate(1);
          startOfMonth.setHours(0, 0, 0, 0);

          const { count } = await supabase
            .from('tickets')
            .select('*', { count: 'exact', head: true })
            .eq('resolved_by', user.id)
            .eq('status', 'Resolved')
            .gte('resolved_at', startOfMonth.toISOString());

          resolvedThisMonth = count || 0;
        }

        setStats({ total, open, resolved, resolvedThisMonth });
      }

      setAuthLoading(false);
    }
    init();
  }, [router]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    setToast(null);

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim() || null,
        department: department.trim() || null,
        phone: phone.trim() || null,
      })
      .eq('id', profile.id);

    if (error) {
      setToast({ type: 'error', text: 'Failed to update profile: ' + error.message });
    } else {
      setProfile({
        ...profile,
        full_name: fullName.trim() || null,
        department: department.trim() || null,
        phone: phone.trim() || null,
      });
      setToast({ type: 'success', text: 'Profile updated successfully.' });
    }
    setSavingProfile(false);
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setToast(null);

    if (newPassword.length < 6) {
      setToast({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setToast({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
      setToast({ type: 'error', text: 'Failed to update password: ' + error.message });
    } else {
      setNewPassword('');
      setConfirmPassword('');
      setToast({ type: 'success', text: 'Password updated successfully.' });
    }
    setSavingPassword(false);
  }

  if (authLoading || !profile) {
    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-400 flex items-center justify-center text-sm">
        Loading profile...
      </div>
    );
  }

  const isStaff = profile.role !== 'employee';
  const badge = roleDisplay[profile.role] || roleDisplay.employee;

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col md:flex-row">
      <Sidebar role={profile.role} email={profile.email} />

      <main className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-zinc-800/80 px-6 flex items-center justify-between bg-zinc-950/50 backdrop-blur">
          <h1 className="text-sm font-semibold text-zinc-100">Profile & Settings</h1>
          <span className="font-mono text-xs px-2.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
            {profile.employee_code || 'EMP-ID Pending'}
          </span>
        </header>

        <div className="p-6 space-y-6 max-w-4xl w-full mx-auto">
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

          <div className={`grid grid-cols-2 ${isStaff ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-3`}>
            <div className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-4">
              <span className="text-[11px] uppercase tracking-wider text-zinc-500 block">My Tickets</span>
              <span className="text-2xl font-semibold mt-1 block text-zinc-100">{stats.total}</span>
            </div>
            <div className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-4">
              <span className="text-[11px] uppercase tracking-wider text-zinc-500 block">Active</span>
              <span className="text-2xl font-semibold mt-1 block text-sky-400">{stats.open}</span>
            </div>
            <div className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-4">
              <span className="text-[11px] uppercase tracking-wider text-zinc-500 block">Resolved</span>
              <span className="text-2xl font-semibold mt-1 block text-emerald-400">{stats.resolved}</span>
            </div>
            {isStaff && (
              <div className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-4">
                <span className="text-[11px] uppercase tracking-wider text-zinc-500 block">Closed (Month)</span>
                <span className="text-2xl font-semibold mt-1 block text-amber-400">{stats.resolvedThisMonth}</span>
              </div>
            )}
          </div>

          <section className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">Account Information</h2>
                <p className="text-xs text-zinc-500 mt-1">
                  Update your display details. Employee ID and role are managed by IT.
                </p>
              </div>
              <span className={`text-[11px] px-2.5 py-0.5 rounded-md border font-medium uppercase tracking-wide ${badge.className}`}>
                {badge.label}
              </span>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Employee ID</label>
                  <input
                    type="text"
                    readOnly
                    value={profile.employee_code || '—'}
                    className="w-full bg-zinc-900/40 border border-zinc-800/80 rounded-md px-3 py-2 text-sm text-zinc-400 font-mono cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Email Address</label>
                  <input
                    type="email"
                    readOnly
                    value={profile.email}
                    className="w-full bg-zinc-900/40 border border-zinc-800/80 rounded-md px-3 py-2 text-sm text-zinc-400 cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Department</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g., IT, HR, Operations"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Phone / Ext.</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g., Ext. 402"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="bg-zinc-100 text-zinc-950 hover:bg-white transition px-4 py-2 rounded-md text-xs font-semibold disabled:opacity-50"
                >
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </section>

          <section className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-6 space-y-5">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Security</h2>
              <p className="text-xs text-zinc-500 mt-1">Change your account password.</p>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Confirm Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 transition px-4 py-2 rounded-md text-xs font-semibold disabled:opacity-50"
                >
                  {savingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}