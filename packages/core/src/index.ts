// The public core API. Extension packages import from '@gewrit/core' only.
export { State } from './state/state.ts';
export type { Observer, SubscribeOptions, Unsubscribe } from './state/state.ts';
export { select, shallowArrayEqual } from './state/observable.ts';
export type { Observable } from './state/observable.ts';
export { GwObserveController } from './observe/observe.controller.ts';
export { ContextConsumer, ContextProvider, createGwContext } from './context/context.ts';
export type { GwContext } from './context/context.ts';
export { consumeOnce } from './context/consume-once.ts';
export type {
	GwConditionConfig,
	GwConditional,
	GwElementManifest,
	GwGroupable,
	GwManifest,
	GwSlotItemManifest,
} from './extension-registry/manifest.ts';
export type {
	GwAnyManifest,
	GwCommandApi,
	GwHostArgs,
	GwCommandManifest,
	GwEditorEngineManifest,
	GwEntryPointApi,
	GwEntryPointArgs,
	GwEntryPointManifest,
	GwEntryPointRegistry,
	GwFooterItemManifest,
	GwGroupManifest,
	GwHeaderItemManifest,
	GwIconsManifest,
	GwConditionArgs,
	GwConditionFactory,
	GwConditionManifest,
	GwContextFactory,
	GwContextManifest,
	GwProvidedContext,
	GwKeybindingManifest,
	GwLocalizationManifest,
	GwLocalizationTerm,
	GwManifestTypes,
	GwModalManifest,
	GwPanelManifest,
	GwPaletteRow,
	GwPaletteSourceApi,
	GwPaletteSourceManifest,
	GwSettingManifest,
	GwSettingValue,
	GwToolbarItemManifest,
	GwWorkspaceManifest,
} from './extension-registry/manifest-types.ts';
export { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from './extension-registry/registry.ts';
export { groupManifests } from './extension-registry/group-manifests.ts';
export type { GwGroupSection } from './extension-registry/group-manifests.ts';
export { GW_COMMANDS_CONTEXT } from './commands/commands.ts';
export { GwCommandController } from './commands/command.controller.ts';
export { textInputCommand } from './commands/text-input-command.ts';
export { applyEdit } from './text-input/apply-edit.ts';
export type { GwTextEdit } from './text-input/apply-edit.ts';
export { rankByRecent, recentList } from './recent/recent-list.ts';
export type { GwRecentList } from './recent/recent-list.ts';
export { describeKey, GW_KEYBINDINGS_CONTEXT } from './commands/keybindings.controller.ts';
export type { GwKeybindingsApi } from './commands/keybindings.controller.ts';
export { GW_SETTINGS_CONTEXT, GwSettingsManager } from './settings/settings.ts';
export { GW_TEXT_INPUT_CONTEXT } from './text-input/text-input-context.ts';
export type { GwTextInputApi, GwTextInputContext, GwTextInputSelection } from './text-input/text-input-context.ts';
export { lucide } from './icons/lucide.ts';
export { randomInt } from './random/random.ts';
export { GwLocalizeController } from './localization/localize.controller.ts';
export { confirm, GW_CONFIRM_MODAL } from './modal/confirm.ts';
export type { GwConfirmData } from './modal/confirm.ts';
export { GwModalToken, isModalOpen, openModal } from './modal/open-modal.ts';
export type { GwModalHandle } from './modal/open-modal.ts';
export { togglePanel } from './panel/toggle-panel.ts';
export type { GwPanelHandle } from './panel/toggle-panel.ts';
export { openPalette } from './palette/open-palette.ts';
export { GwNotificationElement } from './notification/notification.element.ts';
export type { GwNotificationColor } from './notification/notification.element.ts';
export { peek, stay } from './notification/notify.ts';
export type { GwNotificationData } from './notification/notify.ts';
// Internal: the page boots it, and the tests of the packages mount it. Extensions do not use it.
export { GwAppElement } from './app/app.element.ts';
