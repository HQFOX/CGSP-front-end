import { APIRequestContext, expect, test } from '@playwright/test';

import { MembershipPage } from '../pages/membershipPage';

// Admin credentials of the dev environment: GitHub secrets in CI, `.env.e2e` locally
const USERNAME = process.env.E2E_ADMIN_USERNAME;
const PASSWORD = process.env.E2E_ADMIN_PASSWORD;

// The contact request is created in the dev database, so it is deleted once the tests finish.
// The backend runs with mail disabled (see playwright.config.ts), so no email is sent.
type CreatedRequest = { id: string; apiOrigin: string };
const createdRequests: CreatedRequest[] = [];

const adminToken = async (request: APIRequestContext, apiOrigin: string) => {
	const response = await request.post(`${apiOrigin}/auth/generateToken`, {
		data: { username: USERNAME, password: PASSWORD }
	});
	expect(response.ok(), `admin login failed: ${response.status()}`).toBeTruthy();
	return response.text();
};

const deleteRequest = async (request: APIRequestContext, created: CreatedRequest) => {
	const token = await adminToken(request, created.apiOrigin);
	const response = await request.delete(`${created.apiOrigin}/enroll/${created.id}`, {
		headers: { Authorization: `Bearer ${token}` }
	});
	if (!response.ok()) {
		console.warn(`Could not delete e2e contact request ${created.id}: ${response.status()}`);
	}
};

test.describe('Membership page', () => {
	test.beforeAll(() => {
		if (!USERNAME || !PASSWORD) {
			// The admin account deletes the contact request the test creates in the dev database
			const message = 'Set E2E_ADMIN_USERNAME and E2E_ADMIN_PASSWORD to run the membership tests';
			// Missing secrets must fail CI instead of silently skipping the tests
			if (process.env.CI) throw new Error(message);
			test.skip(true, message);
		}
	});

	test.afterAll(async ({ playwright }) => {
		const request = await playwright.request.newContext();
		for (const created of createdRequests.splice(0)) {
			await deleteRequest(request, created);
		}
		await request.dispose();
	});

	// Regression test for the back-end bug where a contact request without a project made
	// POST /enroll fail with 500 and the form never showed its success message
	test('a visitor can ask to be contacted without choosing a project', async ({
		page,
		request
	}, testInfo) => {
		const email = `e2e-${testInfo.project.name}-${Date.now()}@example.com`;

		const membershipPage = new MembershipPage(page);
		await membershipPage.goto();
		await membershipPage.openContactForm();

		// Opened from /membership, the form is not about any project
		await expect(membershipPage.dialogTitle).toHaveText('Pré-Inscrição');
		await expect(membershipPage.dialog.getByRole('heading', { level: 2 })).toHaveCount(0);

		await membershipPage.fill({
			firstName: 'E2E',
			lastName: testInfo.project.name,
			email,
			telephoneNumber: '912345678'
		});
		const { payload, response, apiOrigin } = await membershipPage.submit();

		// The form sends no project at all
		expect(payload.projectId).toBeUndefined();

		expect(response.status()).toBe(200);
		const created = await response.json();
		createdRequests.push({ id: created.id, apiOrigin });
		expect(created.id).toBeTruthy();
		expect(created.projectId ?? null).toBeNull();
		expect(created.email).toBe(email);

		await expect(membershipPage.successMessage).toBeVisible();
		await expect(membershipPage.dialog).toContainText(
			`Um email de confirmação foi enviado para o email ${email}`
		);

		// The request is stored, and the admin page can read it without a project
		const token = await adminToken(request, apiOrigin);
		const stored = await request.get(`${apiOrigin}/enroll/${created.id}`, {
			headers: { Authorization: `Bearer ${token}` }
		});
		expect(stored.status()).toBe(200);
		const storedRequest = await stored.json();
		expect(storedRequest.email).toBe(email);
		expect(storedRequest.projectId ?? null).toBeNull();
	});
});
