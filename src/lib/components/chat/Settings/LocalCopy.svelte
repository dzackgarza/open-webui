<script lang="ts">
	import { onDestroy } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { chatId } from '$lib/stores';
	import { freshness, later, local } from '$lib/cos';
	import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
	import Tooltip from '$lib/components/common/Tooltip.svelte';
	import UserSettingRow from './UserSettingRow.svelte';
	import UserSettingSection from './UserSettingSection.svelte';

	export let group:
		| 'cos_account'
		| 'cos_usage'
		| 'cos_personalization'
		| 'cos_shared'
		| 'cos_cache'
		| 'cos_sync'
		| 'cos_log';

	type Upstream = {
		connection: string;
		session: string;
		at: string | null;
		historyLimitedUntil: string | null;
		plan: string | null;
		workspace: string | null;
		accountReadAt: string | null;
		windows: { usedPercent: number; resetAt: string; seconds: number | null }[];
		usageReadAt: string | null;
		accountError: string | null;
	};
	type Account = {
		account: string;
		upstream: Upstream;
		chats: { state: string; n: number }[];
		cacheBytes: number;
		lastSync: { at: string; read: number; queued: number } | null;
	};
	type Run = { phase: string; read: number; queued: number; error: string | null };
	type LogRecord = {
		seq: number;
		at: string;
		kind: string;
		operation: string | null;
		sync: string | null;
		facts: { [key: string]: string | number | boolean | null };
	};
	type LogScope = { by: 'chat' | 'operation' | 'sync'; id: string };
	type Project = { id: string; name: string };
	type Scope = 'chat' | 'all chats' | 'activity log';

	const scopes: Scope[] = ['chat', 'all chats', 'activity log'];
	const titles = {
		cos_account: 'Account',
		cos_usage: 'Usage',
		cos_personalization: 'Personalization',
		cos_shared: 'Shared links',
		cos_cache: 'Cache',
		cos_sync: 'Synchronize',
		cos_log: 'Activity log'
	};
	const span = (seconds: number | null) =>
		seconds === null
			? 'Quota window'
			: seconds % 86400 === 0
				? `Quota window of ${seconds / 86400} days`
				: `Quota window of ${Math.round(seconds / 3600)} hours`;
	const clearText: { [scope in Scope]: { label: string; message: string } } = {
		chat: {
			label: 'Clear the open chat',
			message:
				'Scope: the open chat. Effect: the service deletes the stored copy of this chat and its search text on this computer. The chat on ChatGPT does not change. The next time you open the chat, the service reads it from ChatGPT again.'
		},
		'all chats': {
			label: 'Clear all chats',
			message:
				'Scope: all chats. Effect: the service deletes the stored copy and the search text of every chat on this computer. The chat list stays. The chats on ChatGPT do not change. A chat is read from ChatGPT again when you open it or at the next Synchronize.'
		},
		'activity log': {
			label: 'Clear the activity log',
			message:
				'Scope: the activity log. Effect: the service deletes every record of the activity log on this computer, for all chats, operations and synchronization runs. The cached chats and the chats on ChatGPT do not change.'
		}
	};
	const button =
		'shrink-0 rounded-lg px-2 py-1 text-xs text-base-700 bg-base-50 transition hover:bg-base-100 disabled:cursor-not-allowed disabled:opacity-50 dark:text-base-200 dark:bg-base-850 dark:hover:bg-base-800';
	const at = (time: string | null) => (time ? new Date(time).toLocaleString() : '');

	let account: Account | null = null;
	let readAt = '';
	let failure = '';
	let run: Run | null = null;
	let started = '';
	let scope: Scope | null = null;
	let showConfirm = false;
	let records: LogRecord[] = [];
	let more = false;
	let logChat = '';
	let logScope: LogScope | null = null;
	let refreshing = '';
	let projects: Project[] = [];
	let project = '';

	const read = async () => {
		try {
			account = await local('/api/account');
			readAt = new Date().toISOString();
			failure = '';
		} catch (error) {
			failure = `The local service did not give the account values: ${(error as Error).message} The values shown are from ${at(readAt)}. Reopen this group to read them again.`;
		}
	};

	const page = async (scope: LogScope, offset: number) => {
		try {
			const { items } = await local(`/api/log?${scope.by}=${scope.id}&offset=${offset}`);
			if (logScope !== scope) return;
			records = offset === 0 ? items : [...records, ...items];
			more = items.length === 100;
			failure = '';
		} catch (error) {
			failure = `The local service did not give the activity log: ${(error as Error).message}`;
		}
	};

	const show = (scope: LogScope | null) => {
		logScope = scope;
		records = [];
		more = false;
		if (scope) void page(scope, 0);
	};

	$: if (group === 'cos_log' && $chatId !== logChat) {
		logChat = $chatId;
		show(logChat ? { by: 'chat', id: logChat } : null);
	}
	$: if (group !== 'cos_log' && !account) void read();
	$: if (group === 'cos_sync' && projects.length === 0)
		void local('/api/projects').then(({ items }) => {
			projects = items;
			project = project || (items[0]?.id ?? '');
		});

	$: blocked = !account
		? 'The account values are not read yet.'
		: account.upstream.session === 'sign-in necessary'
			? 'Sign-in necessary: sign in to ChatGPT in Chromium.'
			: account.upstream.connection === 'offline'
				? `Offline since ${at(account.upstream.at)}: no request reaches ChatGPT.`
				: '';

	const synchronize = async (
		body: { scope: 'list' } | { scope: 'project'; id: string } | { scope: 'chat'; id: string }
	) => {
		try {
			await local('/api/sync', body);
			started =
				body.scope === 'list'
					? 'The synchronization of the list started.'
					: body.scope === 'project'
						? `The synchronization of the project ${projects.find(({ id }) => id === body.id)?.name ?? body.id} started.`
						: 'The read of the open chat started.';
		} catch (error) {
			started = `Synchronize failed: ${(error as Error).message} No request was made.`;
		}
	};

	const refresh = async () => {
		try {
			await local('/api/sync', { scope: 'account' });
			refreshing = 'Reading the account and the usage from ChatGPT.';
		} catch (error) {
			refreshing = `Refresh failed: ${(error as Error).message} Nothing was read; the values shown are kept.`;
		}
	};

	const clear = async () => {
		if (!scope) return;
		const body = scope === 'chat' ? { scope, id: $chatId } : { scope };
		try {
			await local('/api/cache', body);
			if (scope === 'chat')
				freshness.update((known) => ({ ...known, [$chatId]: { state: 'absent', readAt: null } }));
			if (scope === 'all chats') freshness.set({});
			if (scope === 'activity log') records = [];
			toast.success(`Cleared: ${scope}. The chats on ChatGPT did not change.`);
		} catch (error) {
			toast.error(`Clear failed: ${(error as Error).message} Nothing was cleared.`);
		}
		await read();
	};

	const upstream = (event: Event) => {
		const detail = (event as CustomEvent<Run & { kind: string }>).detail;
		if (detail?.kind === 'sync') run = detail;
		if (detail?.kind === 'upstream') refreshing = '';
		void read();
	};
	window.addEventListener('cos-upstream', upstream);
	window.addEventListener('cos-list', read);
	onDestroy(() => {
		window.removeEventListener('cos-upstream', upstream);
		window.removeEventListener('cos-list', read);
	});
