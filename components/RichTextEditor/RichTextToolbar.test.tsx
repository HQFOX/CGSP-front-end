import React from 'react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Editor } from '@tiptap/react';

import { RichTextToolbar } from './RichTextToolbar';
import { createRichTextExtensions } from './extensions';

// @phosphor-icons/react is ESM-only and fails to load in jsdom.
vi.mock('@phosphor-icons/react', () => {
	const Icon = () => React.createElement('svg');
	return {
		ArrowClockwiseIcon: Icon,
		ArrowCounterClockwiseIcon: Icon,
		LinkSimpleBreakIcon: Icon,
		LinkSimpleIcon: Icon,
		TextBIcon: Icon,
		TextItalicIcon: Icon
	};
});

let editor: Editor | undefined;

const setup = (content = '<p>Olá mundo</p>', props: { disabled?: boolean } = {}) => {
	editor = new Editor({
		element: document.createElement('div'),
		extensions: createRichTextExtensions(),
		content
	});
	const user = userEvent.setup();
	render(<RichTextToolbar editor={editor} {...props} />);
	return { editor, user };
};

/** Positions are ProseMirror offsets: 1 is the first character of the first paragraph. */
const select = (e: Editor, from: number, to: number = from) =>
	act(() => {
		e.commands.setTextSelection({ from, to });
	});

afterEach(() => {
	editor?.destroy();
	editor = undefined;
});

