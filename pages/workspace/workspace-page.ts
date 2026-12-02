import { BasePage } from '@pages/base-page';
import { ColorPickerComponent } from '@pages/components/color-picker-component';
import { ContextMenuComponent } from '@pages/components/context-menu-component';
import { ExportModalComponent } from '@pages/components/export-modal-component';
import { FilesGridComponent } from '@pages/dashboard/files-grid-component';
import { FileRestoredModalComponent } from '@pages/workspace/file-restored-modal-component';
import { LeftSidebarComponent } from '@pages/workspace/left-sidebar/left-sidebar-component';
import { MainPage } from '@pages/workspace/main-page';
import { type LayerPosition } from '@pages/workspace/right-sidebar/design-tab/measures-section-component';
import { type TextTypography } from '@pages/workspace/right-sidebar/design-tab/text-section-component';
import { RightSidebarComponent } from '@pages/workspace/right-sidebar/right-sidebar-component';
import { ToolbarComponent } from '@pages/workspace/toolbar/toolbar-component';
import { GridEditorComponent } from '@pages/workspace/viewport/grid-editor-component';
import { PrototypeOverlayComponent } from '@pages/workspace/viewport/prototype-overlay-component';
import { TextEditorComponent } from '@pages/workspace/viewport/text-editor-component';
import {
  type CanvasPoint,
  ViewportComponent,
} from '@pages/workspace/viewport/viewport-component';
import { expect, type Locator, type Page, test } from '@playwright/test';

/** A range of a text, by character offset, with its expected styles. */
export type TextRangeStyle = {
  /** Name for the report, e.g. the word in the range. */
  label: string;
  start: number;
  length: number;
  typography: TextTypography;
  /** Name of the image fill the Fill section shows, if the range has one. */
  imageFill?: string;
};

/** The file workspace. Exposes one component per UI region. */
export class WorkspacePage extends BasePage {
  // Sidebars
  readonly leftSidebar: LeftSidebarComponent;
  readonly rightSidebar: RightSidebarComponent;

  // Toolbar
  readonly toolbar: ToolbarComponent;

  // Viewport: the canvas and what is drawn over it
  readonly canvas: ViewportComponent;
  readonly gridEditor: GridEditorComponent;
  readonly prototypeOverlay: PrototypeOverlayComponent;
  readonly textEditor: TextEditorComponent;
  /** Canvas the WebGL renderer draws the shapes on; absent with the classic renderer. */
  readonly webglCanvas: Locator;
  /** SVG the classic renderer draws the shapes in; absent with the WebGL renderer. */
  readonly classicRenderSvg: Locator;

  // Menus and dialogs shown over the workspace
  readonly contextMenu: ContextMenuComponent;
  readonly colorPicker: ColorPickerComponent;
  readonly exportModal: ExportModalComponent;
  readonly fileRestoredModal: FileRestoredModalComponent;

  // Legacy page and dashboard grid used to leave the file
  readonly mainPage: MainPage;
  readonly filesGrid: FilesGridComponent;

  constructor(page: Page) {
    super(page);
    // Sidebars
    this.leftSidebar = new LeftSidebarComponent(
      page,
      page.getByTestId('left-sidebar'),
    );
    this.rightSidebar = new RightSidebarComponent(
      page,
      page.getByTestId('right-sidebar'),
    );

    // Toolbar
    this.toolbar = new ToolbarComponent(
      page,
      page.getByRole('toolbar', { name: 'Drawing tools' }),
    );

    // Viewport
    this.canvas = new ViewportComponent(page, page.getByTestId('viewport'));
    this.gridEditor = new GridEditorComponent(page, page.getByTestId('viewport'));
    this.prototypeOverlay = new PrototypeOverlayComponent(
      page,
      page.getByTestId('viewport'),
    );
    this.textEditor = new TextEditorComponent(
      page,
      page.getByTestId('text-editor-container'),
    );
    this.webglCanvas = page.getByTestId('canvas-wasm-shapes');
    // Both renderers draw into an element with id "render": a canvas or an svg
    this.classicRenderSvg = page.getByTestId('viewport').locator('svg#render');

    // Menus and dialogs
    this.contextMenu = new ContextMenuComponent(page);
    this.colorPicker = new ColorPickerComponent(page);
    this.exportModal = new ExportModalComponent(page);
    this.fileRestoredModal = new FileRestoredModalComponent(page);

    // Leaving the file
    this.mainPage = new MainPage(page);
    this.filesGrid = new FilesGridComponent(page);
  }

