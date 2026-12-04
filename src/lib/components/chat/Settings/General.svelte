<script lang="ts">
	import { getContext } from 'svelte';
	import { settings, theme } from '$lib/stores';
	import { setTheme } from '$lib/utils/theme';
	import { keepView } from '$lib/cos';
	import UserSettingRow from './UserSettingRow.svelte';
	import UserSettingSection from './UserSettingSection.svelte';
	import SettingsSelect from '$lib/components/common/SettingsSelect.svelte';

	const i18n: any = getContext('i18n');

	export let saveSettings: Function;
	export let personalSettingsValue: Record<string, any> = {};

	let selectedTheme = 'system';
	$: selectedTheme = $theme;
	$: ctrlEnterToSend = $settings?.ctrlEnterToSend ?? false;

	const actionButtonClass =
		'text-xs text-base-500 transition-colors hover:text-base-900 dark:text-base-500 dark:hover:text-base-0';
</script>

<div class="flex flex-col h-full text-sm" id="tab-general">
	<h2 class="text-sm font-medium text-base-900 dark:text-base-0 mb-4">
		{$i18n.t('settings.personal.general.title')}
	</h2>

	<div class="flex-1 min-h-0 overflow-y-auto scrollbar-hover pr-1.5">
		<UserSettingSection first>
			<UserSettingRow
				label={$i18n.t('settings.personal.general.theme.label')}
				description={$i18n.t('settings.personal.general.theme.description')}
			>
				<SettingsSelect
					bind:value={selectedTheme}
					ariaLabel={$i18n.t('settings.personal.general.theme.label')}
					placeholder={$i18n.t('Select a theme')}
					on:change={() => {
						setTheme(selectedTheme);
						void keepView({ theme: selectedTheme as 'system' | 'light' | 'dark' });
					}}
				>
					<option value="system">{$i18n.t('System')}</option>
					<option value="dark">{$i18n.t('Dark')}</option>
					<option value="light">{$i18n.t('Light')}</option>
				</SettingsSelect>
			</UserSettingRow>

			<UserSettingRow
				let:labelId
				label={$i18n.t('settings.personal.interface.enterKeyBehavior.label')}
				description={$i18n.t('settings.personal.interface.enterKeyBehavior.description')}
			>
				<button
					id={`${labelId}-control`}
					class={actionButtonClass}
					type="button"
					on:click={() =>
						saveSettings({ ...personalSettingsValue, ctrlEnterToSend: !ctrlEnterToSend })}
				>
					<span id="ctrl-enter-to-send-state"
						>{ctrlEnterToSend ? $i18n.t('Ctrl+Enter to Send') : $i18n.t('Enter to Send')}</span
					>
				</button>
			</UserSettingRow>
		</UserSettingSection>
	</div>
</div>
