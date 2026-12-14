import { Locator, Page, Response, expect } from '@playwright/test';

export type ContactRequestForm = {
	firstName: string;
	lastName?: string;
	email: string;
	telephoneNumber?: string;
	subscribeToUpdates?: boolean;
};

export type SubmittedContactRequest = {
	/** The JSON body the form sent to POST /enroll */
	payload: Record<string, unknown>;
	response: Response;
	apiOrigin: string;
};

export class MembershipPage {
	readonly page: Page;
	readonly askToBeContactedButton: Locator;
	// "Pedir contacto" dialog
	readonly dialog: Locator;
	readonly dialogTitle: Locator;
	readonly firstNameInput: Locator;
	readonly lastNameInput: Locator;
	readonly emailInput: Locator;
	readonly telephoneInput: Locator;
	readonly updatesCheckbox: Locator;
	readonly submitButton: Locator;
	readonly successMessage: Locator;

	constructor(page: Page) {
		this.page = page;
		this.askToBeContactedButton = page.getByRole('button', { name: 'Pedir contacto' });

		this.dialog = page.getByRole('dialog');
		this.dialogTitle = this.dialog.getByRole('heading', { level: 1 });
		this.firstNameInput = this.dialog.getByLabel('Primeiro Nome');
		this.lastNameInput = this.dialog.getByLabel('Último Nome');
		this.emailInput = this.dialog.getByLabel('Email');
		this.telephoneInput = this.dialog.getByLabel('Número de telefone');
		this.updatesCheckbox = this.dialog.getByLabel('Subscrever a atualizações');
		this.submitButton = this.dialog.getByRole('button', { name: 'submeter' });
		this.successMessage = this.dialog.getByText('Pedido de Pré-Inscrição submetido com sucesso.');
	}

	async goto() {
		await this.page.goto('/membership');
	}

	async openContactForm() {
		await this.askToBeContactedButton.click();
		await expect(this.firstNameInput).toBeVisible();
	}

	async fill(form: ContactRequestForm) {
		await this.firstNameInput.fill(form.firstName);
		if (form.lastName) await this.lastNameInput.fill(form.lastName);
		await this.emailInput.fill(form.email);
		if (form.telephoneNumber) await this.telephoneInput.fill(form.telephoneNumber);
		if (form.subscribeToUpdates) await this.updatesCheckbox.check();
	}

	/** Submits the form and returns the POST /enroll request and its response. */
	async submit(): Promise<SubmittedContactRequest> {
		const responsePromise = this.page.waitForResponse(
			(response) =>
				response.request().method() === 'POST' && new URL(response.url()).pathname === '/enroll'
		);
		await this.submitButton.click();
		const response = await responsePromise;
		return {
			payload: response.request().postDataJSON(),
			response,
			apiOrigin: new URL(response.url()).origin
		};
	}
}
