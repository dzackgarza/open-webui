import { derived, get, readable, writable } from 'svelte/store';
import { v4 as uuidv4 } from 'uuid';
import { chatId as openChat, chatTitle, selectedFolder, temporaryChat } from '$lib/stores';
import { setTheme } from '$lib/utils/theme';

export type Summary = {
	id: string;
	title: string;
	updatedAt: string;
	createdAt: string;
	position: number | null;
	pinned: boolean;
	pinAt: number | null;
	projectId: string | null;
	archived: boolean;
	state: string;
	readAt: string | null;
	turns: number | null;
	tokens: number | null;
	lastMessage: number | null;
	fragment?: string | null;
};
export type ChatStats = Pick<
	Summary,
	'createdAt' | 'state' | 'readAt' | 'turns' | 'tokens' | 'lastMessage'
>;
export type ProjectStats = {
	chats: number;
	read: number;
	partial: number;
	turns: number;
	tokens: number;
	firstChat: string | null;
	lastMessage: number | null;
};
export type Project = {
	id: string;
	name: string;
	parent: string | null;
	position: number;
	observedId: string | null;
	count: number;
	pinned: boolean;
	stats: ProjectStats;
};
export const statsTime = (at: string | number) =>
	new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const projectRow = (project: Project) => ({
	id: project.id,
	name: project.name,
	parent_id: project.parent,
	position: project.position,
	observed_id: project.observedId,
	chat_count: project.count,
	pinned: project.pinned,
	stats: project.stats,
	data: { description: '' },
	meta: {}
});
const organize = async (action: object) =>
	((await local('/api/organize', action)).items as Project[]).map(projectRow);
export type AccountItems = {
	links: { id: string; title: string; chat: string; createdAt: string };
	images: { id: string; title: string; chat: string; stored: boolean };
	files: {
		id: string;
		name: string;
		size: number | null;
		chat: string | null;
		updatedAt: string | null;
	};
	plugins: {
		id: string;
		name: string;
		description: string;
		developer: string;
		enabled: boolean;
	};
	tasks: { id: string; title: string; schedule: string; chat: string };
	models: {
		id: string;
		name: string;
		powers: { power: Power; model: string; effort: string | null }[];
	};
};
export type AccountPage<Name extends keyof AccountItems> = {
	items: AccountItems[Name][] | null;
	cursor: string | null;
	at: string | null;
	error: string | null;
	usage?: { usedBytes: number; allowedBytes: number };
};
export type ShownFile = {
	id?: string;
	name: string;
	mimeType: string | null;
	size?: number | null;
	stored?: boolean;
};
type Step =
	| { kind: 'reasoning'; id: string; text: string; seconds: number | null }
	| { kind: 'call'; id: string; name: string; arguments: string }
	| {
			kind: 'result';
			id: string;
			call: string | null;
			name: string | null;
			text: string;
			error: boolean;
			attachments?: ShownFile[];
	  }
	| { kind: 'unknown'; id: string; contentType: string; text: string };
type Message = {
	id: string;
	parentId: string | null;
	role: string;
	text: string;
	model: string | null;
	attachments: ShownFile[];
	steps: Step[];
	sources: {
		stored: boolean;
		title: string;
		url: string | null;
		snippet: string | null;
		site: string;
		date: string | null;
	}[];
	afterGap: boolean;
	finish: string | null;
};
type Body = {
	id: string;
	title: string | null;
	currentId: string | null;
	messages: Message[];
	temporary: boolean;
};
type Upstream = {
	connection: string;
	session: string;
	since: string | null;
	historyLimitedUntil: string | null;
	sendBlockedUntil: string | null;
	sync: { okAt: string | null; failedAt: string | null; error: string | null };
	syncEvery: number;
};
type Answer = (query: URLSearchParams, id: string, body: string) => unknown;
export type Send = {
	operation: string;
	kind: 'next' | 'regenerate' | 'retry';
	message: string | null;
	chat: string | null;
	state: string;
	reason: string | null;
	text: string;
	sent: string;
	parent: string | null;
	mine: boolean;
	at: number;
	started: number;
	seen: number;
	temporary?: boolean;
};

const nonce = document.querySelector<HTMLMetaElement>('meta[name=cos-chat-nonce]')!.content;
const request = window.fetch.bind(window);

export const exportMarkdown = async (id: string) => {
	const response = await request(`/api/export?id=${encodeURIComponent(id)}`, {
		headers: { 'x-cos-chat': nonce }
	});
	if (!response.ok) throw new Error((await response.json()).error);
	const filename = response.headers.get('Content-Disposition')?.split("filename*=UTF-8''")[1];
	if (!filename) throw new Error('The export has no file name.');
	return { file: await response.blob(), name: decodeURIComponent(filename) };
};

export const local = async (path: string, body?: object) => {
	const res = await request(path, {
		method: body ? 'POST' : 'GET',
		headers: { 'x-cos-chat': nonce, 'Content-Type': 'application/json' },
		body: body && JSON.stringify(body)
	});
	const value = await res.json();
	if (!res.ok) throw new Error(value.error);
	return value;
};

export const storeAttachment = (id: string) => local('/api/attachment', { id });
export const readAttachment = async (id: string) => {
	const response = await request(`/api/attachment?id=${encodeURIComponent(id)}`, {
		headers: { 'x-cos-chat': nonce }
	});
	if (!response.ok) throw new Error((await response.json()).error);
	return response.blob();
};

