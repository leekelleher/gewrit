// The public core API. Extension packages import from '@gewrit/core' only.
export { State } from './state/state.ts';
export type { Observer, SubscribeOptions, Unsubscribe } from './state/state.ts';
export { select, shallowArrayEqual } from './state/observable.ts';
export type { Observable } from './state/observable.ts';
export { GwObserveController } from './observe/observe.controller.ts';
export { ContextConsumer, ContextProvider, createGwContext } from './context/context.ts';
export type { GwContext } from './context/context.ts';
export { consumeOnce } from './context/consume-once.ts';
export type { GwConditionConfig, GwElementManifest, GwManifest } from './extension-registry/manifest.ts';
export type {
	GwAnyManifest,
	GwCommandApi,
	GwCommandContext,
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
	GwKeybindingManifest,
	GwLocalizationManifest,
	GwLocalizationTerm,
	GwManifestTypes,
	GwMenuItemManifest,
	GwModalManifest,
	GwPaletteRow,
	GwPaletteSourceApi,
	GwPaletteSourceManifest,
	GwPanelManifest,
	GwSettingManifest,
	GwSettingValue,
	GwStorageProviderFactory,
	GwStorageProviderManifest,
	GwToolbarItemManifest,
} from './extension-registry/manifest-types.ts';
export { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from './extension-registry/registry.ts';
export { GwExtensionSlotElement } from './extension-slot/extension-slot.element.ts';
export { GW_MODAL_MANAGER_CONTEXT, GwModalManager } from './app/modal-manager.ts';
export type { GwModalEntry, GwModalLayout, GwModalOptions } from './app/modal-manager.ts';
export { GW_PANEL_MANAGER_CONTEXT, GwPanelManager } from './app/panel-manager.ts';
export type { GwPanelEntry } from './app/panel-manager.ts';
export { GW_NOTIFICATION_MANAGER_CONTEXT, GwNotificationManager } from './app/notification-manager.ts';
export type { GwNotificationEntry, GwNotificationOptions } from './app/notification-manager.ts';
export type { GwOverlayHandle } from './app/overlay.ts';
export { GW_COMMANDS_CONTEXT, GwCommandsManager } from './commands/commands.ts';
export { GwCommandController } from './commands/command.controller.ts';
export { observeActive, observeConditions } from './conditions/conditions.ts';
export {
	describeStep,
	GW_KEYBINDINGS_CONTEXT,
	GwKeybindingsController,
	matchesKey,
	shortcutOf,
} from './commands/keybindings.controller.ts';
export type { GwKeybindingsApi } from './commands/keybindings.controller.ts';
export { GwEntryPointsManager } from './entry-points/entry-points.ts';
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
export { GwIconElement } from './icons/icon.element.ts';
export { GwLocalizeController } from './localization/localize.controller.ts';
export { confirm, GW_CONFIRM_MODAL } from './modal/confirm.ts';
export type { GwConfirmData } from './modal/confirm.ts';
export { GwModalToken, openModal } from './modal/open-modal.ts';
export type { GwModalContext, GwModalDefaults } from './modal/open-modal.ts';
export { GwNotificationElement } from './notification/notification.element.ts';
export type { GwNotificationColor } from './notification/notification.element.ts';
export { PEEK_DURATION, peek, stay } from './notification/notify.ts';
export type { GwNotificationData } from './notification/notify.ts';
export { loadPackages } from './packages/load-packages.ts';
export type { GwPackage } from './packages/load-packages.ts';
export { closePanel, openPanel, togglePanel } from './panel/panel-api.ts';
export type { GwPanelContext } from './panel/panel-api.ts';
export { GwToolbarButtonElement } from './toolbar/toolbar-button.element.ts';
export { loadConfig } from './config/config.ts';
export type { GewritConfig } from './config/config.ts';
export { GwAppElement } from './app/app.element.ts';
export { GwModalHostElement } from './app/modal-host.element.ts';
export { GwNotificationHostElement } from './app/notification-host.element.ts';
export { GwPanelHostElement } from './app/panel-host.element.ts';