  /**
   * Goes back to the dashboard through the Penpot logo and waits until the file card
   * shows a new thumbnail, already loaded.
   * @param fileName Name of the file card.
   * @param previousSource `src` of the thumbnail before the change, or null if there
   *   was none yet.
   * @returns The `src` of the new thumbnail, to pass on the next call.
   */
  async goToDashboardAndWaitForNewThumbnail(
    fileName: string,
    previousSource: string | null,
  ): Promise<string | null> {
    await this.mainPage.clickPencilBoxButton();
    return this.filesGrid.waitForNewFileThumbnail(fileName, previousSource);
  }

  /**
   * Checks whether the "Image copied to the clipboard" toast (after "Copy as image") is shown.
   * @param visible Expected state; default true.
   */
  async checkImageCopiedToastIsVisible(visible = true) {
    await expect(
      this.imageCopiedToClipboardMessage,
      `"Image copied to the clipboard" toast is ${visible ? '' : 'not '}visible`,
    ).toBeVisible({ visible });
  }

  // ---------------------------------------------------------------------------
  // Renderer
  // ---------------------------------------------------------------------------

  /**
   * Toggles "WebGL rendering (beta)" in Main menu > Preferences. The workspace
   * reloads with the other renderer and the selection is cleared, so pending
   * changes are saved first (they would be lost otherwise).
   * @param enabled `true` to enable WebGL rendering, `false` to disable it.
   */
  async toggleWebglRenderingViaMainMenu(enabled: boolean) {
    const { mainMenu } = this.leftSidebar;
    await this.waitForChangeIsSaved();
    await mainMenu.clickMainMenuButton();
    await mainMenu.hoverPreferencesMainMenuItem();
    await mainMenu.checkWebglRenderingMenuSubItem(enabled ? 'Enable' : 'Disable');
    await mainMenu.clickWebglRenderingMenuSubItem();
    await this.checkActiveRenderer(enabled);
  }

  /**
   * Checks which renderer draws the canvas: waits for the active renderer's own
   * drawing surface (WebGL canvas or classic SVG), so it can't pass while the
   * workspace is still loading, then checks the other one is absent.
   * @param webgl `true` for the WebGL renderer, `false` for the classic one.
   */
  async checkActiveRenderer(webgl: boolean) {
    const [active, inactive] = webgl
      ? [this.webglCanvas, this.classicRenderSvg]
      : [this.classicRenderSvg, this.webglCanvas];
    const renderer = webgl ? 'WebGL' : 'classic';
    // Opening a file, or switching renderer, can take longer than the default
    await expect(
      active,
      `Canvas is drawn with the ${renderer} renderer`,
    ).toBeVisible({ timeout: 30000 });
    await expect(inactive, `Only the ${renderer} renderer is drawing`).toHaveCount(
      0,
    );
  }

  // ---------------------------------------------------------------------------
  // Snapping
  // ---------------------------------------------------------------------------