export type Attachment = {
	id: string;
	libraryFileId: string | null;
	name: string;
	mime: string;
	size: number;
};
export const upload = (
	file: File,
	progress: (fraction: number) => void,
	project: string | null = null
) =>
	new Promise<Attachment>((resolve, reject) => {
		const xhr = new XMLHttpRequest();
		const query = new URLSearchParams({ name: file.name, ...(project && { project }) });
		xhr.open('POST', `/api/upload?${query}`);
		xhr.setRequestHeader('x-cos-chat', nonce);
		xhr.setRequestHeader('Content-Type', file.type);
		xhr.upload.onprogress = (event) => progress(event.loaded / event.total);
		xhr.onload = () => {
			const value = JSON.parse(xhr.responseText);
			if (xhr.status === 200) resolve(value);
			else reject(new Error(value.reason ?? value.error));
		};
		xhr.onerror = () => reject(new Error('The local service did not answer.'));
		xhr.send(file);
	});

export type ProjectSettings = {
	name: string | null;
	instructions: string | null;
	emoji: string | null;
	theme: string | null;
	memoryScope: string | null;
	files: { id: string; name: string; mimeType: string; size: number }[] | null;
	at: string | null;
	error: string | null;
};
export const openedProject = writable<string | null>(null);
export const changeProject = async (action: {
	kind: string;
	id: string;
	[field: string]: unknown;
}) => {
	const { state, reason } = await local('/api/operation', action);
	if (state !== 'confirmed') throw new Error(reason);
};
export const addProjectFile = async (id: string, file: File) => {
	const { id: stored, name, mime, size } = await upload(file, () => {}, id);
	const lastModified = file.lastModified;
	await changeProject({ kind: 'projectFileAdd', id, file: stored, name, mime, size, lastModified });
};

export const later = 'Not available yet';
export const atRest = ['notSent', 'refused', 'recoveryEnded', 'unknownAnswer', 'terminalConfirmed'];
export const withRetry = ['notSent', 'refused', 'recoveryEnded', 'unknownAnswer'];

export const link = writable<'connected' | 'lost'>('connected');
export const upstream = writable<Upstream | null>(null);
const readUpstream = async () => upstream.set((await local('/api/account')).upstream);
const clock = readable(Date.now(), (set) => {
	const timer = setInterval(() => set(Date.now()), 30000);
	return () => clearInterval(timer);
});
const hhmm = (time: string) =>
	new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const banner = derived([link, upstream, clock], ([$link, $upstream, now]) => {
	if ($link === 'lost')
		return {
			name: 'Local connection lost',
			text: 'The interface lost the service; it connects again; sends are disabled until then.'
		};
	if (!$upstream) return null;
	if ($upstream.session === 'sign-in necessary')
		return {
			name: 'Sign-in necessary',
			text: 'The session ended; cached chats are readable; sign in to ChatGPT in Chromium. No request was sent.'
		};
	if ($upstream.connection === 'offline')
		return {
			name: 'Offline',
			text: `A connection error stops all requests to the server since ${hhmm($upstream.since ?? new Date(now).toISOString())}; cached chats are readable; sends are disabled.`
		};
	const until = $upstream.historyLimitedUntil;
	if (until)
		return {
			name: 'Rate-limited',
			text:
				Date.parse(until) > now
					? `Full reads are limited until ${hhmm(until)}; cached chats are readable; sends are not affected.`
					: `Full reads were limited until ${hhmm(until)}; not known since ${hhmm(until)}; cached chats are readable; sends are not affected.`
		};
	const send = $upstream.sendBlockedUntil;
	if (send)
		return {
			name: 'Sending blocked',
			text:
				Date.parse(send) > now
					? `The account cannot send until ${hhmm(send)}; reads are not affected.`
					: `The account could not send until ${hhmm(send)}; not known since ${hhmm(send)}; reads are not affected.`
		};
	return null;
});
const ago = (time: string, now: number) => {
	const minutes = Math.floor((now - Date.parse(time)) / 60000);
	if (minutes < 1) return 'just now';
	if (minutes < 60) return `${minutes} min ago`;
	if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
	return statsTime(time);
};
export const syncStatus = derived([upstream, clock], ([$upstream, now]) => {
	if (!$upstream) return null;
	const { okAt, failedAt, error } = $upstream.sync;
	const title = [
		okAt ? `Last complete sync: ${new Date(okAt).toLocaleString()}` : 'No sync has completed.',
		failedAt
			? `Last sync that did not complete: ${new Date(failedAt).toLocaleString()}: ${error}`
			: null,
		`The service syncs the chat list and the open chats every ${Math.round($upstream.syncEvery / 60000)} min.`
	]
		.filter((line) => line !== null)
		.join('\n');
	const behind = okAt !== null && now - Date.parse(okAt) > 2 * $upstream.syncEvery;
	const warning = failedAt !== null || behind;
	const text =
		failedAt && okAt
			? `Sync failed ${ago(failedAt, now)}; last complete sync ${ago(okAt, now)}`
			: failedAt
				? `Sync failed ${ago(failedAt, now)}; no sync has completed`
				: !okAt
					? 'Not yet synced'
					: behind
						? `Last synced ${ago(okAt, now)}; may be out of date`
						: `Synced ${ago(okAt, now)}`;
	return { warning, text, title };
});
export const mutationReason = derived(banner, ($banner) =>
	$banner && $banner.name !== 'Sending blocked' ? `${$banner.name}: ${$banner.text}` : null
);
export const blocked = derived(banner, ($banner) =>
	$banner && $banner.name !== 'Rate-limited' ? `${$banner.name}: ${$banner.text}` : null
);

