'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

interface CommentRow {
  id: number;
  message: string;
  created_at: string;
  author_id: string;
  profiles?: {
    full_name: string | null;
    email: string;
    role: 'employee' | 'dispatcher' | 'agent' | 'admin';
  } | null;
}

interface TicketCommentsProps {
  ticketId: number;
  currentUserId: string;
}

const badgeStyles: Record<string, { label: string; className: string }> = {
  admin: {
    label: 'Admin',
    className: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  },
  dispatcher: {
    label: 'Help Desk',
    className: 'bg-sky-500/10 text-sky-300 border-sky-500/20',
  },
  agent: {
    label: 'Agent',
    className: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
  },
};

export default function TicketComments({ ticketId, currentUserId }: TicketCommentsProps) {
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  async function loadComments() {
    const { data } = await supabase
      .from('ticket_comments')
      .select('id, message, created_at, author_id, profiles(full_name, email, role)')
      .eq('ticket_id', ticketId)
      .order('created_at', { ascending: true });

    if (data) setComments(data as unknown as CommentRow[]);
  }

  useEffect(() => {
    loadComments();
  }, [ticketId]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);

    const { error } = await supabase.from('ticket_comments').insert([
      {
        ticket_id: ticketId,
        author_id: currentUserId,
        message: message.trim(),
      },
    ]);

    if (!error) {
      setMessage('');
      await loadComments();
    }
    setSending(false);
  }

  return (
    <div className="space-y-3 pt-5 border-t border-white/[0.06]">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
          Activity & Comments
        </h3>
        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-zinc-400 tabular-nums">
          {comments.length}
        </span>
      </div>

      <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
        {comments.length === 0 ? (
          <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] px-3.5 py-4 text-center">
            <p className="text-xs text-zinc-500">No comments yet. Start the conversation below.</p>
          </div>
        ) : (
          comments.map((c) => {
            const role = c.profiles?.role || 'employee';
            const badge = badgeStyles[role];
            const authorName = c.profiles?.full_name || c.profiles?.email || 'User';
            const isMine = c.author_id === currentUserId;
            return (
              <div
                key={c.id}
                className={`rounded-xl border p-3 space-y-1.5 transition-colors ${
                  isMine
                    ? 'bg-indigo-500/[0.06] border-indigo-400/20'
                    : 'bg-white/[0.025] border-white/[0.07]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-medium text-zinc-200 truncate">{authorName}</span>
                    {badge && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md border text-[9px] font-semibold uppercase tracking-wide shrink-0 ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    )}
                  </div>
                  <span className="text-zinc-500 shrink-0 tabular-nums">
                    {new Date(c.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">
                  {c.message}
                </p>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2 pt-1">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write a reply..."
          className="flex-1 bg-white/[0.03] border border-white/[0.09] rounded-xl px-3.5 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20 transition"
        />
        <button
          type="submit"
          disabled={sending || !message.trim()}
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-b from-indigo-500 to-indigo-600 hover:from-indigo-400 hover:to-indigo-500 text-white shadow-[0_0_16px_-6px_rgba(99,102,241,0.8)] ring-1 ring-white/20 transition disabled:opacity-40"
        >
          {sending ? '...' : 'Send'}
        </button>
      </form>
    </div>
  );
}