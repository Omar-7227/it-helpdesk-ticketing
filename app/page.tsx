'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar, { UserRole } from '../components/Sidebar';
import TicketComments from '../components/TicketComments';
import { supabase } from '../lib/supabase';

interface Ticket {
  id: number;
  title: string;
  description: string;
  category: 'Hardware' | 'Software' | 'Network' | 'Other';
  priority: 'Low' | 'Medium' | 'High';
  status: 'Open' | 'In Progress' | 'Resolved';
  admin_note: string | null;
  attachment_url: string | null;
  created_at: string;
}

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

function CategoryIcon({ category }: { category: Ticket['category'] }) {
  if (category === 'Hardware') {
    return (
      <svg className="w-4 h-4 text-violet-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 12V5.25" />
      </svg>
    );
  }
  if (category === 'Network') {
    return (
      <svg className="w-4 h-4 text-sky-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.288 15.038a5.25 5.25 0 017.424 0M5.106 11.856c3.807-3.808 9.98-3.808 13.788 0M1.924 8.674c5.565-5.565 14.587-5.565 20.152 0M12.53 18.22l-.53.53-.53-.53a.75.75 0 011.06 0z" />
      </svg>
    );
  }
  if (category === 'Software') {
    return (
      <svg className="w-4 h-4 text-indigo-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5" />
      </svg>
    );
  }
  return (
    <svg className="w-4 h-4 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
    </svg>
  );
}