  /**
   * Drops the selected shape with its top-left corner `gap` px right of and below a
   * point, e.g. where two guides cross. It comes from below-right of the point: a
   * shape that crosses a guide on its way there doesn't snap to it.
   * @param point Point to drop it near, relative to the canvas.
   * @param gap How far right of and below the point its top-left corner is dropped.
   */
  async dropSelectionNear(point: CanvasPoint, gap: number) {
    const centerOf = (box: {
      x: number;
      y: number;
      width: number;
      height: number;
    }) => ({
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
    });
    const start = await this.canvas.getSelectionBox();
    await this.canvas.dragShape(centerOf(start), {
      x: point.x + 60 + start.width / 2,
      y: point.y + 60 + start.height / 2,
    });
    await this.waitForChangeIsSaved();
    const shape = await this.canvas.getSelectionBox();
    await this.canvas.dragShape(centerOf(shape), {
      x: point.x + gap + shape.width / 2,
      y: point.y + gap + shape.height / 2,
    });
    await this.waitForChangeIsSaved();
  }

  /**
   * Checks in Main menu > Preferences whether shapes snap to ruler guides, then
   * closes the menu.
   * @param enabled `true` if shapes snap to ruler guides, `false` if they don't.
   */
  async checkSnapToRulerGuides(enabled: boolean) {
    const { mainMenu } = this.leftSidebar;
    await mainMenu.clickMainMenuButton();
    await mainMenu.hoverPreferencesMainMenuItem();
    await mainMenu.checkSnapToRulerGuidesMenuSubItem(enabled);
    await mainMenu.closeMainMenu();
  }

  // ---------------------------------------------------------------------------
  // Layers
  // ---------------------------------------------------------------------------

  /**
   * Checks the position of several layers: selects each one in the Layers panel and reads
   * its X axis / Y axis in the Design tab. The last one stays selected.
   * @param positions Expected position by layer name, e.g. { Ellipse: { x: 0, y: 100 } }.
   */
  async checkLayerPositions(positions: Record<string, LayerPosition>) {
    for (const [name, position] of Object.entries(positions)) {
      await this.leftSidebar.layers.selectLayer(name);
      await this.rightSidebar.design.measures.checkPosition(position);
    }
  }

  // ---------------------------------------------------------------------------
  // Text
  // ---------------------------------------------------------------------------

  /** Opens the editor on the selected text, selects all of it and copies it. */
  async copyAllText() {
    await this.clickOnEnter();
    await this.textEditor.selectAll();
    await this.textEditor.copySelection();
  }

  /**
   * Opens the editor on the selected text and checks the typography (and image fill)
   * of several ranges, walking the text from start to end in one pass.
   * @param ranges Ranges by character offset with their expected styles.
   */
  async checkTextRangeStyles(ranges: TextRangeStyle[]) {
    const { text, fill } = this.rightSidebar.design;
    // Opening the decoration options takes the focus, so it's done before editing
    await text.openOptions();
    await this.clickOnEnter();
    let selectionEnd: number | undefined;
    for (const { label, start, length, typography, imageFill } of [...ranges].sort(
      (a, b) => a.start - b.start,
    )) {
      await test.step(`"${label}" has its style`, async () => {
        selectionEnd === undefined
          ? await this.textEditor.selectTextRange(start, length)
          : await this.textEditor.selectNextTextRange(start - selectionEnd, length);
        selectionEnd = start + length;
        await text.checkTypography(typography);
        if (imageFill) await fill.checkImageFillIsVisible(imageFill);
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Clipboard
  // ---------------------------------------------------------------------------

  /**
   * Checks which layers the CSS in the clipboard has (each block starts with a
   * comment with the layer name, e.g. a Board comment followed by its .board-… class).
   * @param layerNames Expected layer names, in clipboard order.
   */
  async checkCopiedCssLayers(layerNames: string[]) {
    await expect
      .poll(
        async () => {
          const css = await this.page.evaluate(() => navigator.clipboard.readText());
          return [...css.matchAll(/^\/\* (.+) \*\/$/gm)].map(([, name]) => name);
        },
        { message: `Copied CSS has the layers ${layerNames.join(', ')}` },
      )
      .toEqual(layerNames);
  }
}
