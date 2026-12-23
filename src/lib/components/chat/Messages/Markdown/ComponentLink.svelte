<script lang="ts">
	import { getContext, type Snippet } from 'svelte';
	import type { Readable } from 'svelte/store';
	import type { i18n as Translator } from 'i18next';
	import { LinkPreview } from 'bits-ui';
	import { toast } from 'svelte-sonner';
	import { copyToClipboard, safeLinkUrl } from '$lib/utils';
	import Clipboard from '$lib/components/icons/Clipboard.svelte';
	import GlobeAlt from '$lib/components/icons/GlobeAlt.svelte';

	let { url, children }: { url: string; children: Snippet } = $props();

	const i18n = getContext<Readable<Translator>>('i18n');
	const shown = $derived(url.length > 40 ? `${url.slice(0, 40)}…` : url);

	const copy = async () => {
		if (await copyToClipboard(url)) toast.success($i18n.t('Copied to clipboard'));
	};
</script>

<LinkPreview.Root openDelay={200} closeDelay={100}>
	<LinkPreview.Trigger>
		{#snippet child({ props })}
			<a {...props} href={safeLinkUrl(url)} target="_blank" rel="noopener noreferrer"
				>{@render children()}</a
			>
		{/snippet}
	</LinkPreview.Trigger>
	<LinkPreview.Portal>
		<LinkPreview.Content
			class="z-[9999] flex max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-2xl bg-base-0 px-3 py-2 text-xs shadow-[0_16px_40px_-28px_rgba(0,0,0,0.55)] ring-1 ring-base-1000/5 dark:bg-base-850 dark:text-base-0 dark:ring-base-0/10"
			side="bottom"
			align="start"
			sideOffset={6}
			collisionPadding={12}
		>
			<GlobeAlt className="size-3.5 shrink-0" />
			<span class="min-w-0 truncate">{shown}</span>
			<button
				type="button"
				aria-label={$i18n.t('Copy URL')}
				class="shrink-0 rounded-lg p-1 transition hover:bg-base-50 dark:hover:bg-base-800"
				onclick={copy}
			>
				<Clipboard className="size-3.5" strokeWidth="1.5" />
			</button>
		</LinkPreview.Content>
	</LinkPreview.Portal>
</LinkPreview.Root>
