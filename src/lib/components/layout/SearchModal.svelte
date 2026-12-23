<script lang="ts">
	import { getContext, onDestroy, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { settings } from '$lib/stores';
	import { chats } from '$lib/stores/chatList';
	import { banner, found, later, link } from '$lib/cos';
	import DropdownMenu from '$lib/components/common/DropdownMenu.svelte';
	import Spinner from '$lib/components/common/Spinner.svelte';
	import { searchWorkspace, type SearchResult, type SearchKind } from '$lib/apis/search';
	import Modal from '$lib/components/common/Modal.svelte';
	import Search from '$lib/components/icons/Search.svelte';
	import ChatBubble from '$lib/components/icons/ChatBubble.svelte';
	import Hashtag from '$lib/components/icons/Hashtag.svelte';
	import Document from '$lib/components/icons/Document.svelte';
	import FolderIcon from '$lib/components/icons/Folder.svelte';
	import ChevronDown from '$lib/components/icons/ChevronDown.svelte';
	import XMark from '$lib/components/icons/XMark.svelte';
	import CosChatStats from './Sidebar/CosChatStats.svelte';
	import CosProjectStats from './Sidebar/CosProjectStats.svelte';
	import HighlightedText from './Search/HighlightedText.svelte';

	const i18n: any = getContext('i18n');
	export let show = false;
	export let onClose = () => {};
	export let kind: 'all' | SearchKind = 'all';
	export let scope = '';
	let query = '';
	let kinds: SearchKind[] = ['chat', 'project'];
	let results: SearchResult[] = [];
	let note: string | null = null;
	let selectedIndex = 0;
	let loading = false;
	let error = '';
	let panel = false;
	let arrowed = false;
	let input: HTMLInputElement;
	let list: HTMLDivElement;
	let request: AbortController | undefined;
	let timer: ReturnType<typeof setTimeout>;
	let generation = 0;
	const icons = { chat: ChatBubble, message: Hashtag, note: Document, project: FolderIcon };
	const labels = { chat: 'Chats', message: 'Messages', note: 'Notes', project: 'Projects' };
	$: selected = results[selectedIndex];
	$: selectionClass = $settings?.highContrastMode
		? 'bg-base-200 dark:bg-base-800'
		: 'bg-base-50/70 dark:bg-base-800/60';
	const quietButton =
		'focus-ring flex h-[1.6875rem] shrink-0 items-center justify-center gap-1 rounded-lg px-1.5 text-[0.6875rem] font-normal text-base-500 hover:bg-base-50/60 hover:text-base-700 dark:text-base-400 dark:hover:bg-base-800/60 dark:hover:text-base-200';
	$: schedule(show, query, kind);

	function schedule(visible: boolean, q: string, type: string) {
		clearTimeout(timer);
		request?.abort();
		generation += 1;
		if (!visible) return;
		error = '';
		if (!q.trim()) {
			loading = false;
			note = null;
			selectedIndex = 0;
			results = ($chats ?? []).slice(0, 6).map((chat) => ({
				id: chat.id,
				kind: 'chat',
				title: String(chat.title),
				context: '',
				snippet: '',
				preview: '',
				url: `/c/${chat.id}`,
				updated_at: Number(chat.updated_at),
				shared: false,
				pinned: false,
				archived: false,
				stats: chat.stats
			}));
			return;
		}
		loading = true;
		timer = setTimeout(fetchResults, 500);
	}

	async function fetchResults() {
		const controller = new AbortController();
		request = controller;
		const version = ++generation;
		try {
			const response = await searchWorkspace(
				localStorage.token,
				{ q: query, kind, sharing: 'all', scope, page: 1 },
				controller.signal
			);
			if (version !== generation || !show) return;
			results = response.items;
			note = response.note;
			kinds = response.kinds;
			selectedIndex = 0;
		} catch {
			if (version === generation && !controller.signal.aborted)
				error = $i18n.t('Search is unavailable. Please try again.');
		} finally {
			if (version === generation) loading = false;
		}
	}

	function close() {
		show = false;
		panel = false;
		onClose();
	}

	async function open(result = selected) {
		if (!result) return;
		if (result.kind === 'project')
			window.dispatchEvent(new CustomEvent('cos-project', { detail: result.id }));
		else {
			const phrase = query.trim();
			const message = result.snippet && phrase ? await found(result.id, phrase) : null;
			await goto(message ? `${result.url}?message=${message}` : result.url);
		}
		close();
	}

	async function select(index: number) {
		selectedIndex = Math.max(0, Math.min(results.length - 1, index));
		await tick();
		list?.querySelector(`[data-index="${selectedIndex}"]`)?.scrollIntoView({ block: 'nearest' });
	}

	function keydown(event: KeyboardEvent) {
		if (!show || event.isComposing || event.key === 'Escape') return;
		if (panel || (event.target !== input && event.target !== list)) return;
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			arrowed = true;
			select(selectedIndex + (event.key === 'ArrowDown' ? 1 : -1));
		} else if (event.key === 'Enter' && selected) {
			event.preventDefault();
			open();
		}
	}

	onDestroy(() => {
		clearTimeout(timer);
		request?.abort();
		generation += 1;
	});
