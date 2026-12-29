# Test file for an issue

How to build a file to validate an issue, try it and share it with the team.
Two ways: in Penpot with the MCP (section 1) or with a script (section 2).

## 0. Design the file from the bug

The file is different for each bug. Work it out from the issue and the fix
before building anything, and show it to the user in a few lines:

1. **Trigger**: the exact action or condition that causes the bug.
2. **Starting state**: the least that has to exist just before it. Take every
   object, value and relation from the steps, and drop what doesn't affect it.
3. **Cases**: one per scenario in the issue, plus those the fix suggests (a
   branch in the code, a case its unit tests don't cover).
4. **Visible result**: what will look or read different if the bug is there.

| The bug is about…               | The file needs                                                                 |
| ------------------------------- | ------------------------------------------------------------------------------ |
| Components, overrides, variants | Main, untouched copy to compare, and copies with the overrides of the issue    |
| Shared libraries, updates       | Two files: the library and one that uses it, before accepting the update       |
| Tokens, themes                  | The sets and themes, tokens applied to shapes, and one shape without them      |
| Texts                           | The same fonts, sizes, line breaks and mixed styles as the issue               |
| Flex or grid layout             | The board with its layout, gaps and sizing, and children that show the problem |
| Rendering, export               | The exact shapes and effects, next to a reference of how they should look      |
| Prototype, view mode            | Boards with their interactions and flows                                       |
| Performance, limits             | The amount of the issue, created in a loop                                     |
| Files from an older version     | A real old file: don't imitate one, ask for it or look in `documents/`         |
| Dashboard, teams, account, SSO  | No file: say so and give the steps instead                                     |

Then:

- **One board per case**, named with what to do in it. Use the names, texts and
  values of the issue.
- **Stop just before the trigger**: the user does it in the app. Changes that
  are only preparation can be in the file.
- **Make the result visible**: clear colors, asymmetric shapes, values that
  differ between main and copy.

**Name it `#<number> - <what the file is>`**, never with the issue title: the
dashboard cuts names at about 24 characters, so a long title hides the part that
tells the files apart. Put the number first and keep the rest to two or three
words:

- several files: number them in the order they are used, with their role:
  `#13932 - 1 Library`, `#13932 - 2 Consumer`;
- a single file: what it has, `#13911 - Flip variants`;
- the ones for trying it: `TRY` at the end, `#13932 - 2 Consumer TRY`.

The full title goes in the message with the links, not in the name. The same name
goes for both ways of building it, and for the exported file (without the `#` if
the system doesn't accept it). Private Nitrate issues: only the number and the
role when the file is going to be shared outside the team.

Choose the way by what the file needs: the MCP can build anything the plugin API
has; the script only boards, rectangles, paths, components, variants and copies.
If neither can build something, say what's missing and leave that step to
the user, instead of delivering a file that doesn't trigger the bug.

## 1. With the Penpot MCP

**What it needs.** Each person connects their own account, once per environment:

1. In Penpot, **Your account → Integrations → MCP Server**: create the key. It's
   shown once and only works in that environment.
2. Add the server `penpot` to Claude Code with **local scope**, with the URL
   `https://<environment>/mcp/stream?userToken=<key>`. The key is a secret:
   never in `.mcp.json`, a commit or a chat.
3. In the dashboard of that environment, open **Projects** or **Drafts** and click
   on **MCP → Connect**, at the top right. The dot of the button turns from grey to green. No file
   has to be open: Claude creates and opens it from there, and the session is
   kept. Reloading the page loses it: connect again.

**Check first** (read-only): call `high_level_overview`, then read
`penpot.location` (`baseUrl`, `href`) and the projects
(`penpotMgmt.listProjects()`). In the dashboard `penpot.currentFile` is null:
that's fine. Compare the environment with `deployed.mjs`: without the fix
there, the file can be built but not tried. On PRO, neither.

"No Penpot sessions are connected" means that Claude doesn't see the browser. Ask
the user to check, in this order: the green dot of the MCP button in the dashboard;
that the MCP server is enabled in Integrations; and that the environment and the
account are those of the key.

**Build it in a new file**, never in the one the user has open:

1. Agree on the project with the user, then `project.createFile({ name })`, named
   `#<number> - <what the file is>` (section 0), and `file.open()`. This changes what the
   user sees in the browser, so tell them before. Open it in one call and build
   in the next one, getting the file, page and shapes again. Start every call
   that writes by checking `penpot.currentFile?.name`: if the user goes back to
   the dashboard, it's null, and `file.open()` opens the file again.
2. Build the starting state and the cases of section 0. Look up every method in `penpot_api_info` before using it.
3. Check it: `penpot.currentFile.validate()` returns `[]`, and `export_shape` of
   the page shows the right starting state. If the export fails, read the values
   instead and say that nobody has seen it drawn.
4. Keep the link: `penpot.location.href`. Never build it by hand.

If `penpotMgmt` is null, ask the user to create an empty file and open it.

**Copies with their own text** (seen on penpot#13913). Setting `text.characters`
gives the whole text one color, and painting it again leaves a color override
that the issue's steps don't create. The copy then keeps its colors with or without
the bug, so the check proves nothing. Instead:

1. Give the text of the main a single color.
2. Write the text of the copy, without painting it.
3. Color the words of the main. The words that the copy shares must change too:
   that proves that the copy has no color override.

Paint a copy only when the override is part of the case.

**Export it before trying it**, so that the shared file is at the starting
state. Ask the user to download it (main menu → File → Download Penpot file):
the API also exports (`penpot.currentFile.export({ format: 'penpot' })`), but it
returns bytes that would have to be copied through the chat.

**Try it on a duplicate**, never on the shared file: `file.duplicate({ name:
'<name> TRY' })` and open it. Run the action and read the values before
and after (`flipX`, `fills`, `constraintsHorizontal`, `component()`…), plus an
`export_shape`. For variants, `copy.switchVariant(position, value)`.

Setting `characters` in the main also gives it one color for a moment, and that
reaches the copies. To change only a word, edit another copy until it looks like
the final main and call `copy.updateMain()`: the main changes in one step.

Include something that **must** change in each case, not only what must stay the
same. If it doesn't change, suspect the file before Penpot.

The MCP acts through the plugin API, not through clicks: a bug in a menu,
shortcut, focus or tooltip needs the browser test of section 3. If the
result is a surprise, repeat it by hand before saying that it isn't fixed.

Leave both files in the project, and tell the user which one can be deleted.

## 2. With the script

For when the MCP isn't connected and the file only needs what the script covers.

Write a short script in the scratchpad with
[`penpot_file.py`](../scripts/penpot_file.py) and run it from the repo root
(`python3 -B <script> <folder>/<number>.penpot`). As an example of the calls, a
component with two variants and a copy (penpot#13911):

```python
import sys; sys.path.insert(0, '.claude/skills/validate-issue/scripts')
from penpot_file import PenpotFile, border

f = PenpotFile('#13911 - Flip variants', page='#13911')
mains = {}
for i, (turn, thick) in enumerate({'Plain': 17, 'Wide': 27}.items()):
    x, y = 30 + i * 289, 30
    board = f.board('Arrow', x, y, 269, 104)
    f.rect('Shaft', x + 30, y + 44, 170, thick, board, strokes=border())
    f.path('Pointer', [(x + 194, y + 19), (x + 194, y + 85), (x + 239, y + 52)], board)
    mains[turn] = board
f.variants('Arrow', 'Turn', mains)
case = f.board('Case 1 - flip only the Pointer', 0, 240, 429, 184)
layers = f.copy(mains['Plain'], 80, 280, case)  # {'': copy, 'Shaft': …, 'Pointer': …}
f.write(sys.argv[1])
```

- It covers boards, rectangles, paths, components, variants and copies. For
  texts, tokens, shared libraries or grids, start from a real export
  (`documents/`, or one from the user), or extend the script by looking at one.
  Don't guess the format.
- **Declare only the features the content needs.** With `token-values/v1` the
  file imported but didn't open in a new account ("mismatch between the enabled
  features…"), and neither did a real export that declared it.

## 3. Try a `.penpot` in the browser

Only on a dev environment that has the fix (`yes` or `backport` in
`deployed.mjs`), with the demo account of the fixture. **Never on PRO.**

1. Copy [`try-file.template.ts`](../scripts/try-file.template.ts) to
   `tests/zz-validate-probe.spec.ts` and replace its
   example with one test per case, with the trigger and checks of this bug. If that file
   already exists, look at it first: it may be someone's.
2. Run it, cases in parallel:

   ```bash
   BASE_URL=https://design.penpot.dev/ PROBE_FILE=<file> PROBE_NAME='<name>' \
     PROBE_OUT=<scratchpad folder> npx playwright test tests/zz-validate-probe.spec.ts \
     --project=chrome --reporter=line --workers=2 --retries=0 --output=<scratchpad folder>/pw
   ```

3. Check the saved values in the JSON (`flipX`, `touched`, `fills`…) and look
   at the screenshots. Check the start state too: the condition that triggers
   the bug has to be there.
4. Delete `tests/zz-validate-probe.spec.ts`. Never stage it.

If something fails, find out whose fault it is before changing the file:

| Symptom                                           | Likely cause                                                         |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| 404 from `import-binfile`                         | The `penpotFile` fixture on 2.21: import from the dashboard, as here |
| The import dialog isn't found, or nothing imports | The dialog changed: look at a screenshot and update the template     |
| Imports but doesn't open                          | A feature or the format: compare with a real export                  |
| Everything fails, a repo file too                 | The environment (a deploy) or the helper, not the file               |
| Opens, but a step shows the bug                   | Repeat it once by hand or with a wait before saying it isn't fixed   |

The environment fails in the same way for a known file? Then the generated
file isn't the problem: always try a file from `documents/` as a control.

## 4. Share it with the team

Two links, for different people:

- **Penpot link** (`penpot.location.href`, only with the MCP): opens the file
  directly, for people in that team. They should duplicate it before testing, so
  that it stays at the starting state.
- **Exported file**: for anyone, also in another environment or account. Put the
  `.penpot` inside a `.zip`, since GitHub doesn't accept `.penpot`. The user
  drags it into the comment in the browser, which creates the link; `gh`
  can't attach files.

Before sharing the exported file:

- **Import it with a demo account and open it** (section 3). A real 2.21 export
  imported fine but didn't open in another account. If that happens, share the
  Penpot link, or build the file with the script.
- Check that it has no personal or Nitrate data: `penpot/penpot` is public.

Add the short steps for the file to the QA comment, with the expected result of
each case. Give the user, separately, what the run showed: environment,
version, renderer and result per case. Say it's **Claude's check, not the
user's validation**, and whether the file was ever tried on a version without
the fix.
