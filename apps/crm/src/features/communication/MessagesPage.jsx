import { MessageCircle, MoreHorizontal, Plus, Search, Send, UsersRound } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { Field, inputClass, Modal } from '../../components/Modal.jsx';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
} from '../../components/OrganizationUI.jsx';
import { getRealtimeSocket } from '../../services/realtime.js';
import { teamsApi } from '../organization/organization.service.js';
import { projectsApi } from '../work/work.service.js';
import { communicationApi } from './communication.service.js';

function personName(person) {
  return `${person?.firstName ?? ''} ${person?.lastName ?? ''}`.trim();
}

function conversationName(conversation, userId) {
  if (conversation.title) return conversation.title;
  if (conversation.type === 'project') return conversation.project?.name || 'Project discussion';
  if (conversation.type === 'team') return conversation.team?.name || 'Team discussion';
  const other = conversation.participants.find(
    (item) => (item.user._id ?? item.user.id) !== userId,
  );
  return personName(other?.user) || 'Conversation';
}

function ConversationForm({ people, projects, teams, onSubmit, busy }) {
  const [form, setForm] = useState({
    type: 'direct',
    title: '',
    participants: [],
    project: '',
    team: '',
  });
  function toggleParticipant(id) {
    setForm({
      ...form,
      participants: form.participants.includes(id)
        ? form.participants.filter((value) => value !== id)
        : [...form.participants, id],
    });
  }
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({
          type: form.type,
          title: form.title || undefined,
          participants: form.participants,
          project: form.project || undefined,
          team: form.team || undefined,
        });
      }}
    >
      <Field label="Conversation type">
        <select
          className={inputClass}
          value={form.type}
          onChange={(event) => setForm({ ...form, type: event.target.value, participants: [] })}
        >
          <option value="direct">Direct message</option>
          <option value="group">Group conversation</option>
          <option value="project">Project discussion</option>
          <option value="team">Team discussion</option>
        </select>
      </Field>
      {form.type === 'group' && (
        <Field label="Group title">
          <input
            className={inputClass}
            required
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
          />
        </Field>
      )}
      {['direct', 'group'].includes(form.type) && (
        <fieldset>
          <legend className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {form.type === 'direct' ? 'Select a person' : 'Select participants'}
          </legend>
          <div className="mt-2 max-h-64 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700">
            {people.map((person) => {
              const id = person._id ?? person.id;
              const selected = form.participants.includes(id);
              return (
                <label
                  key={id}
                  className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <input
                    type={form.type === 'direct' ? 'radio' : 'checkbox'}
                    name="participant"
                    checked={selected}
                    onChange={() =>
                      form.type === 'direct'
                        ? setForm({ ...form, participants: [id] })
                        : toggleParticipant(id)
                    }
                  />
                  <span>
                    <span className="block text-sm font-bold">{personName(person)}</span>
                    <span className="block text-xs text-slate-500">
                      {person.jobTitle || person.role}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      {form.type === 'project' && (
        <Field label="Project">
          <select
            className={inputClass}
            required
            value={form.project}
            onChange={(event) => setForm({ ...form, project: event.target.value })}
          >
            <option value="">Select project</option>
            {projects.map((project) => (
              <option key={project._id} value={project._id}>
                {project.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {form.type === 'team' && (
        <Field label="Team">
          <select
            className={inputClass}
            required
            value={form.team}
            onChange={(event) => setForm({ ...form, team: event.target.value })}
          >
            <option value="">Select team</option>
            {teams.map((team) => (
              <option key={team._id} value={team._id}>
                {team.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <button
        className="w-full rounded-xl bg-navy px-5 py-3 font-bold text-white disabled:opacity-50"
        disabled={
          busy ||
          (form.type === 'direct' && form.participants.length !== 1) ||
          (form.type === 'group' && form.participants.length < 1)
        }
      >
        Create conversation
      </button>
    </form>
  );
}

export function MessagesPage() {
  const user = useSelector((state) => state.auth.user);
  const userId = user._id ?? user.id;
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [people, setPeople] = useState([]);
  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState([]);
  const [online, setOnline] = useState(new Set());
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(false);
  const endRef = useRef(null);
  const selectedId = searchParams.get('conversation');
  const selected = conversations.find((item) => item._id === selectedId);

  const loadConversations = useCallback(async () => {
    const data = await communicationApi.conversations();
    setConversations(data.conversations);
    if (!searchParams.get('conversation') && data.conversations[0])
      setSearchParams({ conversation: data.conversations[0]._id }, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const [conversationData, peopleData, projectData, teamData] = await Promise.all([
          communicationApi.conversations(),
          communicationApi.people({}),
          projectsApi.list({ limit: 100 }),
          teamsApi.list(),
        ]);
        setConversations(conversationData.conversations);
        setPeople(peopleData.people);
        setProjects(projectData.projects);
        setTeams(teamData.teams);
        if (!searchParams.get('conversation') && conversationData.conversations[0])
          setSearchParams(
            { conversation: conversationData.conversations[0]._id },
            { replace: true },
          );
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setLoading(false);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!selectedId) return undefined;
    const timer = setTimeout(async () => {
      try {
        const data = await communicationApi.messages(selectedId, { limit: 100 });
        setMessages(data.messages);
        await communicationApi.readConversation(selectedId);
        setConversations((current) =>
          current.map((item) =>
            item._id === selectedId
              ? { ...item, currentParticipant: { ...item.currentParticipant, unreadCount: 0 } }
              : item,
          ),
        );
      } catch (requestError) {
        setError(requestError.message);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [selectedId]);

  useEffect(() => {
    const socket = getRealtimeSocket();
    const upsert = (message) => {
      if (message.conversation !== selectedId) return;
      setMessages((current) => {
        const exists = current.some((item) => item._id === message._id);
        return exists
          ? current.map((item) => (item._id === message._id ? message : item))
          : [...current, message];
      });
      if ((message.sender._id ?? message.sender.id) !== userId)
        void communicationApi.readConversation(selectedId);
    };
    const onNew = (message) => {
      upsert(message);
      void loadConversations();
    };
    const onPresenceSnapshot = ({ userIds }) => setOnline(new Set(userIds));
    const onPresence = ({ userId: id, online: isOnline }) =>
      setOnline((current) => {
        const next = new Set(current);
        if (isOnline) next.add(id);
        else next.delete(id);
        return next;
      });
    socket.on('message:new', onNew);
    socket.on('message:updated', upsert);
    socket.on('presence:snapshot', onPresenceSnapshot);
    socket.on('presence:update', onPresence);
    socket.emit('presence:get', onPresenceSnapshot);
    if (selectedId) socket.emit('conversation:join', selectedId);
    return () => {
      socket.off('message:new', onNew);
      socket.off('message:updated', upsert);
      socket.off('presence:snapshot', onPresenceSnapshot);
      socket.off('presence:update', onPresence);
    };
  }, [loadConversations, selectedId, userId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send(event) {
    event.preventDefault();
    if (!draft.trim() || !selectedId) return;
    const body = draft.trim();
    setDraft('');
    setBusy(true);
    try {
      const data = await communicationApi.sendMessage(selectedId, { body });
      setMessages((current) =>
        current.some((item) => item._id === data.message._id)
          ? current
          : [...current, data.message],
      );
      await loadConversations();
    } catch (requestError) {
      setDraft(body);
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function createConversation(payload) {
    setBusy(true);
    try {
      const data = await communicationApi.createConversation(payload);
      setModal(false);
      await loadConversations();
      setSearchParams({ conversation: data.conversation._id });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function edit(message) {
    const body = window.prompt('Edit message', message.body);
    if (!body?.trim() || body.trim() === message.body) return;
    try {
      await communicationApi.editMessage(message._id, body.trim());
    } catch (requestError) {
      setError(requestError.message);
    }
  }
  async function remove(message) {
    if (!window.confirm('Delete this message?')) return;
    try {
      await communicationApi.deleteMessage(message._id);
    } catch (requestError) {
      setError(requestError.message);
    }
  }
  const filtered = useMemo(
    () =>
      conversations.filter((conversation) =>
        conversationName(conversation, userId).toLowerCase().includes(search.toLowerCase()),
      ),
    [conversations, search, userId],
  );

  if (loading) return <LoadingState />;
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Internal communication"
        title="Messages"
        description="Secure direct, group, project, and team discussions with live delivery and read state."
        action={
          <button
            className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
            onClick={() => setModal(true)}
          >
            <Plus className="size-4" /> New conversation
          </button>
        }
      />
      <ErrorBanner message={error} />
      <div className="grid min-h-[68vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[22rem_1fr] dark:border-slate-800 dark:bg-slate-900">
        <aside className="border-b border-slate-200 lg:border-b-0 lg:border-r dark:border-slate-800">
          <div className="relative m-3">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              className={`${inputClass} mt-0 pl-9`}
              placeholder="Search conversations"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="max-h-[60vh] overflow-y-auto px-2 pb-2">
            {filtered.map((conversation) => {
              const name = conversationName(conversation, userId);
              const other = conversation.participants.find(
                (item) => (item.user._id ?? item.user.id) !== userId,
              )?.user;
              const isOnline = other && online.has(other._id ?? other.id);
              return (
                <button
                  key={conversation._id}
                  className={`mb-1 flex w-full items-center gap-3 rounded-xl p-3 text-left ${selectedId === conversation._id ? 'bg-navy text-white' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                  onClick={() => setSearchParams({ conversation: conversation._id })}
                >
                  <span
                    className={`relative grid size-10 shrink-0 place-items-center rounded-xl ${selectedId === conversation._id ? 'bg-white/10 text-gold' : 'bg-slate-100 text-navy dark:bg-slate-800 dark:text-gold'}`}
                  >
                    {conversation.type === 'direct' ? (
                      <MessageCircle className="size-5" />
                    ) : (
                      <UsersRound className="size-5" />
                    )}
                    {isOnline && (
                      <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-white bg-emerald-500" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{name}</span>
                    <span
                      className={`block truncate text-xs ${selectedId === conversation._id ? 'text-slate-300' : 'text-slate-500'}`}
                    >
                      {conversation.lastMessagePreview || 'No messages yet'}
                    </span>
                  </span>
                  {(conversation.currentParticipant?.unreadCount ?? 0) > 0 && (
                    <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-black text-navy">
                      {conversation.currentParticipant.unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>
        {selected ? (
          <section className="flex min-h-[60vh] flex-col">
            <header className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h2 className="font-black text-navy dark:text-white">
                {conversationName(selected, userId)}
              </h2>
              <p className="text-xs text-slate-500">
                {selected.participants.length} participant(s) · {selected.type}
              </p>
            </header>
            <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/50 p-4 sm:p-6 dark:bg-slate-950/30">
              {messages.map((message) => {
                const own = (message.sender._id ?? message.sender.id) === userId;
                return (
                  <div
                    key={message._id}
                    className={`group flex ${own ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[70%] ${own ? 'rounded-br-md bg-navy text-white' : 'rounded-bl-md border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'}`}
                    >
                      {!own && (
                        <p className="mb-1 text-xs font-bold text-gold-dark">
                          {personName(message.sender)}
                        </p>
                      )}
                      <p
                        className={`whitespace-pre-wrap text-sm ${message.deletedAt ? 'italic opacity-60' : ''}`}
                      >
                        {message.deletedAt ? 'Message deleted' : message.body}
                      </p>
                      <div
                        className={`mt-1 flex items-center justify-end gap-2 text-[10px] ${own ? 'text-slate-300' : 'text-slate-400'}`}
                      >
                        <span>
                          {new Intl.DateTimeFormat(undefined, {
                            hour: 'numeric',
                            minute: '2-digit',
                          }).format(new Date(message.createdAt))}
                          {message.editedAt ? ' · edited' : ''}
                        </span>
                        {own && !message.deletedAt && (
                          <span className="opacity-0 transition group-hover:opacity-100">
                            <button aria-label="Edit message" onClick={() => edit(message)}>
                              <MoreHorizontal className="size-4" />
                            </button>
                            <button className="ml-1" onClick={() => remove(message)}>
                              Delete
                            </button>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>
            <form
              className="flex gap-2 border-t border-slate-200 p-4 dark:border-slate-800"
              onSubmit={send}
            >
              <textarea
                className={`${inputClass} mt-0 min-h-11 resize-none`}
                rows="1"
                maxLength="5000"
                placeholder="Write a message"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form.requestSubmit();
                  }
                }}
              />
              <button
                className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy text-gold disabled:opacity-50"
                disabled={busy || !draft.trim()}
                aria-label="Send message"
              >
                <Send className="size-5" />
              </button>
            </form>
          </section>
        ) : (
          <EmptyState
            title="Select a conversation"
            description="Choose an existing discussion or start a new one."
          />
        )}
      </div>
      <Modal open={modal} onClose={() => setModal(false)} title="New conversation">
        <ConversationForm
          people={people}
          projects={projects}
          teams={teams}
          onSubmit={createConversation}
          busy={busy}
        />
      </Modal>
    </div>
  );
}
