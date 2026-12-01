import { Locator, Page } from '@playwright/test';

class UpdatePost {
	readonly root: Locator;
	readonly title: Locator;

	constructor(root: Locator, title: string) {
		this.root = root;
		this.title = root.getByText(title, { exact: true });
	}

	formatted(tag: 'strong' | 'em', text: string) {
		return this.root.locator(tag, { hasText: text });
	}

	link(name: string) {
		return this.root.getByRole('link', { name, exact: true });
	}
}

export class UpdatesPage {
	readonly page: Page;
	readonly heading: Locator;

	constructor(page: Page) {
		this.page = page;
		// The text is "atualizações", capitalised with CSS
		this.heading = page.getByRole('heading', { name: /^atualizações$/i, level: 1 });
	}

	async goto(id?: string) {
		await this.page.goto(id ? `/updates#post-${id}` : '/updates');
	}

	/** Each post is rendered with the id `post-<update id>`. */
	post(id: string, title: string) {
		return new UpdatePost(this.page.locator(`#post-${id}`), title);
	}
}
