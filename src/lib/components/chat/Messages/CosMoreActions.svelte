<script lang="ts">
	import { getContext } from 'svelte';
	import { goto } from '$app/navigation';
	import Dropdown from '$lib/components/common/Dropdown.svelte';
	import DropdownMenu from '$lib/components/common/DropdownMenu.svelte';
	import DropdownSub from '$lib/components/common/DropdownSub.svelte';
	import Tooltip from '$lib/components/common/Tooltip.svelte';
	import EllipsisHorizontal from '$lib/components/icons/EllipsisHorizontal.svelte';
	import { branchRequest, later } from '$lib/cos';
	import { temporaryChat } from '$lib/stores';

	const i18n = getContext('i18n');

	export let chatId: string;
	export let messageId: string;
	export let className = '';

	let show = false;
	const item =
		'flex h-[1.6875rem] w-full items-center gap-2 rounded-xl px-2 text-[0.8125rem] cursor-pointer hover:bg-base-100 dark:hover:bg-base-900';
</script>

<Dropdown bind:show closeOnSelect>
	<Tooltip content={$i18n.t('More actions')} placement="bottom">
		<button
			type="button"
			aria-label={$i18n.t('More actions')}
			class="{className} inline-flex size-7 shrink-0 items-center justify-center p-1.5 rounded-lg hover:bg-base-1000/5 dark:hover:bg-base-0/5 dark:hover:text-base-400 hover:text-base-600 transition"
		>
			<EllipsisHorizontal className="size-4" strokeWidth="1.5" />
		</button>
	</Tooltip>

	<div slot="content">
		<DropdownMenu className="select-none min-w-[12.5rem]">
			<DropdownSub contentClass="select-none z-50">
				<button role="menuitem" slot="trigger" draggable="false" class={item}>
					<div class="flex items-center">{$i18n.t('Branch conversation')}</div>
				</button>
				{#if $temporaryChat}
					<button
						role="menuitem"
						draggable="false"
						class="{item} cursor-not-allowed opacity-40"
						disabled
						aria-label={`${$i18n.t('Branch in new chat')}: ${later}`}
					>
						<div class="flex items-center">{$i18n.t('Branch in new chat')}</div>
					</button>
				{:else}
					<button
						role="menuitem"
						draggable="false"
						class={item}
						on:click={() => {
							show = false;
							branchRequest.set({ conversation: chatId, message: messageId });
							void goto('/');
						}}
					>
						<div class="flex items-center">{$i18n.t('Branch in new chat')}</div>
					</button>
				{/if}
			</DropdownSub>
		</DropdownMenu>
	</div>
</Dropdown>
