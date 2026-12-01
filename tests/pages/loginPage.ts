import { Locator, Page, expect } from '@playwright/test';

export class LoginPage {
	readonly page: Page;
	readonly usernameInput: Locator;
	readonly passwordInput: Locator;
	readonly submitButton: Locator;

	constructor(page: Page) {
		this.page = page;
		this.usernameInput = page.getByLabel('Nome de Utilizador');
		this.passwordInput = page.getByLabel('Password');
		this.submitButton = page.getByRole('button', { name: 'Login', exact: true });
	}

	async goto() {
		await this.page.goto('/login');
	}

	/** Logs in and waits for the redirect to the admin area. */
	async login(username: string, password: string) {
		await this.usernameInput.fill(username);
		await this.passwordInput.fill(password);
		await this.submitButton.click();
		// The redirect waits for the admin page's getServerSideProps, which fetches the project
		// list from the backend; that alone takes ~4s in CI, past the default 5s expect timeout
		await expect(this.page).toHaveURL(/\/admin\//, { timeout: 15_000 });
	}

	/** JWT stored by the login form, used by the admin API calls. */
	async token() {
		const cookies = await this.page.context().cookies();
		return cookies.find((cookie) => cookie.name === 'cgsptoken')?.value;
	}
}
