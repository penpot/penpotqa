#!/usr/bin/env bash
# Lists the test files (attachments and links to Penpot files) in an issue of
# penpot/penpot, its parent, its sub-issues, its sibling sub-issues and the issues
# that mention it, bodies and comments included. Read-only.
# Usage: related-files.sh <issue number>
# Output: issue, state, title, file link, where it was posted.
set -euo pipefail
gh api graphql -F n=$1 -f query='query($n:Int!){repository(owner:"penpot",name:"penpot"){issue(number:$n){
 ...f parent{...f subIssues(first:100){nodes{...f}}} subIssues(first:100){nodes{...f}}
 timelineItems(itemTypes:[CROSS_REFERENCED_EVENT],first:50){nodes{...on CrossReferencedEvent{source{...on Issue{...f}}}}}}}}
 fragment f on Issue{number title state url body comments(first:100){nodes{url body}}}' --jq '
 [.data.repository.issue | ., .parent, .parent.subIssues.nodes[]?, .subIssues.nodes[]?, .timelineItems.nodes[].source
  | select(.number)] | unique_by(.number)[] | . as $i
 | ({url,body}, .comments.nodes[]) | .url as $u
 | (.body|[scan("https://github.com/[^\\s)\"]*/files/[^\\s)\"]+|https://[a-z.]*penpot\\.(?:app|dev)/[^\\s)\"]*file-id=[^\\s)\"]+")]|unique[]) as $f
 | "#\($i.number)\t\($i.state)\t\($i.title)\t\($f)\t\($u)"'
