/**
 * Helpers shared by the rich text editor and (later) the read-only renderer.
 *
 * The stored format is a small HTML subset: <p>, <br>, <strong>, <em> and <a href>.
 * Anything else is dropped by the editor schema on input.
 */

const ALLOWED_PROTOCOLS = ['http:', 'https:', 'mailto:'];

const HAS_SCHEME = /^[a-z][a-z\d+.-]*:/i;
const LOOKS_LIKE_EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;
/**
 * Decides whether stored content is HTML or legacy plain text (which is escaped here).
 * Rendering the HTML is safe because the back end (`HtmlSanitizer`) sanitizes every
 * content containing "<", and this pattern can only match content containing "<".
 */
const LOOKS_LIKE_HTML = /<\/?[a-z][a-z\d]*(\s[^>]*)?\/?>/i;

const isHtml = (value: string) => LOOKS_LIKE_HTML.test(value);

/**
 * Turns user input from the link dialog into an absolute URL.
 * `example.com` → `https://example.com`, `foo@bar.pt` → `mailto:foo@bar.pt`.
 */
export const normalizeUrl = (input: string): string => {
	const url = input.trim();
	if (!url) return '';
	if (HAS_SCHEME.test(url)) return url;
	if (LOOKS_LIKE_EMAIL.test(url)) return `mailto:${url}`;
	return `https://${url.replace(/^\/+/, '')}`;
};

/** Only absolute http(s) and mailto links are allowed — blocks `javascript:`, `data:`, relative paths, etc. */
export const isAllowedUrl = (url: string): boolean => {
	try {
		const parsed = new URL(url);
		if (!ALLOWED_PROTOCOLS.includes(parsed.protocol)) return false;
		if (parsed.protocol === 'mailto:') return parsed.pathname.length > 0;
		return parsed.hostname.length > 0;
	} catch {
		return false;
	}
};

const escapeHtml = (text: string): string =>
	text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');

/**
 * Converts stored content into HTML the editor can load.
 *
 * Updates created before the rich text editor are plain text. Blank lines become
 * paragraph breaks and single newlines become <br>, so their layout is preserved
 * without needing a database migration.
 */
export const toEditorHtml = (value?: string | null): string => {
	if (!value || !value.trim()) return '';
	if (isHtml(value)) return value;

	return value
		.replace(/\r\n?/g, '\n')
		.split(/\n\s*\n/)
		.map((paragraph) => paragraph.trim())
		.filter(Boolean)
		.map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
		.join('');
};

const NAMED_ENTITIES: Record<string, string> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' '
};

const decodeEntities = (text: string): string =>
	text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
		if (entity[0] === '#') {
			const code =
				entity[1].toLowerCase() === 'x'
					? parseInt(entity.slice(2), 16)
					: parseInt(entity.slice(1), 10);
			return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : match;
		}
		return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
	});

/**
 * Plain-text version of the content, for previews (tables, meta descriptions…).
 * The result must be rendered as text (never as HTML).
 */
export const htmlToPlainText = (value?: string | null): string => {
	if (!value) return '';
	if (!isHtml(value)) return value.trim();

	return decodeEntities(
		value
			.replace(/<br\s*\/?>/gi, ' ')
			.replace(/<\/p\s*>/gi, ' ')
			.replace(/<[^>]*>/g, '')
	)
		.replace(/\s+/g, ' ')
		.trim();
};
