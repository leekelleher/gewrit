import type { GwNotificationColor } from '../notification/notification.element.ts';
import { GwModalToken, openModal } from './open-modal.ts';

/** Every text is plain text, or a term key that starts with `#`. */
export interface GwConfirmData {
	message: string;
	headline?: string;
	/** The text of the confirm button. Default: the core term `gw_confirm`. */
	confirmLabel?: string;
	/** `danger` marks a destructive action. Default: `default`. */
	color?: GwNotificationColor;
}

/** The modal that `confirm()` opens. The core registers it. */
export const GW_CONFIRM_MODAL = new GwModalToken<GwConfirmData, boolean>('Gw.Modal.Confirm');

/**
 * Ask the user to confirm something. Resolves to `true` when they confirm, and to `false` when they cancel or dismiss
 * the question. The focus starts on Cancel. It rejects when `host` is outside the app.
 *
 *     if (await confirm(this, { message: 'Discard the changes?', confirmLabel: 'Discard', color: 'danger' })) { … }
 */
export async function confirm(host: HTMLElement, data: GwConfirmData): Promise<boolean> {
	return (await openModal(host, GW_CONFIRM_MODAL, data)) === true;
}