export default function Home() {
  const router = useRouter();
  const [authLoading, setAuthLoading] = useState(true);
  const [userId, setUserId] = useState<string>('');
  const [userEmail, setUserEmail] = useState<string>('');
  const [userRole, setUserRole] = useState<UserRole>('employee');

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Ticket['category']>('Other');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  async function fetchTickets(currentUserId: string) {
    const { data, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('employee_id', currentUserId)
      .order('created_at', { ascending: false });

    if (error) {
      setToast({ type: 'error', text: 'Failed to load tickets: ' + error.message });
    } else if (data) {
      setTickets(data as Ticket[]);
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

      setUserId(user.id);
      setUserEmail(user.email || '');
      setUserRole((profile?.role || 'employee') as UserRole);
      await fetchTickets(user.id);
      setAuthLoading(false);
    }
    init();
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setToast(null);

    let attachmentUrl: string | null = null;
    if (attachmentFile) {
      const ext = attachmentFile.name.split('.').pop();
      const filePath = `${userId}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('ticket-attachments')
        .upload(filePath, attachmentFile);

      if (uploadError) {
        setToast({ type: 'error', text: 'Image upload failed: ' + uploadError.message });
        setLoading(false);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from('ticket-attachments')
        .getPublicUrl(filePath);
      attachmentUrl = publicUrlData.publicUrl;
    }

    const { error } = await supabase.from('tickets').insert([
      {
        title: title.trim(),
        description: description.trim(),
        category,
        priority: 'Medium',
        status: 'Open',
        employee_id: userId,
        attachment_url: attachmentUrl,
      },
    ]);

    if (error) {
      setToast({ type: 'error', text: 'Failed to create ticket: ' + error.message });
    } else {
      setTitle('');
      setDescription('');
      setCategory('Other');
      setAttachmentFile(null);
      setIsModalOpen(false);
      setToast({ type: 'success', text: 'Ticket submitted. Priority and category will be reviewed by Help Desk.' });
      await fetchTickets(userId);
    }
    setLoading(false);
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0A0B0F] text-zinc-400 flex items-center justify-center text-sm gap-2.5">
        <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
        Loading workspace...
      </div>
    );
  }

  const totalCount = tickets.length;
  const openCount = tickets.filter((t) => t.status === 'Open').length;
  const inProgressCount = tickets.filter((t) => t.status === 'In Progress').length;
  const resolvedCount = tickets.filter((t) => t.status === 'Resolved').length;

  const displayName = userEmail ? userEmail.split('@')[0] : 'there';

  const filteredTickets = tickets.filter((t) => {
    const matchesStatus = statusFilter === 'All' || t.status === statusFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      `#${t.id}`.includes(q) ||
      `it-${t.id}`.includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-[#0A0B0F] text-zinc-100 flex flex-col md:flex-row relative overflow-x-hidden">
      {/* Ambient Radial Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 right-[-10%] w-[600px] h-[420px] rounded-full bg-indigo-600/[0.12] blur-[120px]" />
        <div className="absolute top-32 left-[15%] w-[420px] h-[300px] rounded-full bg-violet-600/[0.07] blur-[110px]" />
      </div>

      <Sidebar role={userRole} email={userEmail} />

      <main className="flex-1 min-w-0 flex flex-col relative z-10">
        {/* Top Bar */}
        <header className="h-16 border-b border-white/[0.06] px-6 lg:px-8 flex items-center justify-between bg-[#0A0B0F]/60 backdrop-blur-xl sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold text-zinc-100 tracking-tight">
              Employee Portal
            </h1>
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-400/20 text-indigo-300 tabular-nums">
              {totalCount} {totalCount === 1 ? 'ticket' : 'tickets'}
            </span>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-gradient-to-b from-indigo-500 to-indigo-600 hover:from-indigo-400 hover:to-indigo-500 text-white transition-all px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-[0_0_24px_-6px_rgba(99,102,241,0.85)] ring-1 ring-white/20"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            New Ticket
          </button>
        </header>

        <div className="p-6 lg:p-8 space-y-6 max-w-6xl w-full mx-auto">
          {/* Welcome Hero */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                Welcome back, <span className="capitalize">{displayName}</span>
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Submit support requests and track updates from the IT Help Desk in real time.
              </p>
            </div>
            <span className="text-xs text-zinc-500 tabular-nums">
              {new Date().toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </div>

          {/* Bento KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                label: 'Total Requests',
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
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    statusFilter === status
                      ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/25 shadow-sm'
                      : 'text-zinc-400 border border-transparent hover:text-zinc-100'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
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
                placeholder="Search IT-ID or title..."
                className="w-full bg-white/[0.03] border border-white/[0.08] rounded-xl pl-9 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20 transition"
              />
            </div>
          </div>

          {/* Upgraded Ticket List */}
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] backdrop-blur-sm overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            {filteredTickets.length === 0 ? (
              <div className="py-16 px-6 text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-indigo-500/10 border border-indigo-400/20 text-indigo-300 flex items-center justify-center mx-auto">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 6v.75m0 3v.75m0 3v.75m0 3V18m-9-5.25h5.25M7.5 15h3M3.375 5.25c-.621 0-1.125.504-1.125 1.125v3.026a2.999 2.999 0 010 5.198v3.026c0 .621.504 1.125 1.125 1.125h17.25c.621 0 1.125-.504 1.125-1.125v-3.026a2.999 2.999 0 010-5.198V6.375c0-.621-.504-1.125-1.125-1.125H3.375z" />
                  </svg>
                </div>
                <p className="text-sm font-medium text-zinc-200">No tickets found</p>
                <p className="text-xs text-zinc-500">
                  Click &ldquo;+ New Ticket&rdquo; to submit a support request.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {filteredTickets.map((ticket) => {
                  const sMeta = statusMeta[ticket.status];
                  return (
                    <div
                      key={ticket.id}
                      onClick={() => setSelectedTicket(ticket)}
                      className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-white/[0.035] transition-all cursor-pointer"
                    >
                      <span className="absolute left-0 top-0 bottom-0 w-[2px] bg-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity" />

                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-center shrink-0">
                          <CategoryIcon category={ticket.category} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[11px] font-medium text-zinc-500">
                              IT-{ticket.id}
                            </span>
                            <span className="text-sm font-medium text-zinc-100 group-hover:text-white truncate max-w-xs sm:max-w-md">
                              {ticket.title}
                            </span>
                            {ticket.admin_note && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-400/25 shrink-0">
                                Replied
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            {categoryLabel[ticket.category] || ticket.category} ·{' '}
                            {new Date(ticket.created_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 sm:shrink-0 pl-12 sm:pl-0">
                        <span
                          className={`text-[11px] px-2.5 py-0.5 rounded-full border font-medium ${priorityBadge[ticket.priority]}`}
                        >
                          {ticket.priority}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full border font-medium ${sMeta.pill}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${sMeta.dot}`} />
                          {ticket.status}
                        </span>
                        <svg
                          className="w-4 h-4 text-zinc-600 group-hover:text-indigo-300 group-hover:translate-x-0.5 transition-all hidden sm:block"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                        </svg>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Ticket Details Slide-Over Drawer */}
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
                  Submitted {new Date(selectedTicket.created_at).toLocaleString()}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs">
                <div>
                  <span className="text-zinc-500 block mb-1">Status</span>
                  <div className="flex items-center gap-1.5 text-zinc-100 font-medium">
                    <span className={`w-1.5 h-1.5 rounded-full ${statusMeta[selectedTicket.status].dot}`} />
                    {selectedTicket.status}
                  </div>
                </div>
                <div>
                  <span className="text-zinc-500 block mb-1">Priority</span>
                  <span className="text-zinc-100 font-medium">{selectedTicket.priority}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block mb-1">Category</span>
                  <span className="text-zinc-100 font-medium">
                    {categoryLabel[selectedTicket.category] || selectedTicket.category}
                  </span>
                </div>
              </div>
              <div>
                <h3 className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                  Description
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">
                  {selectedTicket.description}
                </p>
              </div>
              <div className="bg-indigo-500/[0.06] border border-indigo-400/20 rounded-xl p-4">
                <h3 className="text-[11px] font-semibold text-indigo-300 uppercase tracking-wider mb-1.5">
                  IT Support Response
                </h3>
                <p className="text-sm text-zinc-200 leading-relaxed">
                  {selectedTicket.admin_note || 'No response from IT support yet.'}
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

              <TicketComments ticketId={selectedTicket.id} currentUserId={userId} />
            </div>
          </div>
        </div>
      )}

      {/* New Ticket Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#0E1017]/95 backdrop-blur-xl border border-white/[0.09] rounded-2xl p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Create Support Ticket</h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Describe your issue and our Help Desk team will triage it shortly.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] transition"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Issue Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Unable to connect to office VPN"
                  className="w-full bg-white/[0.03] border border-white/[0.09] rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20 transition"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Description</label>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide details and any troubleshooting steps tried..."
                  className="w-full bg-white/[0.03] border border-white/[0.09] rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20 transition"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Category (Optional)
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Ticket['category'])}
                  className="w-full bg-[#131620] border border-white/[0.09] rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20 transition"
                >
                  <option value="Other">Not Sure / Other</option>
                  <option value="Hardware">Hardware</option>
                  <option value="Software">Software</option>
                  <option value="Network">Network</option>
                </select>
                <p className="text-[11px] text-zinc-500 mt-1.5">
                  Priority and final category will be assigned by the Help Desk (L1) team.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Screenshot (Optional)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-zinc-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-white/[0.1] file:text-xs file:font-medium file:bg-white/[0.05] file:text-zinc-200 hover:file:bg-white/[0.1] transition"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-b from-indigo-500 to-indigo-600 hover:from-indigo-400 hover:to-indigo-500 text-white shadow-[0_0_20px_-6px_rgba(99,102,241,0.85)] ring-1 ring-white/20 transition disabled:opacity-50"
                >
                  {loading ? 'Submitting...' : 'Submit Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}