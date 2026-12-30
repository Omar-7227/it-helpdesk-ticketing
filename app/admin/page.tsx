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

const statusDot: Record<Ticket['status'], string> = {
  Open: 'bg-sky-400',
  'In Progress': 'bg-amber-400',
  Resolved: 'bg-emerald-400',
};

const priorityBadge: Record<Ticket['priority'], string> = {
  High: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
  Medium: 'text-amber-300 bg-amber-500/10 border-amber-500/20',
  Low: 'text-zinc-400 bg-zinc-800/60 border-zinc-700/60',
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
      <div className="min-h-screen bg-[#09090b] text-zinc-400 flex items-center justify-center text-sm">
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
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col md:flex-row">
      <Sidebar role={userRole} email={userEmail} />

      <main className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-zinc-800/80 px-6 flex items-center justify-between bg-zinc-950/50 backdrop-blur">
          <h1 className="text-sm font-semibold text-zinc-100">
            {userRole === 'agent' ? 'My Assigned Queue' : 'Service Desk & Triage'}
          </h1>
          <button
            onClick={handleExportCsv}
            className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 transition px-3 py-1.5 rounded-md text-xs font-medium"
          >
            Export CSV
          </button>
        </header>

        <div className="p-6 space-y-6 max-w-7xl w-full mx-auto">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total Tickets', value: totalCount, color: 'text-zinc-100' },
              { label: 'Open', value: openCount, color: 'text-sky-400' },
              { label: 'In Progress', value: inProgressCount, color: 'text-amber-400' },
              { label: 'Resolved', value: resolvedCount, color: 'text-emerald-400' },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-4">
                <span className="text-[11px] uppercase tracking-wider text-zinc-500 block">{kpi.label}</span>
                <span className={`text-2xl font-semibold mt-1 block tracking-tight ${kpi.color}`}>{kpi.value}</span>
              </div>
            ))}
          </div>

          <div className="bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                Resolved This Month by Staff
              </h2>
              <span className="text-[11px] text-zinc-500">
                {now.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
              </span>
            </div>
            {monthlyStats.length === 0 ? (
              <p className="text-xs text-zinc-500">No tickets resolved this month yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {monthlyStats.map(({ id, count, profile }) => (
                  <div
                    key={id}
                    className="flex items-center gap-2.5 bg-zinc-900/70 border border-zinc-800 rounded-lg px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-medium text-zinc-200 block">
                        {profile?.full_name || profile?.email || 'Staff'}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {profile?.employee_code || 'N/A'}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold">
                      {count} closed
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {toast && (
            <div
              className={`px-4 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between ${
                toast.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
              }`}
            >
              <span>{toast.text}</span>
              <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100">Dismiss</button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {['All', 'Open', 'In Progress', 'Resolved'].map((status) => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition border ${
                    filterStatus === status
                      ? 'bg-zinc-800 text-zinc-100 border-zinc-700'
                      : 'text-zinc-400 border-transparent hover:text-zinc-200 hover:bg-zinc-900'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search IT-ID, EMP-ID, team, title..."
              className="bg-zinc-900/70 border border-zinc-800 rounded-md px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600 w-full sm:w-64"
            />
          </div>

          <div className="border border-zinc-800/80 rounded-xl overflow-hidden bg-zinc-950/40">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800/80 text-[11px] uppercase tracking-wider text-zinc-500 bg-zinc-900/30">
                    <th className="py-3 px-4 font-medium">ID</th>
                    <th className="py-3 px-4 font-medium">Title</th>
                    <th className="py-3 px-4 font-medium">Category</th>
                    <th className="py-3 px-4 font-medium">Team</th>
                    <th className="py-3 px-4 font-medium">Assigned To</th>
                    <th className="py-3 px-4 font-medium">Priority</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">SLA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-sm">
                  {filteredTickets.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-zinc-500 text-xs">
                        No tickets match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredTickets.map((ticket) => {
                      const assignee = ticket.assigned_to ? profilesMap[ticket.assigned_to] : undefined;
                      const sla = getSlaInfo(ticket);
                      return (
                        <tr
                          key={ticket.id}
                          onClick={() => openInspector(ticket)}
                          className="hover:bg-zinc-900/50 transition-colors cursor-pointer group"
                        >
                          <td className="py-3.5 px-4 font-mono text-xs text-zinc-500 whitespace-nowrap">
                            IT-{ticket.id}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-zinc-200 group-hover:text-white">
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
                          <td className="py-3.5 px-4">
                            <span className={`text-[11px] px-2 py-0.5 rounded-md border font-medium ${priorityBadge[ticket.priority]}`}>
                              {ticket.priority}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2 text-xs text-zinc-300">
                              <span className={`w-1.5 h-1.5 rounded-full ${statusDot[ticket.status]}`} />
                              {ticket.status}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded-md border font-medium ${
                                sla.breached
                                  ? 'text-rose-400 bg-rose-500/10 border-rose-500/20'
                                  : sla.met
                                  ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                                  : 'text-zinc-300 bg-zinc-900 border-zinc-700'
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

      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-zinc-950 border-l border-zinc-800 h-full p-6 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-zinc-500">IT-{selectedTicket.id}</span>
                <button
                  onClick={() => setSelectedTicket(null)}
                  className="text-xs text-zinc-400 hover:text-zinc-100 border border-zinc-800 px-2.5 py-1 rounded-md"
                >
                  Close
                </button>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-zinc-100">{selectedTicket.title}</h2>
                <p className="text-xs text-zinc-500 mt-1">
                  {categoryLabel[selectedTicket.category] || selectedTicket.category} · {selectedTicket.priority} Priority ·{' '}
                  {new Date(selectedTicket.created_at).toLocaleString()}
                </p>
                {selectedTicket.employee_id && profilesMap[selectedTicket.employee_id] && (
                  <p className="text-xs text-zinc-400 mt-2">
                    Requester:{' '}
                    <span className="font-mono text-zinc-200">
                      {profilesMap[selectedTicket.employee_id].employee_code || 'N/A'}
                    </span>{' '}
                    ({profilesMap[selectedTicket.employee_id].email})
                  </p>
                )}
              </div>
              <div className="py-4 border-y border-zinc-800/80">
                <h3 className="text-xs font-medium text-zinc-400 uppercase tracking-wider mb-2">
                  Issue Description
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">
                  {selectedTicket.description}
                </p>
              </div>

              {selectedTicket.attachment_url && (
                <div>
                  <h3 className="text-xs font-medium text-zinc-400 uppercase tracking-wider mb-2">
                    Attachment
                  </h3>
                  <a href={selectedTicket.attachment_url} target="_blank" rel="noreferrer">
                    <img
                      src={selectedTicket.attachment_url}
                      alt="Ticket attachment"
                      className="rounded-lg border border-zinc-800 max-h-52 object-cover hover:opacity-90 transition"
                    />
                  </a>
                </div>
              )}

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">Status</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as Ticket['status'])}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500"
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">Priority</label>
                    <select
                      disabled={!canTriage}
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value as Ticket['priority'])}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500 disabled:opacity-50"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Category</label>
                  <select
                    disabled={!canTriage}
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as Ticket['category'])}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500 disabled:opacity-50"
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
                      <label className="block text-xs font-medium text-zinc-400 mb-1.5">Assign Team</label>
                      <select
                        value={editTeam}
                        onChange={(e) => setEditTeam(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500"
                      >
                        <option value="">Unassigned</option>
                        {TEAMS.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1.5">Assign To</label>
                      <select
                        value={editAssignedTo}
                        onChange={(e) => setEditAssignedTo(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500"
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
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">Resolution / Staff Note</label>
                  <textarea
                    rows={3}
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Write troubleshooting steps or final resolution..."
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
                  />
                </div>
              </div>

              <TicketComments ticketId={selectedTicket.id} currentUserId={userId} />
            </div>
            <div className="flex items-center justify-between gap-3 pt-6 mt-6 border-t border-zinc-800/80">
              {canDelete ? (
                <button
                  onClick={handleDelete}
                  disabled={saving}
                  className="px-3.5 py-2 rounded-md text-xs font-medium text-rose-400 border border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/20 transition disabled:opacity-50"
                >
                  Delete
                </button>
              ) : (
                <span className="text-[11px] text-zinc-500">Only Admins can delete</span>
              )}
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2 rounded-md text-xs font-semibold bg-zinc-100 text-zinc-950 hover:bg-white transition disabled:opacity-50"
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