import { Locator, Page, expect } from '@playwright/test';

type CreatedUpdate = { id: string; title: string; content: string };

export class AdminUpdatesPage {
	readonly page: Page;
	readonly createButton: Locator;
	readonly table: Locator;
	// Create form
	readonly titleInput: Locator;
	readonly contentEditor: Locator;
	readonly toolbar: Locator;
	readonly boldButton: Locator;
	readonly italicButton: Locator;
	readonly linkButton: Locator;
	readonly linkUrlInput: Locator;
	readonly applyLinkButton: Locator;
	readonly submitButton: Locator;
	readonly successMessage: Locator;

	constructor(page: Page) {
		this.page = page;
		this.createButton = page.getByRole('button', { name: 'Criar Atualização' });
		this.table = page.getByRole('table');

		this.titleInput = page.getByLabel('Título');
		this.contentEditor = page.getByRole('textbox', { name: 'Conteúdo' });
		this.toolbar = page.getByRole('toolbar', { name: 'Formatação de texto' });
		this.boldButton = this.toolbar.getByRole('button', { name: 'Negrito', exact: true });
		this.italicButton = this.toolbar.getByRole('button', { name: 'Itálico', exact: true });
		this.linkButton = this.toolbar.getByRole('button', { name: 'Inserir ligação', exact: true });
		this.linkUrlInput = page.getByLabel('Endereço (URL)');
		this.applyLinkButton = page.getByRole('button', { name: 'Aplicar' });
		this.submitButton = page.getByRole('button', { name: 'Submeter' });
		this.successMessage = page.getByText('Nova Atualização Adicionada');
	}

	/**
	 * Opens the updates page from the admin menu, as an admin does after logging in.
	 * The login redirect is a client-side navigation, so the menu starts closed.
	 */
	async navigate() {
		await this.page.getByRole('button', { name: 'Abrir menu' }).click();
		const menuLink = this.page.getByRole('link', { name: 'Atualizações' });
		await menuLink.click();
		// A client-side navigation only changes the URL once the page's getServerSideProps has
		// returned, and that fetches updates and projects from the backend, one after the other.
		// On a cold backend in CI this takes longer than the default 5s expect timeout.
		await expect(this.page).toHaveURL(/\/admin\/updates$/, { timeout: 20_000 });
		// The menu is a modal drawer that stays open after navigating, hiding the page behind it
		await this.page.keyboard.press('Escape');
		await expect(menuLink).toBeHidden();
		await expect(this.createButton).toBeVisible();
	}

	async openCreateForm() {
		await this.createButton.click();
		await expect(this.contentEditor).toBeVisible();
	}

	/**
	 * Writes into the rich text editor, `\n` starts a new paragraph.
	 * Each paragraph is inserted as one text input (like typing with an IME): Firefox drops
	 * accented characters when `keyboard.type` sends them one by one into ProseMirror.
	 */
	async typeContent(text: string) {
		await this.contentEditor.click();
		const paragraphs = text.split('\n');
		for (const [index, paragraph] of paragraphs.entries()) {
			if (index > 0) await this.page.keyboard.press('Enter');
			await this.page.keyboard.insertText(paragraph);
		}
		await expect(this.contentEditor.locator('p')).toHaveText(paragraphs);
	}

	/** Selects the first occurrence of `text` inside the editor, like a user dragging over it. */
	async selectContentText(text: string) {
		await this.contentEditor.focus();
		await this.contentEditor.evaluate((root, target) => {
			const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
			for (let node = walker.nextNode(); node; node = walker.nextNode()) {
				const index = node.textContent?.indexOf(target) ?? -1;
				if (index >= 0) {
					const range = document.createRange();
					range.setStart(node, index);
					range.setEnd(node, index + target.length);
					const selection = window.getSelection();
					selection?.removeAllRanges();
					selection?.addRange(range);
					return;
				}
			}
			throw new Error(`"${target}" not found in the editor`);
		}, text);
	}

	async makeBold(text: string) {
		await this.selectContentText(text);
		await this.boldButton.click();
		await expect(this.contentEditor.locator('strong', { hasText: text })).toBeVisible();
	}

	async makeItalic(text: string) {
		await this.selectContentText(text);
		await this.italicButton.click();
		await expect(this.contentEditor.locator('em', { hasText: text })).toBeVisible();
	}

	async addLink(text: string, url: string) {
		await this.selectContentText(text);
		await this.linkButton.click();
		await this.linkUrlInput.fill(url);
		await this.applyLinkButton.click();
		await expect(this.contentEditor.getByRole('link', { name: text })).toBeVisible();
	}

	/** Submits the form and returns the update created by the API and the API origin. */
	async submit(): Promise<{ update: CreatedUpdate; apiOrigin: string }> {
		const responsePromise = this.page.waitForResponse(
			(response) =>
				response.request().method() === 'POST' && new URL(response.url()).pathname === '/update'
		);
		await this.submitButton.click();
		const response = await responsePromise;
		expect(response.ok(), `POST /update returned ${response.status()}`).toBeTruthy();
		const update = (await response.json()) as CreatedUpdate;
		await expect(this.successMessage).toBeVisible();
		return { update, apiOrigin: new URL(response.url()).origin };
	}

	row(title: string) {
		return this.table.getByRole('row').filter({ hasText: title });
	}
}
