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
    <div className="space-y-3 pt-4 border-t border-zinc-800/80">
      <h3 className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
        Activity & Comments ({comments.length})
      </h3>

      <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
        {comments.length === 0 ? (
          <p className="text-xs text-zinc-500">No comments yet. Start the conversation below.</p>
        ) : (
          comments.map((c) => {
            const role = c.profiles?.role || 'employee';
            const badge = badgeStyles[role];
            const authorName = c.profiles?.full_name || c.profiles?.email || 'User';
            return (
              <div
                key={c.id}
                className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-zinc-200">{authorName}</span>
                    {badge && (
                      <span className={`px-1.5 py-0.5 rounded border text-[9px] uppercase ${badge.className}`}>
                        {badge.label}
                      </span>
                    )}
                  </div>
                  <span className="text-zinc-500">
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

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write a reply..."
          className="flex-1 bg-zinc-900 border border-zinc-800 rounded-md px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
        />
        <button
          type="submit"
          disabled={sending || !message.trim()}
          className="px-3 py-1.5 rounded-md text-xs font-semibold bg-zinc-100 text-zinc-950 hover:bg-white transition disabled:opacity-40"
        >
          {sending ? '...' : 'Send'}
        </button>
      </form>
    </div>
  );
}