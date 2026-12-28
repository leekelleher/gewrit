import { html, LitElement } from 'lit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GwLocalizationManifest } from '../extension-registry/manifest-types.ts';
import { GW_EXTENSION_REGISTRY_CONTEXT, GwExtensionRegistry } from '../extension-registry/registry.ts';
import { mount, provider, settle, uniqueTag, unmountAll } from '../test-utils.ts';
import coreEnglish from './core.en.ts';
import { cultureChain } from './dictionary.ts';
import { GwLocalizeController } from './localize.controller.ts';

class TestElement extends LitElement {
	readonly localize: GwLocalizeController;
	constructor(registry?: GwExtensionRegistry) {
		super();
		this.localize = new GwLocalizeController(this, registry);
	}
	override render() {
		return html`${this.localize.term('greeting', 'Lee')}|${this.localize.string('#plain')}|${this.localize.string('Literal')}`;
	}
}
const tag = uniqueTag();
customElements.define(tag, TestElement);

const localization = (
	alias: string,
	culture: string,
	terms: Record<string, string | ((...args: never[]) => string)>,
	weight?: number,
): GwLocalizationManifest => ({
	type: 'localization',
	alias,
	name: alias,
	weight,
	meta: { culture },
	localizations: async () => ({ default: terms as never }),
});

let registry: GwExtensionRegistry;
const lang = document.documentElement.lang;

beforeEach(() => {
	registry = new GwExtensionRegistry();
	document.documentElement.lang = 'da-DK';
});

afterEach(() => {
	document.documentElement.lang = lang;
	unmountAll();
});

async function mountElement(): Promise<TestElement> {
	const root = await mount(provider([GW_EXTENSION_REGISTRY_CONTEXT, registry]));
	const element = await mount(new TestElement(), root);
	await settle();
	await element.updateComplete;
	return element;
}

describe('cultureChain', () => {
	it('lists the culture, its language and English, most specific first', () => {
		expect(cultureChain('da-DK')).toEqual(['da-dk', 'da', 'en']);
		expect(cultureChain('en')).toEqual(['en']);
	});
});

describe('GwLocalizeController', () => {
	it('gives back the key while nothing is loaded, and for an unknown term', async () => {
		const element = await mountElement();
		expect(element.localize.term('missing')).toBe('missing');
		expect(element.localize.term('constructor')).toBe('constructor');
		expect(element.renderRoot.textContent).toBe('greeting|plain|Literal');
	});

	it('translates terms, calls function terms with arguments, and reads #keys', async () => {
		registry.register(localization('En', 'en', { greeting: (name: string) => `Hello ${name}`, plain: 'Plain' }));
		const element = await mountElement();
		expect(element.renderRoot.textContent).toBe('Hello Lee|Plain|Literal');
	});

	it('prefers the exact culture, then the language, then English', async () => {
		registry.register(localization('En', 'en', { greeting: 'Hello', plain: 'Plain', other: 'Other (en)' }));
		registry.register(localization('Da', 'da', { greeting: 'Hej', plain: 'Almindelig' }));
		registry.register(localization('DaDk', 'da-DK', { greeting: 'Goddag' }));
		const element = await mountElement();
		expect(element.localize.term('greeting')).toBe('Goddag');
		expect(element.localize.term('plain')).toBe('Almindelig');
		expect(element.localize.term('other')).toBe('Other (en)');
	});

	it('lets a higher weight override a lower one in the same culture', async () => {
		registry.register(localization('Core', 'en', { greeting: 'Core', plain: 'Core plain' }, -100));
		registry.register(localization('Package', 'en', { greeting: 'Package' }));
		const element = await mountElement();
		expect(element.localize.term('greeting')).toBe('Package');
		expect(element.localize.term('plain')).toBe('Core plain');
	});

	it('uses English when the page has no language', async () => {
		document.documentElement.lang = '';
		registry.register(localization('En', 'en', { greeting: 'Hello' }));
		const element = await mountElement();
		expect(element.localize.term('greeting')).toBe('Hello');
	});

	it('picks up a localization registered later, and re-renders', async () => {
		const element = await mountElement();
		registry.register(localization('En', 'en', { greeting: 'Hello', plain: 'Plain' }));
		await settle();
		await element.updateComplete;
		expect(element.renderRoot.textContent).toBe('Hello|Plain|Literal');
	});

	it('keeps only the latest dictionary when reloads overlap', async () => {
		const element = await mountElement();
		let release!: () => void;
		const slow: GwLocalizationManifest = {
			...localization('Slow', 'en', { greeting: 'Slow' }),
			localizations: () => new Promise((resolve) => (release = () => resolve({ default: { greeting: 'Slow' } }))),
		};
		registry.register(slow);
		registry.register(localization('Fast', 'en', { greeting: 'Fast' }, 5));
		await settle();
		release();
		await settle();
		expect(element.localize.term('greeting')).toBe('Fast');
	});

	it('logs a dictionary that fails to load, and carries on', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		registry.register({
			...localization('Broken', 'en', {}),
			localizations: () => Promise.reject(new Error('offline')),
		});
		registry.register(localization('En', 'en', { greeting: 'Hello' }, -1));
		const element = await mountElement();
		expect(element.localize.term('greeting')).toBe('Hello');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('"Broken"'), expect.any(Error));
		error.mockRestore();
	});

	it('stops following the registry when the host disconnects, and follows a new provider', async () => {
		const element = await mountElement();
		element.remove();
		registry.register(localization('En', 'en', { greeting: 'Late' }));
		await settle();
		expect(element.localize.term('greeting')).toBe('greeting');
	});

	it('follows the registry it is given, and stops when the host disconnects', async () => {
		registry.register(localization('En', 'en', { greeting: 'Hello, {0}' }));
		const element = new TestElement(registry);
		await mount(element);
		await settle();
		expect(element.localize.term('greeting')).not.toBe('greeting');
		element.remove();
		registry.register(localization('En.Late', 'en', { late: 'Late' }, 5));
		await settle();
		expect(element.localize.term('late')).toBe('late');
	});

	it('ships English terms for the core', () => {
		expect(coreEnglish.gw_close).toBe('Close');
	});
});
