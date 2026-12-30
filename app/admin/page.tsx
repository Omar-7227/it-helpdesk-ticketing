'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar, { UserRole } from '../../components/Sidebar';
import TicketComments from '../../components/TicketComments';
import { supabase } from '../../lib/supabase';

interface Profile {
  id: string;
  full_name: string | null;
  email: string;
  role: UserRole;
  employee_code: string | null;
}

interface Ticket {
  id: number;
  title: string;
  description: string;
  category: 'Hardware' | 'Software' | 'Network' | 'Other';
  priority: 'Low' | 'Medium' | 'High';
  status: 'Open' | 'In Progress' | 'Resolved';
  admin_note: string | null;
  attachment_url: string | null;
  employee_id: string | null;
  assigned_to: string | null;
  assigned_team: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

const SLA_HOURS: Record<Ticket['priority'], number> = {
  High: 4,
  Medium: 24,
  Low: 48,
};

const TEAMS = ['IT Support', 'Network', 'Hardware', 'Software'];

const statusMeta: Record<Ticket['status'], { dot: string; pill: string }> = {
  Open: {
    dot: 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]',
    pill: 'bg-sky-500/10 text-sky-300 border-sky-500/20',
  },
  'In Progress': {
    dot: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]',
    pill: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  },
  Resolved: {
    dot: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]',
    pill: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
  },
};

const priorityBadge: Record<Ticket['priority'], string> = {
  High: 'text-rose-300 bg-rose-500/10 border-rose-500/25',
  Medium: 'text-amber-300 bg-amber-500/10 border-amber-500/20',
  Low: 'text-zinc-300 bg-white/[0.04] border-white/[0.08]',
};

const categoryLabel: Record<Ticket['category'], string> = {
  Hardware: 'Hardware',
  Software: 'Software',
  Network: 'Network',
  Other: 'Not Sure / Other',
};

function getSlaInfo(ticket: Ticket): { label: string; breached: boolean; met: boolean } {
  const limitMs = SLA_HOURS[ticket.priority] * 60 * 60 * 1000;
  const createdMs = new Date(ticket.created_at).getTime();

  if (ticket.status === 'Resolved') {
    const finishedMs = ticket.resolved_at ? new Date(ticket.resolved_at).getTime() : Date.now();
    const within = finishedMs - createdMs <= limitMs;
    return {
      label: within ? 'SLA Met' : 'Resolved Late',
      breached: !within,
      met: within,
    };
  }

  const remainingMs = createdMs + limitMs - Date.now();
  if (remainingMs <= 0) {
    return { label: 'Breached', breached: true, met: false };
  }

  const hoursLeft = Math.ceil(remainingMs / (60 * 60 * 1000));
  return { label: `${hoursLeft}h left`, breached: false, met: false };
}

