<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import Fuse from 'fuse.js';
	import { refreshFolderChatLists } from '$lib/stores/chatList';
	import { local, link, type Project, type Summary } from '$lib/cos';
	import Folder from '$lib/components/icons/Folder.svelte';
	import CosChatStats from '$lib/components/layout/Sidebar/CosChatStats.svelte';
	import CosProjectStats from '$lib/components/layout/Sidebar/CosProjectStats.svelte';
	import ChatBubble from '$lib/components/icons/ChatBubble.svelte';

	type Hit = { id: string; messageId: string; fragment: string; score: number };
	type Sort = 'title' | 'path' | 'createdAt' | 'updatedAt' | 'position' | 'score';
	let projects: Project[] = [];
	let chats: Summary[] = [];
	let project = 'all';
	let folded = new Set<string>();
	let archive = 'live';
	let pinned = false;
	let query = '';
	let scope = 'title';
	let sort: Sort = 'updatedAt';
	let ascending = false;
	let selected = new Set<string>();
	let anchor = '';
	let dragging = '';
	let error = '';
	let loading = true;
	let searching = false;
	let hits = new Map<string, Hit>();
	let missing = new Set<string>();
	let timer: ReturnType<typeof setTimeout>;
	let generation = 0;
	const columns = [
		['title', 'Title'], ['path', 'Project'], ['createdAt', 'Created'], ['updatedAt', 'Updated']
	] as const;

	function close() {
		const previous = $page.state?.returnTo;
		goto(typeof previous === 'string' && /^\/(?!\/)/.test(previous) ? previous : '/', { replaceState: true });
	}

	async function load() {
		const rows: Summary[] = [];
		for (const archived of [false, true]) {
			let offset: number | null = 0;
			do {
				const result = await local(`/api/list?archived=${archived}&offset=${offset}`);
				rows.push(...result.items);
				offset = result.nextOffset;
			} while (offset !== null);
		}
		projects = (await local('/api/projects')).items;
		chats = rows;
		if (!projects.some((p) => p.id === project) && project !== 'none') project = 'all';
	}

	onMount(() => {
		load().catch((e) => error = e.message).finally(() => loading = false);
		return () => { clearTimeout(timer); generation++; };
	});

	function tree(items: Project[], parent: string | null = null, parents: Project[] = []): (Project & { parents: Project[]; path: string })[] {
		return items.filter((p) => p.parent === parent).sort((a, b) => a.position - b.position)
			.flatMap((p) => [
				{ ...p, parents, path: [...parents, p].map((v) => v.name).join(' / ') },
				...tree(items, p.id, [...parents, p])
			]);
	}

	$: folders = tree(projects);
	$: paths = new Map(folders.map((p) => [p.id, p]));
	$: active = paths.get(project);
	$: eligible = chats.filter((c) =>
		(archive === 'both' || c.archived === (archive === 'archived')) &&
		(!pinned || c.pinned) &&
		(project === 'all' || (project === 'none' ? !c.projectId :
			c.projectId === project || paths.get(c.projectId ?? '')?.parents.some((p) => p.id === project)))
	).map((c) => ({ ...c, path: paths.get(c.projectId ?? '')?.path ?? '' }));
	$: titles = new Fuse(eligible, { keys: ['title'], threshold: 0.4, includeScore: true });
	$: term = query.trim();
	$: content = scope !== 'title' && !!term;
	$: search(term, scope);
	$: absent = eligible.filter((c) => missing.has(c.id)).length;
	$: matches = !term ? eligible.map((item) => ({ ...item, score: 0 })) :
		scope === 'title' ? titles.search(term).map(({ item, score }) => ({ ...item, score: 1 - (score ?? 0) })) :
		eligible.filter((item) => hits.has(item.id)).map((item) => ({ ...item, score: hits.get(item.id)!.score }));
	$: rows = [...matches].sort((a, b) => {
		const x = a[sort] ?? 0;
		const y = b[sort] ?? 0;
		return (ascending ? 1 : -1) * (typeof x === 'number' ? x - Number(y) : x.localeCompare(String(y)));
	});

	function search(text: string, field: string) {
		clearTimeout(timer);
		const request = ++generation;
		sort = text ? 'score' : 'updatedAt';
		ascending = false;
		searching = !!text && field !== 'title';
		if (!searching) return;
		timer = setTimeout(async () => {
			try {
				const result = await local(`/api/organize/search?scope=${field}&q=${encodeURIComponent(text)}`);
				if (request !== generation) return;
				hits = new Map(result.items.map((hit: Hit) => [hit.id, hit]));
				missing = new Set(result.missingIds);
				error = '';
			} catch (e) {
				if (request === generation && e instanceof Error) error = e.message;
			} finally {
				if (request === generation) searching = false;
			}
		}, 500);
	}

	async function change(action: Parameters<typeof local>[1]) {
		if ($link === 'lost') return;
		try {
			await local('/api/organize', action);
			await load();
			await refreshFolderChatLists(null);
			await refreshFolderChatLists();
			selected = new Set();
			error = '';
			window.dispatchEvent(new Event('cos-list'));
		} catch (e) {
			if (e instanceof Error) error = e.message;
		}
	}

	function nameProject(parent: string | null, current?: Project) {
		const name = prompt(current ? 'Rename project' : 'New project', current?.name ?? '')?.trim();
		if (name) change(current ? { kind: 'project.rename', id: current.id, name } : { kind: 'project.new', parent, name });
	}

	function select(e: MouseEvent, id: string) {
		const start = rows.findIndex((row) => row.id === anchor);
		const end = rows.findIndex((row) => row.id === id);
		if (e.shiftKey && start >= 0) {
			selected = new Set(rows.slice(Math.min(start, end), Math.max(start, end) + 1).map((c) => c.id));
			return;
		}
		anchor = id;
		if (!e.ctrlKey && !e.metaKey) selected = new Set([id]);
		else selected = new Set(selected.has(id) ? [...selected].filter((key) => key !== id) : [...selected, id]);
	}

	function drop(parent: string | null, position: number | null = null) {
		if (dragging) {
			const id = dragging;
			dragging = '';
			change({ kind: 'project.move', id, parent, position: position ?? projects.filter((p) => p.parent === parent).length });
		} else if (selected.size) {
			change({ kind: 'chat.place', chats: rows.filter((row) => selected.has(row.id)).map((row) => row.id), project: parent, position });
		}
	}

	function open(id: string) {
		const message = content && hits.get(id)?.messageId;
		goto(`/c/${id}` + (message ? '?message=' + encodeURIComponent(message) : ''));
	}
