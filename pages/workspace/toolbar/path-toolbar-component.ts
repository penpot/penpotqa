import { BaseComponent } from '@pages/base-component';
import { PathToolbarAction } from '@pages/workspace/toolbar/path-editor/path-editor-page';
import { type Locator, type Page } from '@playwright/test';

/**
 * Path toolbar shown at the top of the viewport while a path is being edited
 * (Draw/Move nodes, the node actions and Snap nodes). It has no role, label or
 * test id of its own, so its root is the viewport, where its button names are
 * unique. Most of its actions still live in PathEditorPage and move here
 * progressively.
 */
export class PathToolbarComponent extends BaseComponent {
  readonly snapNodesButton: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.snapNodesButton = root.getByRole('button', {
      name: PathToolbarAction.SnapNodes,
      exact: true,
    });
  }

  /** Toggles node snapping (on by default) with the "Snap nodes" button. */
  async clickSnapNodesButton() {
    await this.snapNodesButton.click();
  }
}
