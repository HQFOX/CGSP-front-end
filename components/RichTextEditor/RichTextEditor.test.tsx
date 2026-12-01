import React, { useState } from 'react';

import { describe, expect, it, vi } from 'vitest';

import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Editor } from '@tiptap/react';

import { RichTextEditor, RichTextEditorProps } from './RichTextEditor';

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

type EditorElement = HTMLElement & { editor: Editor };

const renderEditor = async (props: Partial<RichTextEditorProps> = {}) => {
	const onChange = vi.fn();
	const utils = render(<RichTextEditor value="" onChange={onChange} label="Conteúdo" {...props} />);
	// The editor is created after mount (immediatelyRender: false for SSR).
	await screen.findByRole('toolbar');
	const content = utils.container.querySelector('.tiptap') as EditorElement;
	return { ...utils, onChange, content, editor: content.editor, user: userEvent.setup() };
};

describe('RichTextEditor', () => {
	it('renders the label, toolbar and an accessible text box', async () => {
		await renderEditor({ id: 'content' });

		expect(screen.getByText('Conteúdo')).toBeTruthy();
		expect(screen.getByRole('toolbar', { name: 'Formatação de texto' })).toBeTruthy();

		const textbox = screen.getByRole('textbox', { name: 'Conteúdo' });
		expect(textbox?.getAttribute('id')).toBe('content');
		expect(textbox?.getAttribute('contenteditable')).toBe('true');
		expect(textbox?.getAttribute('aria-multiline')).toBe('true');
	});

	it('loads formatted HTML content', async () => {
		const { content } = await renderEditor({
			value:
				'<p>Olá <strong>mundo</strong> e <em>bem-vindos</em> ao <a href="https://cgsp.pt">site</a></p>'
		});

		expect(content.querySelector('strong')?.textContent).toContain('mundo');
		expect(content.querySelector('em')?.textContent).toContain('bem-vindos');
		expect(content.querySelector('a')?.getAttribute('href')).toBe('https://cgsp.pt');
	});

	it('loads legacy plain-text content as paragraphs', async () => {
		const { content } = await renderEditor({ value: 'Linha um\nLinha dois\n\nParágrafo dois' });

		const paragraphs = content.querySelectorAll('p');
		expect(paragraphs).toHaveLength(2);
		expect(paragraphs[0].querySelector('br')).not.toBeNull();
		expect(paragraphs[1]?.textContent).toContain('Parágrafo dois');
	});

	it('strips images, attachments and unsupported formatting but keeps the text', async () => {
		const { content, editor } = await renderEditor({
			value:
				'<h1>Título</h1><p>Texto<img src="https://x.pt/a.png"></p>' +
				'<ul><li>Item</li></ul><iframe src="https://x.pt"></iframe>' +
				'<p><u>sublinhado</u> <span style="color:red">cor</span></p>'
		});

		expect(content.querySelector('img, h1, ul, li, iframe, u, span')).toBeNull();
		expect(content?.textContent).toContain('Título');
		expect(content?.textContent).toContain('Item');
		expect(content?.textContent).toContain('sublinhado cor');
		expect(editor.getHTML()).not.toMatch(/<(img|h1|ul|li|iframe|u|span)\b/);
	});

	it('drops links with unsafe protocols', async () => {
		const { content } = await renderEditor({
			value: '<p><a href="javascript:alert(1)">clique</a> <a href="data:text/html,x">aqui</a></p>'
		});

		expect(content.querySelector('a')).toBeNull();
		expect(content?.textContent).toContain('clique aqui');
	});

	it('emits HTML through onChange when content changes', async () => {
		const { editor, onChange, user } = await renderEditor({ value: '<p>Olá mundo</p>' });

		act(() => {
			editor.commands.setTextSelection({ from: 1, to: 4 });
		});
		await user.click(screen.getByRole('button', { name: 'Negrito' }));

		expect(onChange).toHaveBeenLastCalledWith('<p><strong>Olá</strong> mundo</p>');
	});

	it('emits an empty string when all content is removed', async () => {
		const { editor, onChange } = await renderEditor({ value: '<p>Olá</p>' });

		act(() => {
			editor.chain().selectAll().deleteSelection().run();
		});

		expect(onChange).toHaveBeenLastCalledWith('');
	});

	it('updates when the value prop changes without calling onChange', async () => {
		const { content, onChange, rerender } = await renderEditor({ value: '<p>Antes</p>' });

		rerender(<RichTextEditor value="<p>Depois</p>" onChange={onChange} label="Conteúdo" />);

		await waitFor(() => expect(content?.textContent).toContain('Depois'));
		expect(onChange).not.toHaveBeenCalled();
	});

	it('works as a controlled input without resetting the content', async () => {
		const Controlled = () => {
			const [value, setValue] = useState('<p>Olá mundo</p>');
			return (
				<>
					<RichTextEditor value={value} onChange={setValue} label="Conteúdo" />
					<output data-testid="value">{value}</output>
				</>
			);
		};
		const { container } = render(<Controlled />);
		await screen.findByRole('toolbar');
		const editor = (container.querySelector('.tiptap') as EditorElement).editor;
		const user = userEvent.setup();

		act(() => {
			editor.commands.setTextSelection({ from: 5, to: 10 });
		});
		await user.click(screen.getByRole('button', { name: 'Itálico' }));
		act(() => {
			editor.commands.setTextSelection({ from: 1, to: 4 });
		});
		await user.click(screen.getByRole('button', { name: 'Negrito' }));

		expect(screen.getByTestId('value')?.textContent).toContain(
			'<p><strong>Olá</strong> <em>mundo</em></p>'
		);
		// History survives controlled re-renders, so undo still works.
		await user.click(screen.getByRole('button', { name: 'Desfazer' }));
		expect(screen.getByTestId('value')?.textContent).toContain('<p>Olá <em>mundo</em></p>');
	});

	it('calls onBlur when the editor loses focus', async () => {
		const onBlur = vi.fn();
		const { editor } = await renderEditor({ onBlur });

		act(() => {
			editor.commands.focus();
		});
		act(() => {
			editor.commands.blur();
		});

		await waitFor(() => expect(onBlur).toHaveBeenCalled());
	});

	it('shows the error state and helper text', async () => {
		await renderEditor({ error: true, helperText: 'Obrigatório' });

		const textbox = screen.getByRole('textbox', { name: 'Conteúdo' });
		expect(textbox?.getAttribute('aria-invalid')).toBe('true');
		const describedBy = textbox.getAttribute('aria-describedby');
		expect(describedBy && document.getElementById(describedBy)?.textContent).toBe('Obrigatório');
		expect(screen.getByText('Obrigatório')).toBeTruthy();
	});

	it('is read-only and disables the toolbar when disabled', async () => {
		const { content, rerender, onChange } = await renderEditor({ disabled: true });

		expect(content?.getAttribute('contenteditable')).toBe('false');
		for (const button of screen.getAllByRole('button')) {
			expect((button as HTMLButtonElement).disabled).toBe(true);
		}

		rerender(<RichTextEditor value="" onChange={onChange} label="Conteúdo" />);
		await waitFor(() => expect(content?.getAttribute('contenteditable')).toBe('true'));
	});

	it('shows the placeholder when empty', async () => {
		const { content } = await renderEditor({ placeholder: 'Escreva a atualização…' });

		expect(content.querySelector('p')?.getAttribute('data-placeholder')).toBe(
			'Escreva a atualização…'
		);
	});
});
