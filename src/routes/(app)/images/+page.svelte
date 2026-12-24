<script lang="ts">
	import { getContext } from 'svelte';
	import AccountList from '$lib/components/common/AccountList.svelte';
	import AccountView from '$lib/components/layout/AccountView.svelte';
	import StoredFile from '$lib/components/common/StoredFile.svelte';

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');
</script>

<AccountView title={$i18n.t('My images')}>
	<AccountList list="images" empty={$i18n.t('No images')} let:items>
		<div class="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
			{#each items as image}
				<StoredFile
					file={{ id: image.id, name: image.title, mimeType: null, stored: image.stored }}
					href={`/c/${image.chat}`}
				/>
			{/each}
		</div>
	</AccountList>
</AccountView>