export const sends = writable<Record<string, Send>>({});
export const unread = writable<Map<string, number>>(new Map());
export const pendingChanges = writable<Set<string>>(new Set());
export const powers = [
	['instant', 'Instant'],
	['medium', 'Medium'],
	['high', 'High'],
	['extraHigh', 'Extra High'],
	['pro', 'Pro']
] as const;
export type Power = (typeof powers)[number][0];
export const power = writable<Power | null>(null);
export const version = writable<string | null>(null);
export const models = writable<AccountPage<'models'> | null>(null);
export const temporaryPersonalization = writable<'personalized' | 'unpersonalized'>('personalized');
type View = {
	theme: 'system' | 'light' | 'dark';
	ctrlEnterToSend: boolean;
	power: Power | null;
	version: string | null;
	unread: { id: string; at: number }[];
	pins: { kind: 'chat' | 'project'; id: string; at: number }[];
	sidebar: boolean;
	organisation: 'project' | 'list';
	chat: string | null;
};
export const savedView: Promise<View> = local('/api/view');
export const keepView = async (value: Partial<View>) => (await local('/api/view', value)) as View;
export const choosePower = (value: Power) => {
	power.set(value);
	void keepView({ power: value });
};
export const chooseVersion = ({ id, powers: presets }: AccountItems['models']) => {
	const chosen = id === 'latest' ? null : id;
	const current = get(power);
	let next = current;
	if (current && !presets.some((preset) => preset.power === current)) next = presets.at(-1)!.power;
	if (!current && chosen) next = presets[0].power;
	power.set(next);
	version.set(chosen);
	void keepView({ power: next, version: chosen });
};
let seen = 0;
const learn = (item: Partial<Send> & { operation: string }, mine = false) =>
	sends.update((all) => {
		const known = all[item.operation];
		return {
			...all,
			[item.operation]: {
				...known,
				...item,
				mine: mine || known?.mine === true,
				at: Date.now(),
				started: known?.started ?? Date.now(),
				seen: ++seen
			} as Send
		};
	});
export const readSends = async (chat: string | null) => {
	const start = seen;
	const { items } = await local(chat ? `/api/sends?chat=${chat}` : '/api/sends');
	sends.update((all) => {
		const next = { ...all };
		for (const item of items as (Omit<Send, 'mine' | 'at' | 'started' | 'seen'> & {
			at: string;
		})[]) {
			const known = next[item.operation];
			if (known && known.seen > start) continue;
			next[item.operation] = {
				...item,
				mine: known?.mine ?? false,
				at: known?.at ?? Date.now(),
				started: Date.parse(item.at),
				seen: known?.seen ?? 0
			};
		}
		return next;
	});
	return items as Send[];
};
export type Branch = { conversation: string; message: string };
export const branchRequest = writable<Branch | null>(null);
export const branchOf = async ({ conversation, message }: Branch) => {
	const source = chat(await stored(conversation));
	const all = source.chat.history.messages;
	const path: string[] = [];
	for (let id: string | null = message; id; id = all[id].parentId) path.unshift(id);
	return {
		title: `Branch · ${source.title}`,
		history: {
			currentId: message,
			messages: Object.fromEntries(
				path.map((id, index) => [
					id,
					{ ...all[id], childrenIds: path[index + 1] ? [path[index + 1]] : [] }
				])
			)
		}
	};
};
const start = async (
	item: Pick<Send, 'kind' | 'chat' | 'message' | 'parent' | 'sent'>,
	body: Record<string, string | null | Branch | Attachment[]>,
	temporary = false
) => {
	const operation = uuidv4();
	learn({ ...item, operation, state: 'prepared', reason: null, text: '', temporary }, true);
	const mark = seen;
	try {
		const receipt = await local('/api/send', {
			...body,
			kind: item.kind,
			operation,
			conversationId: item.chat,
			power: get(power),
			version: get(version)
		});
		sends.update((all) => ({
			...all,
			[operation]: {
				...all[operation],
				message: receipt.message,
				chat: all[operation].chat ?? receipt.chat,
				...(all[operation].seen === mark ? { state: receipt.state, reason: receipt.reason } : {})
			}
		}));
		return get(sends)[operation];
	} catch (error) {
		sends.update(({ [operation]: _, ...rest }) => rest);
		throw error;
	}
};
export const send = (
	chat: string | null,
	parent: string | null,
	text: string,
	replaces: string | null = null,
	branchFrom: Branch | null = null,
	attachments: Attachment[] = []
) => {
	const temporary = !replaces && get(temporaryChat) ? get(temporaryPersonalization) : null;
	return replaces
		? start(
				{ kind: 'regenerate', chat, message: null, parent, sent: text },
				{ parentId: parent, replaces }
			)
		: start(
				{ kind: 'next', chat, message: null, parent, sent: text },
				{ parentId: parent, text, attachments, temporary, ...(branchFrom ? { branchFrom } : {}) },
				temporary !== null
			);
};
export const retryOf = (failed: Send | undefined) =>
	failed &&
	failed.state !== 'notSent' &&
	withRetry.includes(failed.state) &&
	failed.kind !== 'regenerate' &&
	failed.chat &&
	failed.message
		? () =>
				start(
					{
						kind: 'retry',
						chat: failed.chat,
						message: failed.message,
						parent: failed.message,
						sent: failed.sent
					},
					{ parentId: failed.message },
					failed.temporary === true
				)
		: null;
