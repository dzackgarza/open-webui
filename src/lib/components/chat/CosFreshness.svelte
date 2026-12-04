<script lang="ts">
	import { onDestroy } from 'svelte';
	import { chatId } from '$lib/stores';
	import { atRest, freshness, listFreshness, local, openSend, refusal } from '$lib/cos';

	const hhmm = (time: string | null) =>
		time ? new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
	const line: Record<string, (time: string) => string> = {
		partial: () => 'Partly loaded',
		verified: (time) => `Synchronized ${time}`,
		stale: (time) => `Changed on the server; this copy is from ${time}`,
		inaccessible: (time) => `The server refused this chat at ${time}`,
		confirmedRemoved: (time) => `Removed on the server at ${time}`
	};

	let pending = '';
	let note = '';

	$: record = $freshness[$chatId];
	$: if ($chatId !== pending) note = '';

	const refresh = async () => {
		const id = $chatId;
		pending = id;
		note = 'Reading this chat from ChatGPT.';
		await local('/api/sync', { scope: 'chat', id }).catch((error: Error) => {
			pending = '';
			note = `Refresh failed: ${error.message} Nothing was read.`;
		});
	};

	const ended = (event: Event) => {
		const { id, state } = (event as CustomEvent<{ id: string; state: string }>).detail;
		if (id !== pending) return;
		pending = '';
		note = state in line ? '' : (refusal[state] ?? `Refresh ended with the state ${state}.`);
	};
	window.addEventListener('cos-chat', ended);
	onDestroy(() => window.removeEventListener('cos-chat', ended));
</script>

{#if record && record.state in line}
	<div
		class="flex w-full min-w-0 items-center gap-2 bg-base-0 px-3 py-0.5 text-xs text-base-500 dark:bg-base-900 dark:text-base-400"
		role="status"
	>
		<span
			class="min-w-0 truncate"
			title={record.readAt ? new Date(record.readAt).toLocaleString() : ''}
		>
			{note ||
				line[record.state](hhmm(record.readAt)) +
					(record.state === 'verified' && $listFreshness?.stale
						? '; list check behind, may be out of date'
						: '')}
		</span>
		{#if record.serverRunning && !($openSend && !atRest.includes($openSend.state))}
			<span
				class="shrink-0 rounded-sm bg-base-100 px-1.5 text-base-600 dark:bg-base-800 dark:text-base-300"
				title="The server flag says that a turn runs, and no send of this client runs in this chat. The flag is not proof."
				>running not confirmed</span
			>
		{/if}
		<button
			type="button"
			class="shrink-0 rounded-lg px-1.5 py-0.5 text-base-600 transition hover:bg-base-50 hover:text-base-900 disabled:cursor-not-allowed disabled:opacity-50 dark:text-base-300 dark:hover:bg-base-800 dark:hover:text-base-0"
			disabled={pending === $chatId}
			on:click={refresh}
		>
			Refresh
		</button>
	</div>
{/if}
