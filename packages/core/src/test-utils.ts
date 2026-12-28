import { html, LitElement } from 'lit';
import { ContextProvider } from './context/context.ts';
import type { GwContext } from './context/context.ts';

const mounted = new Set<HTMLElement>();

/** Add an element to the page and wait for its first render. */
export async function mount<T extends HTMLElement>(element: T, parent: HTMLElement = document.body): Promise<T> {
	parent.append(element);
	mounted.add(element);
	await (element as unknown as Partial<LitElement>).updateComplete;
	return element;
}

/** Remove every element added with `mount()`. Call it in `afterEach`. */
export function unmountAll(): void {
	for (const element of mounted) element.remove();
	mounted.clear();
}

let counter = 0;

/** A unique custom element tag, so tests can define their own throwaway elements. */
export function uniqueTag(prefix = 'gw-test'): string {
	return `${prefix}-${++counter}`;
}

/** Wait for pending microtasks and a frame, e.g. after a lazy element loader. */
export function settle(): Promise<void> {
	return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
}

class GwTestProvider extends LitElement {
	override render() {
		return html`<slot></slot>`;
	}
}
customElements.define('gw-test-provider', GwTestProvider);

/** An element that provides context values to everything mounted inside it. */
export function provider(...values: [GwContext<string, unknown>, unknown][]): LitElement {
	const element = new GwTestProvider();
	for (const [context, initialValue] of values) new ContextProvider(element, { context, initialValue });
	return element;
}

/** The container of the workspace in a mounted app: it stays when the workspace changes, and it reaches the contexts. */
export function appHost(app: HTMLElement): HTMLElement {
	return app.shadowRoot!.querySelector<HTMLElement>('#host')!;
}

/** The shadow root of the layout of the workspace that a mounted app shows. It holds the header, main and footer. */
export function layoutOf(app: HTMLElement): ShadowRoot {
	const workspace = app.shadowRoot!.querySelector('gw-extension-slot')!.shadowRoot!.firstElementChild!;
	return workspace.shadowRoot!.querySelector('gw-workspace-layout')!.shadowRoot!;
}

/** All the text of an element, through shadow roots. */
export function deepText(node: Node): string {
	if (node instanceof Text) return node.data;
	if (node instanceof HTMLStyleElement) return '';
	const root = node instanceof Element && node.shadowRoot;
	return [...(root ? root.childNodes : []), ...node.childNodes].map(deepText).join('');
}
