# Workspace map

## Regions

`WorkspacePage` composes one component per UI region; each region exposes its
panels and sections.

`(target)` = planned, not built yet · `(name)` = property name, e.g. `layersTab.search`

```
WorkspacePage
├── leftSidebar      LeftSidebarComponent
│   ├── mainMenu     main menu, file name
│   ├── pages        pages panel
│   ├── layersTab    layers tree, layer search (search)
│   ├── assetsTab    colors, typographies, components groups
│   └── tokens       sets, themes, tools, token types (target)
├── toolbar          ToolbarComponent (drawing tools); pathToolbar while editing a path
├── canvas           ViewportComponent (canvas actions, zoom); overlays: layoutOverlay,
│                    prototypeOverlay, gradientOverlay, gridEditor, textEditor
├── palettes         color palette, typography palette (target)
└── rightSidebar     RightSidebarComponent
    ├── designTab    Design tab: boolean, measures, radius, fill, stroke, text, blur,
    │                layoutContainer, layoutItem, gridCell, export sections
    ├── prototypeTab Prototype tab
    └── inspectTab   Inspect tab

Shared (pages/components/): ContextMenu, Modal, ExportSection, ExportModal, ColorPicker, ScrollableList
```

In specs on `demoAccountFileTest` (or a fixture that extends it), `workspacePage`,
`layersTab`, `assetsTab`, `toolbar`, `canvas`, `designTab`, `prototypeTab` and
`inspectTab` are fixtures: ask for them instead of walking the tree
(`designTab.measures`, not `workspacePage.rightSidebar.designTab.measures`).

## Target folder tree

```
pages/
  base-page.ts
  base-component.ts
  components/                      # shared across pages
    context-menu-component.ts
    modal-component.ts
    export-section-component.ts    # Design and Inspect tabs, view mode Inspect tab
    export-modal-component.ts      # Export selection / Export as PDF dialogs
    color-picker-component.ts
    scrollable-list-component.ts   # moved from workspace/left-sidebar/
  workspace/
    workspace-page.ts              # composes the regions below
    left-sidebar/
      left-sidebar-component.ts
      main-menu-component.ts
      pages-panel-component.ts
      layers-panel-component.ts
      assets/
      tokens/                      # existing sets/themes/tools components
    toolbar/
      toolbar-component.ts
      path-toolbar-component.ts    # path actions shown while editing a path
    viewport/
      viewport-component.ts
      path-overlay-component.ts    # nodes/segments drawn while editing a path
      prototype-overlay-component.ts # interaction arrows drawn in the Prototype tab
      layout-overlay-component.ts  # padding handles of the selected board with flex layout
      gradient-overlay-component.ts # stop handles on the gradient line of the selected shape's fill
      grid-editor-component.ts     # grid edit mode on the canvas
      text-editor-component.ts     # text being edited on the canvas
    palettes/
      color-palette-component.ts
      typography-palette-component.ts
    right-sidebar/
      right-sidebar-component.ts
      export-progress-component.ts # export progress in the right sidebar header
      design-tab/
        design-tab-component.ts
        boolean-section-component.ts
        measures-section-component.ts
        radius-section-component.ts
        fill-section-component.ts
        stroke/                    # section with child components gets a folder
          stroke-section-component.ts
          stroke-row-options-component.ts # one stroke: color, opacity, width, position, style
        blur-section-component.ts
        layout-container-section-component.ts # Layout section (flex/grid board)
        layout-item-section-component.ts      # Flex/Grid element section of a child
        grid-cell-section-component.ts        # Grid cell section (grid edit mode)
        text-section-component.ts
      prototype-tab/               # prototype tab + flow / interactions sections
      inspect-tab-component.ts
  view-mode/
    view-mode-page.ts              # own route, so a page
```

## Where legacy code moves

| Legacy file                                               | New home                                                                                                                                                                              |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `workspace/main-page.js`                                  | Canvas actions → `viewport/`; drawing tools → `toolbar/`; navigation, save state → `workspace-page.ts`; context menu → `components/context-menu-component.ts`                         |
| `workspace/design-panel-page.js`                          | One component per section under `right-sidebar/design-tab/`; done: stroke, blur, layout container, layout item, grid cell (the rest still have methods here)                          |
| `workspace/layers-panel-page.js`                          | `left-sidebar/layers-panel-component.ts` (drop `extends MainPage`)                                                                                                                    |
| `workspace/panels-features/pages-panel-page.ts`           | `left-sidebar/pages-panel-component.ts`                                                                                                                                               |
| `workspace/assets-panel-page.js`                          | `left-sidebar/assets/`                                                                                                                                                                |
| `workspace/tokens/*`                                      | `left-sidebar/tokens/` (file moves only)                                                                                                                                              |
| `workspace/left-sidebar/scrollable-list-component.ts`     | `components/scrollable-list-component.ts`                                                                                                                                             |
| `workspace/left-sidebar/layer-search-component.ts`        | Child of `layers-panel-component.ts` (done: `layersTab.search`)                                                                                                                       |
| `workspace/toolbar/toolbar-page.ts`                       | `toolbar/toolbar-component.ts` (`ToolbarComponent`, no longer `extends MainPage`)                                                                                                     |
| `workspace/toolbar/path-editor/path-editor-page.ts`       | Path toolbar → `toolbar/path-toolbar-component.ts` (root = `pathActionsBlock`, now in `MainPage`); `enterPathEditing`, `exitPathEditing`, `undo/redoUntilState` → `workspace-page.ts` |
| `workspace/toolbar/path-editor/path-overlay-component.ts` | `viewport/path-overlay-component.ts` (extends `BaseComponent`)                                                                                                                        |
| `workspace/toolbar/path-editor/path-geometry.ts`          | `helpers/path-geometry.ts`                                                                                                                                                            |
| `workspace/color-palette-page.js`                         | `palettes/color-palette-component.ts`                                                                                                                                                 |
| `workspace/prototype-panel-page.js` (done)                | Tab → `right-sidebar/prototype-tab/` (`PrototypeTabComponent` + Flow / Interactions sections); canvas arrows → `viewport/prototype-overlay-component.ts`                              |
| `workspace/inspect-panel-page.js`                         | `right-sidebar/inspect-tab-component.ts`                                                                                                                                              |
| `workspace/view-mode-page.js`                             | `pages/view-mode/view-mode-page.ts`                                                                                                                                                   |
| `workspace/design-panel/export-page.ts`                   | Export section → `components/export-section-component.ts`; Export selection / Export as PDF dialogs → `components/export-modal-component.ts`                                          |
| `workspace/main-menu/main-menu-page.ts`                   | `left-sidebar/main-menu-component.ts` (the menu renders inside the left sidebar, even where it overlaps the viewport)                                                                 |
| `workspace/main-menu/renderer-page.ts`                    | Menu items → `left-sidebar/main-menu-component.ts`; `toggleWebglRenderingViaMainMenu` → `workspace-page.ts` (spans main menu and canvas)                                              |

## Not decided yet

Place these where the code already is and flag it in the PR, rather than
guessing:

- History panel and Comments: right-sidebar panels or their own components on
  `WorkspacePage`.
- Plugins (`plugins-page.js`): a modal component under `components/` or a
  workspace component.