export const openSend = derived([openChat, sends], ([$open, $sends]) => {
	const newest = Object.values($sends)
		.filter((item) =>
			$open
				? item.chat === $open
				: item.chat === null && (item.mine || !atRest.includes(item.state))
		)
		.at(-1);
	return newest && newest.state !== 'terminalConfirmed' ? newest : null;
});
export const stop = async () => {
	const op = get(openSend);
	if (!op || !['accepted', 'streaming'].includes(op.state)) return null;
	const { stopped, reason } = await local('/api/operation', {
		kind: 'stop',
		operation: op.operation
	});
	return stopped ? null : `Stop: ${reason}`;
};
export const firstMessage =
	'Not available for the first message: the shown chat does not hold the id of its root node.';
export const sendReason = derived([blocked, openSend], ([$blocked, $send]) =>
	$blocked
		? `Send is disabled. ${$blocked} The draft is kept.`
		: $send && !atRest.includes($send.state)
			? 'Send is disabled: the message before it is not yet answered. The draft is kept.'
			: null
);
export const chatMarks = derived([sends, unread], ([$sends, $unread]) => {
	const marks: Record<
		string,
		{ running: boolean; needsInput: boolean; unread: boolean; at: number; failed: Send | null }
	> = {};
	for (const item of Object.values($sends))
		if (item.chat && !item.temporary)
			marks[item.chat] = {
				running: ['accepted', 'streaming'].includes(item.state),
				needsInput: withRetry.includes(item.state),
				failed: withRetry.includes(item.state) ? item : null,
				unread: false,
				at: item.at
			};
	for (const [id, at] of $unread)
		marks[id] = {
			...(marks[id] ?? { running: false, needsInput: false, failed: null, at }),
			unread: true
		};
	return Object.fromEntries(
		Object.entries(marks).filter(([, mark]) => mark.running || mark.needsInput || mark.unread)
	);
});

const notify = async (id: string, temporary: boolean) => {
	if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
	if (temporary) {
		new Notification('Temporary chat', { body: 'The reply ended.', tag: id });
		return;
	}
	const { title } = await local(`/api/status?id=${id}`);
	new Notification(title ?? 'ChatGPT', { body: 'The reply ended.', tag: id });
};
void savedView.then((view) => {
	if (view.theme !== localStorage.theme) setTheme(view.theme);
	power.set(view.power);
	version.set(view.version);
	unread.set(
		new Map(view.unread.filter(({ id }) => id !== get(openChat)).map(({ id, at }) => [id, at]))
	);
	unread.subscribe((ids) => {
		const value = [...ids].map(([id, at]) => ({ id, at }));
		if (JSON.stringify(value) !== JSON.stringify(view.unread)) {
			view.unread = value;
			void keepView({ unread: value });
		}
	});
});

void local('/api/account?list=models').then((page) => models.set(page));

const savingTemporary = new Set<string>();
export const saveTemporary = async (
	chat: string
): Promise<{ chat: string | null; error: string | null }> => {
	savingTemporary.add(chat);
	let saved = false;
	try {
		const result = await local('/api/operation', { kind: 'save', id: chat });
		saved = result.state === 'confirmed';
		if (!saved)
			return {
				chat: result.chat ?? null,
				error: result.reason ?? 'Save has not made the chat regular yet.'
			};
		temporaryChat.set(false);
		return { chat: result.chat, error: null };
	} finally {
		if (!saved) savingTemporary.delete(chat);
	}
};

let temporaryStarted = false;
temporaryChat.subscribe((temporary) => {
	if (!temporaryStarted) {
		temporaryStarted = true;
		return;
	}
	if (temporary) return;
	const chat = get(openChat) || null;
	if (chat && savingTemporary.has(chat)) return;
	const operation = get(openSend)?.operation ?? null;
	sessionStorage.removeItem('chat-input');
	if (chat) sessionStorage.removeItem(`chat-input-${chat}`);
	const folderId = get(selectedFolder)?.id;
	if (folderId) sessionStorage.removeItem(`chat-input-folder-${folderId}`);
	if (operation && !chat) {
		void local('/api/draft', { chat: 'new', text: '' }).catch((error: Error) =>
			console.error('Unable to delete the temporary draft', error.name)
		);
	}
	if (!chat && !operation) return;
	void local('/api/operation', {
		kind: 'leave',
		id: chat,
		operation
	}).catch((error: Error) => console.error('Unable to leave the temporary chat', error.name));
});

const chatId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
let started = false;
let keptChat: string | null | undefined;
void savedView.then(({ chat }) => (keptChat ??= chat));
openChat.subscribe((id) => {
	if (id)
		unread.update((ids) =>
			ids.has(id) ? new Map([...ids].filter(([other]) => other !== id)) : ids
		);
	const chat = !get(temporaryChat) && chatId.test(id ?? '') ? id : null;
	if (started && chat !== keptChat) {
		keptChat = chat;
		void keepView({ chat });
	}
	started = true;
});

const savedDrafts = new Map<string, string>();
export const draftOf = (chat: string | null, key: string) =>
	chat && chatId.test(chat) ? chat : key === 'chat-input' ? 'new' : null;
