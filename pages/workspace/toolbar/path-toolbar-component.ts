import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page } from '@playwright/test';

/** Actions of the path toolbar, by their button title, in display order. */
export const PathToolbarAction = {
  DrawNodes: 'Draw nodes (P)',
  MoveNodes: 'Move nodes (M)',
  MergeNodes: 'Merge nodes (Ctrl+J)',
  JoinNodes: 'Join nodes (J)',
  SeparateNodes: 'Separate nodes (K)',
  ToCorner: 'To corner (X)',
  ToCurve: 'To curve (C)',
  // Dropdown holding the Equal/Aligned/Independent modes (collapsed).
  HandlerBehaviour: 'Handler behaviour',
  SnapNodes: "Snap nodes (Ctrl+')",
} as const;

export type PathToolbarActionName =
  (typeof PathToolbarAction)[keyof typeof PathToolbarAction];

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
