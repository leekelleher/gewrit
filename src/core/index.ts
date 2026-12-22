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
	GwManifest,
	GwSlotItemManifest,
} from './extension-registry/manifest.ts';
export type {
	GwAnyManifest,
	GwCommandApi,
	GwHostContext,
	GwCommandManifest,
	GwEditorManifest,
	GwEntryPointApi,
	GwEntryPointContext,
	GwEntryPointManifest,
	GwEntryPointRegistry,
	GwFooterItemManifest,
	GwHeaderItemManifest,
	GwIconsManifest,
	GwConditionContext,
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
	GwPaletteRow,
	GwPaletteSourceApi,
	GwPaletteSourceManifest,
	GwSettingManifest,
	GwSettingValue,
	GwStorageProviderFactory,
	GwStorageProviderManifest,
	GwToolbarItemManifest,
} from './extension-registry/manifest-types.ts';
export { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from './extension-registry/registry.ts';
export { GW_COMMANDS_CONTEXT } from './commands/commands.ts';
export { GwCommandController } from './commands/command.controller.ts';
export { editorCommand } from './commands/editor-command.ts';
export { applyEdit } from './editor/apply-edit.ts';
export type { GwTextEdit } from './editor/apply-edit.ts';
export { rankByRecent, recentList } from './recent/recent-list.ts';
export type { GwRecentList } from './recent/recent-list.ts';
export { GW_KEYBINDINGS_CONTEXT } from './commands/keybindings.controller.ts';
export type { GwKeybindingsApi } from './commands/keybindings.controller.ts';
export { GW_SETTINGS_CONTEXT, GwSettingsManager } from './settings/settings.ts';
export { GW_DOCUMENT_CONTEXT, GwDocumentManager } from './document/document-manager.ts';
export type { GwDocumentState } from './document/document-manager.ts';
export { GW_ANY_VERSION, GwStorageError, isDocumentId } from './storage/storage.ts';
export type {
	GwCollection,
	GwDocumentSummary,
	GwStorageErrorKind,
	GwStorageProviderApi,
	GwStoredDocument,
} from './storage/storage.ts';
export { GW_EDITOR_CONTEXT } from './editor/editor-context.ts';
export type { GwEditorApi, GwEditorContext, GwEditorSelection } from './editor/editor-context.ts';
export { lucide } from './icons/lucide.ts';
export { GwLocalizeController } from './localization/localize.controller.ts';
export { confirm, GW_CONFIRM_MODAL } from './modal/confirm.ts';
export type { GwConfirmData } from './modal/confirm.ts';
export { GwModalToken, isModalOpen, openModal } from './modal/open-modal.ts';
export type { GwModalContext } from './modal/open-modal.ts';
export { openPalette } from './palette/open-palette.ts';
export { GwNotificationElement } from './notification/notification.element.ts';
export type { GwNotificationColor } from './notification/notification.element.ts';
export { peek, stay } from './notification/notify.ts';
export type { GwNotificationData } from './notification/notify.ts';
// Internal: the page boots it, and the tests of the packages mount it. Extensions do not use it.
export { GwAppElement } from './app/app.element.ts';
