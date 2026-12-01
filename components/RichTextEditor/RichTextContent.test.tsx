import React from 'react';

import { describe, expect, it } from 'vitest';

import { render } from '@testing-library/react';

import { RichTextContent } from './RichTextContent';

describe('RichTextContent', () => {
	it('renders formatted HTML content', () => {
		const { container } = render(
			<RichTextContent content='<p>Olá <strong>mundo</strong> e <em>todos</em></p><p><a href="https://cgsp.pt" target="_blank" rel="noopener noreferrer nofollow">site</a></p>' />
		);

		expect(container.querySelectorAll('p')).toHaveLength(2);
		expect(container.querySelector('strong')?.textContent).toBe('mundo');
		expect(container.querySelector('em')?.textContent).toBe('todos');
		const link = container.querySelector('a');
		expect(link?.getAttribute('href')).toBe('https://cgsp.pt');
		expect(link?.getAttribute('target')).toBe('_blank');
	});

	it('renders legacy plain text as paragraphs with line breaks', () => {
		const { container } = render(<RichTextContent content={'Linha um\nLinha dois\n\nParágrafo'} />);

		const paragraphs = container.querySelectorAll('p');
		expect(paragraphs).toHaveLength(2);
		expect(paragraphs[0].querySelector('br')).not.toBeNull();
		expect(paragraphs[1].textContent).toBe('Parágrafo');
	});

	it('escapes legacy plain text instead of interpreting it as HTML', () => {
		const { container } = render(<RichTextContent content="1 < 2 & 3 > 2" />);

		expect(container.querySelector('p')?.textContent).toBe('1 < 2 & 3 > 2');
	});

	it('renders inside the requested typography variant', () => {
		const { container } = render(<RichTextContent content="<p>Texto</p>" variant="body2" />);

		expect(container.firstElementChild?.className).toMatch(/MuiTypography-body2/);
	});

	it.each([undefined, null, '', '   '])('renders nothing for empty content (%j)', (content) => {
		const { container } = render(<RichTextContent content={content} />);

		expect(container.innerHTML).toBe('');
	});
});
