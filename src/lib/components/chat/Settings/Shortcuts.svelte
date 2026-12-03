<script lang="ts">
	import UserSettingRow from './UserSettingRow.svelte';
	import { getContext, onMount, tick } from 'svelte';
	import type { Writable } from 'svelte/store';
	import { updateUserSettings } from '$lib/apis/users';
	import {
		DEFAULT_KEYBINDINGS,
		eventToChord,
		formatChord,
		isConfigurableShortcut,
		keybindings,
		resetKeybindings,
		Shortcut,
		shortcuts
	} from '$lib/shortcuts';
	import type { KeybindingsMap, ShortcutDefinition } from '$lib/shortcuts';
	import { settings, user } from '$lib/stores';
	import { canManageChats, canUseTemporaryChats } from '$lib/utils/settings-access';
	import Switch from '$lib/components/common/Switch.svelte';
	import XMark from '$lib/components/icons/XMark.svelte';
	import ShortcutItem from '../ShortcutItem.svelte';
	import KeyPill from '$lib/components/common/KeyPill.svelte';

	type ShortcutEntry = {
		id: Shortcut;
		shortcut: ShortcutDefinition;
	};
	type CategorizedShortcuts = {
		[category: string]: ShortcutEntry[];
	};
	type I18nStore = Writable<{
		t: (key: string, options?: Record<string, unknown>) => string;
	}>;

	const i18n: I18nStore = getContext('i18n');

	export let saveSettings: (updated: Record<string, unknown>) => Promise<void>;

	let categorizedShortcuts: CategorizedShortcuts = {};
	let isMac = false;
	let recordingShortcut: Shortcut | null = null;
	let enableKeyboardShortcuts = true;

	onMount(() => {
		isMac = /Mac/i.test(navigator.userAgent);
		enableKeyboardShortcuts = $settings?.keyboardShortcuts ?? true;
	});

	$: {
		const allShortcuts = Object.entries(shortcuts).filter(([id, shortcut]) => {
			const key = id as Shortcut;
			if (!isConfigurableShortcut(key) || !$keybindings[key]) return false;
			if (
				id === Shortcut.NEW_TEMPORARY_CHAT &&
				!canUseTemporaryChats({ user: $user, config: null })
			) {
				return false;
			}
			if (id === Shortcut.DELETE_CHAT && !canManageChats({ user: $user, config: null }, 'delete')) {
				return false;
			}
			if (!shortcut.setting) {
				return true;
			}
			return ($settings as Record<string, unknown>)[shortcut.setting.id] === shortcut.setting.value;
		}) as [Shortcut, ShortcutDefinition][];

		categorizedShortcuts = allShortcuts.reduce<CategorizedShortcuts>((acc, [id, shortcut]) => {
			const category = shortcut.category;
			if (!acc[category]) {
				acc[category] = [];
			}
			acc[category].push({ id, shortcut });
			return acc;
		}, {});
	}

	const saveKeybindings = async (next: KeybindingsMap) => {
		keybindings.set(next);
		await updateUserSettings(localStorage.token, { keybindings: next });
	};

	const setBinding = async (id: Shortcut, chord: string) => {
		if (!isConfigurableShortcut(id)) return;
		await saveKeybindings({ ...$keybindings, [id]: chord });
	};

	const resetBindings = async () => {
		resetKeybindings();
		await updateUserSettings(localStorage.token, { keybindings: DEFAULT_KEYBINDINGS });
	};

	const getConflict = (id: Shortcut, chord: string): Shortcut | null => {
		if (!isConfigurableShortcut(id) || !chord || chord === 'Escape') return null;
		for (const [otherId, otherChord] of Object.entries($keybindings)) {
			if (otherId !== id && formatChord(otherChord) === formatChord(chord))
				return otherId as Shortcut;
		}
		return null;
	};

	const focusBinding = async (id: Shortcut) => {
		await tick();
		document.getElementById(`shortcut-binding-${id}`)?.focus();
	};

	const startRecording = (id: Shortcut) => {
		recordingShortcut = id;
		focusBinding(id);
	};

	const handleRecordingKeydown = async (event: KeyboardEvent) => {
		if (!recordingShortcut) return;
		event.preventDefault();
		event.stopPropagation();

		const id = recordingShortcut;
		if (event.key === 'Escape' || event.key === 'Tab') {
			recordingShortcut = null;
			focusBinding(id);
			return;
		}

		const chord = eventToChord(event);
		if (!chord) return;

		await setBinding(id, chord);
		recordingShortcut = null;
		focusBinding(id);
	};
</script>

<svelte:window on:keydown|capture={handleRecordingKeydown} />