</script>

<svelte:window
	on:click={(event) => {
		if (panel && event.target instanceof Element && !event.target.closest('[data-search-panel]'))
			panel = false;
	}}
/>

<Modal
	bind:show
	size="lg"
	ariaLabel={$i18n.t('Search workspace')}
	onRequestClose={close}
	className="bg-base-0 dark:bg-base-850 rounded-2xl !border-base-100 dark:!border-base-800"
>
	<!-- svelte-ignore a11y-no-static-element-interactions -->
	<div
		class="relative flex max-h-[85dvh] flex-col font-normal text-[0.8125rem] text-base-700 dark:text-base-100"
		on:keydown={keydown}
	>
		<div class="flex h-11 shrink-0 items-center gap-2 px-3">
			<Search className="size-3.5 shrink-0 text-base-500 dark:text-base-400" strokeWidth="2" />
			<input
				bind:this={input}
				bind:value={query}
				class="h-8 min-w-0 flex-1 bg-transparent text-[0.8125rem] font-normal outline-hidden placeholder:text-base-400 dark:placeholder:text-base-500"
				placeholder={$i18n.t('Search…')}
				aria-label={$i18n.t('Search your workspace')}
				role="combobox"
				aria-autocomplete="list"
				aria-expanded={results.length > 0}
				aria-controls="workspace-search-results"
				aria-activedescendant={selected ? `search-result-${selectedIndex}` : undefined}
				autocomplete="off"
				spellcheck="false"
				maxlength="200"
				disabled={$link === 'lost'}
			/>
			{#if query}<button
					class="focus-ring flex h-[1.6875rem] shrink-0 items-center justify-center rounded-lg text-base-500 hover:text-base-700 dark:text-base-400 dark:hover:text-base-200 px-0"
					aria-label={$i18n.t('Clear search')}
					on:click={() => {
						query = '';
						input.focus();
					}}><XMark className="size-3" /></button
				>{/if}
			<button
				class={quietButton}
				aria-label={`${$i18n.t('Filter')}: ${$i18n.t(kind === 'all' ? 'Everything' : labels[kind])}`}
				data-search-panel
				aria-expanded={panel}
				on:click={() => (panel = !panel)}
				>{$i18n.t(kind === 'all' ? 'Everything' : labels[kind])}<ChevronDown
					className="size-2.5"
				/></button
			>
			<button
				class="focus-ring flex h-[1.6875rem] shrink-0 items-center justify-center rounded-lg text-base-500 hover:text-base-700 dark:text-base-400 dark:hover:text-base-200 px-0"
				aria-label={$i18n.t('Close global search')}
				on:click={close}><XMark className="size-3.5" /></button
			>
		</div>
		{#if panel}
			<div class="absolute top-10 right-8 z-10" data-search-panel>
				<DropdownMenu className="min-w-44 font-normal"
					><button
						on:click={() => {
							kind = 'all';
							panel = false;
							input.focus();
						}}>{$i18n.t('Everything')}</button
					>{#each kinds as type}<button
							on:click={() => {
								kind = type;
								panel = false;
								input.focus();
							}}
							><svelte:component this={icons[type]} className="size-3.5" />{$i18n.t(
								labels[type]
							)}</button
						>{/each}{#each ['Images', 'Documents'] as name}<button
							aria-disabled="true"
							title={later}
							class="cursor-not-allowed opacity-50"><span>{$i18n.t(name)}</span></button
						>{/each}</DropdownMenu
				>
			</div>
		{/if}
		<div
			class="flex h-[min(36rem,70dvh)] min-h-40 border-t border-base-100/60 dark:border-base-800/40"
			aria-busy={loading}
		>
			<div class="flex min-w-0 flex-1 flex-col overflow-y-auto p-1 scrollbar-hidden">
				<div
					class="flex h-6 shrink-0 items-center justify-between px-2 text-[0.6875rem] text-base-500 dark:text-base-400"
				>
					<span id="workspace-search-results-label"
						>{query.trim() ? $i18n.t('Results') : $i18n.t('Recent chats')}</span
					><span aria-live="polite"
						>{loading ? $i18n.t('Searching…') : results.length ? `${results.length}` : ''}</span
					>
				</div>
				{#if $link === 'lost' && $banner}
					<div class="px-2 pb-1 text-[0.6875rem] text-yellow-700 dark:text-yellow-200" role="alert">
						{$banner.name}: {$banner.text}
					</div>
				{/if}
				{#if note && query.trim()}
					<div class="px-2 pb-1 text-[0.6875rem] text-base-500 dark:text-base-400">{note}</div>
				{/if}
				<div
					bind:this={list}
					id="workspace-search-results"
					role="listbox"
					aria-labelledby="workspace-search-results-label"
					tabindex="-1"
					class="outline-hidden"
					on:pointermove={(event) => {
						if (event.movementX || event.movementY) arrowed = false;
					}}
				>
					{#each results as result, index (result.id)}
						{#snippet row({ props })}
							<!-- svelte-ignore a11y-click-events-have-key-events -->
							<div
								{...props}
								id="search-result-{index}"
								role="option"
								aria-selected={selectedIndex === index}
								tabindex="-1"
								data-index={index}
								class="flex min-h-8 cursor-pointer items-center gap-2 rounded-xl px-2 py-1 text-left font-normal transition-colors duration-75 {selectedIndex ===
								index
									? selectionClass
									: 'hover:bg-base-50/40 dark:hover:bg-base-800/40'}"
								on:mouseenter={() => (selectedIndex = index)}
								on:click={() => {
									selectedIndex = index;
									input?.focus();
								}}
								on:dblclick={() => open(result)}
							>
								<svelte:component
									this={icons[result.kind]}
									className="size-3.5 shrink-0 text-base-500 dark:text-base-400"
								/>
								<div class="min-w-0 flex-1">
									<div class="flex items-center gap-2 leading-5">
										<span class="min-w-0 flex-1 truncate"
											><HighlightedText text={result.title} {query} /></span
										>{#if result.archived}<span
												class="shrink-0 rounded-md bg-base-100 px-1 text-[0.625rem] text-base-600 dark:bg-base-800 dark:text-base-300"
												>{$i18n.t('Archived')}</span
											>{/if}{#if result.context}<span
												class="hidden max-w-[35%] truncate text-[0.6875rem] text-base-500 dark:text-base-400 sm:block"
												>{result.context}</span
											>{/if}
									</div>
									{#if query.trim() && result.snippet}<div
											class="truncate text-xs leading-4 text-base-500 dark:text-base-400"
										>
											<HighlightedText text={result.snippet} {query} />
										</div>{/if}
								</div>
							</div>
						{/snippet}
						{#if result.kind === 'project'}
							<CosProjectStats
								name={result.title}
								stats={result.projectStats}
								disabled={arrowed}
								child={row}
							/>
						{:else}
							<CosChatStats
								title={result.title}
								stats={result.stats}
								disabled={arrowed}
								child={row}
							/>
						{/if}
					{/each}
				</div>
				{#if loading && !results.length}<div
						class="flex flex-1 items-center justify-center text-base-400"
						aria-label={$i18n.t('Searching')}
					>
						<Spinner className="size-4" />
					</div>{/if}
				{#if error}<div
						class="m-auto px-5 py-6 text-center text-xs text-base-500 dark:text-base-400"
						role="alert"
					>
						<p>{error}</p>
						<button class="mt-2 underline underline-offset-2" on:click={fetchResults}
							>{$i18n.t('Try again')}</button
						>
					</div>
				{:else if !loading && !results.length}<div
						class="m-auto px-5 py-6 text-center text-xs text-base-500 dark:text-base-400"
					>
						<p>
							{query.trim()
								? $i18n.t('No chat or project matches this search.')
								: $i18n.t('The local copy has no recent chats.')}
						</p>
					</div>{/if}
			</div>
		</div>
		<div
			class="flex h-8 shrink-0 items-center justify-between gap-2 border-t border-base-100/60 px-2 dark:border-base-800/40"
		>
			<span class="min-w-0 truncate pl-1 text-[0.6875rem] text-base-500 dark:text-base-400"
				>{$i18n.t('Search your chats, projects, images, documents, and spaces')}</span
			>
			<div class="flex shrink-0 items-center gap-0.5">
				<button class={quietButton} disabled={!selected} on:click={() => open()}
					>{$i18n.t('Open')}<span class="text-base-400">↵</span></button
				>
			</div>
		</div>
	</div>
</Modal>
