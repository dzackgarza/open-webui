import { writable } from 'svelte/store';
import { chatId as openChat } from '$lib/stores';

type Summary = {
	id: string;
	title: string;
	updatedAt: string;
	projectId: string | null;
	archived: boolean;
	fragment?: string | null;
};
type Project = { id: string; name: string };
type Body = {
	id: string;
	title: string | null;
	currentId: string | null;
	messages: { id: string; parentId: string | null; role: string; text: string }[];
};
type Answer = (query: URLSearchParams, id: string, body: string) => unknown;

const nonce = document.querySelector<HTMLMetaElement>('meta[name=cos-chat-nonce]')!.content;
const request = window.fetch.bind(window);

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

export const later = 'Not yet available (T013)';

let started = false;
openChat.subscribe((id) => {
	if (started && id) localStorage.cosLastChat = id;
	if (started && !id) localStorage.removeItem('cosLastChat');
	started = true;
});
const chatId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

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

export const freshness = writable<Record<string, { state: string; readAt: string | null }>>({});
const waiting = new Map<string, (state: string) => void>();
new EventSource(`/api/events?key=${nonce}`).onmessage = ({ data }) => {
	const event = JSON.parse(data);
	if (event.kind === 'chat') {
		waiting.get(event.id)?.(event.state);
		window.dispatchEvent(new CustomEvent('cos-chat', { detail: event }));
	}
	if (event.kind === 'list' || event.kind === 'snapshot')
		window.dispatchEvent(new Event('cos-list'));
	if (event.kind === 'upstream' || event.kind === 'sync')
		window.dispatchEvent(new CustomEvent('cos-upstream', { detail: event }));
};
const at = (time: string) => new Date(time).toLocaleString();
export const refusal: Record<string, string> = {
	limited:
		'ChatGPT limits full reads of chats now. The banner gives the time. Open this chat again after it.',
	'too long': 'ChatGPT refused to give this chat: it is too long for one read.',
	refused: 'ChatGPT refused this chat. The activity log has the answer.',
	inaccessible: 'ChatGPT refused this chat. The activity log has the answer.',
	confirmedRemoved: 'Removed on the server, or the id is not of this account.',
	absent: 'ChatGPT has not given this chat yet.'
};
const stored = async (id: string) => {
	let value = await local(`/api/chat?id=${id}`);
	if (value.state === 'absent') {
		const state = await new Promise<string>((resolve) => waiting.set(id, resolve));
		waiting.delete(id);
		if (state !== 'verified') throw new Error(refusal[state]);
		value = await local(`/api/chat?id=${id}`);
	}
	const ended = value.state === 'inaccessible' || value.state === 'confirmedRemoved';
	freshness.update((known) => ({
		...known,
		[id]: { state: value.state, readAt: (ended ? value.stateAt : value.readAt) ?? null }
	}));
	if (!value.messages) throw new Error(refusal[value.state]);
	return value;
};

const operation = async (action: { kind: string; id: string; title?: string }) => {
	const result = await local('/api/operation', action);
	if (result.state === 'refused') throw new Error(`${result.reason}. The chat did not change.`);
	const { title, archived } = await local(`/api/status?id=${action.id}`);
	return {
		id: action.id,
		title: action.title ?? title,
		archived,
		chat: { title: action.title ?? title }
	};
};

const row = ({ id, title, updatedAt, fragment }: Summary) => {
	const at = Date.parse(updatedAt) / 1000;
	return { id, title, updated_at: at, created_at: at, last_read_at: at, snippet: fragment };
};
const list = async (path: string, page: string | null) =>
	(await local(`${path}&offset=${(Number(page ?? 1) - 1) * 100}`)).items.map(row);
const chat = ({ id, title, currentId, messages }: Body) => ({
	id,
	title,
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
						model: model.id,
						done: true
					}
				])
			)
		}
	}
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
	['POST', /^\/api\/v1\/auths\/signin$/, () => user],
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
		() => JSON.parse(localStorage.cosSettings ?? '{"ui":{"showChangelog":false}}')
	],
	[
		'POST',
		/^\/api\/v1\/users\/user\/settings\/update$/,
		(_query, _id, body) => JSON.parse((localStorage.cosSettings = body))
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
	[
		'GET',
		/^\/api\/v1\/configs\/banners$/,
		async () => {
			const { upstream, completeListAt, importedAt } = await local('/api/account');
			const source = completeListAt
				? `the list of chats was last read in full from ChatGPT at ${at(completeListAt)}`
				: `the chats are the export of ${at(importedAt)}, and the first read of the list from ChatGPT has not ended`;
			const banners = [
				{
					id: 'cos-source',
					type: 'info',
					content: `This page shows the local copy of your ChatGPT account: ${source}. Sending is not built: a message that you send here goes nowhere.`,
					dismissible: false,
					timestamp: 0
				}
			];
			const state =
				upstream.session === 'sign-in necessary'
					? 'Sign-in necessary: the ChatGPT session ended. Cached chats are readable. Sign in to ChatGPT in Chromium.'
					: upstream.connection === 'offline'
						? `Offline: a connection error stops all requests to ChatGPT since ${at(upstream.at)}. Cached chats are readable.`
						: upstream.historyLimitedUntil
							? `Rate-limited: ChatGPT limits full reads of chats until ${at(upstream.historyLimitedUntil)}. Cached chats are readable.`
							: null;
			if (state)
				banners.unshift({
					id: 'cos-upstream',
					type: 'warning',
					content: state,
					dismissible: false,
					timestamp: 0
				});
			return banners;
		}
	],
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
							archived: item.archived
						}))),
				...(kind === 'chat'
					? []
					: projects
							.filter((project: Project) => project.name.toLowerCase().includes(text.toLowerCase()))
							.map((project: Project) =>
								result({ id: project.id, kind: 'project', title: project.name, context: 'Project' })
							))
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
		async () =>
			(await local('/api/projects')).items.map(({ id, name }: { id: string; name: string }) => ({
				id,
				name,
				parent_id: null
			}))
	],
	[
		'POST',
		/^\/api\/v1\/(auths\/update\/timezone|chats\/[^/]+\/view|folders\/[^/]+\/update\/expanded)$/,
		() => ({})
	],
	[
		'GET',
		/^\/api\/v1\/chats\/([0-9a-f-]{36})\/pinned$/,
		async (_query, id) => (await local(`/api/status?id=${id}`)).pinned
	],
	['GET', /^\/api\/v1\/chats\/[^/]+\/view$/, () => ({ state: null })],
	[
		'POST',
		/^\/api\/v1\/chats\/([0-9a-f-]{36})$/,
		async (_query, id, body) =>
			operation({ kind: 'rename', id, title: JSON.parse(body).chat.title })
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
		'GET',
		/^\/api\/v1\/(folders\/active|folders\/shared|tools\/|functions\/|skills\/|chats\/all\/tags|chats\/[^/]+\/children)$/,
		() => []
	],
	['GET', /^\/api\/v1\/chats\/([0-9a-f-]{36})$/, async (_query, id) => chat(await stored(id))]
];

window.fetch = async (input, init) => {
	const url = new URL(input instanceof Request ? input.url : input, location.href);
	for (const [method, pattern, answer] of routes) {
		const found = method === (init?.method ?? 'GET') && pattern.exec(url.pathname);
		if (found) return Response.json(await answer(url.searchParams, found[1], String(init?.body)));
	}
	return request(input, init);
};