<div id="tab-shortcuts" class="flex h-full flex-col overflow-y-auto text-sm">
	<div class="mb-4 flex items-center justify-between">
		<h2 class="text-sm font-medium text-base-900 dark:text-base-0">
			{$i18n.t('settings.personal.shortcuts.title')}
		</h2>

		<button
			class="text-xs text-base-500 transition-colors hover:text-base-900 dark:text-base-500 dark:hover:text-base-0"
			on:click={resetBindings}
		>
			{$i18n.t('settings.personal.shortcuts.resetDefaults.label')}
		</button>
	</div>

	<div class="mb-3">
		<UserSettingRow let:labelId>
			<span slot="label">
				{$i18n.t('settings.personal.shortcuts.enableKeyboardShortcuts.label')}
			</span>

			<div class="flex shrink-0 items-center justify-end gap-1.5">
				<Switch
					ariaLabelledbyId={labelId}
					tooltip={true}
					bind:state={enableKeyboardShortcuts}
					on:change={() => {
						saveSettings({ keyboardShortcuts: enableKeyboardShortcuts });
					}}
				/>
			</div>
		</UserSettingRow>
		<p class="mt-1.5 text-[0.6875rem] text-base-400 dark:text-base-600">
			{$i18n.t('settings.personal.shortcuts.enableKeyboardShortcuts.description')}
		</p>
	</div>

	<div class="flex-1 min-h-24 overflow-y-auto scrollbar-hover pr-1.5">
		<div class="flex items-center gap-2 px-1 pb-1">
			<span class="flex-1 text-[0.625rem] text-base-400 dark:text-base-600">
				{$i18n.t('settings.personal.shortcuts.command.label')}
			</span>
			<span class="w-[9.5rem] shrink-0 text-right text-[0.625rem] text-base-400 dark:text-base-600">
				{$i18n.t('Key')}
			</span>
		</div>

		{#each Object.entries(categorizedShortcuts) as [category, items], categoryIndex}
			<div class={categoryIndex > 0 ? 'mt-3' : ''}>
				<h3
					id="shortcut-category-{categoryIndex}"
					class="px-1 pb-0.5 pt-1 text-xs text-base-400 dark:text-base-600"
				>
					{$i18n.t(category)}
				</h3>
				<div
					role="list"
					aria-labelledby="shortcut-category-{categoryIndex}"
					class="divide-y divide-base-100/70 dark:divide-base-0/[0.03]"
				>
					{#each items as { id, shortcut }}
						{@const configurable = isConfigurableShortcut(id)}
						{@const chord = configurable ? $keybindings[id] : ''}
						{@const conflict = configurable ? getConflict(id, chord) : null}
						<div role="listitem" class="flex min-h-8 w-full items-center gap-3 px-1 py-1.5">
							<ShortcutItem {id} {shortcut} {isMac} compact />

							<div class="flex w-[9.5rem] shrink-0 items-center justify-end gap-1">
								{#if configurable}
									{#if recordingShortcut === id}
										<span
											id="shortcut-binding-{id}"
											tabindex="-1"
											class="inline-flex min-h-[1.125rem] items-center rounded-full bg-base-100 px-[0.4375rem] py-0.5 text-[0.625rem] font-medium leading-none text-base-500 dark:bg-base-0/6 dark:text-base-400"
										>
											{$i18n.t('Press keys...')}
										</span>
									{:else if chord}
										<button
											id="shortcut-binding-{id}"
											class="inline-flex rounded-full"
											title={$i18n.t('Click to rebind')}
											on:click={() => startRecording(id)}
										>
											<KeyPill text={formatChord(chord)} />
										</button>
										<button
											class="rounded-lg p-0.5 text-base-400 transition-colors hover:text-base-700 dark:text-base-600 dark:hover:text-base-300"
											type="button"
											aria-label={$i18n.t('Remove')}
											title={$i18n.t('Remove')}
											on:click={async () => {
												await setBinding(id, '');
												focusBinding(id);
											}}
										>
											<XMark className="size-3" strokeWidth="2" />
										</button>
									{:else}
										<button
											id="shortcut-binding-{id}"
											class="text-[0.625rem] text-base-500 transition hover:text-base-400 dark:text-base-600"
											on:click={() => startRecording(id)}
										>
											{$i18n.t('Unassigned')}
										</button>
									{/if}

									{#if conflict}
										<span
											class="text-[0.5625rem] text-amber-500"
											title={$i18n.t('Also bound to {{action}}', {
												action: shortcuts[conflict]?.name($i18n.t) ?? conflict
											})}>!</span
										>
									{/if}
								{:else}
									<ShortcutItem {id} {shortcut} {isMac} keysOnly />
								{/if}
							</div>
						</div>
					{/each}
				</div>
			</div>
		{/each}
	</div>
</div>
