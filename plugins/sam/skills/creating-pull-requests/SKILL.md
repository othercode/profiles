---
name: creating-pull-requests
description: Drafts the title and the description of a pull request or a merge request. Use before creating or editing one, and after pushing new commits to a branch that has one open.
---

# Creating pull requests

Adapted from the `create-pull-request` skill of [CodelyTV/agent-harness](https://github.com/CodelyTV/agent-harness) (MIT).

## Always

- Show the title and the body as a draft. Create or edit the pull request only after the user approves that draft. The same applies to an update after new commits.
- Write the title in the Conventional Commits format: `type(scope): summary`. If the repository restricts the scopes (a script, a config file or a CI check that validates the title), use one of them.
- If the branch name (`type/<issue-id>-<slug>`) or the user gives an issue id, put it before the summary: `type(scope): <issue-id> summary`. Never invent an issue id.
- Use the closing keyword of the tracker, such as `Closes #12`, only when the change finishes the issue. Otherwise write `Part of <issue-id>`. If you do not know the keyword of the tracker, ask.
- Take every fact from the diff, the session or a command you ran. Write what you did not check, and never write a check you did not do.
- Add no authorship section, no `agent:*` label, no attribution footer of a tool and no link to the session.
- Assign the pull request to the person who directs the work: `@me` when the CLI runs with that person's credentials.

## Platform

1. Read the remote with `git remote -v`. For GitHub, read [`references/github.md`](references/github.md); for GitLab, read [`references/gitlab.md`](references/gitlab.md). Read it before you plan the evidence: it says how to upload files. For another host, ask the user.
2. Before you use a flag, read the help of the command, such as `gh pr create --help` or `glab mr create --help`. Never guess a flag.
3. Find the template of the repository, in the place the platform reference names. If there are several, ask which one.
4. Write the body to a file outside the repository, for example `"$TMPDIR/pr-body.md"`, and pass it to the CLI from that file, as the platform reference shows.

## Mode

| The repository | Mode | Body |
|---|---|---|
| Has no template | Short | Two or three sentences on why: the problem, not the solution, with the link to the issue or the discussion if you know it. Add "Deploy steps" or "Rollback" only when the change needs a manual step or changes state outside the code |
| Has a template | Full | The template, filled with the rules of the sections below that it shares. Delete the sections that do not apply and every HTML comment |

If the user asks for the full mode in a repository with no template, use [`references/pull-request-template.md`](references/pull-request-template.md).

## Sections

- **Why:** the problem, not the solution. Link the issue or the discussion.
- **What changes:** two to five bullets with decisions, trade-offs and effects that are not obvious. Do not repeat the list of commits.
- **Evidence:** see "Evidence".
- **How I verified it:** the commands you ran and their real result, and what you did not check.
- **Complexity:** one line, `**Level:** low / medium / high · <what makes it so>`. The level is how hard the change is to review, not a verdict. If the repository has a `REVIEW.md` that defines the levels, use its definition.
- **Deploy steps:** only if someone must do something by hand to ship the change: a query or a script in production, a flag, an environment variable, an external service. One numbered checkbox for each action, in order (`1. [ ] …`). Start each step with when to run it in bold (**Before merging:**, **After deploying:**), then where, then the exact command, query or flag in a code block. Never check a box for a step you did not run.
- **Rollback:** the steps to undo the change in production, in order. If a revert is enough, write only "Revert this pull request." If the change touches state outside the code (migrations, backfills, flags, queues, crons, external config, published events), write each step with the exact command, migration name or flag, and say which data is lost or kept. Undo the deploy steps too. Put a step that undoes state before the revert when the old code cannot run with the new state, and after it otherwise. If a part cannot be undone (deleted data, sent emails, consumed events), say so and write what to do instead. Read the migrations of the diff; never guess them.

## Evidence

The evidence proves the change that "Why" describes, so a reviewer sees it without running the code.

- Produce the evidence yourself: take the screenshots, record the flow, run the requests. Never ask the user to provide it. If a tool you need is missing, say which one and ask.
- Capture the main change, not a side effect of it. For a fix, the "before" with the failure matters most: capture it in the form that shows it (a console error, a response, a tool result).
- Pick the format for the kind of change. A pull request can need more than one:
  - **Visual change** (pages, emails, copies, images): screenshots of each side, with the same viewport and crop. On the web, capture desktop (1440 px) and mobile (390 px). Give every screenshot an opaque background: flatten a transparent image onto white, or it is unreadable on a dark theme.
  - **Flow** (several steps or an interaction): a short video or GIF. Read [`references/video-recording.md`](references/video-recording.md) before you record.
  - **Behavior with no visual change** (tools, API endpoints, scripts): the same input on each side and the output of each side, in code blocks, trimmed to the relevant fields.
  - **Architecture change** (how components call each other, a decision or routing flow, the order of calls, the dependencies between modules): a Before and an After Mermaid diagram. Read [`references/architecture-diagrams.md`](references/architecture-diagrams.md) before you draw.
- Start the section with one line that says where each side comes from: the base commit, the branch, the environment and the shared input. Then the main change first, then scenarios and variants, each with a `###` heading and one sentence that says what to look at.
- Delete the section only if nobody can observe the change outside the tests and the architecture does not change (config, CI, docs, tests, a refactor inside one component). A template that says to delete the sections that do not apply never removes the evidence of a visible change.
- Keep the files in a temporary folder such as `"$TMPDIR/pr-evidence"`. Never commit them.

## Attach files

- Upload screenshots and videos with the method of the platform reference. Ask the user how to attach them only if the platform has no method.
- After the upload, read the body back with the CLI and check three things: no local path remains, each video sits under its sentence, and each diagram renders.

## After new commits

After each push to a branch with an open pull request:

1. Read the current body with the CLI.
2. Compare each section with the whole diff against the base branch (`git diff origin/<base>...HEAD`).
3. Draft the updated body. It describes the current state of the whole pull request: no log of commits, no list of changes since the last review. Keep the deploy boxes that someone already checked.
4. Show the draft, and apply it from the file only after the user approves it. Do not change the assignees or the labels.
