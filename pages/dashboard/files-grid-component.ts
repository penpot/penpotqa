import { BaseComponent } from '@pages/base-component';
import { type Download, expect, type Locator, type Page } from '@playwright/test';
import AdmZip from 'adm-zip';

/** Asset names listed in each section of a library card on the Libraries page. */
export type LibraryCardAssets = {
  components?: string[];
  colors?: string[];
  typographies?: string[];
};

/**
 * Grid of file cards in a dashboard section (Drafts, a project, Projects,
 * Libraries).
 * Most file actions still live in DashboardPage and move here progressively.
 */
export class FilesGridComponent extends BaseComponent {
  readonly fileCards: Locator;
  /** Status icon of the "Export files" dialog, shown once the files are exported. */
  readonly exportDoneIcon: Locator;
  /** Button that closes the "Export files" dialog. */
  readonly exportDoneButton: Locator;

  constructor(page: Page) {
    // The grid has no role or test id, so it is found by class
    super(page, page.locator('[class*="dashboard_grid__dashboard-grid"]'));
    this.fileCards = this.root.getByRole('button');
    // The "Export files" dialog renders outside the grid; its icon has no role or label
    this.exportDoneIcon = page.locator('use[href="#icon-status-tick"]');
    this.exportDoneButton = page.getByRole('button', { name: 'Done', exact: true });
  }

  /**
   * Returns the card of a file, labelled with its name.
   * @param fileName Name of the file.
   * @returns The card of the file.
   */
  getFileCard(fileName: string): Locator {
    return this.root.getByRole('button', { name: fileName, exact: true });
  }

  /**
   * Thumbnail image of a file card, for snapshots of the file preview.
   * @param fileName File name exactly as shown on its card.
   * @returns The card's thumbnail image.
   */
  getFileThumbnail(fileName: string): Locator {
    return this.getFileCard(fileName).getByRole('img');
  }

  /**
   * Waits until a file card shows a new, loaded thumbnail. Back on the dashboard after an
   * edit, the card keeps the old image until the new thumbnail is generated.
   * @param fileName File name exactly as shown on its card.
   * @param previousSource src of the thumbnail before the edit, or null when there was none.
   * @returns src of the new thumbnail, to pass as previousSource after the next edit.
   */
  async waitForNewFileThumbnail(
    fileName: string,
    previousSource: string | null,
  ): Promise<string | null> {
    const thumbnail = this.getFileThumbnail(fileName);
    await expect(
      thumbnail,
      `Thumbnail of "${fileName}" is regenerated`,
    ).not.toHaveAttribute('src', previousSource ?? '');
    await expect
      .poll(
        () =>
          thumbnail.evaluate(
            (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
          ),
        { message: `Thumbnail of "${fileName}" is loaded` },
      )
      .toBe(true);
    return thumbnail.getAttribute('src');
  }

  /**
   * Opens the "Unpublish library" modal of a shared library from the "Options"
   * menu of its card.
   * @param fileName Name of the library file.
   */
  async openUnpublishLibraryModalViaOptions(fileName: string) {
    const card = this.getFileCard(fileName);
    // The "Options" button only shows while the card is hovered
    await card.hover();
    await card.getByRole('button', { name: 'Options' }).click();
    await this.page
      .getByTestId('file-shared-toggle')
      .filter({ hasText: 'Unpublish' })
      .click();
  }

  /**
   * Checks the sections of a library card on the Libraries page: each one's
   * title with its asset count, e.g. "Colors (1)", and the names it lists. Only
   * the sections passed are checked. The card lists only the first few assets
   * of each section, so pass small libraries.
   * @param fileName Name of the library file.
   * @param assets Asset names per section, in any order, e.g.
   *   `{ colors: ['#7d8cb7'] }`.
   */
  async checkLibraryCardAssets(fileName: string, assets: LibraryCardAssets) {
    const sectionTitles = {
      components: 'Components',
      colors: 'Colors',
      typographies: 'Typographies',
    } as const;
    const card = this.getFileCard(fileName);
    for (const [key, names] of Object.entries(assets) as [
      keyof LibraryCardAssets,
      string[],
    ][]) {
      const title = sectionTitles[key];
      // The sections have no role or label, so they are found by class
      const section = card
        .locator('[class*="library-asset-section"]')
        .filter({ has: this.page.getByText(title, { exact: true }) });
      // The count in the title also catches assets listed beyond the expected ones
      await expect(
        section.getByText(new RegExp(`^${title}\\s\\(${names.length}\\)$`)),
        `Library "${fileName}" card shows "${title} (${names.length})"`,
      ).toBeVisible();
      for (const name of names) {
        await expect(
          section.getByText(name, { exact: true }),
          `Library "${fileName}" card lists "${name}" under ${title}`,
        ).toBeVisible();
      }
    }
  }

  /**
   * Downloads the selected files as .penpot from the right-click menu of the first one and closes the dialog.
   * @param fileNames Names of the selected files; the first one's card is right-clicked.
   * @returns One download per file.
   */
  async downloadSelectedFilesViaRightClick(
    fileNames: string[],
  ): Promise<Download[]> {
    const count = fileNames.length;
    const downloads: Download[] = [];
    const onDownload = (download: Download) => downloads.push(download);
    this.page.on('download', onDownload);
    try {
      await this.fileCards
        .filter({ has: this.page.getByText(fileNames[0], { exact: true }) })
        .click({ button: 'right' });
      await this.page
        .getByRole('menuitem', { name: `Download ${count} Penpot files (.penpot)` })
        .click();
      await expect(
        this.exportDoneIcon.first(),
        'Export files dialog confirms the export',
      ).toBeVisible();
      await expect
        .poll(() => downloads.length, { message: `${count} files are downloaded` })
        .toBe(count);
    } finally {
      this.page.off('download', onDownload);
    }
    await this.exportDoneButton.click();
    return downloads;
  }

  /**
   * Checks the .penpot file names and that each is a zip with a manifest.json.
   * @param downloads The downloads.
   * @param fileNames Expected file names without extension, in any order.
   */
  async checkDownloadedPenpotFiles(downloads: Download[], fileNames: string[]) {
    expect(
      downloads.map((download) => download.suggestedFilename()).sort(),
      'Downloaded .penpot files',
    ).toEqual(fileNames.map((name) => `${name}.penpot`).sort());
    for (const download of downloads) {
      const zip = new AdmZip(await download.path());
      expect(
        zip.getEntries().map((entry) => entry.entryName),
        `${download.suggestedFilename()} is a zip with a manifest.json`,
      ).toContain('manifest.json');
    }
  }
}