</script>

<svelte:window on:keydown={(e) => { if (e.key === 'Escape') close(); }} />
<main class="fixed inset-0 z-[100] flex flex-col bg-white text-sm text-base-800 dark:bg-base-950 dark:text-base-100">
	<header class="flex items-center justify-between border-b border-base-200 px-5 py-3 dark:border-base-800">
		<h1 class="text-lg font-semibold">Organize</h1>
		<button on:click={close}>Close</button>
	</header>
	{#if $link === 'lost'}<p role="alert" class="p-3">Local connection lost. Project changes are unavailable.</p>{/if}
	{#if error}<p role="alert" class="p-3">{error}</p>{/if}
	<div class="flex min-h-0 grow flex-col md:flex-row">
		<aside class="max-h-[28vh] overflow-auto bg-base-50 p-3 dark:bg-base-900 md:max-h-none md:w-64 md:shrink-0">
			{#each [['all', 'All chats'], ['none', 'No project']] as [id, label]}
				<button class="flex w-full" aria-pressed={project === id} on:click={() => project = id}
					on:dragover|preventDefault on:drop|preventDefault={() => drop(null)}>{label}</button>
			{/each}
			{#each folders.filter((p) => !p.parents.some((a) => folded.has(a.id))) as p (p.id)}
				<CosProjectStats name={p.name} stats={p.stats} disabled={!!dragging}>
					{#snippet child({ props, focus })}
						<div {...props} class="flex items-center" style:padding-left={p.parents.length * 14 + 'px'}>
							<button {...focus} aria-label={'Toggle ' + p.name} aria-expanded={!folded.has(p.id)}
								on:click={() => folded = new Set(folded.has(p.id) ? [...folded].filter((id) => id !== p.id) : [...folded, p.id])}>
								{folded.has(p.id) ? '›' : '⌄'}
							</button>
							<button {...focus} class="flex min-w-0 grow items-center gap-2" aria-pressed={project === p.id}
								draggable={$link === 'connected'} on:dragstart={() => dragging = p.id} on:dragend={() => dragging = ''}
								on:dragover|preventDefault on:drop|preventDefault={(e) => {
									const y = (e.clientY - e.currentTarget.getBoundingClientRect().top) / e.currentTarget.clientHeight;
									if (dragging && (y < 0.25 || y > 0.75)) drop(p.parent, p.position + Number(y > 0.75));
									else drop(p.id);
								}} on:click={() => project = p.id}>
								<Folder /><span class="truncate">{p.name}</span>
							</button>
						</div>
					{/snippet}
				</CosProjectStats>
			{/each}
			<fieldset disabled={$link === 'lost'} class="mt-3 flex flex-wrap border-t border-base-200 pt-2 dark:border-base-700">
				<button on:click={() => nameProject(null)}>New project</button>
				{#if active}
					<button on:click={() => nameProject(project)}>New sub-project</button>
					<button on:click={() => nameProject(null, active)}>Rename project</button>
					<button on:click={() => { if (confirm('Delete this project and keep its chats?')) change({ kind: 'project.delete', id: project }); }}>Delete project</button>
				{/if}
			</fieldset>
		</aside>
		<section class="flex min-h-0 min-w-0 grow flex-col p-4">
			<div class="flex flex-wrap items-center gap-2 pb-3">
				<input type="search" aria-label="Search chats" placeholder="Search chats" maxlength="200" bind:value={query} class="min-w-0 grow" />
				<select aria-label="Search scope" on:change={(e) => scope = e.currentTarget.value}>
					<option value="title">Titles</option><option value="user">My messages</option>
					<option value="assistant">Replies</option><option value="both">My messages and replies</option>
				</select>
				<select aria-label="Archived" on:change={(e) => archive = e.currentTarget.value}>
					<option value="live">Live chats</option><option value="archived">Archived chats</option><option value="both">Both</option>
				</select>
				<label><input type="checkbox" bind:checked={pinned} /> Pinned only</label>
				{#if active}<button aria-pressed={sort === 'position'} on:click={() => { sort = 'position'; ascending = true; }}>Manual order</button>{/if}
				{#if selected.size}
					<select aria-label="Move to project" disabled={$link === 'lost'} on:change={(e) => { drop(e.currentTarget.value || null); e.currentTarget.selectedIndex = 0; }}>
						<option disabled selected>Move to project</option><option value="">Remove from project</option>
						{#each folders as p}<option value={p.id}>{p.path}</option>{/each}
					</select>
				{/if}
			</div>
			{#if loading}<p>Loading chats…</p>
			{:else if searching}<p>Searching local messages. The first search builds the index.</p>
			{:else if content && absent}<p>{absent} chats have no local text.</p>{/if}
			<div class="min-h-0 overflow-auto">
				<table class="w-full text-left">
					<thead class="sticky top-0 bg-white dark:bg-base-950">
						<tr>{#each columns as [key, label]}
							<th><button on:click={() => { ascending = sort === key ? !ascending : true; sort = key; }}>{label}{sort === key ? ascending ? ' ↑' : ' ↓' : ''}</button></th>
						{/each}</tr>
					</thead>
					<tbody>
						{#each rows as row (row.id)}
							<CosChatStats title={row.title} stats={row}>
								{#snippet child({ props })}
									<tr {...props} aria-selected={selected.has(row.id)} draggable={$link === 'connected'}
										on:click={(e) => select(e, row.id)} on:dblclick={() => open(row.id)}
										on:dragstart={() => { dragging = ''; if (!selected.has(row.id)) selected = new Set([row.id]); }}
										on:dragover|preventDefault on:drop|preventDefault={() => {
											if (active && sort === 'position' && row.projectId === project && !dragging) drop(project, row.position);
										}}>
										<td><div class="flex items-center gap-2"><ChatBubble className="size-3.5 shrink-0" strokeWidth="2" />{row.title}</div>
											{#if content}<div class="mt-1 pl-6 text-xs text-base-500">{hits.get(row.id)?.fragment ?? ''}</div>{/if}
										</td>
										<td>{row.path}</td><td>{new Date(row.createdAt).toLocaleDateString()}</td><td>{new Date(row.updatedAt).toLocaleDateString()}</td>
									</tr>
								{/snippet}
							</CosChatStats>
						{/each}
					</tbody>
				</table>
				{#if !loading && !searching && !rows.length}<p class="p-3">{!chats.length ? 'No chats in the local copy.' : term ? 'No results.' : 'No chats match these filters.'}</p>{/if}
			</div>
		</section>
	</div>
</main>

<style>
	button, select, input[type=search] { padding: .45rem .6rem; border-radius: .5rem; }
	select, input[type=search] { background: inherit; border: 1px solid color-mix(in srgb, currentColor 20%, transparent); }
	button:hover, tbody tr:hover { background: color-mix(in srgb, currentColor 6%, transparent); }
	button[aria-pressed=true], tr[aria-selected=true] { background: color-mix(in srgb, currentColor 13%, transparent); }
	td { padding: .7rem .6rem; border-top: 1px solid color-mix(in srgb, currentColor 12%, transparent); }
	th, td:nth-child(n + 3) { white-space: nowrap; }
	tbody tr { cursor: pointer; user-select: none; }
	:disabled { opacity: .55; }
</style>
