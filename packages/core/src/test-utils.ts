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
