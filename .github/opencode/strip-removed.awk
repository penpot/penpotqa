# Drops the removed lines (`-...`) of a unified diff and keeps everything else,
# file headers included. Whether a line is content or a header comes from the
# hunk's line counts in its `@@ -a,b +c,d @@` header, not from how it starts: a
# removed line `-- x` looks like a `--- a/file` header, an added line `++ x`
# like a `+++ b/file` one. The counts in the output are stale, which nothing
# downstream reads.
#
# Usage: awk -f strip-removed.awk <full diff> > <diff without removed lines>
/^diff --git / { old = 0; new = 0 }
old > 0 || new > 0 {
  c = substr($0, 1, 1)
  if (c == "\\") { print; next }
  if (c == "-") { old--; next }
  if (c == "+") new--
  else { old--; new-- }
  print
  next
}
/^@@ / {
  old = 1; new = 1
  if (match($0, /^@@ -[0-9]+(,[0-9]+)? /)) {
    n = substr($0, 5, RLENGTH - 5); sub(/^[0-9]+,?/, "", n); old = (n == "" ? 1 : n + 0)
  }
  if (match($0, / \+[0-9]+(,[0-9]+)? @@/)) {
    n = substr($0, RSTART + 2, RLENGTH - 5); sub(/^[0-9]+,?/, "", n); new = (n == "" ? 1 : n + 0)
  }
}
{ print }
