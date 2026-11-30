import { BaseComponent } from '@pages/base-component';
import { McpMenuComponent } from '@pages/components/mcp-menu-component';
import { type FileChooser, type Locator, type Page } from '@playwright/test';

/**
 * Drawing toolbar at the top of the viewport. Its drawing tools still live in
 * MainPage (and ToolbarPage) and move here progressively.
 */
export class ToolbarComponent extends BaseComponent {
  readonly mcpMenu: McpMenuComponent;
  /**
   * The name ends with the tool's shortcut, which depends on the OS:
   * "Image (Shift+K)" on Linux and Windows, "Image (⇧K)" on macOS.
   */
  readonly imageButton: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.mcpMenu = new McpMenuComponent(page, root);
    this.imageButton = root.getByRole('button', { name: /^Image \(/ });
  }

  /**
   * Clicks the Image tool and waits for the file explorer it opens.
   * @returns The file explorer, to pick the image with `setFiles()`.
   */
  async openImageFileExplorer(): Promise<FileChooser> {
    const fileChooserPromise = this.page.waitForEvent('filechooser');
    await this.imageButton.click();
    return fileChooserPromise;
  }

  /**
   * Presses Shift+K (Image tool shortcut) and waits for the file explorer it opens.
   * @returns The file explorer, to pick the image with `setFiles()`.
   */
  async openImageFileExplorerWithShortcut(): Promise<FileChooser> {
    const fileChooserPromise = this.page.waitForEvent('filechooser');
    await this.page.keyboard.press('Shift+K');
    return fileChooserPromise;
  }
}
