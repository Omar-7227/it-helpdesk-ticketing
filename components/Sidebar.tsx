'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '../lib/supabase';

export type UserRole = 'employee' | 'dispatcher' | 'agent' | 'admin';

interface SidebarProps {
  role: UserRole;
  email: string;
}

const roleMeta: Record<UserRole, { label: string; badge: string; avatar: string }> = {
  admin: {
    label: 'IT Admin',
    badge: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
    avatar: 'from-amber-500/80 to-orange-600/80',
  },
  dispatcher: {
    label: 'Help Desk (L1)',
    badge: 'bg-sky-500/10 text-sky-300 border-sky-500/20',
    avatar: 'from-sky-500/80 to-indigo-600/80',
  },
  agent: {
    label: 'IT Specialist (L2)',
    badge: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
    avatar: 'from-purple-500/80 to-indigo-600/80',
  },
  employee: {
    label: 'Employee',
    badge: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20',
    avatar: 'from-indigo-500/80 to-violet-600/80',
  },
};

export default function Sidebar({ role, email }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const isStaff = role === 'admin' || role === 'dispatcher' || role === 'agent';
  const meta = roleMeta[role] || roleMeta.employee;
  const initials = (email ? email.split('@')[0].slice(0, 2) : 'HD').toUpperCase();

  const navItems = [
    {
      label: 'Employee Portal',
      href: '/',
      show: true,
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955a1.126 1.126 0 011.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75" />
        </svg>
      ),
    },
    {
      label: role === 'agent' ? 'My Queue' : 'Service Desk',
      href: '/admin',
      show: isStaff,
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
        </svg>
      ),
    },
    {
      label: 'Users & Roles',
      href: '/admin/users',
      show: role === 'admin',
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
        </svg>
      ),
    },
    {
      label: 'Profile',
      href: '/profile',
      show: true,
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
        </svg>
      ),
    },
  ];

  return (
    <aside className="w-full md:w-64 shrink-0 bg-[#0D0E14]/90 backdrop-blur-xl border-b md:border-b-0 md:border-r border-white/[0.06] flex flex-col justify-between p-4 md:min-h-screen relative">
      <div className="space-y-7">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 px-2 py-1 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center font-bold text-xs tracking-tight shadow-[0_0_20px_-4px_rgba(99,102,241,0.75)] ring-1 ring-white/20 transition-transform group-hover:scale-105">
            HD
          </div>
          <div className="leading-none">
            <span className="text-sm font-semibold text-zinc-100 block tracking-tight">
              HelpDesk
            </span>
            <span className="text-[11px] text-indigo-300/70 mt-1 block font-medium">
              IT Service Workspace
            </span>
          </div>
        </Link>

        {/* Navigation */}
        <div className="space-y-1">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 mb-2.5">
            Workspace
          </p>
          {navItems
            .filter((item) => item.show)
            .map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-all duration-150 ${
                    active
                      ? 'bg-indigo-500/[0.12] text-white border border-indigo-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.9)]" />
                  )}
                  <span className={active ? 'text-indigo-300' : 'text-zinc-500'}>
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              );
            })}
        </div>
      </div>

      {/* User Card */}
      <div className="pt-4 mt-6 border-t border-white/[0.06]">
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 space-y-3">
          <Link href="/profile" className="flex items-center gap-2.5 group min-w-0">
            <div
              className={`w-8 h-8 rounded-full bg-gradient-to-br ${meta.avatar} flex items-center justify-center text-[11px] font-bold text-white ring-1 ring-white/20 shrink-0`}
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-zinc-100 group-hover:text-white truncate">
                {email}
              </p>
              <span
                className={`inline-block mt-1 text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border ${meta.badge}`}
              >
                {meta.label}
              </span>
            </div>
          </Link>

          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-rose-300 hover:bg-rose-500/[0.08] border border-white/[0.06] hover:border-rose-500/20 transition-all"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
            </svg>
            Sign Out
          </button>
        </div>
      </div>
    </aside>
  );
}