import { State } from '@gewrit/core';
import type { GwTextInputApi } from '@gewrit/core';
import { mountApp, unmountApps } from '@gewrit/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import './field.element.ts';
import './property-editors.element.ts';
import type { GwContentTypeProperty, GwPropertyEditorElement } from './types.ts';

const mounted: HTMLElement[] = [];

beforeEach(async () => void (await mountApp()));

afterEach(() => {
	for (const element of mounted.splice(0)) element.remove();
	unmountApps();
});

async function make(tag: string, settings: object = {}, value?: unknown) {
	const element = document.createElement(tag) as GwPropertyEditorElement & { updateComplete: Promise<unknown> };
	element.property = { key: 'a', label: 'Sample amount', propertyEditor: '', ...settings } as GwContentTypeProperty;
	element.value = value;
	const changes = vi.fn();
	element.addEventListener('change', changes);
	const row = document.createElement('gw-form-field');
	row.append(element);
	document.body.append(row);
	mounted.push(row);
	await element.updateComplete;
	const inner = <T extends Element = HTMLInputElement>(selector: string) =>
		element.shadowRoot!.querySelector<T>(selector)!;
	return { element, inner, changes, row };
}

const fire = (element: HTMLInputElement | HTMLTextAreaElement, value: string, type = 'input') => {
	element.value = value;
	element.dispatchEvent(new Event(type));
};

describe('property editors', () => {
	it('start with an empty field', () => {
		for (const tag of ['text', 'multiline', 'number', 'date', 'yes-no', 'choice', 'tags', 'rating']) {
			const element = document.createElement(`gw-property-${tag}`) as GwPropertyEditorElement;
			expect(element.property.label, tag).toBe('');
		}
	});

	it('empty the value of text that is emptied', async () => {
		const { element, inner, row } = await make('gw-property-multiline', { placeholder: 'Say' }, 'x');
		row.editor.get()!.focus();
		expect(element.shadowRoot!.activeElement).toBe(inner('textarea'));
		expect(inner<HTMLTextAreaElement>('textarea').placeholder).toBe('Say');
		fire(inner<HTMLTextAreaElement>('textarea'), '');
		expect(element.value).toBeUndefined();
	});

	it('keeps a number that is being typed', async () => {
		const { element, inner, changes } = await make('gw-property-number', { max: 10, step: 1 }, 2);
		expect(inner('input').value).toBe('2');
		expect(inner('input').max).toBe('10');
		inner('input').focus();
		await userEvent.fill(inner('input'), '');
		expect(element.value).toBeUndefined();
		changes.mockClear();
		await userEvent.keyboard('-');
		expect(changes).not.toHaveBeenCalled();
		element.value = 7;
		await element.updateComplete;
		expect(inner('input').value).toBe('7');
	});

	it('takes a date with a time', async () => {
		const { element, inner } = await make('gw-property-date', { time: true }, '2026-12-28T14:30');
		expect(inner('input').type).toBe('datetime-local');
		fire(inner('input'), '');
		expect(element.value).toBeUndefined();
	});

	it('offers no options where there are none, and empties a choice', async () => {
		const { element, inner } = await make('gw-property-choice');
		const select = inner<HTMLSelectElement>('select');
		expect(select.options).toHaveLength(1);
		element.value = 'x';
		await element.updateComplete;
		select.value = '';
		select.dispatchEvent(new Event('change'));
		expect(element.value).toBeUndefined();
	});

	it('adds no tag that is empty or there already', async () => {
		const { inner, changes } = await make('gw-property-tags', {}, ['a']);
		fire(inner('input'), ' ', 'change');
		fire(inner('input'), 'a', 'change');
		inner('input').focus();
		await userEvent.keyboard('x{Backspace}{ArrowLeft}');
		expect(changes).not.toHaveBeenCalled();
	});

	it('has as many stars as the field says', async () => {
		const { inner, element } = await make('gw-property-rating', { max: 3 }, 2);
		expect(element.shadowRoot!.querySelectorAll('input')).toHaveLength(3);
		inner('input').focus();
		await userEvent.keyboard('{Backspace}a');
		expect(element.value).toBeUndefined();
	});
});

describe('gw-form-field', () => {
	it('gives the app the editor that is published while the field has the focus', async () => {
		const app = { current: new State<GwTextInputApi | undefined>(undefined) };
		const field = document.createElement('gw-form-field');
		field.app = app;
		const input = document.createElement('input');
		field.append(input);
		document.body.append(field);
		mounted.push(field);
		await field.updateComplete;
		const late = { element: input } as unknown as GwTextInputApi;
		field.editor.set(late);
		expect(app.current.get()).toBeUndefined();
		field.editor.set(undefined);
		input.focus();
		field.editor.set(late);
		expect(app.current.get()).toBe(late);
		field.remove();
		expect(app.current.get()).toBeUndefined();
	});
});
