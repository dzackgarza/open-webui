<script lang="ts">
	import { canManageChats } from '$lib/utils/settings-access';

	import { user } from '$lib/stores';
	import { later } from '$lib/cos';

	import { getContext } from 'svelte';
	import UserSettingRow from './UserSettingRow.svelte';
	import UserSettingSection from './UserSettingSection.svelte';

	const i18n = getContext('i18n');

	export let saveSettings: Function;

	const actionButtonClass =
		'text-xs text-base-500 transition-colors hover:text-base-900 dark:text-base-500 dark:hover:text-base-0';
</script>

<div id="tab-data-controls" class="flex flex-col h-full text-sm">
	<h2 class="text-sm font-medium text-base-900 dark:text-base-0 mb-4">
		{$i18n.t('settings.personal.dataControls.title')}
	</h2>

	<div class="flex-1 min-h-0 overflow-y-auto scrollbar-hover pr-1.5">
		<UserSettingSection
			title={$i18n.t('settings.personal.dataControls.sections.chats.title')}
			first
		>
			{#if canManageChats({ user: $user, config: null }, 'import')}
				<UserSettingRow
					let:labelId
					label={$i18n.t('settings.personal.dataControls.importChats.label')}
					description={$i18n.t('settings.personal.dataControls.importChats.description')}
				>
					<button id={`${labelId}-control`} class={actionButtonClass} disabled type="button">
						{later}
					</button>
				</UserSettingRow>
			{/if}

			{#if canManageChats({ user: $user, config: null }, 'export')}
				<UserSettingRow
					let:labelId
					label={$i18n.t('settings.personal.dataControls.exportChats.label')}
					description={$i18n.t('settings.personal.dataControls.exportChats.description')}
				>
					<button id={`${labelId}-control`} class={actionButtonClass} disabled type="button">
						{later}
					</button>
				</UserSettingRow>
			{/if}

			<UserSettingRow
				let:labelId
				label={$i18n.t('settings.personal.dataControls.sharedChats.label')}
				description={$i18n.t('settings.personal.dataControls.sharedChats.description')}
			>
				<button id={`${labelId}-control`} class={actionButtonClass} disabled type="button">
					{later}
				</button>
			</UserSettingRow>

			<UserSettingRow
				let:labelId
				label={$i18n.t('settings.personal.dataControls.archiveAllChats.label')}
				description={$i18n.t('settings.personal.dataControls.archiveAllChats.description')}
			>
				<button id={`${labelId}-control`} class={actionButtonClass} disabled type="button">
					{later}
				</button>
			</UserSettingRow>

			<UserSettingRow
				let:labelId
				label={$i18n.t('settings.personal.dataControls.deleteAllChats.label')}
				description={$i18n.t('settings.personal.dataControls.deleteAllChats.description')}
			>
				<button id={`${labelId}-control`} class={actionButtonClass} disabled type="button">
					{later}
				</button>
			</UserSettingRow>
		</UserSettingSection>

		<UserSettingSection title={$i18n.t('settings.personal.dataControls.sections.files.title')}>
			<UserSettingRow
				let:labelId
				label={$i18n.t('settings.personal.dataControls.manageFiles.label')}
				description={$i18n.t('settings.personal.dataControls.manageFiles.description')}
			>
				<button id={`${labelId}-control`} class={actionButtonClass} disabled type="button">
					{later}
				</button>
			</UserSettingRow>
		</UserSettingSection>
	</div>
</div>
