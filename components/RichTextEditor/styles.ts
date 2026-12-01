import { SxProps, Theme } from '@mui/material/styles';

/** Typography for rich text, shared by the editor and the read-only renderer. */
export const richTextStyles: SxProps<Theme> = {
	wordBreak: 'break-word',
	'& p': { m: 0, mb: 1.5 },
	'& p:last-child': { mb: 0 },
	'& a': { color: 'primary.main', textDecoration: 'underline' }
};
