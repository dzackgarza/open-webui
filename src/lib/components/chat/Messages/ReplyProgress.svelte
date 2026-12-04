<script lang="ts">
	import { onDestroy } from 'svelte';
	import Spinner from '$lib/components/common/Spinner.svelte';

	export let content: string;
	export let since: number;

	let now = Date.now();
	const clock = setInterval(() => (now = Date.now()), 1000);
	onDestroy(() => clearInterval(clock));

	$: words = content.split(/\s+/).filter(Boolean).length;
	$: seconds = Math.max(0, Math.floor((now - since) / 1000));
	$: elapsed = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
</script>

<div
	role="status"
	aria-label="Reply in progress"
	class="flex items-center gap-2 py-1 text-sm text-base-500 dark:text-base-400"
>
	<Spinner className="size-4" />
	<span class="cos-progress-words tabular-nums">{words} {words === 1 ? 'word' : 'words'}</span>
	<span aria-hidden="true">·</span>
	<span class="cos-progress-time tabular-nums">{elapsed}</span>
</div>