export const keepDraft = (chat: string | null, text: string) => {
	if (!chat || (savedDrafts.get(chat) ?? '') === text) return;
	savedDrafts.set(chat, text);
	void local('/api/draft', { chat, text });
};
export const storedDraft = async (chat: string | null) => {
	if (!chat) return null;
	const { draft } = await local(`/api/draft?chat=${chat}`);
	savedDrafts.set(chat, draft?.text ?? '');
	return draft ? JSON.stringify({ prompt: draft.text }) : null;
};

export const activityOpen = writable(false);
export const freshness = writable<
	Record<
		string,
		{ state: string; readAt: string | null; serverRunning: boolean; gpt: string | null }
	>
>({});
const waiting = new Map<string, (state: string) => void>();
const toChat = (chat: string, message: string | null, data: { type: string; data: unknown }) =>
	window.dispatchEvent(
		new CustomEvent('cos-socket', { detail: { chat_id: chat, message_id: message, data } })
	);
const titleOfOpenChat = async () => {
	const id = get(openChat);
	if (!id || savingTemporary.has(id)) return;
	const { title } = await local(`/api/status?id=${id}`);
	if (title && title !== get(chatTitle)) toChat(id, null, { type: 'chat:title', data: title });
};
const events = new EventSource(`/api/events?key=${nonce}`);
events.onopen = () => link.set('connected');
events.onerror = () => link.set('lost');
events.onmessage = ({ data }) => {
	const event = JSON.parse(data);
	if (event.kind === 'chat') {
		waiting.get(event.id)?.(event.state);
		window.dispatchEvent(new CustomEvent('cos-chat', { detail: event }));
	}
	if (event.kind === 'gpt' && event.id in get(freshness))
		freshness.update((known) => ({
			...known,
			[event.id]: { ...known[event.id], gpt: event.name }
		}));
	if (event.kind === 'snapshot') {
		void readUpstream();
		void readSends(null);
	}
	if (event.kind === 'list' || event.kind === 'snapshot') {
		window.dispatchEvent(new Event('cos-list'));
		void titleOfOpenChat();
	}
	if (event.kind === 'upstream') void readUpstream();
	if (event.kind === 'operation') {
		const { kind: _, ...fields } = event;
		const known = get(sends)[event.operation];
		if (event.chat && known && !known.chat)
			window.dispatchEvent(new CustomEvent('cos-named', { detail: event }));
		learn({ ...fields, chat: event.chat ?? known?.chat ?? null });
		const before = known?.text ?? '';
		if (event.text !== before)
			toChat(
				event.chat ?? known?.chat ?? '',
				`cos-${event.operation}`,
				event.text.startsWith(before)
					? { type: 'chat:message:delta', data: { content: event.text.slice(before.length) } }
					: { type: 'chat:message', data: { content: event.text } }
			);
		if (!known?.sent) void readSends(event.chat);
		if (event.state === 'terminalConfirmed' && known?.state !== 'terminalConfirmed') {
			if (
				event.chat &&
				event.chat !== get(openChat) &&
				['streaming', 'uncertain'].includes(known?.state ?? '')
			) {
				if (!event.temporary) unread.update((ids) => new Map([...ids, [event.chat, Date.now()]]));
				void notify(event.chat, event.temporary === true);
			}
			window.dispatchEvent(new CustomEvent('cos-confirmed', { detail: event }));
		}
	}
	if (event.kind === 'upstream' || event.kind === 'sync')
		window.dispatchEvent(new CustomEvent('cos-upstream', { detail: event }));
};
export const refusal: Record<string, string> = {
	limited:
		'ChatGPT limits full reads of chats now. The banner gives the time. Open this chat again after it.',
	'too long': 'ChatGPT refused to give this chat: it is too long for one read.',
	refused: 'ChatGPT refused this chat. The activity log has the answer.',
	inaccessible: 'ChatGPT refused this chat. The activity log has the answer.',
	confirmedRemoved: 'Removed on the server, or the id is not of this account.',
	absent: 'ChatGPT has not given this chat yet.'
};
export const found = async (id: string, phrase: string) =>
	(await local(`/api/chat?id=${id}&find=${encodeURIComponent(phrase)}`)).found as string | null;
const stored = async (id: string) => {
	let value = await local(`/api/chat?id=${id}`);
	if (value.state === 'absent') {
		const state = await new Promise<string>((resolve) => waiting.set(id, resolve));
		waiting.delete(id);
		if (state !== 'verified' && state !== 'partial') throw new Error(refusal[state]);
		value = await local(`/api/chat?id=${id}`);
	}
	const ended = value.state === 'inaccessible' || value.state === 'confirmedRemoved';
	freshness.update((known) => ({
		...known,
		[id]: {
			state: value.state,
			readAt: (ended ? value.stateAt : value.readAt) ?? null,
			serverRunning: value.serverRunning === true,
			gpt: value.gpt?.name ?? null
		}
	}));
	if (!value.messages) throw new Error(refusal[value.state]);
	return value;
};

class Refused extends Error {}
export const unchanged = (reason: string) =>
	`${reason}${reason.endsWith('.') ? '' : '.'} The chat did not change.`;
const pending = (id: string, on: boolean) =>
	pendingChanges.update((ids) =>
		on ? new Set([...ids, id]) : new Set([...ids].filter((other) => other !== id))
	);
