import React, { useEffect, useId, useRef } from 'react';

import { Box, FormControl, FormHelperText, FormLabel } from '@mui/material';
import { EditorContent, useEditor } from '@tiptap/react';

import { RichTextToolbar } from './RichTextToolbar';
import { createRichTextExtensions } from './extensions';
import { richTextStyles } from './styles';
import { toEditorHtml } from './utils';

export interface RichTextEditorProps {
	/** HTML (or legacy plain text) content. */
	value: string;
	/** Called with the editor HTML, or `''` when the editor is empty. */
	onChange: (html: string) => void;
	onBlur?: () => void;
	id?: string;
	label?: string;
	placeholder?: string;
	helperText?: React.ReactNode;
	error?: boolean;
	disabled?: boolean;
	/** Minimum height of the editable area in px. */
	minHeight?: number;
}

const getHtml = (editor: { isEmpty: boolean; getHTML: () => string }) =>
	editor.isEmpty ? '' : editor.getHTML();

export const RichTextEditor = ({
	value,
	onChange,
	onBlur,
	id,
	label,
	placeholder,
	helperText,
	error = false,
	disabled = false,
	minHeight = 120
}: RichTextEditorProps) => {
	const generatedId = useId();
	const baseId = id ?? `rich-text-${generatedId.replace(/:/g, '')}`;
	const labelId = `${baseId}-label`;
	const helperId = `${baseId}-helper`;

	// Keep the latest callbacks without recreating the editor.
	const onChangeRef = useRef(onChange);
	const onBlurRef = useRef(onBlur);
	useEffect(() => {
		onChangeRef.current = onChange;
		onBlurRef.current = onBlur;
	}, [onChange, onBlur]);

	const editor = useEditor({
		extensions: createRichTextExtensions({ placeholder }),
		content: toEditorHtml(value),
		editable: !disabled,
		// Required for Next.js SSR: render the editor only on the client.
		immediatelyRender: false,
		onUpdate: ({ editor: e }) => onChangeRef.current(getHtml(e)),
		onBlur: () => onBlurRef.current?.()
	});

	// Accessibility attributes live on the contenteditable element.
	useEffect(() => {
		if (!editor || editor.isDestroyed) return;
		editor.setOptions({
			editorProps: {
				attributes: {
					id: baseId,
					role: 'textbox',
					'aria-multiline': 'true',
					...(label ? { 'aria-labelledby': labelId } : {}),
					...(helperText ? { 'aria-describedby': helperId } : {}),
					'aria-invalid': String(error)
				}
			}
		});
	}, [editor, baseId, label, labelId, helperText, helperId, error]);

	// Sync external value changes (e.g. form reset) without emitting onChange.
	useEffect(() => {
		if (!editor || editor.isDestroyed) return;
		const next = toEditorHtml(value);
		if (next !== getHtml(editor)) {
			editor.commands.setContent(next, { emitUpdate: false });
		}
	}, [editor, value]);

	useEffect(() => {
		if (!editor || editor.isDestroyed) return;
		editor.setEditable(!disabled, false);
	}, [editor, disabled]);

	return (
		<FormControl fullWidth error={error} disabled={disabled}>
			{label && (
				<FormLabel id={labelId} sx={{ mb: 0.75 }}>
					{label}
				</FormLabel>
			)}
			<Box
				data-testid="rich-text-editor"
				sx={(theme) => ({
					border: 1,
					borderColor: error ? 'error.main' : 'divider',
					borderRadius: `${theme.shape.borderRadius}px`,
					bgcolor: disabled ? 'action.disabledBackground' : 'background.paper',
					transition: theme.transitions.create(['border-color', 'box-shadow']),
					'&:hover': disabled || error ? undefined : { borderColor: 'text.primary' },
					'&:focus-within': {
						borderColor: error ? 'error.main' : 'primary.main',
						boxShadow: `inset 0 0 0 1px ${error ? theme.palette.error.main : theme.palette.primary.main}`
					},
					'& .tiptap': {
						...theme.typography.body1,
						minHeight,
						px: 1.75,
						py: 1.5,
						outline: 'none',
						color: disabled ? 'text.disabled' : 'text.primary'
					},
					'& .tiptap a': { cursor: 'text' },
					'& .tiptap p.is-editor-empty:first-of-type::before': {
						content: 'attr(data-placeholder)',
						color: 'text.disabled',
						float: 'left',
						height: 0,
						pointerEvents: 'none'
					}
				})}>
				{editor && <RichTextToolbar editor={editor} disabled={disabled} />}
				<Box sx={richTextStyles}>
					<EditorContent editor={editor} />
				</Box>
			</Box>
			{helperText && <FormHelperText id={helperId}>{helperText}</FormHelperText>}
		</FormControl>
	);
};