</script>

{#if scope}
	<ConfirmDialog
		title={clearText[scope].label}
		message={clearText[scope].message}
		confirmLabel="Clear"
		bind:show={showConfirm}
		on:confirm={clear}
	/>
{/if}

<div id="tab-{group}" class="flex flex-col h-full text-sm">
	<h2 class="text-sm font-medium text-base-900 dark:text-base-0 mb-4">{titles[group]}</h2>

	<div class="flex-1 min-h-0 overflow-y-auto scrollbar-hover pr-1.5">
		{#if failure}
			<p class="mb-3 text-xs text-red-600 dark:text-red-400" role="alert">{failure}</p>
		{/if}

		{#if group === 'cos_account' || group === 'cos_usage'}
			<UserSettingSection first>
				{#if blocked}
					<p class="text-xs text-base-500">Refresh is disabled. {blocked}</p>
				{/if}
				{#if account?.upstream.accountError}
					<p id="cos-account-error" class="text-xs text-red-600 dark:text-red-400" role="alert">
						The last read from ChatGPT failed: {account.upstream.accountError.replace(/\.$/, '')}. The values below are
						from the last read that succeeded. {blocked ? '' : 'Refresh reads them again.'}
					</p>
				{/if}
				{#if group === 'cos_account'}
					<UserSettingRow label="Account">
						<span class="text-xs text-base-700 dark:text-base-300">{account?.account ?? 'Not read'}</span>
					</UserSettingRow>
					<UserSettingRow label="Workspace">
						<span class="text-xs text-base-700 dark:text-base-300"
							>{account?.upstream.workspace ?? 'Not read'}</span
						>
					</UserSettingRow>
					<UserSettingRow label="Plan">
						<span class="text-xs text-base-700 dark:text-base-300">{account?.upstream.plan ?? 'Not read'}</span>
					</UserSettingRow>
					<p class="-mt-1 text-[0.6875rem] text-base-400 dark:text-base-500">
						{account?.upstream.accountReadAt
							? `Workspace and plan read at ${at(account.upstream.accountReadAt)}.`
							: 'The service has not read the workspace and the plan from ChatGPT.'}
					</p>
					<UserSettingRow label="Session">
						<span id="cos-session-state" class="text-xs text-base-700 dark:text-base-300"
							>{account?.upstream.session ?? 'Not read'}</span
						>
					</UserSettingRow>
					{#if account?.upstream.session === 'sign-in necessary'}
						<p id="cos-sign-in-step" class="text-xs text-base-600 dark:text-base-300">
							Sign in to ChatGPT in Chromium. The session timer writes a new session file, and the
							service uses it at its next request.
						</p>
					{/if}
				{:else}
					{#each account?.upstream.windows ?? [] as window (window.resetAt)}
						<UserSettingRow label={span(window.seconds)}>
							<span class="text-xs tabular-nums text-base-700 dark:text-base-300"
								>{window.usedPercent}% used; resets {at(window.resetAt)}</span
							>
						</UserSettingRow>
					{/each}
					<p class="text-[0.6875rem] text-base-400 dark:text-base-500">
						{account?.upstream.usageReadAt
							? `Usage read at ${at(account.upstream.usageReadAt)}.`
							: 'The service has not read the usage of the account from ChatGPT.'}
					</p>
				{/if}
				<UserSettingRow label="Read again from ChatGPT">
					<button type="button" class={button} disabled={!!blocked} on:click={refresh}>Refresh</button>
				</UserSettingRow>
				<p class="-mt-1 text-[0.6875rem] text-base-400 dark:text-base-500">
					Requests: one read of the account (accounts/check) and one read of the usage (wham/usage).
				</p>
				{#if refreshing}
					<p class="text-xs text-base-600 dark:text-base-300" role="status">{refreshing}</p>
				{/if}
			</UserSettingSection>
		{:else if group === 'cos_personalization'}
			<UserSettingSection first>
				{#each [['Custom instructions', 'Edit'], ['Memory', 'Manage']] as [item, action] (item)}
					<UserSettingRow label={item}>
						<Tooltip content={later} className="flex cursor-not-allowed">
							<button type="button" class="pointer-events-none {button}" disabled>{action}</button>
						</Tooltip>
					</UserSettingRow>
				{/each}
			</UserSettingSection>
		{:else if group === 'cos_shared'}
			<UserSettingSection first>
				<UserSettingRow label="Shared links">
					<Tooltip content={later} className="flex cursor-not-allowed">
						<button type="button" class="pointer-events-none {button}" disabled>Manage</button>
					</Tooltip>
				</UserSettingRow>
			</UserSettingSection>
		{:else if group === 'cos_cache'}
			<UserSettingSection first title="Cached chats by state, read at {at(readAt)}; size {account ? `${Math.round(account.cacheBytes / 1048576)} MB` : 'not read'}">
				{#each account?.chats ?? [] as { state, n } (state)}
					<UserSettingRow label={state}>
						<span class="text-xs tabular-nums text-base-700 dark:text-base-300">{n}</span>
					</UserSettingRow>
				{/each}
			</UserSettingSection>
			<UserSettingSection title="Clear">
				<p class="text-[0.6875rem] text-base-500">
					Clear deletes local copies only. The chats on ChatGPT do not change.
				</p>
				{#each scopes as item (item)}
					<UserSettingRow label={clearText[item].label}>
						<button
							type="button"
							class={button}
							disabled={item === 'chat' && !$chatId}
							title={item === 'chat' && !$chatId ? 'No chat is open.' : ''}
							on:click={() => {
								scope = item;
								showConfirm = true;
							}}>Clear</button
						>
					</UserSettingRow>
				{/each}
			</UserSettingSection>
		{:else if group === 'cos_sync'}
			<UserSettingSection first>
				{#if blocked}
					<p class="text-xs text-base-500">Synchronize is disabled. {blocked}</p>
				{/if}
				<UserSettingRow label="The list of chats">
					<button
						type="button"
						class={button}
						disabled={!!blocked}
						on:click={() => synchronize({ scope: 'list' })}>Synchronize</button
					>
				</UserSettingRow>
				<p class="-mt-1 text-[0.6875rem] text-base-400 dark:text-base-500">
					Requests: every page of the chat list (100 chats a page, 0.5 s apart), live and archived, then
					every project chat list, then at most 100 chat reads, 5 s apart.
				</p>
				<UserSettingRow label="A project">
					<div class="flex min-w-0 items-center gap-2">
						<select
							id="cos-sync-project"
							aria-label="Project to synchronize"
							class="min-w-0 max-w-48 truncate rounded-lg bg-transparent text-xs text-base-700 outline-hidden dark:text-base-200"
							bind:value={project}
							disabled={projects.length === 0}
						>
							{#each projects as item (item.id)}
								<option value={item.id}>{item.name}</option>
							{/each}
						</select>
						<button
							type="button"
							class={button}
							disabled={!!blocked || !project}
							title={project ? '' : 'The local copy has no project.'}
							on:click={() => synchronize({ scope: 'project', id: project })}>Synchronize</button
						>
					</div>
				</UserSettingRow>
				<p class="-mt-1 text-[0.6875rem] text-base-400 dark:text-base-500">
					Requests: every page of the chat list of the project, 0.5 s apart, then at most 100 reads of
					chats of the project, 5 s apart.
				</p>
				<UserSettingRow label="The open chat">
					<button
						type="button"
						class={button}
						disabled={!!blocked || !$chatId}
						title={$chatId ? '' : 'No chat is open.'}
						on:click={() => synchronize({ scope: 'chat', id: $chatId })}>Synchronize</button
					>
				</UserSettingRow>
				<p class="-mt-1 text-[0.6875rem] text-base-400 dark:text-base-500">
					Requests: one read of the open chat.
				</p>
				{#if started}
					<p class="text-xs text-base-600 dark:text-base-300" role="status">{started}</p>
				{/if}
				{#if run}
					<p class="text-xs text-base-600 dark:text-base-300" role="status">
						{run.phase === 'ended'
							? run.error
								? `The synchronization stopped: ${run.error} It read ${run.read} of ${run.queued} queued chats.`
								: `The synchronization ended: it read ${run.read} of ${run.queued} queued chats.`
							: run.phase === 'list'
								? 'The synchronization reads the chat list.'
								: `The synchronization read ${run.read} of ${run.queued} queued chats.`}
					</p>
				{/if}
				{#if account?.lastSync}
					<p class="text-xs text-base-500">
						The last synchronization ended at {at(account.lastSync.at)}: it read {account.lastSync.read}
						of {account.lastSync.queued} queued chats.
					</p>
				{/if}
			</UserSettingSection>
		{:else if !logScope}
			<p class="text-xs text-base-500">No chat is open. Open a chat to see its records.</p>
		{:else}
			{#if logScope.by !== 'chat'}
				<div class="mb-2 flex flex-wrap items-center gap-2 text-xs text-base-600 dark:text-base-300">
					<span id="cos-log-scope" class="min-w-0 break-all"
						>{logScope.by === 'operation' ? 'Records of the operation' : 'Records of the synchronization run'}
						{logScope.id}</span
					>
					<button
						type="button"
						class={button}
						on:click={() => show(logChat ? { by: 'chat', id: logChat } : null)}
						>Back to the records of the open chat</button
					>
				</div>
			{/if}
			<ol class="flex flex-col gap-2">
				{#each records as record (record.seq)}
					<li class="rounded-lg bg-base-50 px-2.5 py-1.5 text-xs dark:bg-base-850">
						<div class="flex flex-wrap gap-x-2 text-base-500">
							<span class="tabular-nums">{at(record.at)}</span>
							<span class="font-medium text-base-800 dark:text-base-100">{record.kind}</span>
						</div>
						<dl class="mt-0.5 grid grid-cols-[auto_1fr] gap-x-2 text-base-600 dark:text-base-300">
							{#each Object.entries(record.facts) as [key, value] (key)}
								<dt class="text-base-500">{key}</dt>
								<dd class="min-w-0 break-words">{value}</dd>
							{/each}
						</dl>
						{#if logScope.by === 'chat' && (record.operation || record.sync)}
							<div class="mt-1 flex flex-wrap gap-1.5">
								{#if record.operation}
									<button
										type="button"
										class={button}
										aria-label="Records of the operation {record.operation}"
										on:click={() => show({ by: 'operation', id: record.operation ?? '' })}
										>Records of this operation</button
									>
								{/if}
								{#if record.sync}
									<button
										type="button"
										class={button}
										aria-label="Records of the synchronization run {record.sync}"
										on:click={() => show({ by: 'sync', id: record.sync ?? '' })}
										>Records of this synchronization run</button
									>
								{/if}
							</div>
						{/if}
					</li>
				{:else}
					<li class="text-xs text-base-500">
						{logScope.by === 'chat'
							? 'The activity log has no record of the open chat.'
							: 'The activity log has no record of it.'}
					</li>
				{/each}
			</ol>
			{#if more}
				<button
					type="button"
					class="{button} mt-2"
					on:click={() => logScope && page(logScope, records.length)}>Show the next 100 records</button
				>
			{/if}
		{/if}
	</div>
</div>
