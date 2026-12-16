# GitHub

Commands of `gh`. Read `gh <command> --help` before you use a flag that is not here.

| Step | Command |
|---|---|
| Find the template | `.github/pull_request_template.md`, or a file in `.github/PULL_REQUEST_TEMPLATE/` |
| Create | `gh pr create --base <base> --title "..." --body-file "$TMPDIR/pr-body.md" --assignee @me` |
| Edit the body | `gh pr edit <number> --body-file "$TMPDIR/pr-body.md"` |
| Read the body | `gh pr view <number> --json body --jq .body` |

## Upload files

`gh pr create` and `gh pr edit` upload images and videos with `--attach` (gh 2.106 or later):

```sh
gh pr edit <number> --body-file "$TMPDIR/pr-evidence/body.md" \
  --attach './before-desktop.png#Before, desktop' \
  --attach './after-desktop.png#After, desktop'
```

- Write the references in the body file as `![Before, desktop](./before-desktop.png)`. `gh` uploads each file and rewrites its reference to the uploaded file.
- Paths are relative to the folder of the body file, so keep the files and the body in the same folder.
- The text after `#` is the alt text. A video renders as a player and has no alt text.
- One command takes up to 50 files.
- If an upload fails, the command exits with an error but still creates or edits the pull request with the files that worked. Read the body back and upload the missing files again.
