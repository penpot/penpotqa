# Penpot change → penpotqa tests

A starting map from what a Penpot change touches to the folders in `tests/`
that exercise it. The Penpot paths are approximate (directory level, they
move between releases). When a path isn't here, map the change by the
feature it affects and search the specs by keyword. If this file stops
matching the repo, trust the repo and fix the file.

`tests/enterprise/` is never suggested to devs (separate project, needs
licenses, SSO and Stripe).

## By feature

| Feature / UI area                              | Penpot code (approximate)                                                         | penpotqa tests                                                                                                     |
| ---------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Shapes: rectangle, ellipse, board, line, arrow | `main/ui/workspace/shapes`, `main/data/workspace` (drawing), `common/types/shape` | `tests/composition/composition-*.spec.ts`                                                                          |
| Paths, curves, booleans, stroke to path        | `main/ui/workspace/shapes/path`, `common/.../path`, `bool`                        | `tests/composition/path`, `composition-boolean`, `composition-curve`, `composition-stroke-to-path`                 |
| Text and typographies                          | `main/ui/workspace/shapes/text`, `text` menus, `common/types/text`                | `tests/composition/text`, `tests/panels-features/text`, `tests/assets/assets-typographies.spec.ts`                 |
| Images                                         | media upload, `main/data/workspace/media`                                         | `tests/composition/image`                                                                                          |
| Flex layout                                    | `sidebar/options/menus/layout_container`, `layout_item`, `common/geom/.../flex`   | `tests/composition/layouts/flex`                                                                                   |
| Grid layout                                    | `sidebar/options/menus/layout_container`, `grid_cell`, `common/geom/.../grid`     | `tests/composition/layouts/grid`                                                                                   |
| Fill, stroke, blur, shadow                     | `sidebar/options/menus/fill`, `stroke`, `blur`, `shadow`                          | `tests/panels-features/panels-features-fill.spec.ts`, `tests/panels-features/stroke`, `tests/panels-features/blur` |
| Color picker, gradients, eyedropper            | `main/ui/workspace/colorpicker`                                                   | `tests/color`                                                                                                      |
| Numeric inputs, measures                       | `main/ui/components/numeric_input`, `measures` menu                               | `tests/panels-features/number-input-drag.spec.ts`                                                                  |
| Layers panel, pages                            | `main/ui/workspace/sidebar/layers`, `sitemap`                                     | `tests/panels-features/panels-features-layers-panel.spec.ts`, `panels-features-pages.spec.ts`                      |
| Guides, rulers, zoom                           | `main/ui/workspace/viewport` (guides, rulers), zoom                               | `tests/panels-features/panels-features-guides.spec.ts`, `panels-features-zoom.spec.ts`                             |
| Export                                         | `sidebar/options/menus/exports`, `worker/exports`, exporter                       | `tests/panels-features/export`                                                                                     |
| History, undo                                  | `main/ui/workspace/sidebar/history`, `main/data/workspace/undo`                   | `tests/panels-features/history`                                                                                    |
| Main menu                                      | `main/ui/workspace/main_menu`                                                     | `tests/panels-features/main-menu`                                                                                  |
| Prototype, interactions                        | `sidebar/options/menus/interactions`, `prototype`                                 | `tests/panels-features/prototype`, `tests/view-mode/view-mode-navigation.spec.ts`                                  |
| Inspect tab and code                           | `main/ui/inspect`                                                                 | `tests/panels-features/panels-features-inspect.spec.ts`, `tests/view-mode/view-mode-inspect.spec.ts`               |
| Context menu, copy/paste, shortcuts            | `main/ui/workspace/context_menu`, `main/data/workspace/clipboard`, shortcuts      | `tests/action-menu`                                                                                                |
| Components, variants                           | `main/data/workspace/libraries`, `common/logic/libraries`, `variants`             | `tests/components` (`main-components`, `copy-components`, `variants`)                                              |
| Assets panel, shared libraries                 | `main/ui/workspace/sidebar/assets`                                                | `tests/assets`, `tests/assets/shared-libraries`, `tests/dashboard/dashboard-libraries.spec.ts`                     |
| Design tokens                                  | `main/ui/workspace/tokens`, `main/data/workspace/tokens`, `common/types/token*`   | `tests/tokens` (`token-types`, `token-group`, sets, themes, import/export)                                         |
| Comments                                       | `main/ui/comments`, `main/data/comments`                                          | `tests/composition/comments`, `tests/view-mode/view-mode-comments.spec.ts`                                         |
| View mode, share links                         | `main/ui/viewer`                                                                  | `tests/view-mode`                                                                                                  |
| Plugins                                        | `frontend/src/app/plugins`, plugin manager UI                                     | `tests/plugins`                                                                                                    |
| MCP server                                     | MCP integration, `integrations` settings                                          | `tests/mcp`, `tests/profile-menu/your-account/integrations`                                                        |
| Dashboard: projects, files, import, fonts      | `main/ui/dashboard`, `rpc/commands/files`, `projects`, `fonts`                    | `tests/dashboard` (files, search, import, fonts, thumbnails), `tests/dashboard/trash`                              |
| Teams, members, invitations, roles             | `main/ui/dashboard/team`, `rpc/commands/teams*`                                   | `tests/dashboard/teams` (many tagged `@external`, skipped)                                                         |
| Login, signup, password                        | `main/ui/auth`, `rpc/commands/auth`                                               | `tests/login-signup` (mostly `@external`, skipped)                                                                 |
| Your account, settings, profile menu           | `main/ui/settings`                                                                | `tests/profile-menu`                                                                                               |

## Shared code: widen the selection

Changes in these places affect many features. Pick the areas the change
plausibly reaches, and say the selection is wider because of shared code.

| Shared code                                                           | Suggest at least                                                                  |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Geometry, transforms (`common/geom`)                                  | `tests/composition`, `tests/composition/layouts`, `tests/panels-features`         |
| Shape types and file changes (`common/types`, `common/files/changes`) | `tests/composition`, `tests/components`, `tests/panels-features/history`          |
| Renderer (`render-wasm/`, rendering in the viewport)                  | `tests/composition` (snapshot-heavy), `tests/composition/layouts`, `tests/color`  |
| Workspace persistence, save, websocket                                | `tests/panels-features/history`, `tests/components`, `tests/composition/comments` |
| Design system components (`main/ui/ds`, shared inputs)                | `tests/panels-features`, `tests/tokens/tokens-in-design-tab.spec.ts`              |
| Backend RPC in general (`backend/src/app/rpc`)                        | `tests/dashboard` plus the feature the command serves                             |

Running everything takes a few hours. Suggest it only for very wide changes
(a renderer or data model refactor) and say so.
