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
      <div className="min-h-screen bg-[#09090b] text-zinc-400 flex items-center justify-center text-sm">
        Loading workspace...
      </div>
    );
  }

  const filteredTickets = tickets.filter((t) => {
    const matchesStatus = statusFilter === 'All' || t.status === statusFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      `#${t.id}`.includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col md:flex-row">
      <Sidebar role={userRole} email={userEmail} />

      <main className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-zinc-800/80 px-6 flex items-center justify-between bg-zinc-950/50 backdrop-blur">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold text-zinc-100">Employee Portal</h1>
            <span className="text-xs px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
              {tickets.length} tickets
            </span>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-zinc-100 text-zinc-950 hover:bg-white transition px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5"
          >
            <span>+</span> New Ticket
          </button>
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

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {['All', 'Open', 'In Progress', 'Resolved'].map((status) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition border ${
                    statusFilter === status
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
              placeholder="Search #ID or title..."
              className="bg-zinc-900/70 border border-zinc-800 rounded-md px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600 w-full sm:w-56"
            />
          </div>

          <div className="border border-zinc-800/80 rounded-xl overflow-hidden bg-zinc-950/40">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800/80 text-[11px] uppercase tracking-wider text-zinc-500 bg-zinc-900/30">
                    <th className="py-3 px-4 font-medium w-20">ID</th>
                    <th className="py-3 px-4 font-medium">Title</th>
                    <th className="py-3 px-4 font-medium w-36">Category</th>
                    <th className="py-3 px-4 font-medium w-28">Priority</th>
                    <th className="py-3 px-4 font-medium w-36">Status</th>
                    <th className="py-3 px-4 font-medium w-36 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-sm">
                  {filteredTickets.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-zinc-500 text-xs">
                        No tickets found. Click &ldquo;+ New Ticket&rdquo; to submit a request.
                      </td>
                    </tr>
                  ) : (
                    filteredTickets.map((ticket) => (
                      <tr
                        key={ticket.id}
                        onClick={() => setSelectedTicket(ticket)}
                        className="hover:bg-zinc-900/50 transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 px-4 font-mono text-xs text-zinc-500">IT-{ticket.id}</td>
                        <td className="py-3.5 px-4 font-medium text-zinc-200 group-hover:text-white">
                          <div className="flex items-center gap-2">
                            <span className="truncate max-w-xs sm:max-w-md">{ticket.title}</span>
                            {ticket.admin_note && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20 shrink-0">
                                Replied
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-400">
                          {categoryLabel[ticket.category] || ticket.category}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`text-[11px] px-2 py-0.5 rounded-md border font-medium ${priorityBadge[ticket.priority]}`}>
                            {ticket.priority}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2 text-xs text-zinc-300">
                            <span className={`w-1.5 h-1.5 rounded-full ${statusDot[ticket.status]}`} />
                            {ticket.status}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-500 text-right whitespace-nowrap">
                          {new Date(ticket.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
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
                  Submitted {new Date(selectedTicket.created_at).toLocaleString()}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 py-4 border-y border-zinc-800/80 text-xs">
                <div>
                  <span className="text-zinc-500 block mb-1">Status</span>
                  <div className="flex items-center gap-1.5 text-zinc-200 font-medium">
                    <span className={`w-1.5 h-1.5 rounded-full ${statusDot[selectedTicket.status]}`} />
                    {selectedTicket.status}
                  </div>
                </div>
                <div>
                  <span className="text-zinc-500 block mb-1">Priority</span>
                  <span className="text-zinc-200 font-medium">{selectedTicket.priority}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block mb-1">Category</span>
                  <span className="text-zinc-200 font-medium">
                    {categoryLabel[selectedTicket.category] || selectedTicket.category}
                  </span>
                </div>
              </div>
              <div>
                <h3 className="text-xs font-medium text-zinc-400 uppercase tracking-wider mb-2">
                  Description
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">
                  {selectedTicket.description}
                </p>
              </div>
              <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-4">
                <h3 className="text-xs font-medium text-zinc-400 uppercase tracking-wider mb-1.5">
                  IT Support Response
                </h3>
                <p className="text-sm text-zinc-200">
                  {selectedTicket.admin_note || 'No response from IT support yet.'}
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

              <TicketComments ticketId={selectedTicket.id} currentUserId={userId} />
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]">
          <div className="w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-100">Create Support Ticket</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 text-sm"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">Issue Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Unable to connect to office VPN"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">Description</label>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide details and any troubleshooting steps tried..."
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Category (Optional)
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Ticket['category'])}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500"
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
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Screenshot (Optional)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-zinc-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-zinc-700 file:text-xs file:font-medium file:bg-zinc-900 file:text-zinc-200 hover:file:bg-zinc-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-md text-xs font-medium text-zinc-400 hover:text-zinc-200 border border-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 rounded-md text-xs font-semibold bg-zinc-100 text-zinc-950 hover:bg-white transition disabled:opacity-50"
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