export default function ServiceDeskDashboard() {
  const router = useRouter();
  const [authLoading, setAuthLoading] = useState(true);
  const [userId, setUserId] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('employee');

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, Profile>>({});
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  const [editStatus, setEditStatus] = useState<Ticket['status']>('Open');
  const [editCategory, setEditCategory] = useState<Ticket['category']>('Other');
  const [editPriority, setEditPriority] = useState<Ticket['priority']>('Medium');
  const [editTeam, setEditTeam] = useState<string>('');
  const [editAssignedTo, setEditAssignedTo] = useState<string>('');
  const [editNote, setEditNote] = useState('');

  const [filterStatus, setFilterStatus] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const canTriage = userRole === 'admin' || userRole === 'dispatcher';
  const canDelete = userRole === 'admin';

  async function fetchData() {
    const [ticketsRes, profilesRes] = await Promise.all([
      supabase.from('tickets').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, full_name, email, role, employee_code'),
    ]);

    if (ticketsRes.error) {
      setToast({ type: 'error', text: 'Failed to load tickets: ' + ticketsRes.error.message });
    } else if (ticketsRes.data) {
      setTickets(ticketsRes.data as Ticket[]);
    }

    if (profilesRes.data) {
      const list = profilesRes.data as Profile[];
      setProfiles(list);
      const map: Record<string, Profile> = {};
      list.forEach((p) => {
        map[p.id] = p;
      });
      setProfilesMap(map);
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

      const role = (profile?.role || 'employee') as UserRole;
      if (role === 'employee') {
        router.replace('/');
        return;
      }

      setUserId(user.id);
      setUserEmail(user.email || '');
      setUserRole(role);
      await fetchData();
      setAuthLoading(false);
    }
    init();
  }, [router]);

  function openInspector(ticket: Ticket) {
    setSelectedTicket(ticket);
    setEditStatus(ticket.status);
    setEditCategory(ticket.category);
    setEditPriority(ticket.priority);
    setEditTeam(ticket.assigned_team || '');
    setEditAssignedTo(ticket.assigned_to || '');
    setEditNote(ticket.admin_note || '');
  }

  async function handleSave() {
    if (!selectedTicket) return;
    setSaving(true);
    setToast(null);

    const payload: Partial<Ticket> = {
      status: editStatus,
      admin_note: editNote.trim() || null,
      resolved_by: userId,
    };

    if (canTriage) {
      payload.category = editCategory;
      payload.priority = editPriority;
      payload.assigned_team = editTeam || null;
      payload.assigned_to = editAssignedTo || null;
    }

    if (editStatus === 'Resolved' && !selectedTicket.resolved_at) {
      payload.resolved_at = new Date().toISOString();
    } else if (editStatus !== 'Resolved') {
      payload.resolved_at = null;
    }

    const { error } = await supabase
      .from('tickets')
      .update(payload)
      .eq('id', selectedTicket.id);

    if (error) {
      setToast({ type: 'error', text: 'Update failed: ' + error.message });
    } else {
      setToast({ type: 'success', text: `IT-${selectedTicket.id} updated.` });
      setSelectedTicket(null);
      await fetchData();
    }
    setSaving(false);
  }

  async function handleDelete() {
    if (!selectedTicket || !canDelete) return;
    if (!window.confirm(`Delete ticket IT-${selectedTicket.id} permanently?`)) return;

    setSaving(true);
    const { error } = await supabase.from('tickets').delete().eq('id', selectedTicket.id);
    if (error) {
      setToast({ type: 'error', text: 'Delete failed: ' + error.message });
    } else {
      setToast({ type: 'success', text: `IT-${selectedTicket.id} deleted.` });
      setSelectedTicket(null);
      await fetchData();
    }
    setSaving(false);
  }

  function handleExportCsv() {
    const headers = [
      'Ticket ID',
      'Title',
      'Category',
      'Employee Code',
      'Team',
      'Assigned To',
      'Priority',
      'Status',
      'SLA',
      'Handled By',
      'Resolved At',
      'Created At',
    ];

    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

    const rows = filteredTickets.map((t) => {
      const emp = t.employee_id ? profilesMap[t.employee_id] : undefined;
      const assignee = t.assigned_to ? profilesMap[t.assigned_to] : undefined;
      const handler = t.resolved_by ? profilesMap[t.resolved_by] : undefined;
      const sla = getSlaInfo(t);
      return [
        `IT-${t.id}`,
        t.title,
        categoryLabel[t.category] || t.category,
        emp?.employee_code || 'N/A',
        t.assigned_team || 'Unassigned',
        assignee ? assignee.full_name || assignee.email : 'Unassigned',
        t.priority,
        t.status,
        sla.label,
        handler ? `${handler.full_name || handler.email} (${handler.employee_code || ''})` : '',
        t.resolved_at ? new Date(t.resolved_at).toISOString() : '',
        new Date(t.created_at).toISOString(),
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `helpdesk-tickets-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0A0B0F] text-zinc-400 flex items-center justify-center text-sm gap-2.5">
        <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
        Verifying access...
      </div>
    );
  }

  const staffOptions = profiles.filter(
    (p) => p.role === 'agent' || p.role === 'dispatcher' || p.role === 'admin'
  );

  const now = new Date();
  const monthlyStatsMap: Record<string, number> = {};
  tickets.forEach((t) => {
    if (t.status === 'Resolved' && t.resolved_by && t.resolved_at) {
      const d = new Date(t.resolved_at);
      if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
        monthlyStatsMap[t.resolved_by] = (monthlyStatsMap[t.resolved_by] || 0) + 1;
      }
    }
  });
  const monthlyStats = Object.entries(monthlyStatsMap)
    .map(([id, count]) => ({ id, count, profile: profilesMap[id] }))
    .sort((a, b) => b.count - a.count);

  const totalCount = tickets.length;
  const openCount = tickets.filter((t) => t.status === 'Open').length;
  const inProgressCount = tickets.filter((t) => t.status === 'In Progress').length;
  const resolvedCount = tickets.filter((t) => t.status === 'Resolved').length;

  const filteredTickets = tickets.filter((t) => {
    const matchesStatus = filterStatus === 'All' || t.status === filterStatus;
    const q = searchQuery.toLowerCase();
    const empCode = (t.employee_id && profilesMap[t.employee_id]?.employee_code) || '';
    const team = t.assigned_team || '';
    const matchesSearch =
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      `#${t.id}`.includes(q) ||
      `it-${t.id}`.includes(q) ||
      empCode.toLowerCase().includes(q) ||
      team.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-[#0A0B0F] text-zinc-100 flex flex-col md:flex-row relative overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 right-[-10%] w-[600px] h-[420px] rounded-full bg-indigo-600/[0.12] blur-[120px]" />
        <div className="absolute top-32 left-[15%] w-[420px] h-[300px] rounded-full bg-violet-600/[0.07] blur-[110px]" />
      </div>

      <Sidebar role={userRole} email={userEmail} />

      <main className="flex-1 min-w-0 flex flex-col relative z-10">
        <header className="h-16 border-b border-white/[0.06] px-6 lg:px-8 flex items-center justify-between bg-[#0A0B0F]/60 backdrop-blur-xl sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold text-zinc-100 tracking-tight">
              {userRole === 'agent' ? 'My Assigned Queue' : 'Service Desk & Triage'}
            </h1>
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-400/20 text-indigo-300 tabular-nums">
              {totalCount} {totalCount === 1 ? 'ticket' : 'tickets'}
            </span>
          </div>
          <button
            onClick={handleExportCsv}
            className="bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-zinc-200 transition px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5"
          >
            <svg className="w-3.5 h-3.5 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
            Export CSV
          </button>
        </header>

        <div className="p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              {userRole === 'agent' ? 'Assigned Tickets' : 'Operations Overview'}
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              {userRole === 'agent'
                ? 'Track, update, and resolve tickets assigned to you.'
                : 'Triage incoming requests, assign priority and teams, and monitor SLA compliance.'}
            </p>
          </div>

          {/* Bento KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                label: 'Total Tickets',
                value: totalCount,
                color: 'text-white',
                glow: 'group-hover:border-indigo-400/30',
                iconBg: 'bg-indigo-500/10 border-indigo-400/20 text-indigo-300',
                icon: (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 6v.75m0 3v.75m0 3v.75m0 3V18m-9-5.25h5.25M7.5 15h3M3.375 5.25c-.621 0-1.125.504-1.125 1.125v3.026a2.999 2.999 0 010 5.198v3.026c0 .621.504 1.125 1.125 1.125h17.25c.621 0 1.125-.504 1.125-1.125v-3.026a2.999 2.999 0 010-5.198V6.375c0-.621-.504-1.125-1.125-1.125H3.375z" />
                  </svg>
                ),
              },
              {
                label: 'Open',
                value: openCount,
                color: 'text-sky-300',
                glow: 'group-hover:border-sky-400/30',
                iconBg: 'bg-sky-500/10 border-sky-400/20 text-sky-300',
                icon: (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                ),
              },
              {
                label: 'In Progress',
                value: inProgressCount,
                color: 'text-amber-300',
                glow: 'group-hover:border-amber-400/30',
                iconBg: 'bg-amber-500/10 border-amber-400/20 text-amber-300',
                icon: (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                  </svg>
                ),
              },
              {
                label: 'Resolved',
                value: resolvedCount,
                color: 'text-emerald-300',
                glow: 'group-hover:border-emerald-400/30',
                iconBg: 'bg-emerald-500/10 border-emerald-400/20 text-emerald-300',
                icon: (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                ),
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className={`group rounded-2xl bg-white/[0.025] border border-white/[0.07] ${kpi.glow} p-4 transition-all duration-200 hover:bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                    {kpi.label}
                  </span>
                  <div className={`w-7 h-7 rounded-lg border flex items-center justify-center ${kpi.iconBg}`}>
                    {kpi.icon}
                  </div>
                </div>
                <span className={`text-3xl font-semibold mt-3 block tracking-tight tabular-nums ${kpi.color}`}>
                  {kpi.value}
                </span>
              </div>
            ))}
          </div>

          {/* Monthly Staff Performance */}
          <div className="rounded-2xl bg-white/[0.025] border border-white/[0.07] p-5 space-y-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Resolved This Month by Staff
              </h2>
              <span className="text-[11px] text-zinc-500">
                {now.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
              </span>
            </div>
            {monthlyStats.length === 0 ? (
              <p className="text-xs text-zinc-500">No tickets resolved this month yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                {monthlyStats.map(({ id, count, profile }) => (
                  <div
                    key={id}
                    className="flex items-center gap-3 bg-white/[0.03] border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-medium text-zinc-100 block">
                        {profile?.full_name || profile?.email || 'Staff'}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {profile?.employee_code || 'N/A'}
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-semibold tabular-nums">
                      {count} closed
                    </span>
                  </div>
                ))}
              </div>
            )}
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

          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06] flex-wrap">
              {['All', 'Open', 'In Progress', 'Resolved'].map((status) => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    filterStatus === status
                      ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/25 shadow-sm'
                      : 'text-zinc-400 border border-transparent hover:text-zinc-100'
                  }`}
                >
                  {status}
                </button>
              ))}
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
                placeholder="Search IT-ID, EMP-ID, team, title..."
                className="w-full bg-white/[0.03] border border-white/[0.08] rounded-xl pl-9 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20 transition"
              />
            </div>
          </div>

          {/* Upgraded Table */}
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] backdrop-blur-sm overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-500 bg-white/[0.02]">
                    <th className="py-3.5 px-4">ID</th>
                    <th className="py-3.5 px-4">Title</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Team</th>
                    <th className="py-3.5 px-4">Assigned To</th>
                    <th className="py-3.5 px-4">Priority</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">SLA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05] text-sm">
                  {filteredTickets.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-14 text-center text-zinc-500 text-xs">
                        No tickets match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredTickets.map((ticket) => {
                      const assignee = ticket.assigned_to ? profilesMap[ticket.assigned_to] : undefined;
                      const sla = getSlaInfo(ticket);
                      const sMeta = statusMeta[ticket.status];
                      return (
                        <tr
                          key={ticket.id}
                          onClick={() => openInspector(ticket)}
                          className="hover:bg-white/[0.035] transition-colors cursor-pointer group"
                        >
                          <td className="py-3.5 px-4 font-mono text-xs text-indigo-300/80 whitespace-nowrap">
                            IT-{ticket.id}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-zinc-100 group-hover:text-white">
                            <span className="truncate max-w-xs block">{ticket.title}</span>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-zinc-400 whitespace-nowrap">
                            {categoryLabel[ticket.category] || ticket.category}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-zinc-400 whitespace-nowrap">
                            {ticket.assigned_team || 'Unassigned'}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-zinc-400 whitespace-nowrap">
                            {assignee ? assignee.full_name || assignee.email : '—'}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`text-[11px] px-2.5 py-0.5 rounded-full border font-medium ${priorityBadge[ticket.priority]}`}
                            >
                              {ticket.priority}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full border font-medium ${sMeta.pill}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${sMeta.dot}`} />
                              {ticket.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`text-[11px] px-2.5 py-0.5 rounded-full border font-medium tabular-nums ${
                                sla.breached
                                  ? 'text-rose-300 bg-rose-500/10 border-rose-500/25'
                                  : sla.met
                                  ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20'
                                  : 'text-zinc-300 bg-white/[0.04] border-white/[0.08]'
                              }`}
                            >
                              {sla.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      {/* Slide-over Inspector Drawer */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#0E1017]/95 backdrop-blur-xl border-l border-white/[0.08] h-full p-6 flex flex-col justify-between overflow-y-auto shadow-2xl">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-indigo-300">
                  IT-{selectedTicket.id}
                </span>
                <button
                  onClick={() => setSelectedTicket(null)}
                  className="text-xs text-zinc-400 hover:text-white bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] px-3 py-1.5 rounded-lg transition"
                >
                  Close
                </button>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white tracking-tight">
                  {selectedTicket.title}
                </h2>
                <p className="text-xs text-zinc-500 mt-1">
                  {categoryLabel[selectedTicket.category] || selectedTicket.category} ·{' '}
                  {selectedTicket.priority} Priority ·{' '}
                  {new Date(selectedTicket.created_at).toLocaleString()}
                </p>
                {selectedTicket.employee_id && profilesMap[selectedTicket.employee_id] && (
                  <p className="text-xs text-zinc-400 mt-2">
                    Requester:{' '}
                    <span className="font-mono text-indigo-300">
                      {profilesMap[selectedTicket.employee_id].employee_code || 'N/A'}
                    </span>{' '}
                    ({profilesMap[selectedTicket.employee_id].email})
                  </p>
                )}
              </div>
              <div className="py-4 border-y border-white/[0.06]">
                <h3 className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                  Issue Description
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">
                  {selectedTicket.description}
                </p>
              </div>

              {selectedTicket.attachment_url && (
                <div>
                  <h3 className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                    Attachment
                  </h3>
                  <a href={selectedTicket.attachment_url} target="_blank" rel="noreferrer">
                    <img
                      src={selectedTicket.attachment_url}
                      alt="Ticket attachment"
                      className="rounded-xl border border-white/[0.08] max-h-52 object-cover hover:opacity-90 transition"
                    />
                  </a>
                </div>
              )}

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">Status</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as Ticket['status'])}
                      className="w-full bg-[#131620] border border-white/[0.09] rounded-xl px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">Priority</label>
                    <select
                      disabled={!canTriage}
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value as Ticket['priority'])}
                      className="w-full bg-[#131620] border border-white/[0.09] rounded-xl px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Category</label>
                  <select
                    disabled={!canTriage}
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as Ticket['category'])}
                    className="w-full bg-[#131620] border border-white/[0.09] rounded-xl px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50"
                  >
                    <option value="Other">Not Sure / Other</option>
                    <option value="Hardware">Hardware</option>
                    <option value="Software">Software</option>
                    <option value="Network">Network</option>
                  </select>
                </div>

                {canTriage && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">Assign Team</label>
                      <select
                        value={editTeam}
                        onChange={(e) => setEditTeam(e.target.value)}
                        className="w-full bg-[#131620] border border-white/[0.09] rounded-xl px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20"
                      >
                        <option value="">Unassigned</option>
                        {TEAMS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">Assign To</label>
                      <select
                        value={editAssignedTo}
                        onChange={(e) => setEditAssignedTo(e.target.value)}
                        className="w-full bg-[#131620] border border-white/[0.09] rounded-xl px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20"
                      >
                        <option value="">Unassigned</option>
                        {staffOptions.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.full_name || p.email} ({p.role})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Resolution / Staff Note
                  </label>
                  <textarea
                    rows={3}
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Write troubleshooting steps or final resolution..."
                    className="w-full bg-white/[0.03] border border-white/[0.09] rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <TicketComments ticketId={selectedTicket.id} currentUserId={userId} />
            </div>

            <div className="flex items-center justify-between gap-3 pt-6 mt-6 border-t border-white/[0.06]">
              {canDelete ? (
                <button
                  onClick={handleDelete}
                  disabled={saving}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-rose-300 border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 transition disabled:opacity-50"
                >
                  Delete
                </button>
              ) : (
                <span className="text-[11px] text-zinc-500">Only Admins can delete</span>
              )}
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-b from-indigo-500 to-indigo-600 hover:from-indigo-400 hover:to-indigo-500 text-white shadow-[0_0_20px_-6px_rgba(99,102,241,0.85)] ring-1 ring-white/20 transition disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}