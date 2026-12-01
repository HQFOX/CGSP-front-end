import { Extensions } from '@tiptap/core';
import Bold from '@tiptap/extension-bold';
import Document from '@tiptap/extension-document';
import HardBreak from '@tiptap/extension-hard-break';
import Italic from '@tiptap/extension-italic';
import Link from '@tiptap/extension-link';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import { Placeholder, UndoRedo } from '@tiptap/extensions';

import { isAllowedUrl } from './utils';

/**
 * The editor schema. Only these node/mark types exist, so anything else that is
 * pasted or loaded (images, headings, lists, tables, iframes…) is discarded by
 * ProseMirror's parser — the "no images or attachments" rule is enforced here,
 * not only by the toolbar.
 *
 * Keep this list in sync with the backend HTML allowlist:
 *   p, br, strong, em, a[href|target|rel]
 */
export const createRichTextExtensions = ({ placeholder }: { placeholder?: string } = {}) => {
	const extensions: Extensions = [
		Document,
		Paragraph,
		Text,
		HardBreak,
		Bold,
		Italic,
		Link.configure({
			openOnClick: false,
			autolink: true,
			linkOnPaste: true,
			defaultProtocol: 'https',
			protocols: ['mailto'],
			isAllowedUri: (url) => isAllowedUrl(url),
			HTMLAttributes: {
				target: '_blank',
				rel: 'noopener noreferrer nofollow'
			}
		}),
		UndoRedo
	];

	if (placeholder) extensions.push(Placeholder.configure({ placeholder }));

	return extensions;
};
