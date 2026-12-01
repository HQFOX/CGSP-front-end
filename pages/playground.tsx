import React, { useState } from 'react';

import { NextPage } from 'next';

import { Box, Button, FormControlLabel, Paper, Stack, Switch, Typography } from '@mui/material';
import { serverSideTranslations } from 'next-i18next/pages/serverSideTranslations';

import { FileUploader } from '../components';
import { RichTextEditor } from '../components/RichTextEditor';

const RICH_TEXT_SAMPLES: Record<string, string> = {
	Vazio: '',
	Formatado:
		'<p>A obra do <strong>Bairro Novo</strong> entrou na <em>fase final</em>.</p>' +
		'<p>Mais informações em <a href="https://cgsp.pt">cgsp.pt</a>.</p>',
	'Texto antigo (plain text)':
		'Primeira linha do texto antigo.\nSegunda linha.\n\nNovo parágrafo depois de uma linha em branco.',
	'HTML não permitido':
		'<h1>Título</h1><p>Imagem:<img src="https://picsum.photos/200"></p>' +
		'<ul><li>Lista</li></ul><p><u>sublinhado</u> <a href="javascript:alert(1)">link perigoso</a></p>'
};

const RichTextPlayground = () => {
	const [value, setValue] = useState(RICH_TEXT_SAMPLES.Formatado);
	const [error, setError] = useState(false);
	const [disabled, setDisabled] = useState(false);

	return (
		<Stack spacing={2}>
			<h2>Rich Text Editor</h2>
			<Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
				{Object.entries(RICH_TEXT_SAMPLES).map(([name, sample]) => (
					<Button key={name} size="small" variant="outlined" onClick={() => setValue(sample)}>
						{name}
					</Button>
				))}
				<FormControlLabel
					control={<Switch checked={error} onChange={(e) => setError(e.target.checked)} />}
					label="Erro"
				/>
				<FormControlLabel
					control={<Switch checked={disabled} onChange={(e) => setDisabled(e.target.checked)} />}
					label="Desativado"
				/>
			</Stack>

			<Box sx={{ maxWidth: 800 }}>
				<RichTextEditor
					id="playground-content"
					label="Conteúdo"
					placeholder="Escreva a atualização…"
					value={value}
					onChange={setValue}
					error={error}
					helperText={error ? 'Obrigatório' : 'Negrito, itálico e ligações.'}
					disabled={disabled}
				/>
			</Box>

			<Paper variant="outlined" sx={{ p: 2, maxWidth: 800 }}>
				<Typography variant="overline">HTML guardado (onChange)</Typography>
				<Box
					component="pre"
					sx={{ m: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all', fontSize: 13 }}>
					{value || '(vazio)'}
				</Box>
			</Paper>
		</Stack>
	);
};

const Playground: NextPage<{}> = () => {
	if (process.env.NODE_ENV === 'production') {
		return null;
	}

	return (
		<div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 32 }}>
			<h1>Component Playground</h1>
			<RichTextPlayground />
			<div>
				<h2>Video</h2>
				<video controls width="100%">
					<source
						src="https://cgsp-dev-bucket.s3.eu-west-3.amazonaws.com/GOPR2067.MP4"
						type="video/mp4"
					/>
				</video>
			</div>

			<FileUploader name="playground" maxFiles={2} files={[]} title="playground" allowVideoFiles />
		</div>
	);
};

// Optionally, block SSR in production for extra safety
export async function getServerSideProps(ctx: any) {
	if (process.env.NODE_ENV === 'production') {
		return { notFound: true };
	}
	return {
		props: {
			...(await serverSideTranslations(ctx.locale, [
				'common',
				'footer',
				'header',
				'projectpage',
				'history'
			]))
		}
	};
}

export default Playground;
