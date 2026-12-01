import React, { FormEvent, useState } from 'react';

import {
	Box,
	Button,
	Divider,
	IconButton,
	Popover,
	Stack,
	TextField,
	ToggleButton,
	Tooltip
} from '@mui/material';
import {
	ArrowClockwiseIcon,
	ArrowCounterClockwiseIcon,
	LinkSimpleBreakIcon,
	LinkSimpleIcon,
	TextBIcon,
	TextItalicIcon
} from '@phosphor-icons/react';
import { Editor, useEditorState } from '@tiptap/react';

import { isAllowedUrl, normalizeUrl } from './utils';

const ICON_SIZE = 18;

/**
 * Tooltip needs a focusable, non-disabled child to attach listeners to,
 * so disabled buttons are wrapped in a span.
 */
const WithTooltip = ({ title, children }: { title: string; children: React.ReactElement }) => (
	<Tooltip title={title}>
		<span>{children}</span>
	</Tooltip>
);

export const RichTextToolbar = ({ editor, disabled }: { editor: Editor; disabled?: boolean }) => {
	const state = useEditorState({
		editor,
		selector: ({ editor: e }) => ({
			isBold: e.isActive('bold'),
			isItalic: e.isActive('italic'),
			isLink: e.isActive('link'),
			href: (e.getAttributes('link').href as string | undefined) ?? '',
			canUndo: e.can().undo(),
			canRedo: e.can().redo()
		})
	});

	const [linkAnchor, setLinkAnchor] = useState<HTMLElement | null>(null);
	const [linkUrl, setLinkUrl] = useState('');
	const [linkError, setLinkError] = useState<string | undefined>(undefined);

	const openLinkPopover = (anchor: HTMLElement) => {
		setLinkUrl(state.href);
		setLinkError(undefined);
		setLinkAnchor(anchor);
	};

	const closeLinkPopover = () => {
		setLinkAnchor(null);
		editor.commands.focus();
	};

	const applyLink = (event: FormEvent) => {
		event.preventDefault();
		event.stopPropagation(); // the toolbar lives inside the parent <form>

		const href = normalizeUrl(linkUrl);
		if (!href) {
			removeLink();
			return;
		}
		if (!isAllowedUrl(href)) {
			setLinkError('Endereço inválido. Use http(s):// ou um email.');
			return;
		}

		const { empty } = editor.state.selection;
		if (empty && !editor.isActive('link')) {
			// Nothing selected: insert the URL itself as the link text.
			editor
				.chain()
				.focus()
				.insertContent({
					type: 'text',
					text: linkUrl.trim(),
					marks: [{ type: 'link', attrs: { href } }]
				})
				.run();
		} else {
			editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
		}
		setLinkAnchor(null);
	};

	const removeLink = () => {
		editor.chain().focus().extendMarkRange('link').unsetLink().run();
		setLinkAnchor(null);
	};

	return (
		<Stack
			direction="row"
			role="toolbar"
			aria-label="Formatação de texto"
			spacing={0.5}
			sx={{
				alignItems: 'center',
				px: 0.5,
				py: 0.5,
				borderBottom: 1,
				borderColor: 'divider',
				flexWrap: 'wrap'
			}}>
			<WithTooltip title="Negrito (Ctrl+B)">
				<ToggleButton
					value="bold"
					size="small"
					aria-label="Negrito"
					selected={state.isBold}
					disabled={disabled}
					onClick={() => editor.chain().focus().toggleBold().run()}
					sx={{ border: 0 }}>
					<TextBIcon size={ICON_SIZE} weight="bold" />
				</ToggleButton>
			</WithTooltip>
			<WithTooltip title="Itálico (Ctrl+I)">
				<ToggleButton
					value="italic"
					size="small"
					aria-label="Itálico"
					selected={state.isItalic}
					disabled={disabled}
					onClick={() => editor.chain().focus().toggleItalic().run()}
					sx={{ border: 0 }}>
					<TextItalicIcon size={ICON_SIZE} weight="bold" />
				</ToggleButton>
			</WithTooltip>

			<Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

			<WithTooltip title={state.isLink ? 'Editar ligação' : 'Inserir ligação'}>
				<ToggleButton
					value="link"
					size="small"
					aria-label={state.isLink ? 'Editar ligação' : 'Inserir ligação'}
					aria-haspopup="dialog"
					selected={state.isLink}
					disabled={disabled}
					onClick={(event) => openLinkPopover(event.currentTarget)}
					sx={{ border: 0 }}>
					<LinkSimpleIcon size={ICON_SIZE} weight="bold" />
				</ToggleButton>
			</WithTooltip>
			<WithTooltip title="Remover ligação">
				<IconButton
					size="small"
					aria-label="Remover ligação"
					disabled={disabled || !state.isLink}
					onClick={removeLink}>
					<LinkSimpleBreakIcon size={ICON_SIZE} weight="bold" />
				</IconButton>
			</WithTooltip>

			<Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

			<WithTooltip title="Desfazer (Ctrl+Z)">
				<IconButton
					size="small"
					aria-label="Desfazer"
					disabled={disabled || !state.canUndo}
					onClick={() => editor.chain().focus().undo().run()}>
					<ArrowCounterClockwiseIcon size={ICON_SIZE} weight="bold" />
				</IconButton>
			</WithTooltip>
			<WithTooltip title="Refazer (Ctrl+Shift+Z)">
				<IconButton
					size="small"
					aria-label="Refazer"
					disabled={disabled || !state.canRedo}
					onClick={() => editor.chain().focus().redo().run()}>
					<ArrowClockwiseIcon size={ICON_SIZE} weight="bold" />
				</IconButton>
			</WithTooltip>

			<Popover
				open={Boolean(linkAnchor)}
				anchorEl={linkAnchor}
				onClose={closeLinkPopover}
				anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
				slotProps={{ paper: { role: 'dialog', 'aria-label': 'Ligação' } }}>
				<Box
					component="form"
					onSubmit={applyLink}
					noValidate
					sx={{ p: 2, width: 360, maxWidth: '90vw' }}>
					<TextField
						autoFocus
						fullWidth
						size="small"
						label="Endereço (URL)"
						placeholder="https://exemplo.pt"
						value={linkUrl}
						onChange={(event) => {
							setLinkUrl(event.target.value);
							setLinkError(undefined);
						}}
						error={Boolean(linkError)}
						helperText={linkError}
					/>
					<Stack direction="row" spacing={1} sx={{ mt: 2, justifyContent: 'flex-end' }}>
						{state.isLink && (
							<Button color="error" onClick={removeLink}>
								Remover
							</Button>
						)}
						<Button onClick={closeLinkPopover}>Cancelar</Button>
						<Button type="submit" variant="contained">
							Aplicar
						</Button>
					</Stack>
				</Box>
			</Popover>
		</Stack>
	);
};
