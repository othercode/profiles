# Sources

`scripts/watch.mjs <source> <args>` watches one source. It needs `node`. It polls every 15 seconds, writes the state to a file in the `sam-watch` folder of the system temp folder, and prints a `[watch]` line when the status or the summary changes. The line gives the path of the file in `state=`. If a poll fails 5 times in a row, the script prints the error as its last line and exits 1.

## github.run and gitlab.pipeline

They follow a GitHub Actions run or a GitLab pipeline until it ends, with every job and step in the state file. They print a line only when the watch starts, when a job fails and when the run ends: the band shows each job, and each line starts a Claude turn. They need `gh` or `glab` signed in to the repository. A run that has already ended takes one more poll, 15 seconds, before the line: right after a rerun, GitHub still shows the previous attempt as ended.

1. Find the id of the run.
   - GitHub: `gh run list --branch <branch> --limit 5 --json databaseId,workflowName,status,event`.
   - GitLab: `glab api "projects/:id/pipelines?ref=<branch>&per_page=5"`. For an MR pipeline, use the `head_pipeline` of `glab api projects/:id/merge_requests/<iid>`.
2. Start the Monitor:
   - `command`: `node ${CLAUDE_SKILL_DIR}/scripts/watch.mjs github.run <run id>` or `node ${CLAUDE_SKILL_DIR}/scripts/watch.mjs gitlab.pipeline <pipeline id>`. Add `--repo <owner/repo>` or `--repo <group/project>` when the current directory is not that repository.
   - `description`: `CI <repo> <branch or MR>`.
   - `timeout_ms`: `1800000`.
3. Tell the user only about a failed job or the end of the run. If the user asks for details, read the state file.
4. If the run ends `blocked`, it waits for a person: the approval of a first-time contributor's run in GitHub, or a manual job in GitLab. Tell the user, and do not start the monitor again. A GitHub run that waits for an environment or a wait timer is not blocked: the watch goes on, and the job shows as blocked in the band.
5. If the monitor expires before the run ends, start it again with the same description.

Example: `node watch.mjs github.run 39706181222` on a run that has ended prints, after 15 seconds, one line and exits 0:

```text
[watch] success Test #9 · feat(loadout): add monitor band and watchers · 2/2 jobs done state=/var/folders/h6/thqyb0gd22z5k9m504bmbyvc0000gn/T/sam-watch/github.run-39706181222.json
```

## http.health

It tells whether a URL answers. A 2xx or 3xx answer is up; any other answer, or none in 10 seconds, is down. The summary gives the status code or the error, such as `up · 200` or `down · ECONNREFUSED`. It does not end.

## docker.compose and docker.swarm

They count with the local `docker`, so set `DOCKER_HOST` or a `docker context` for another engine.

- `docker.compose <project>`: the containers of the compose project that are ready. A container is ready when it runs and its health check does not say `unhealthy` or `health: starting`. The summary names the containers that are not ready.
- `docker.swarm <service>`: the running replicas of the swarm service with that exact name, against the desired replicas. A service that does not exist is a failed poll.

With `--until max` or `--until <n>`, the watch ends as a success when the count reaches the maximum or that number. Without it, the watch does not end.
