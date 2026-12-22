import { GW_EXTENSION_REGISTRY_CONTEXT, GwLocalizeController } from '@gewrit/core';
import type { GwContextFactory } from '@gewrit/core';
import type { LitElement } from 'lit';
import { GW_DOCUMENT_CONTEXT, GwDocumentManager } from '@gewrit/documents';

/** Provides the document manager to the app, and follows the editor for as long as the app is there. */
const create: GwContextFactory = (ctx) => {
	// The host of a context factory is the app, a Lit element.
	const localize = new GwLocalizeController(ctx.host as LitElement, ctx.consume(GW_EXTENSION_REGISTRY_CONTEXT));
	const manager = new GwDocumentManager(ctx, (key) => localize.term(key));
	manager.start();
	return { context: GW_DOCUMENT_CONTEXT, value: manager, stop: () => manager.stop() };
};

export default create;
