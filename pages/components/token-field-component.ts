import { BaseComponent } from '@pages/base-component';
import { expect, type Locator, type Page } from '@playwright/test';

/**
 * A Design tab field that can hold a token (Width, Radius, Row gap…): it shows a token
 * pill when a token is applied, and its input otherwise.
 */
export class TokenFieldComponent extends BaseComponent {
  readonly label: string;
  readonly tokenPill: Locator;
  readonly input: Locator;

  /**
   * @param page The page.
   * @param root The field container, labelled with the field's name.
   * @param label The field's name, for the assertion messages (e.g. 'Width').
   */
  constructor(page: Page, root: Locator, label: string) {
    super(page, root);
    this.label = label;
    // The pill is a button that only its class tells apart from the field's other buttons
    this.tokenPill = root
      .getByRole('button')
      .and(page.locator('[class*="token_field__pill"]'));
    this.input = root.locator('input');
  }

  /**
   * Checks the field shows the expected token or value: the token pill text if a
   * token is applied, or the input value otherwise.
   * @param value Expected token name or numeric value.
   */
  async checkValue(value: string) {
    await expect(
      this.tokenPill.or(this.input).first(),
      `"${this.label}" field (token pill or input) is visible`,
    ).toBeVisible();

    // Right after a token is applied the input still shows for a moment before the pill
    await expect(async () => {
      if (await this.tokenPill.isVisible()) {
        await expect(
          this.tokenPill,
          `"${this.label}" token pill shows "${value}"`,
        ).toHaveText(value, { timeout: 1000 });
      } else {
        await expect(
          this.input,
          `"${this.label}" input has value "${value}"`,
        ).toHaveValue(value, { timeout: 1000 });
      }
    }).toPass({ timeout: 15000 });
  }
}
