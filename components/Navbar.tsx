'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Navbar() {
  const pathname = usePathname();

  return (
    <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-sm">
            IT
          </div>
          <div className="leading-tight">
            <span className="font-bold text-slate-900 text-base block">HelpDesk Pro</span>
            <span className="text-[11px] text-slate-500 block">Support Ticketing System</span>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
          <Link
            href="/"
            className={`px-3.5 py-1.5 rounded-md text-sm font-medium transition ${
              pathname === '/'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Employee Portal
          </Link>
          <Link
            href="/admin"
            className={`px-3.5 py-1.5 rounded-md text-sm font-medium transition ${
              pathname === '/admin'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Admin Dashboard
          </Link>
        </div>
      </div>
    </nav>
  );
}