# Test documents

Files that tests import into Penpot: `.penpot` files, design tokens (JSON, ZIP or a
folder) and a few broken files for error cases. Each folder groups them by purpose:

| Folder        | What goes there                                                 |
| ------------- | --------------------------------------------------------------- |
| `imports/`    | Files for the dashboard import flows (formats, upload errors)   |
| `components/` | Components and variants                                         |
| `shapes/`     | Shapes, paths, text and layers                                  |
| `tokens/`     | Design tokens, and `.penpot` files whose tests are about tokens |
| `libraries/`  | Files that tests import as a shared library                     |
| `archive/`    | Files no test uses any more, kept so they aren't lost           |

**Adding a file:** put it in the folder for its purpose, reference it as
`documents/<folder>/<file>` and add a row below. A `.penpot` file can open in the
editor with `demoAccountFileTest.use({ penpotFile: 'documents/<folder>/<file>.penpot' })`,
or be imported through the dashboard.

**File names show up in tests.** The API import (`penpotFile`) sends the file name
without `.penpot` as the file's name, and legacy (pre-ZIP) files take their name
from it when imported through the dashboard. Renaming a file can therefore change
what tests assert or what snapshots show.

"Name in Penpot" is the file name stored inside a ZIP `.penpot` file; legacy files
are a binary format that can't be inspected outside Penpot.

## imports/

