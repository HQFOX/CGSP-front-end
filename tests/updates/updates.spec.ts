import { APIRequestContext, expect, test } from '@playwright/test';

import { AdminUpdatesPage } from '../pages/adminUpdatesPage';
import { LoginPage } from '../pages/loginPage';
import { UpdatesPage } from '../pages/updatesPage';

// Admin credentials of the dev environment: GitHub secrets in CI, `.env.e2e` locally
const USERNAME = process.env.E2E_ADMIN_USERNAME;
const PASSWORD = process.env.E2E_ADMIN_PASSWORD;

const LINK_URL = 'https://cooperativahabitacao-giraldosempavor.pt';

// The update is created in the dev database, so it is deleted once the tests finish
type CreatedUpdate = { id: string; apiOrigin: string; token: string };
const createdUpdates: CreatedUpdate[] = [];

const deleteUpdate = async (request: APIRequestContext, update: CreatedUpdate) => {
	const response = await request.delete(`${update.apiOrigin}/update/${update.id}`, {
		headers: { Authorization: `Bearer ${update.token}` }
	});
	if (!response.ok()) {
		console.warn(`Could not delete e2e update ${update.id}: ${response.status()}`);
	}
};

test.describe('Updates', () => {
	// The public page test checks the update created by the admin test
	test.describe.configure({ mode: 'serial' });

	test.beforeAll(() => {
		if (!USERNAME || !PASSWORD) {
			const message = 'Set E2E_ADMIN_USERNAME and E2E_ADMIN_PASSWORD to run the updates tests';
			// Missing secrets must fail CI instead of silently skipping the tests
			if (process.env.CI) throw new Error(message);
			test.skip(true, message);
		}
	});

	test.afterAll(async ({ playwright }) => {
		const request = await playwright.request.newContext();
		for (const update of createdUpdates.splice(0)) {
			await deleteUpdate(request, update);
		}
		await request.dispose();
	});

	let update: { id: string; title: string } | undefined;

	test('an admin can log in and create an update with formatted content', async ({
		page
	}, testInfo) => {
		// Login and the updates page both wait on server-side backend fetches, which can push
		// the whole flow past the default 30s timeout (seen on WebKit)
		test.slow();
		const title = `E2E ${testInfo.project.name} ${Date.now()}`;

		const loginPage = new LoginPage(page);
		await loginPage.goto();
		await loginPage.login(USERNAME!, PASSWORD!);

		const adminUpdatesPage = new AdminUpdatesPage(page);
		await adminUpdatesPage.navigate();
		await adminUpdatesPage.openCreateForm();

		await adminUpdatesPage.titleInput.fill(title);
		await adminUpdatesPage.typeContent(
			'Atualização criada pelos testes automáticos, com texto em negrito e em itálico.\n' +
				'Mais informações no site da cooperativa.'
		);
		await adminUpdatesPage.makeBold('negrito');
		await adminUpdatesPage.makeItalic('itálico');
		await adminUpdatesPage.addLink('site', LINK_URL);

		const { update: created, apiOrigin } = await adminUpdatesPage.submit();
		const token = await loginPage.token();
		if (token) createdUpdates.push({ id: created.id, apiOrigin, token });
		update = { id: created.id, title };

		expect(created.title).toBe(title);
		expect(created.content).toContain('<strong>negrito</strong>');
		expect(created.content).toContain('<em>itálico</em>');
		expect(created.content).toMatch(
			/<a [^>]*href="https:\/\/cooperativahabitacao-giraldosempavor\.pt"/
		);

		// The admin table shows a plain-text preview, without HTML tags
		const row = adminUpdatesPage.row(title);
		await expect(row).toContainText('com texto em negrito e em itálico.');
		await expect(row).not.toContainText('<strong>');
	});

	test('the new update is visible with its formatting on the public updates page', async ({
		page
	}) => {
		test.skip(!update, 'The update was not created by the previous test');
		const { id, title } = update!;

		const updatesPage = new UpdatesPage(page);
		await updatesPage.goto(id);
		await expect(updatesPage.heading).toBeVisible();

		const post = updatesPage.post(id, title);
		await expect(post.root).toBeVisible();
		await expect(post.title).toBeVisible();
		await expect(post.root).toContainText(
			'Atualização criada pelos testes automáticos, com texto em negrito e em itálico.'
		);
		await expect(post.root).toContainText('Mais informações no site da cooperativa.');

		await expect(post.formatted('strong', 'negrito')).toBeVisible();
		await expect(post.formatted('em', 'itálico')).toBeVisible();

		const link = post.link('site');
		await expect(link).toHaveAttribute('href', LINK_URL);
		await expect(link).toHaveAttribute('target', '_blank');
		await expect(link).toHaveAttribute('rel', /noopener/);

		// The HTML is rendered, not shown as text
		await expect(post.root).not.toContainText('<p>');
		await expect(post.root).not.toContainText('<strong>');
	});
});
