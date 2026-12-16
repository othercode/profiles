# GitLab

Commands of `glab`. Read `glab <command> --help` before you use a flag that is not here. Run them from inside the repository, so `:fullpath` resolves to the project.

| Step | Command |
|---|---|
| Find the template | A file in `.gitlab/merge_request_templates/` |
| Find your username | `glab api user`, field `username` |
| Create | `glab mr create --source-branch <branch> --target-branch <base> --title "..." --description "$(cat "$TMPDIR/mr-body.md")" --assignee <username> --yes` |
| Edit the description | `glab mr update <number> --description "$(cat "$TMPDIR/mr-body.md")"` |
| Read the description | `glab api projects/:fullpath/merge_requests/<number>`, field `description` |

`glab` has no flag that reads the description from a file, so pass the file through `$(cat ...)`.

## Upload files

`glab mr create` cannot upload files. Upload each file to the project with the uploads API:

```sh
glab api --method POST projects/:fullpath/uploads --form "file=@$TMPDIR/pr-evidence/before-desktop.png"
```

- The response is JSON. Its `markdown` field, such as `![before-desktop](/uploads/<hash>/before-desktop.png)`, goes into the description file as it is.
- The link is relative to the project, so it renders only inside that project.
- An uploaded file cannot be deleted from here: when you replace a link, the old file stays in the project. Upload only the final version of each file.
