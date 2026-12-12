import { html, LitElement } from 'lit';
import { afterEach, describe, expect, it } from 'vitest';
import { mount, uniqueTag, unmountAll } from '../test-utils.ts';
import { ContextConsumer, ContextProvider, createGwContext } from './context.ts';

interface Api {
	name: string;
}

const API_CONTEXT = createGwContext<Api>('Gw.Context.Test');

describe('createGwContext', () => {
	afterEach(unmountAll);

	it('uses the alias as the key', () => {
		expect(API_CONTEXT).toBe('Gw.Context.Test');
	});

	it('gives a descendant the provided value', async () => {
		class Parent extends LitElement {
			provider = new ContextProvider(this, { context: API_CONTEXT, initialValue: { name: 'provided' } });
			override render() {
				return html`<slot></slot>`;
			}
		}
		class Child extends LitElement {
			consumer = new ContextConsumer(this, { context: API_CONTEXT });
		}
		const [parentTag, childTag] = [uniqueTag(), uniqueTag()];
		customElements.define(parentTag, Parent);
		customElements.define(childTag, Child);

		const parent = await mount(new Parent());
		const child = await mount(new Child(), parent);
		expect(child.consumer.value).toEqual({ name: 'provided' });
	});
});
