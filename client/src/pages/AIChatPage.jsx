import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../services/api';
import { LoadingSpinner } from '../components/ui/LoadingStates';

function getErrorMessage(error) {
  if (error.code === 'AI_NOT_CONFIGURED') {
    return 'AI chat is not configured on the server yet.';
  }
  return error.message || 'Could not complete the chat request.';
}

export default function AIChatPage() {
  const [conversations, setConversations] = useState([]);
  const [studySets, setStudySets] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [studySetId, setStudySetId] = useState('');
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    let active = true;

    async function loadChatData() {
      try {
        const [chatData, studyData] = await Promise.all([
          apiRequest('/chat/conversations'),
          apiRequest('/study-sets'),
        ]);
        if (active) {
          setConversations(chatData.conversations || []);
          setStudySets(studyData.studySets || []);
        }
      } catch (error) {
        if (active) setErrorMsg(getErrorMessage(error));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadChatData();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  async function openConversation(id) {
    if (id === conversationId || loadingConversation) return;
    setLoadingConversation(true);
    setErrorMsg('');
    setMessages([]);
    setConversationId(id);

    try {
      const data = await apiRequest(`/chat/conversations/${id}`);
      setMessages(data.conversation.messages || []);
      setStudySetId(data.conversation.studySet?.id || '');
    } catch (error) {
      setConversationId(null);
      setErrorMsg(getErrorMessage(error));
    } finally {
      setLoadingConversation(false);
    }
  }

  function startNewChat() {
    if (sending || loadingConversation) return;
    setConversationId(null);
    setMessages([]);
    setStudySetId('');
    setDraft('');
    setErrorMsg('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;

    const previousMessages = messages;
    setErrorMsg('');
    setDraft('');
    setSending(true);
    setMessages([...previousMessages, { id: 'pending', role: 'USER', content }]);

    try {
      if (!conversationId) {
        const data = await apiRequest('/chat/conversations', {
          method: 'POST',
          body: { message: content, studySetId: studySetId || undefined },
        });
        const conversation = data.conversation;
        const listItem = {
          id: conversation.id,
          title: conversation.title,
          updatedAt: conversation.updatedAt,
          studySetTitle: conversation.studySet?.title || null,
          lastMessage: conversation.messages.at(-1)?.content || '',
        };
        setConversationId(conversation.id);
        setMessages(conversation.messages);
        setConversations((current) => [
          listItem,
          ...current.filter((item) => item.id !== conversation.id),
        ]);
      } else {
        const data = await apiRequest(`/chat/conversations/${conversationId}/messages`, {
          method: 'POST',
          body: { message: content },
        });
        setMessages([...previousMessages, ...data.messages]);
        setConversations((current) => current
          .map((item) => item.id === conversationId
            ? {
              ...item,
              updatedAt: data.updatedAt,
              lastMessage: data.messages.at(-1)?.content || '',
            }
            : item)
          .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)));
      }
    } catch (error) {
      setMessages(previousMessages);
      setDraft(content);
      setErrorMsg(getErrorMessage(error));
    } finally {
      setSending(false);
    }
  }

  const selectedConversation = conversations.find((item) => item.id === conversationId);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">AI Chat</h1>
        <p className="mt-1 text-sm text-slate-600">
          Ask questions, explore concepts, and discuss your study material.
        </p>
      </header>

      {errorMsg && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-slate-200 bg-white p-3">
          <button
            type="button"
            onClick={startNewChat}
            disabled={sending || loadingConversation}
            className="min-h-11 w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            + New chat
          </button>
          <h2 className="mb-2 mt-4 px-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Saved chats
          </h2>
          <div className="max-h-56 space-y-1 overflow-y-auto md:max-h-[60vh]">
            {loading ? (
              <div className="px-2 py-3"><LoadingSpinner label="Loading chats..." /></div>
            ) : conversations.length === 0 ? (
              <p className="px-2 py-3 text-sm text-slate-500">Your conversations will appear here.</p>
            ) : conversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                onClick={() => openConversation(conversation.id)}
                disabled={sending || loadingConversation}
                aria-current={conversation.id === conversationId ? 'page' : undefined}
                className={`block min-h-11 w-full rounded-lg px-3 py-2 text-left ${
                  conversation.id === conversationId
                    ? 'bg-indigo-50 text-indigo-800'
                    : 'text-slate-700 hover:bg-slate-50'
                } disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <span className="block truncate text-sm font-medium">{conversation.title}</span>
                {conversation.studySetTitle && (
                  <span className="mt-0.5 block truncate text-xs text-slate-500">
                    {conversation.studySetTitle}
                  </span>
                )}
              </button>
            ))}
          </div>
        </aside>

        <section className="flex min-h-[70vh] min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-4">
            {conversationId ? (
              <>
                <h2 className="truncate text-base font-semibold text-slate-900">
                  {selectedConversation?.title || 'Saved conversation'}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedConversation?.studySetTitle
                    ? `Using study set: ${selectedConversation.studySetTitle}`
                    : 'General knowledge chat'}
                </p>
              </>
            ) : (
              <>
                <label htmlFor="chat-study-set" className="block text-sm font-medium text-slate-700">
                  Add study set context (optional)
                </label>
                <select
                  id="chat-study-set"
                  value={studySetId}
                  onChange={(event) => setStudySetId(event.target.value)}
                  className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
                >
                  <option value="">General knowledge</option>
                  {studySets.map((studySet) => (
                    <option key={studySet.id} value={studySet.id}>{studySet.title}</option>
                  ))}
                </select>
              </>
            )}
          </div>

          <div
            className="flex-1 space-y-4 overflow-y-auto p-4"
            role="log"
            aria-live="polite"
            aria-busy={loadingConversation || sending}
          >
            {loadingConversation ? (
              <LoadingSpinner label="Loading conversation..." />
            ) : messages.length === 0 ? (
              <div className="mx-auto max-w-lg py-12 text-center">
                <h3 className="text-lg font-semibold text-slate-900">What would you like to learn?</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Choose a study set above for context, or ask a general question.
                </p>
              </div>
            ) : messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.role === 'USER' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-6 sm:max-w-[80%] ${
                    message.role === 'USER'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  {message.content}
                </div>
              </div>
            ))}
            {sending && <LoadingSpinner label="Thinking..." />}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSubmit} className="border-t border-slate-200 p-3 sm:p-4">
            <label htmlFor="chat-message" className="sr-only">Your message</label>
            <div className="flex items-end gap-2">
              <textarea
                id="chat-message"
                rows={2}
                maxLength={4000}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                disabled={sending || loadingConversation}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Ask a question... (Enter to send, Shift+Enter for a new line)"
                className="min-h-11 min-w-0 flex-1 resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending || loadingConversation}
                className="min-h-11 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Send
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Chats are saved to your account. Messages and selected study material are sent to Groq to generate replies.
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
