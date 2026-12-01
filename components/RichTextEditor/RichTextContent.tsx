import React from 'react';

import { Box, Typography, TypographyProps } from '@mui/material';

import { richTextStyles } from './styles';
import { toEditorHtml } from './utils';

/**
 * Read-only renderer for content written with `RichTextEditor`.
 *
 * Safe to render because:
 * - HTML content is sanitized by the back end (`HtmlSanitizer`) on write and on read;
 * - legacy plain text is escaped by `toEditorHtml`.
 * Never pass HTML that did not come from the CGSP API.
 */
export const RichTextContent = ({
	content,
	variant = 'body1',
	color
}: {
	content?: string | null;
	variant?: TypographyProps['variant'];
	color?: TypographyProps['color'];
}) => {
	const html = toEditorHtml(content);
	if (!html) return null;

	return (
		<Typography variant={variant} color={color} component="div">
			<Box sx={richTextStyles} dangerouslySetInnerHTML={{ __html: html }} />
		</Typography>
	);
};
