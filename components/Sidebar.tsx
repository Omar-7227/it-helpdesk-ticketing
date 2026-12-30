'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '../lib/supabase';

export type UserRole = 'employee' | 'dispatcher' | 'agent' | 'admin';

interface SidebarProps {
  role: UserRole;
  email: string;
}

const roleLabel: Record<UserRole, string> = {
  admin: 'IT Admin',
  dispatcher: 'Help Desk (L1)',
  agent: 'IT Specialist (L2)',
  employee: 'Employee',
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

  const navItems = [
    {
      label: 'Employee Portal',
      href: '/',
      show: true,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955a1.126 1.126 0 011.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75" />
        </svg>
      ),
    },
    {
      label: role === 'agent' ? 'My Queue' : 'Service Desk',
      href: '/admin',
      show: isStaff,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
        </svg>
      ),
    },
    {
      label: 'Users & Roles',
      href: '/admin/users',
      show: role === 'admin',
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
        </svg>
      ),
    },
    {
      label: 'Profile',
      href: '/profile',
      show: true,
      icon: (
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
        </svg>
      ),
    },
  ];

  return (
    <aside className="w-full md:w-60 shrink-0 bg-zinc-950 border-b md:border-b-0 md:border-r border-zinc-800/80 flex flex-col justify-between p-4 md:min-h-screen">
      <div className="space-y-6">
        <Link href="/" className="flex items-center gap-3 px-2 py-1">
          <div className="w-7 h-7 rounded-md bg-white text-zinc-950 flex items-center justify-center font-bold text-xs tracking-tighter">
            HD
          </div>
          <div className="leading-none">
            <span className="text-sm font-semibold text-zinc-100 block tracking-tight">HelpDesk</span>
            <span className="text-[11px] text-zinc-500 mt-1 block">IT Workspace</span>
          </div>
        </Link>

        <div className="space-y-1">
          <p className="px-2 text-[10px] font-medium uppercase tracking-widest text-zinc-500 mb-2">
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
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm font-medium transition-colors ${
                    active
                      ? 'bg-zinc-900 text-zinc-100 border border-zinc-800'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/50 border border-transparent'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </Link>
              );
            })}
        </div>
      </div>

      <div className="pt-4 mt-4 border-t border-zinc-800/80 space-y-3">
        <Link href="/profile" className="block px-2 group">
          <p className="text-xs font-medium text-zinc-200 group-hover:text-white truncate">{email}</p>
          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
            {roleLabel[role]}
          </span>
        </Link>
        <button
          onClick={handleSignOut}
          className="w-full text-left px-2.5 py-1.5 rounded-md text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-zinc-800/80 transition"
        >
          Sign Out
        </button>
      </div>
    </aside>
  );
}