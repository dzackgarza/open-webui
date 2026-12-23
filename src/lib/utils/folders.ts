import type { ChatParticipant } from '$lib/apis/folders';
import type { ChatStats } from '$lib/cos';
import { tagColors, type FolderTag, type TagColor } from './tags';

export const FOLDER_PAGE_SIZE = 50;
export type FolderActivity = 'unread' | 'generating' | 'waiting_for_approval' | 'idle';

export const NO_STATUS = 'none';
export const statusGlyphs = ['backlog', 'todo', 'in_progress', 'waiting', 'done'] as const;
export type StatusGlyph = (typeof statusGlyphs)[number];
export type FolderStatus = string;
export type CustomStatus = {
	id: string;
	name: string;
	glyph?: StatusGlyph;
	color?: TagColor;
	icon?: string;
};
export type StatusDef = CustomStatus & { custom: boolean };

export const suggestedStatuses: CustomStatus[] = [
	{ id: 'backlog', name: 'Backlog', glyph: 'backlog', color: 'gray' },
	{ id: 'todo', name: 'To do', glyph: 'todo', color: 'gray' },
	{ id: 'in_progress', name: 'In progress', glyph: 'in_progress', color: 'amber' },
	{ id: 'waiting', name: 'Waiting', glyph: 'waiting', color: 'blue' },
	{ id: 'done', name: 'Done', glyph: 'done', color: 'violet' }
];
export const customStatuses = (meta?: { statuses?: unknown } | null): CustomStatus[] => {
	const seen = new Set<string>([NO_STATUS]);
	return (Array.isArray(meta?.statuses) ? meta.statuses : [])
		.filter(
			(item) =>
				!!item &&
				typeof item.id === 'string' &&
				typeof item.name === 'string' &&
				!seen.has(item.id) &&
				!!seen.add(item.id)
		)
		.map((item) => ({
			id: item.id,
			name: item.name,
			glyph: statusGlyphs.includes(item.glyph) ? item.glyph : 'todo',
			color: tagColors.includes(item.color) ? item.color : 'gray',
			icon: typeof item.icon === 'string' && item.icon ? item.icon : undefined
		}));
};

export const statusDefs = (
	meta: { statuses?: unknown } | null | undefined,
	t: (key: string) => string
): StatusDef[] => [
	{ id: NO_STATUS, name: t('No status'), custom: false },
	...customStatuses(meta).map((item) => ({ ...item, custom: true }))
];

export const NO_PRIORITY = 'none';
export const priorities = ['urgent', 'high', 'medium', 'low'] as const;
export type FolderPriority = (typeof priorities)[number] | typeof NO_PRIORITY;
export type PriorityDef = { id: FolderPriority; name: string };
export const priorityDefs = (t: (key: string) => string): PriorityDef[] => [
	{ id: NO_PRIORITY, name: t('No priority') },
	{ id: 'urgent', name: t('Urgent') },
	{ id: 'high', name: t('High') },
	{ id: 'medium', name: t('Medium') },
	{ id: 'low', name: t('Low') }
];
export const priorityKey = (priority?: string | null): FolderPriority =>
	(priorities as readonly string[]).includes(priority ?? '')
		? (priority as FolderPriority)
		: NO_PRIORITY;

export const newStatusId = () => `s_${Math.random().toString(36).slice(2, 10)}`;

export const glyphColor: Record<TagColor, string> = {
	gray: 'text-gray-400 dark:text-gray-500',
	blue: 'text-blue-500',
	violet: 'text-violet-500',
	pink: 'text-pink-500',
	red: 'text-red-500',
	amber: 'text-amber-500',
	green: 'text-green-500',
	teal: 'text-teal-500'
};

export type WorkspaceChat = {
	id: string;
	title: string;
	user_id: string;
	owner_name?: string;
	tags: FolderTag[];
	status: FolderStatus | null;
	status_since?: number | null;
	status_entered_at?: number | null;
	status_durations?: Record<string, number>;
	priority?: Exclude<FolderPriority, typeof NO_PRIORITY> | null;
	updated_at: number;
	created_at: number;
	last_read_at?: number | null;
	participants?: ChatParticipant[];
	active?: boolean;
	pending_approval?: boolean;
	search_snippet?: string | null;
	automation_id?: string | null;
	stats?: ChatStats;
};
export const statusKey = (status?: FolderStatus | null) => status ?? NO_STATUS;

export type CanEditChat = (chat: Pick<WorkspaceChat, 'user_id'>) => boolean;

export type WorkspacePage = { chats: WorkspaceChat[]; total: number; has_more: boolean };
export type FolderUser = { id: string; name: string; count: number };

export const sortFolders = <T extends { id: string; name?: string }>(
	folders: T[],
	order: string[] = []
): T[] => {
	const position = new Map(order.map((id, index) => [id, index]));
	return [...folders].sort(
		(a, b) =>
			(position.get(a.id) ?? order.length) - (position.get(b.id) ?? order.length) ||
			(a.name ?? '').localeCompare(b.name ?? '', undefined, {
				numeric: true,
				sensitivity: 'base'
			})
	);
};

export const isChatUnread = (chat: WorkspaceChat) =>
	(chat.last_read_at ?? 0) === 0 || chat.updated_at > (chat.last_read_at ?? 0);
