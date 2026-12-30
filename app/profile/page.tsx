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
    className: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20',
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
        const open =
          myTickets?.filter((t) => t.status === 'Open' || t.status === 'In Progress').length || 0;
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
      <div className="min-h-screen bg-[#0A0B0F] text-zinc-400 flex items-center justify-center text-sm gap-2.5">
        <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
        Loading profile...
      </div>
    );
  }

  const isStaff = profile.role !== 'employee';
  const badge = roleDisplay[profile.role] || roleDisplay.employee;

  return (
    <div className="min-h-screen bg-[#0A0B0F] text-zinc-100 flex flex-col md:flex-row relative overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 right-[-10%] w-[600px] h-[420px] rounded-full bg-indigo-600/[0.12] blur-[120px]" />
        <div className="absolute top-32 left-[15%] w-[420px] h-[300px] rounded-full bg-violet-600/[0.07] blur-[110px]" />
      </div>

      <Sidebar role={profile.role} email={profile.email} />

      <main className="flex-1 min-w-0 flex flex-col relative z-10">
        <header className="h-16 border-b border-white/[0.06] px-6 lg:px-8 flex items-center justify-between bg-[#0A0B0F]/60 backdrop-blur-xl sticky top-0 z-20">
          <h1 className="text-sm font-semibold text-zinc-100 tracking-tight">
            Profile & Settings
          </h1>
          <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-400/20 text-indigo-300">
            {profile.employee_code || 'EMP-ID Pending'}
          </span>
        </header>

        <div className="p-6 lg:p-8 space-y-6 max-w-4xl w-full mx-auto">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              Account Settings
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              Manage your workspace details, contact extension, and account security.
            </p>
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

          {/* KPI Strip */}
          <div className={`grid grid-cols-2 ${isStaff ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-3.5`}>
            <div className="rounded-2xl bg-white/[0.025] border border-white/[0.07] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block">
                My Tickets
              </span>
              <span className="text-3xl font-semibold mt-2 block text-white tabular-nums">
                {stats.total}
              </span>
            </div>
            <div className="rounded-2xl bg-white/[0.025] border border-white/[0.07] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block">
                Active
              </span>
              <span className="text-3xl font-semibold mt-2 block text-sky-300 tabular-nums">
                {stats.open}
              </span>
            </div>
            <div className="rounded-2xl bg-white/[0.025] border border-white/[0.07] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block">
                Resolved
              </span>
              <span className="text-3xl font-semibold mt-2 block text-emerald-300 tabular-nums">
                {stats.resolved}
              </span>
            </div>
            {isStaff && (
              <div className="rounded-2xl bg-white/[0.025] border border-white/[0.07] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 block">
                  Closed (Month)
                </span>
                <span className="text-3xl font-semibold mt-2 block text-amber-300 tabular-nums">
                  {stats.resolvedThisMonth}
                </span>
              </div>
            )}
          </div>

          {/* Account Information */}
          <section className="rounded-2xl bg-white/[0.025] border border-white/[0.07] p-6 space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold text-white">Account Information</h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Update your display details. Employee ID and role are managed by IT.
                </p>
              </div>
              <span
                className={`text-[10px] px-2.5 py-1 rounded-full border font-semibold uppercase tracking-wide ${badge.className}`}
              >
                {badge.label}
              </span>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Employee ID
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={profile.employee_code || '—'}
                    className="w-full bg-white/[0.015] border border-white/[0.06] rounded-xl px-3.5 py-2.5 text-sm text-zinc-400 font-mono cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    readOnly
                    value={profile.email}
                    className="w-full bg-white/[0.015] border border-white/[0.06] rounded-xl px-3.5 py-2.5 text-sm text-zinc-400 cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name"
                    className="w-full bg-white/[0.03] border border-white/[0.09] rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Department
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g., IT, HR, Operations"
                    className="w-full bg-white/[0.03] border border-white/[0.09] rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Phone / Ext.
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g., Ext. 402"
                    className="w-full bg-white/[0.03] border border-white/[0.09] rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20 transition"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="bg-gradient-to-b from-indigo-500 to-indigo-600 hover:from-indigo-400 hover:to-indigo-500 text-white transition px-5 py-2 rounded-lg text-xs font-semibold shadow-[0_0_20px_-6px_rgba(99,102,241,0.85)] ring-1 ring-white/20 disabled:opacity-50"
                >
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </section>

          {/* Security */}
          <section className="rounded-2xl bg-white/[0.025] border border-white/[0.07] p-6 space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div>
              <h2 className="text-sm font-semibold text-white">Security</h2>
              <p className="text-xs text-zinc-400 mt-1">Change your account password.</p>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full bg-white/[0.03] border border-white/[0.09] rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full bg-white/[0.03] border border-white/[0.09] rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20 transition"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-zinc-100 transition px-5 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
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