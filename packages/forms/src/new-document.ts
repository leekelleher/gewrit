// What "New blog post" does. It loads when the command first runs, with the YAML library.
import { stay } from '@gewrit/core';
import type { GwCommandApi } from '@gewrit/core';
import { GW_DOCUMENT_CONTEXT } from '@gewrit/documents';
import { setField } from './front-matter.ts';
import type { GwContentTypeManifest } from './types.ts';

const two = (value: number): string => String(value).padStart(2, '0');

/** The local day, and the time when the field has one. */
function today(withTime: unknown): string {
	const now = new Date();
	const day = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
	return withTime ? `${day}T${two(now.getHours())}:${two(now.getMinutes())}` : day;
}

/** The text that a new document of a content type starts with: the fields that have a default. */
export const defaultsText = ({ properties }: GwContentTypeManifest['meta']): string =>
	properties.reduce((text, field) => {
		if (field.default === undefined) return text;
		const isToday = field.default === 'today' && field.propertyEditor === 'Gw.PropertyEditor.Date';
		return setField(text, field.key, isToday ? today(field.time) : field.default);
	}, '');

export const newDocumentOf = ({ meta }: GwContentTypeManifest): GwCommandApi => ({
	execute({ host, consume }) {
		const documents = consume(GW_DOCUMENT_CONTEXT);
		if (!documents.view.get()) return;
		try {
			documents.newDocument(meta.collection, defaultsText(meta));
		} catch (error) {
			stay(host, { message: (error as Error).message, color: 'danger' });
			return;
		}
		documents.view.get()?.focus();
	},
});