describe('RichTextToolbar', () => {
	it('renders an accessible toolbar with all formatting controls', () => {
		setup();

		expect(screen.getByRole('toolbar', { name: 'Formatação de texto' })).toBeTruthy();
		for (const name of [
			'Negrito',
			'Itálico',
			'Inserir ligação',
			'Remover ligação',
			'Desfazer',
			'Refazer'
		]) {
			expect(screen.getByRole('button', { name })).toBeTruthy();
		}
	});

	it('does not offer image, attachment or heading controls', () => {
		setup();

		expect(screen.getAllByRole('button')).toHaveLength(6);
		expect(screen.queryByRole('button', { name: /imagem|anexo|título/i })).toBeNull();
	});

	it('toggles bold on the selection and reflects the active state', async () => {
		const { editor: e, user } = setup();
		select(e, 1, 4);

		const bold = screen.getByRole('button', { name: 'Negrito' });
		expect(bold?.getAttribute('aria-pressed')).toBe('false');

		await user.click(bold);

		expect(e.getHTML()).toBe('<p><strong>Olá</strong> mundo</p>');
		expect(bold?.getAttribute('aria-pressed')).toBe('true');

		await user.click(bold);
		expect(e.getHTML()).toBe('<p>Olá mundo</p>');
	});

	it('toggles italic on the selection', async () => {
		const { editor: e, user } = setup();
		select(e, 5, 10);

		await user.click(screen.getByRole('button', { name: 'Itálico' }));

		expect(e.getHTML()).toBe('<p>Olá <em>mundo</em></p>');
		expect(screen.getByRole('button', { name: 'Itálico' })?.getAttribute('aria-pressed')).toBe(
			'true'
		);
	});

	it('enables undo after a change and reverts it', async () => {
		const { editor: e, user } = setup();
		const undo = screen.getByRole('button', { name: 'Desfazer' });
		const redo = screen.getByRole('button', { name: 'Refazer' });
		expect((undo as HTMLButtonElement).disabled).toBe(true);
		expect((redo as HTMLButtonElement).disabled).toBe(true);

		select(e, 1, 4);
		await user.click(screen.getByRole('button', { name: 'Negrito' }));
		expect((undo as HTMLButtonElement).disabled).toBe(false);

		await user.click(undo);
		expect(e.getHTML()).toBe('<p>Olá mundo</p>');
		expect((redo as HTMLButtonElement).disabled).toBe(false);

		await user.click(redo);
		expect(e.getHTML()).toBe('<p><strong>Olá</strong> mundo</p>');
	});

	describe('links', () => {
		it('adds a link to the selected text, normalising the URL', async () => {
			const { editor: e, user } = setup();
			select(e, 5, 10);

			await user.click(screen.getByRole('button', { name: 'Inserir ligação' }));
			const dialog = await screen.findByRole('dialog', { name: 'Ligação' });
			expect(dialog).toBeTruthy();

			await user.type(screen.getByLabelText('Endereço (URL)'), 'cgsp.pt');
			await user.click(screen.getByRole('button', { name: 'Aplicar' }));

			expect(e.getHTML()).toBe(
				'<p>Olá <a target="_blank" rel="noopener noreferrer nofollow" href="https://cgsp.pt">mundo</a></p>'
			);
		});

		it('inserts the URL as text when nothing is selected', async () => {
			const { editor: e, user } = setup('<p>Contacto: .</p>');
			select(e, 11); // between "Contacto: " and "."

			await user.click(screen.getByRole('button', { name: 'Inserir ligação' }));
			await user.type(await screen.findByLabelText('Endereço (URL)'), 'geral@cgsp.pt{Enter}');

			expect(e.getHTML()).toBe(
				'<p>Contacto: <a target="_blank" rel="noopener noreferrer nofollow" href="mailto:geral@cgsp.pt">geral@cgsp.pt</a>.</p>'
			);
		});

		it('rejects unsafe URLs and keeps the dialog open', async () => {
			const { editor: e, user } = setup();
			select(e, 1, 4);

			await user.click(screen.getByRole('button', { name: 'Inserir ligação' }));
			await user.type(await screen.findByLabelText('Endereço (URL)'), 'javascript:alert(1)');
			await user.click(screen.getByRole('button', { name: 'Aplicar' }));

			expect(screen.getByText(/Endereço inválido/)).toBeTruthy();
			expect(screen.getByRole('dialog', { name: 'Ligação' })).toBeTruthy();
			expect(e.getHTML()).toBe('<p>Olá mundo</p>');
		});

		it('pre-fills and edits an existing link', async () => {
			const { editor: e, user } = setup('<p><a href="https://old.pt">Olá</a> mundo</p>');
			select(e, 2);

			const linkButton = screen.getByRole('button', { name: 'Editar ligação' });
			expect(linkButton?.getAttribute('aria-pressed')).toBe('true');
			await user.click(linkButton);

			const input = await screen.findByLabelText('Endereço (URL)');
			expect((input as HTMLInputElement).value).toBe('https://old.pt');

			await user.clear(input);
			await user.type(input, 'https://new.pt{Enter}');

			expect(e.getHTML()).toContain('href="https://new.pt">Olá</a>');
		});

		it('removes a link from the toolbar', async () => {
			const { editor: e, user } = setup('<p><a href="https://cgsp.pt">Olá</a> mundo</p>');

			const remove = screen.getByRole('button', { name: 'Remover ligação' });
			select(e, 7);
			expect((remove as HTMLButtonElement).disabled).toBe(true);

			select(e, 2);
			expect((remove as HTMLButtonElement).disabled).toBe(false);
			await user.click(remove);

			expect(e.getHTML()).toBe('<p>Olá mundo</p>');
		});

		it('does not submit a surrounding form when applying a link', async () => {
			const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
			editor = new Editor({
				element: document.createElement('div'),
				extensions: createRichTextExtensions(),
				content: '<p>Olá mundo</p>'
			});
			const user = userEvent.setup();
			render(
				<form onSubmit={onSubmit}>
					<RichTextToolbar editor={editor} />
				</form>
			);
			select(editor, 1, 4);

			await user.click(screen.getByRole('button', { name: 'Inserir ligação' }));
			await user.type(await screen.findByLabelText('Endereço (URL)'), 'cgsp.pt{Enter}');

			expect(onSubmit).not.toHaveBeenCalled();
			expect(editor.getHTML()).toContain('href="https://cgsp.pt"');
		});
	});

	it('disables every control when disabled', () => {
		setup('<p>Olá mundo</p>', { disabled: true });

		for (const button of screen.getAllByRole('button')) {
			expect((button as HTMLButtonElement).disabled).toBe(true);
		}
	});
});
