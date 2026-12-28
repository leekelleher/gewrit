import { html, LitElement } from 'lit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { State } from '../state/state.ts';
import { mount, uniqueTag, unmountAll } from '../test-utils.ts';
import { GwObserveController } from './observe.controller.ts';

function defineHost(source?: State<string>, callback?: (value: string) => void) {
	class Host extends LitElement {
		controller = new GwObserveController(this, source, callback);
		renders = 0;
		override render() {
			this.renders++;
			return html`${this.controller.value ?? 'none'}`;
		}
	}
	customElements.define(uniqueTag(), Host);
	return new Host();
}

describe('GwObserveController', () => {
	afterEach(unmountAll);

	it('exposes the current value, and renders it', async () => {
		const host = await mount(defineHost(new State('a')));
		expect(host.controller.value).toBe('a');
		expect(host.shadowRoot?.textContent).toBe('a');
	});

	it('re-renders when the source changes', async () => {
		const state = new State('a');
		const host = await mount(defineHost(state));
		state.set('b');
		await host.updateComplete;
		expect(host.shadowRoot?.textContent).toBe('b');
	});

	it('calls the callback with the first and every later value', async () => {
		const state = new State('a');
		const callback = vi.fn();
		await mount(defineHost(state, callback));
		state.set('b');
		expect(callback.mock.calls).toEqual([['a'], ['b']]);
	});

	it('stops following the source when the host disconnects, and resumes on reconnect', async () => {
		const state = new State('a');
		const callback = vi.fn();
		const host = await mount(defineHost(state, callback));
		host.remove();
		state.set('b');
		expect(callback).toHaveBeenCalledTimes(1);
		document.body.append(host);
		expect(callback).toHaveBeenLastCalledWith('b');
	});

	it('has no value while there is no source', async () => {
		const host = await mount(defineHost());
		expect(host.controller.value).toBeUndefined();
		expect(host.shadowRoot?.textContent).toBe('none');
	});

	it('follows a source set later with observe()', async () => {
		const host = await mount(defineHost());
		const state = new State('x');
		host.controller.observe(state);
		await host.updateComplete;
		expect(host.shadowRoot?.textContent).toBe('x');
		state.set('y');
		await host.updateComplete;
		expect(host.shadowRoot?.textContent).toBe('y');
	});

	it('drops the old source on observe()', async () => {
		const first = new State('a');
		const callback = vi.fn();
		const host = await mount(defineHost(first, callback));
		host.controller.observe(new State('b'));
		first.set('c');
		expect(callback.mock.calls).toEqual([['a'], ['b']]);
	});

	it('does not subscribe on observe() while the host is disconnected', () => {
		const state = new State('a');
		const callback = vi.fn();
		const host = defineHost(undefined, callback);
		host.controller.observe(state);
		state.set('b');
		expect(callback).not.toHaveBeenCalled();
	});

	it('can stop following with observe(undefined)', async () => {
		const state = new State('a');
		const callback = vi.fn();
		const host = await mount(defineHost(state, callback));
		host.controller.observe(undefined);
		state.set('b');
		expect(callback).toHaveBeenCalledTimes(1);
		expect(host.controller.value).toBeUndefined();
	});
});