export const changePin = async (id: string, kind: 'chat' | 'project', wanted: boolean) => {
	const view = (await local('/api/view')) as View;
	const pins = view.pins.filter((pin) => pin.kind !== kind || pin.id !== id);
	if (wanted) pins.push({ kind, id, at: Date.now() });
	await keepView({ pins });
	window.dispatchEvent(new Event('cos-list'));
};
const operation = async (action: {
	kind: string;
	id: string;
	title?: string;
	project?: string | null;
	deleteFiles?: boolean | null;
	node?: string;
}) => {
	if (action.kind === 'pin' || action.kind === 'unpin') {
		await changePin(action.id, 'chat', action.kind === 'pin');
	} else {
		pending(action.id, true);
	}
	const result =
		action.kind === 'pin' || action.kind === 'unpin'
			? { state: 'confirmed' }
			: await local('/api/operation', action).catch((error: Error) => {
					pending(action.id, false);
					throw error;
				});
	pending(action.id, result.state === 'accepted');
	if (result.state === 'refused') throw new Refused(unchanged(result.reason));
	if (action.kind === 'delete') return true;
	const { title, archived, pinned, projectId } = await local(`/api/status?id=${action.id}`);
	return {
		id: action.id,
		title: action.title ?? title,
		archived,
		pinned,
		folder_id: action.kind === 'move' ? action.project : projectId,
		chat: { title: action.title ?? title }
	};
};

export const selectVersion = (id: string, node: string) => operation({ kind: 'select', id, node });
const row = (stats: Summary) => {
	const { id, title, updatedAt, pinAt, fragment } = stats;
	const at = Date.parse(updatedAt) / 1000;
	return {
		id,
		title,
		updated_at: at,
		created_at: at,
		last_read_at: at,
		pinned_at: pinAt,
		snippet: fragment,
		stats
	};
};
const list = async (path: string, page: string | null) =>
	(await local(`${path}&offset=${(Number(page ?? 1) - 1) * 100}`)).items.map(row);
const sourceRows = (id: string, sources: Message['sources']) =>
	sources.map(({ title, url, snippet, site, date, stored }, index) => ({
		source: { name: title },
		document: [snippet ?? ''],
		metadata: [
			{
				source: url ?? `${id}-${index + 1}`,
				name: title,
				external: true,
				url,
				site,
				date,
				stored
			}
		],
		citation_ids: [index + 1]
	}));
export const runComponent = async (message: string, handler: string) => {
	const chat = get(openChat);
	const { text, sources }: Pick<Message, 'text' | 'sources'> = await local('/api/component', {
		message,
		handler
	});
	toChat(chat, message, {
		type: 'chat:component',
		data: { content: text, sources: sourceRows(message, sources) }
	});
};
const shownFile = (file: ShownFile) => ({ type: 'attachment', ...file });
const output = ({ id, text, steps: all }: Message) => {
	const steps: Step[] = all.filter((step) => step.kind !== 'unknown');
	const results = new Map(
		steps.flatMap((step) => (step.kind === 'result' && step.call ? [[step.call, step]] : []))
	);
	return [
		...steps.flatMap((step) => {
			if (step.kind === 'reasoning')
				return [
					{
						type: 'reasoning',
						id: step.id,
						status: 'completed',
						summary: [{ type: 'summary_text', text: step.text }],
						...(step.seconds === null ? {} : { duration: Math.round(step.seconds) })
					}
				];
			const call = step.kind === 'call' ? step : null;
			const result = call ? results.get(call.id) : step;
			if (!call && step.kind === 'result' && step.call) return [];
			return [
				{
					type: 'function_call',
					id: call?.id ?? step.id,
					call_id: call?.id ?? step.id,
					name: call?.name ?? (result?.kind === 'result' ? result.name : null) ?? 'tool',
					arguments: call?.arguments ?? '',
					status: result?.kind === 'result' ? (result.error ? 'failed' : 'completed') : 'incomplete'
				},
				...(result?.kind === 'result'
					? [
							{
								type: 'function_call_output',
								id: result.id,
								call_id: call?.id ?? step.id,
								output: [{ type: 'output_text', text: result.text }],
								...(result.attachments?.length ? { files: result.attachments.map(shownFile) } : {})
							}
						]
					: [])
			];
		}),
		...(text ? [{ type: 'message', id, content: [{ type: 'output_text', text }] }] : [])
	];
};
const chat = ({ id, title, currentId, messages, temporary }: Body) => ({
	id,
	title,
	temporary,
	user_id: user.id,
	write_access: true,
	chat: {
		title,
		models: [model.id],
		history: {
			currentId,
			messages: Object.fromEntries(
				messages.map((message) => [
					message.id,
					{
						id: message.id,
						parentId: message.parentId,
						childrenIds: messages
							.filter((child) => child.parentId === message.id)
							.map(({ id }) => id),
						role: message.role,
						content: message.text,
						model: message.model ?? model.id,
						done: true,
						cosAfterGap: message.afterGap,
						cosStopped: message.finish === 'interrupted',
						cosUnknown: message.steps.filter((step) => step.kind === 'unknown'),
						sources: sourceRows(message.id, message.sources),
						...(message.steps.some((step) => step.kind !== 'unknown')
							? { output: output(message) }
							: {}),
						...(message.attachments.length ? { files: message.attachments.map(shownFile) } : {})
					}
				])
			)
		}
	}
});
const shownChat = async (id: string) => ({
	...chat(await stored(id)),
	folder_id: (await local(`/api/status?id=${id}`)).projectId as string | null
});
const user = {
	id: 'local',
	name: 'ChatGPT',
	email: '',
	role: 'admin',
	token: 'local',
	profile_image_url: '/user.png'
};
const model = { id: 'chatgpt', name: 'ChatGPT', object: 'model', owned_by: 'openai' };

