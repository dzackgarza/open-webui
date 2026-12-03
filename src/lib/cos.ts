type Summary = { id: string; title: string; updatedAt: string; fragment?: string | null };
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
		(query) => list('/api/list?pinned=false&project=none', query.get('page'))
	],
	[
		'GET',
		/^\/api\/v1\/configs\/banners$/,
		async () => {
			const { readAt } = await local('/api/list');
			const content = `These chats are the ChatGPT export of ${new Date(readAt).toLocaleString()}, read from files on this machine. This page does not connect to ChatGPT: later chats and messages do not show, and a message that you send here goes nowhere.`;
			return [{ id: 'cos-export', type: 'info', content, dismissible: false, timestamp: 0 }];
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
			const text = query.get('q');
			const found = text ? await local(`/api/search?q=${encodeURIComponent(text)}`) : { items: [] };
			const items = found.items.map((item: Summary) => ({
				...row(item),
				kind: 'chat',
				preview: item.fragment,
				url: `/c/${item.id}`
			}));
			return { items, has_more: false, scopes: [], kinds: ['chat'] };
		}
	],
	[
		'GET',
		/^\/api\/v1\/chats\/folder\/([^/]+)\/list$/,
		(query, id) => list(`/api/project?id=${id}`, query.get('page'))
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
	['POST', /^\/api\/v1\/(auths\/update\/timezone|chats\/[^/]+\/view)$/, () => ({})],
	['GET', /^\/api\/v1\/chats\/[^/]+\/view$/, () => ({ state: null })],
	[
		'GET',
		/^\/api\/v1\/(folders\/active|folders\/shared|tools\/|functions\/|skills\/|chats\/all\/tags|chats\/[^/]+\/children)$/,
		() => []
	],
	[
		'GET',
		/^\/api\/v1\/chats\/([0-9a-f-]{36})$/,
		async (_query, id) => chat(await local(`/api/chat?id=${id}`))
	]
];

window.fetch = async (input, init) => {
	const url = new URL(input instanceof Request ? input.url : input, location.href);
	for (const [method, pattern, answer] of routes) {
		const found = method === (init?.method ?? 'GET') && pattern.exec(url.pathname);
		if (found) return Response.json(await answer(url.searchParams, found[1], String(init?.body)));
	}
	return request(input, init);
};