| File                                     | Contents                                                                                                                                  | Used by                                     | Origin          |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | --------------- |
| `QA test file v1.penpot`                 | Legacy binary format                                                                                                                      | `dashboard/dashboard-import.spec.ts` (71)   | 8f1b4c1e (#207) |
| `QA new test file.penpot`                | Name in Penpot "QA new test file". One page: Rectangle, Ellipse, Board                                                                    | `dashboard/dashboard-import.spec.ts` (1919) | 27ea8b3f (#187) |
| `hand-made-icons-by-cocomaterial.penpot` | Name in Penpot "Hand-Made Icons by cocomaterial". Cover and Icons pages, 224 components. Import fails with "We couldn't verify this file" | `dashboard/dashboard-import.spec.ts` (2239) | 19ebd5f1 (#206) |

## components/

| File                                 | Contents                                                                                                                        | Used by                                                                                                                                               | Origin   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `figure.penpot`                      | Name in Penpot "Figure". 9 components `Figure / <Ellipse, Rectangle, Arrow> / <Yellow, Blue, Green>`                            | `components/variants/variants-property.spec.ts` (2441, 2444, 2450, 2452, 2453), `components/variants/connection-with-child-components.spec.ts` (2433) | 95fd65ee |
| `swap.penpot`                        | Name in Penpot "New File 16". 12 components (Ellipse, Rectangle, Arrow)                                                         | `components/variants/variants-property.spec.ts` (2453)                                                                                                | 95fd65ee |
| `bulk-less-happy.penpot`             | Name in Penpot "bulk-less-happy". 12 button components `Form / button / <primary, secondary> / …`, including a "deprecated" one | `components/variants/variants-property.spec.ts` (2443)                                                                                                | 95fd65ee |
| `text-components-propagation.penpot` | Name in Penpot "Propagation of text components I". Boards A and B, "Text component" and an "Unchanged copy"                     | `components/main-components/update-main-components.spec.ts` (3256)                                                                                    | 0def1c1d |

## shapes/

| File                          | Contents                                                                                                                                                                 | Used by                                                                                      | Origin           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ---------------- |
| `straight-curved-path.penpot` | Name in Penpot "staight-curved-path". One closed path "Path" with straight and curved segments (see `tests/composition/path/straight-curved-path.ts`)                    | `pathEditorTest` in `composition/path/path-fixture.ts`: the `path-editor-*.spec.ts` specs    | dd623752 (#936)  |
| `text-pasting.penpot`         | Name in Penpot "Text Pasting". Pages "Setup A - Formatted source text" and "Setup B - Source + Work Sans red text"                                                       | `composition/text/text-paste.spec.ts` (4013, 4014)                                           | e629c1a4 (#1002) |
| `sidebar_scroll_tabs.penpot`  | Name in Penpot "7440_file1". Boards "Layer 01", "Layer 02"… (160 layers, 80 components), enough to scroll the layers panel                                               | `panels-features/panels-features-layers-panel.spec.ts` (3796, 3798)                          | 53e15968         |
| `test_exporter_file.penpot`   | Name in Penpot "test_exporter_file". Pages Boards, Masks, Shadows, Strokes, Blurs, Images, Text and PDF pages (see `tests/panels-features/export/test-exporter-file.ts`) | `exportTest` in `panels-features/export/export-fixture.ts`: the `export-svg-*.spec.ts` specs | febb3964 (#944)  |

## tokens/

| File                                        | Contents                                                                                                               | Used by                                                                                                                                                                                     | Origin          |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `tokens-example.json`                       | 277 tokens in many sets (`global/…`, `alias/…`, `components/…`), with themes                                           | `tokens/import.spec.ts` (2213), `tokens/export.spec.ts` (2217), `tokens/token-types/color-token.spec.ts` (3547)                                                                             | c070d2f7        |
| `tokens-for-each-category.json`             | Set "Global" with tokens of every type (50), with themes                                                               | `tokens/object-specific.spec.ts` (2374, 2382, 2383, 2385, 2386), `tokens/tokens-autocomplete-combobox.spec.ts` (3055, 3063, 3064), `tokens/tokens-in-design-tab.spec.ts` (2865, 2873, 2905) | c070d2f7        |
| `tokens-with-sets.json`                     | Sets Foundations, Light, Light Compact and Dark, with themes                                                           | `tokens/token-group/token-group-options.spec.ts` (2839)                                                                                                                                     | ba5e88f8 (#622) |
| `duplicating_token_groups.json`             | One set with a token group to duplicate, with themes                                                                   | `tokens/token-group/token-group-options.spec.ts` (2835)                                                                                                                                     | 07d3e02b        |
| `stitches-tokens.json`                      | 10 color tokens in the Stitches format                                                                                 | `tokens/import.spec.ts` (2293)                                                                                                                                                              | 19ebd5f1 (#206) |
| `import-tokens-error-format.json`           | Invalid JSON (missing comma)                                                                                           | `tokens/import.spec.ts` (2240)                                                                                                                                                              | 631c0027 (#219) |
| `import-tokens-error-naming.json`           | One token with an invalid name                                                                                         | `tokens/import.spec.ts` (2240)                                                                                                                                                              | 631c0027 (#219) |
| `tokens-folder-example/`                    | Multi-file folder: `$metadata.json`, `$themes.json`, `mode/light.json`, `mode/dark.json`                               | `tokens/import.spec.ts` (2252), `tokens/export.spec.ts` (2265)                                                                                                                              | 116c1339        |
| `tokens-single-file.zip`                    | One JSON file with sets and themes                                                                                     | `tokens/import.spec.ts` (2375)                                                                                                                                                              | c070d2f7        |
| `tokens-multifile.zip`                      | One file per set (`alias/…`, `components/…`, …), with `$metadata.json` and `$themes.json`                              | `tokens/import.spec.ts` (2376)                                                                                                                                                              | c070d2f7        |
| `tokens-multifile-with-skipped-tokens.zip`  | Files "First set" and "Second set", with tokens the import skips                                                       | `tokens/import.spec.ts` (2377)                                                                                                                                                              | c070d2f7        |
| `tokens-invalid.zip`                        | Empty ZIP                                                                                                              | `tokens/import.spec.ts` (2384)                                                                                                                                                              | c070d2f7        |
| `penpot-file-with-tokens.penpot`            | Name in Penpot "⚙️ Design Tokens Starter Set \| Edited". Token sets and themes, 270 components, 17 typographies (6 MB) | `tokens/import.spec.ts` (2221)                                                                                                                                                              | ad70a3e6 (#195) |
| `2721.penpot`                               | Name in Penpot "2721". Board, Rectangle and two ellipses, and tokens                                                   | `tokens/rename-and-remap.spec.ts` (2721)                                                                                                                                                    | c179b534        |
| `num-inputs-in-set-themes.penpot`           | Name in Penpot "num inputs in set/themes". A Rectangle and tokens in sets and themes                                   | `tokens/tokens-in-design-tab.spec.ts` (2891, 2893)                                                                                                                                          | a076bb8f (#623) |
| `copy_paste_token_properties_layout.penpot` | Name in Penpot "copy/paste properties". Boards 1 and 2 and two texts, with tokens                                      | `action-menu/copy-paste-properties.spec.ts` (3679, 3680)                                                                                                                                    | cf510d3f        |
| `detach-tokens.penpot`                      | Name in Penpot "11887_file2". Empty page, and tokens                                                                   | `tokens/token-types/typography-tokens.spec.ts` (3989)                                                                                                                                       | b8c4c569        |
| `stroke-per-side-test-file.penpot`          | Name in Penpot "9854_file4". "Target" rectangle, boards A, B, C, "Tokens board" and "Mixed tokens board"               | `panels-features/stroke/stroke-per-side.spec.ts` (3808), `tokens/token-types/stroke-width-per-side-token.spec.ts` (3823)                                                                    | 6ae14a31        |

## libraries/

| File               | Contents                                                                 | Used by                                                  | Origin          |
| ------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------- | --------------- |
| `library-a.penpot` | Name in Penpot "Library A". 2 components and tokens with sets and themes | `tokens/library-tokens.spec.ts` (2845, 3862, 3868, 3880) | 52ece959 (#933) |

## archive/

No test uses these files. They are kept so they can be reused; the last column
says when code last referenced them.

| File                                                     | Contents                                                                                         | Origin          | Last used                                             |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------- | ----------------------------------------------------- |
| `Firefox.penpot`                                         | Legacy binary format                                                                             | aa655131        | Never referenced in code                              |
| `Shape Transform_ Deeply nested.penpot`                  | Legacy binary format                                                                             | aa655131        | Never referenced in code                              |
| `Shape Transform_ Multiple objects.penpot`               | Legacy binary format                                                                             | aa655131        | Never referenced in code                              |
| `Shape Transform_ Single object.penpot`                  | Legacy binary format                                                                             | aa655131        | Never referenced in code                              |
| `QA test file.penpot`                                    | Legacy binary format                                                                             | 8aaa22c8        | Never referenced in code                              |
| `Penpot - Design System v2.0.penpot`                     | Legacy binary format (9.6 MB)                                                                    | 290de360        | Removed with the performance tests in 3c4cf21a (#770) |
| `QA new path file.penpot`                                | Name in Penpot "New File 1". One path                                                            | b5ea42e1        | Removed from `dashboard-files` in c0b492c9 (#473)     |
| `fluid-typescale-tokens-1.json`                          | 93 tokens: font scale, font size, viewport                                                       | 0def1c1d        | Removed in 02a2b53a                                   |
| `shared-library-rectangle-with-set-themes-tokens.penpot` | Name in Penpot "Rectangle with set and theme tokens". A Rectangle with tokens in sets and themes | a79771b2 (#614) | Removed in 52ece959 (#933)                            |