const routes: [string, RegExp, Answer][] = [
	[
		'GET',
		/^\/api\/config$/,
		() => ({
			status: true,
			name: 'Open WebUI',
			version: '0.13.5',
			features: { auth: false, enable_folders: true }
		})
	],
	['GET', /^\/api\/v1\/auths\/$/, () => user],
	['GET', /^\/api\/models$/, () => ({ data: [model] })],
	['GET', /^\/api\/usage$/, () => ({})],
	[
		'GET',
		/^\/api\/v1\/chats\/archived\/count$/,
		async () => (await local('/api/list?archived=true')).total
	],
	[
		'GET',
		/^\/api\/v1\/users\/user\/settings$/,
		async () => {
			const settings = JSON.parse(localStorage.cosSettings ?? '{"ui":{"showChangelog":false}}');
			const { ctrlEnterToSend } = (await local('/api/view')) as View;
			return { ...settings, ui: { ...settings.ui, ctrlEnterToSend } };
		}
	],
	[
		'POST',
		/^\/api\/v1\/users\/user\/settings\/update$/,
		async (_query, _id, body) => {
			const { ui = {}, ...rest } = JSON.parse(body);
			const { ctrlEnterToSend: asked, ...others } = ui;
			const { ctrlEnterToSend } =
				typeof asked === 'boolean'
					? await keepView({ ctrlEnterToSend: asked })
					: ((await local('/api/view')) as View);
			localStorage.cosSettings = JSON.stringify({ ...rest, ui: others });
			return { ...rest, ui: { ...others, ctrlEnterToSend } };
		}
	],
	[
		'GET',
		/^\/api\/v1\/chats\/$/,
		(query) =>
			list(
				`/api/list?pinned=false${query.get('organisation') === 'list' ? '' : '&project=none'}`,
				query.get('page')
			)
	],
	['GET', /^\/api\/v1\/configs\/banners$/, () => []],
	['GET', /^\/api\/v1\/chats\/pinned$/, () => list('/api/list?pinned=true', null)],
	[
		'GET',
		/^\/api\/v1\/chats\/archived$/,
		(query) => list('/api/list?archived=true', query.get('page'))
	],
	[
		'GET',
		/^\/api\/v1\/search$/,
		async (query) => {
			const text = query.get('q')!.trim();
			const kind = query.get('kind');
			const result = (item: { id: string; kind: string; title: string; context: string }) => ({
				snippet: '',
				preview: '',
				url: item.kind === 'chat' ? `/c/${item.id}` : '',
				updated_at: 0,
				shared: false,
				pinned: false,
				archived: false,
				...item
			});
			const kinds = ['chat', 'project'];
			const id = /^(?:https:\/\/chatgpt\.com\/c\/)?([0-9a-f-]{36})\/?$/.exec(text)?.[1];
			if (id && chatId.test(id)) {
				const title = 'Open the chat with this id';
				return {
					items: [result({ id, kind: 'chat', title, context: id })],
					has_more: false,
					scopes: [],
					kinds
				};
			}
			const [found, { items: projects }, { chats }] = await Promise.all([
				local(`/api/search?q=${encodeURIComponent(text)}`),
				local('/api/projects'),
				local('/api/account')
			]);
			const name = (id: string | null) =>
				projects.find((project: Project) => project.id === id)?.name ?? '';
			const items = [
				...(kind === 'project'
					? []
					: found.items.map((item: Summary) => ({
							...result({
								id: item.id,
								kind: 'chat',
								title: item.title,
								context: name(item.projectId)
							}),
							snippet: item.fragment ?? '',
							updated_at: Date.parse(item.updatedAt) / 1000,
							archived: item.archived,
							stats: item
						}))),
				...(kind === 'chat'
					? []
					: projects
							.filter((project: Project) => project.name.toLowerCase().includes(text.toLowerCase()))
							.map((project: Project) => ({
								...result({
									id: project.id,
									kind: 'project',
									title: project.name,
									context: 'Project'
								}),
								projectStats: project.stats
							})))
			];
			const count = (state?: string) =>
				chats
					.filter((row: { state: string }) => !state || row.state === state)
					.reduce((sum: number, row: { n: number }) => sum + row.n, 0);
			const note = count('absent')
				? `Text search covers only the ${count() - count('absent')} of ${count()} chats whose text the local copy holds.`
				: null;
			return { items, has_more: false, scopes: [], kinds, note };
		}
	],
	[
		'GET',
		/^\/api\/v1\/chats\/folder\/([^/]+)\/list$/,
		(query, id) => list(`/api/project?id=${id}`, query.get('page'))
	],
	[
		'GET',
		/^\/api\/v1\/folders\/([^/]+)\/shared\/chats$/,
		async (query, id) => {
			const page = Number(query.get('page') ?? 1);
			const listed = await local(`/api/project?id=${id}&offset=${(page - 1) * 100}`);
			return {
				chats: listed.items.map(row),
				total: listed.total,
				has_more: listed.nextOffset !== null
			};
		}
	],
	[
		'GET',
		/^\/api\/v1\/folders\/$/,
		async () => {
			const [{ items }, { pins }] = (await Promise.all([
				local('/api/projects'),
				local('/api/view')
			])) as [{ items: Project[] }, View];
			return items.map((project) => ({
				...projectRow(project),
				pinned_at: pins.find((pin) => pin.kind === 'project' && pin.id === project.id)?.at
			}));
		}
	],
	[
		'POST',
		/^\/api\/v1\/folders\/$/,
		async (_query, _id, body) => {
			const input = JSON.parse(body);
			const before = new Set(
				(await local('/api/projects')).items.map((project: Project) => project.id)
			);
			const projects = await organize({
				kind: 'project.new',
				name: input.name,
				parent: input.parent_id ?? null
			});
			const created = projects.find((project) => !before.has(project.id));
			return (
				created ??
				projects.find(
					(project) =>
						project.name === input.name && project.parent_id === (input.parent_id ?? null)
				)
			);
		}
	],
	[
		'POST',
		/^\/api\/v1\/folders\/([^/]+)\/update$/,
		async (_query, id, body) => {
			const input = JSON.parse(body);
			return (await organize({ kind: 'project.rename', id, name: input.name })).find(
				(project) => project.id === id
			);
		}
	],
	[
		'POST',
		/^\/api\/v1\/folders\/([^/]+)\/update\/parent$/,
		async (_query, id, body) => {
			const parent = JSON.parse(body).parent_id ?? null;
			const siblings = (await local('/api/projects')).items.filter(
				(project: Project) => project.parent === parent && project.id !== id
			);
			return (await organize({ kind: 'project.move', id, parent, position: siblings.length })).find(
				(project) => project.id === id
			);
		}
	],
	[
		'DELETE',
		/^\/api\/v1\/folders\/([^/]+)$/,
		async (_query, id) => {
			await organize({ kind: 'project.delete', id });
			return true;
		}
	],
	[
		'GET',
		/^\/api\/v1\/folders\/([^/]+)$/,
		async (_query, id) => {
			const { items } = await local('/api/projects');
			const project = items.find((item: Project) => item.id === id);
			if (!project) throw new Error('The replica has no project with this id.');
			return { ...projectRow(project), user_id: user.id };
		}
	],
	[
		'POST',
		/^\/api\/v1\/(auths\/update\/timezone|(chats|folders)\/[^/]+\/view|folders\/[^/]+\/update\/expanded)$/,
		() => ({})
	],
	[
		'GET',
		/^\/api\/v1\/chats\/([0-9a-f-]{36})\/pinned$/,
		async (_query, id) => (await local(`/api/status?id=${id}`)).pinned
	],
	['GET', /^\/api\/v1\/(chats|folders)\/[^/]+\/view$/, () => ({ state: null })],
	[
		'POST',
		/^\/api\/v1\/chats\/([0-9a-f-]{36})$/,
		async (_query, id, body) => {
			const title = JSON.parse(body).chat.title;
			return title ? operation({ kind: 'rename', id, title }) : shownChat(id);
		}
	],
	[
		'POST',
		/^\/api\/v1\/chats\/([0-9a-f-]{36})\/archive$/,
		async (_query, id) =>
			operation({
				kind: (await local(`/api/status?id=${id}`)).archived ? 'unarchive' : 'archive',
				id
			})
	],
	[
		'POST',
		/^\/api\/v1\/chats\/([0-9a-f-]{36})\/pin$/,
		async (_query, id) =>
			operation({ kind: (await local(`/api/status?id=${id}`)).pinned ? 'unpin' : 'pin', id })
	],
	[
		'POST',
		/^\/api\/v1\/chats\/([0-9a-f-]{36})\/folder$/,
		async (_query, id, body) => {
			const project = JSON.parse(body).folder_id ?? null;
			await organize({ kind: 'chat.place', chats: [id], project, position: null });
			toChat(id, null, { type: 'chat:folder', data: project });
			return { id, folder_id: project };
		}
	],
	[
		'DELETE',
		/^\/api\/v1\/chats\/([0-9a-f-]{36})$/,
		(query, id) =>
			operation({ kind: 'delete', id, deleteFiles: JSON.parse(query.get('deleteFiles') ?? 'null') })
	],
	[
		'GET',
		/^\/api\/v1\/(folders\/active|folders\/shared|tools\/|functions\/|skills\/|chats\/all\/tags|chats\/[^/]+\/children)$/,
		() => []
	],
	[
		'GET',
		/^\/api\/v1\/chats\/([0-9a-f-]{36})$/,
		async (_query, id) => {
			const first = (await readSends(id)).find((item) => item.parent === null);
			if (first && first.state !== 'terminalConfirmed')
				return chat({ id, title: null, currentId: null, messages: [] });
			return shownChat(id);
		}
	]
];

localStorage.token = user.token;
window.fetch = async (input, init) => {
	const url = new URL(input instanceof Request ? input.url : input, location.href);
	for (const [method, pattern, answer] of routes) {
		const found = method === (init?.method ?? 'GET') && pattern.exec(url.pathname);
		if (!found) continue;
		try {
			return Response.json(await answer(url.searchParams, found[1], String(init?.body)));
		} catch (error) {
			if (error instanceof Refused)
				return Response.json({ detail: error.message }, { status: 409 });
			throw error;
		}
	}
	return request(input, init);
};
