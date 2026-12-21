/**
 * Reads the frontmatter of a skill's SKILL.md. Shared by the OpenCode review
 * prompt (scripts/opencode/build-prompt.ts), which lists only the `code`
 * skills, and by the pre-commit skills check.
 */

/**
 * Returns `metadata.scope` from a SKILL.md's frontmatter, or '' when it has
 * none. The frontmatter starts on the first line with `---` and ends on the
 * next line starting with `---`; `scope:` counts only indented with spaces
 * under `metadata:`, and its value loses its trailing spaces and `\r`.
 */
export function skillScope(text: string): string {
  const lines = text.split('\n');
  if (!lines[0]?.startsWith('---')) return '';
  let inMetadata = false;
  for (const line of lines.slice(1)) {
    if (line.startsWith('---')) break;
    if (line.startsWith('metadata:')) {
      inMetadata = true;
      continue;
    }
    if (/^[^ ]/.test(line)) inMetadata = false;
    if (inMetadata && /^ +scope:/.test(line)) {
      return line.replace(/^ +scope: */, '').replace(/[ \r]+$/, '');
    }
  }
  return '';
}

/**
 * Returns the text after the first line of the file that starts with
 * `description:`, or undefined when there is none.
 */
export function skillDescription(text: string): string | undefined {
  const line = text.split('\n').find((l) => l.startsWith('description:'));
  return line?.replace(/^description: */, '');
}
