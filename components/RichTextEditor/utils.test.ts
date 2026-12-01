import { describe, expect, it } from 'vitest';

import { htmlToPlainText, isAllowedUrl, normalizeUrl, toEditorHtml } from './utils';

describe('normalizeUrl', () => {
	it('adds https:// to bare domains', () => {
		expect(normalizeUrl('example.com')).toBe('https://example.com');
		expect(normalizeUrl('www.cgsp.pt/projetos')).toBe('https://www.cgsp.pt/projetos');
	});

	it('turns email addresses into mailto links', () => {
		expect(normalizeUrl('geral@cgsp.pt')).toBe('mailto:geral@cgsp.pt');
	});

	it('keeps URLs that already have a scheme', () => {
		expect(normalizeUrl('http://example.com')).toBe('http://example.com');
		expect(normalizeUrl('mailto:a@b.pt')).toBe('mailto:a@b.pt');
		expect(normalizeUrl('javascript:alert(1)')).toBe('javascript:alert(1)');
	});

	it('trims whitespace and returns empty for blank input', () => {
		expect(normalizeUrl('  example.com  ')).toBe('https://example.com');
		expect(normalizeUrl('   ')).toBe('');
	});
});

describe('isAllowedUrl', () => {
	it.each(['https://example.com', 'http://example.com/a?b=c#d', 'mailto:geral@cgsp.pt'])(
		'allows %s',
		(url) => expect(isAllowedUrl(url)).toBe(true)
	);

	it.each([
		'javascript:alert(1)',
		'JavaScript:alert(1)',
		'data:text/html;base64,PHNjcmlwdD4=',
		'vbscript:msgbox',
		'ftp://example.com',
		'/relative/path',
		'example.com',
		'https://',
		'mailto:',
		''
	])('rejects %s', (url) => expect(isAllowedUrl(url)).toBe(false));
});

describe('toEditorHtml', () => {
	it('returns an empty string for empty values', () => {
		expect(toEditorHtml('')).toBe('');
		expect(toEditorHtml(undefined)).toBe('');
		expect(toEditorHtml(null)).toBe('');
		expect(toEditorHtml('  \n ')).toBe('');
	});

	it('passes HTML through unchanged', () => {
		const html = '<p>Olá <strong>mundo</strong></p>';
		expect(toEditorHtml(html)).toBe(html);
	});

	it('converts legacy plain text into paragraphs and line breaks', () => {
		expect(toEditorHtml('Primeiro parágrafo\nsegunda linha\n\nSegundo parágrafo')).toBe(
			'<p>Primeiro parágrafo<br>segunda linha</p><p>Segundo parágrafo</p>'
		);
	});

	it('normalises Windows line endings', () => {
		expect(toEditorHtml('A\r\n\r\nB')).toBe('<p>A</p><p>B</p>');
	});

	it('escapes characters that would otherwise be read as HTML', () => {
		expect(toEditorHtml('a < b & c > d "e"')).toBe('<p>a &lt; b &amp; c &gt; d &quot;e&quot;</p>');
	});
});

describe('htmlToPlainText', () => {
	it('returns an empty string for empty values', () => {
		expect(htmlToPlainText('')).toBe('');
		expect(htmlToPlainText(undefined)).toBe('');
		expect(htmlToPlainText(null)).toBe('');
	});

	it('returns legacy plain text unchanged (trimmed)', () => {
		expect(htmlToPlainText('  Texto antigo\ncom linhas  ')).toBe('Texto antigo\ncom linhas');
	});

	it('strips tags and separates paragraphs and line breaks with spaces', () => {
		expect(
			htmlToPlainText(
				'<p>Olá <strong>mundo</strong>,</p><p>linha<br>nova e <a href="https://cgsp.pt">site</a></p>'
			)
		).toBe('Olá mundo, linha nova e site');
	});

	it('decodes HTML entities', () => {
		expect(
			htmlToPlainText('<p>1 &lt; 2 &amp;&amp; &quot;a&quot; &#39;b&#39; &#x2764;&nbsp;fim</p>')
		).toBe('1 < 2 && "a" \'b\' ❤ fim');
	});

	it('leaves unknown entities untouched', () => {
		expect(htmlToPlainText('<p>&foo; &#99999999;</p>')).toBe('&foo; &#99999999;');
	});
});
