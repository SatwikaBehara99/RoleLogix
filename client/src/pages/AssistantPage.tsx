import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Database,
  Send,
  Sparkles,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { AI_SAMPLE_PROMPTS } from '../lib/constants';
import type { ChatMessage, IntegrationHealth } from '../types';

export function AssistantPage() {
  const { showToast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [health, setHealth] = useState<IntegrationHealth | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const [historyRes, healthRes] = await Promise.all([
        apiRequest<{ messages: ChatMessage[] }>('/ai/history'),
        apiRequest<IntegrationHealth>('/health'),
      ]);
      setMessages(historyRes.messages);
      setHealth(healthRes);
    } catch (err) {
      showToast('Failed to load AI chat history', {
        description: err instanceof Error ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setInput('');

    const optimisticUserMsg: ChatMessage = {
      _id: `temp-${Date.now()}`,
      sessionId: 'default',
      role: 'user',
      content: trimmed,
      toolsUsed: [],
      modelUsed: '',
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      const res = await apiRequest<{
        userMessage: ChatMessage;
        assistantMessage: ChatMessage;
      }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: trimmed }),
      });

      setMessages((prev) => [
        ...prev.filter((m) => m._id !== optimisticUserMsg._id),
        res.userMessage,
        res.assistantMessage,
      ]);
    } catch (err) {
      setMessages((prev) =>
        prev.filter((m) => m._id !== optimisticUserMsg._id)
      );
      setInput(trimmed);
      showToast('AI Assistant request failed', {
        description: err instanceof Error ? err.message : 'Gemini unavailable',
        variant: 'error',
      });
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await apiRequest('/ai/history', { method: 'DELETE' });
      setMessages([]);
      showToast('Conversation cleared', { variant: 'info' });
    } catch (err) {
      showToast('Could not clear history', {
        description: err instanceof Error ? err.message : 'Server error',
        variant: 'error',
      });
    }
  };

  const geminiReady = health?.integrations.gemini.configured ?? true;

  return (
    <div className="flex h-[calc(100vh-5rem)] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-white">
            <Sparkles className="h-6 w-6 text-indigo-400" />
            AI Career Assistant
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Powered by Google Gemini with validated, read-only MongoDB retrieval
            tools. Zero fabricated stats.
          </p>
        </div>
        {messages.length > 0 && (
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => void handleClear()}
          >
            Clear History
          </Button>
        )}
      </div>

      {!geminiReady && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold">Google Gemini API Key Not Configured</p>
            <p className="mt-1 text-xs text-amber-200/80">
              Add <code className="rounded bg-slate-900 px-1.5 py-0.5">GEMINI_API_KEY</code> in{' '}
              <code className="rounded bg-slate-900 px-1.5 py-0.5">server/.env</code> and restart the backend to enable live AI database queries.
            </p>
          </div>
        </div>
      )}

      {/* Sample Prompts */}
      <div className="flex flex-wrap gap-2">
        {AI_SAMPLE_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={sending}
            onClick={() => void sendMessage(prompt)}
            className="rounded-full border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-indigo-500/40 hover:bg-indigo-500/10 hover:text-indigo-200 disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Stream */}
      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-2/3" />
              <Skeleton className="ml-auto h-14 w-1/2" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
                <Bot className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-white">
                Ask anything about your job search
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                Every answer is grounded in your real MongoDB applications,
                resume versions, reminders, and weekly stats using validated
                backend tools.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg._id}
                className={`flex gap-3 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-400">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-800 bg-slate-950/80 text-slate-200'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {msg.role === 'assistant' &&
                    msg.toolsUsed &&
                    msg.toolsUsed.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2">
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <Database className="h-3 w-3 text-emerald-400" />
                          Verified tools:
                        </span>
                        {msg.toolsUsed.map((tool, i) => (
                          <span
                            key={`${tool.name}-${i}`}
                            className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-300"
                          >
                            {tool.name} ({tool.recordCount})
                          </span>
                        ))}
                      </div>
                    )}
                </div>

                {msg.role === 'user' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300">
                    <UserIcon className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e: React.FormEvent) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-3 border-t border-slate-800 bg-slate-950/80 p-3.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask e.g. 'Which resume did I upload for Google?' or 'Show my weekly stats'..."
            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <Button
            type="submit"
            isLoading={sending}
            disabled={!input.trim()}
            rightIcon={<Send className="h-4 w-4" />}
          >
            Ask
          </Button>
        </form>
      </Card>
    </div>
  );
}
