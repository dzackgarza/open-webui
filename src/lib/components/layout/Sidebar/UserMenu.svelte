<script lang="ts">
	import HotkeyHint from '$lib/components/common/HotkeyHint.svelte';
	import { getContext, tick } from 'svelte';

	import { showSettings, mobile, showSidebar } from '$lib/stores';

	import Dropdown from '$lib/components/common/Dropdown.svelte';
	import DropdownMenu from '$lib/components/common/DropdownMenu.svelte';
	import HelpCircleIcon from './icons/HelpCircle.svelte';
	import SparklesIcon from './icons/Sparkles.svelte';
	import Settings from '$lib/components/icons/Settings.svelte';
	import UserIcon from './icons/User.svelte';
	import Unavailable from './Unavailable.svelte';

	const i18n = getContext('i18n');

	export let show = false;
	export let className = 'w-[15rem]';
	export let align = 'end';
</script>

<Dropdown bind:show {align}>
	<slot />

	<div slot="content">
		<DropdownMenu className="{className} font-sans text-xs">
			<Unavailable
				label={$i18n.t('Account')}
				reason={$i18n.t('The local service has no account name or plan')}
			>
				<img src="/user.png" alt="" class="size-4 rounded-full object-cover" />
			</Unavailable>
			<Unavailable label={$i18n.t('Upgrade plan')}
				><SparklesIcon className="size-3.5" /></Unavailable
			>
			<Unavailable label={$i18n.t('Personalization')}><UserIcon className="size-3.5" /></Unavailable
			>
			<Unavailable
				label={$i18n.t('Profile')}
				reason={$i18n.t('The local service does not read the profile')}
			>
				<UserIcon className="size-3.5" />
			</Unavailable>

			<button
				role="menuitem"
				class="flex h-[1.6875rem] items-center gap-2 rounded-xl px-2 text-[0.8125rem] w-full hover:bg-base-50/60 dark:hover:bg-base-800/60 transition cursor-pointer select-none"
				type="button"
				on:click={async () => {
					show = false;
					await showSettings.set(true);

					if ($mobile) {
						await tick();
						showSidebar.set(false);
					}
				}}
			>
				<div class="self-center">
					<Settings className="w-3.5 h-3.5" strokeWidth="1.5" />
				</div>
				<div class=" self-center truncate">{$i18n.t('Settings')}</div>
				<HotkeyHint name="openSettings" className="ms-auto" />
			</button>

			<Unavailable label={$i18n.t('Help')}><HelpCircleIcon className="size-3.5" /></Unavailable>
		</DropdownMenu>
	</div>
</Dropdown>
