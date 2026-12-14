// The poll loop every watcher shares: it reads the state, writes it to the file the monitor band reads and prints a
// `[watch]` line when it changes. It touches no process, file or clock of its own: io.mjs and the tests hand them in.

// One gh call a poll (two for glab) keeps a watcher at 240 to 480 API calls an hour, far under GitHub's 5000.
const POLL_MS = 15_000
// About a minute of failed polls, long enough to ride out a network blip, before the watch gives up.
const MAX_ERRORS = 5
// The statuses that end the watch. blocked waits for a person (a first-time contributor's run to approve, a manual
// job), so the watch ends and Claude tells the user instead of polling until the monitor expires.
export const DONE = new Set(['success', 'failed', 'canceled', 'skipped', 'blocked'])

// A state file with a target ends the watch as a success once its value reaches it, whatever the watcher.
const settle = (state) => (state.target !== undefined && state.value === state.target ? { ...state, status: 'success' } : state)

export const watchLine = (state, file) => `[watch] ${state.status} ${state.title} · ${state.summary} state=${file}`

// Each printed line starts a Claude turn. A steps watch is news when it starts, when a job fails and when it ends; the
// job count and the move from pending to running are for the band. The failed jobs come after `, failed: ` in the
// summary steps.mjs writes. Any other kind is news on every change of its line.
const news = (state, line) => (state.kind === 'steps' ? `${DONE.has(state.status) ? state.status : 'open'} ${state.summary.split(', failed: ')[1] ?? ''}` : line)

// Polls until the run ends and returns the exit code: 0 once it ends, 1 after MAX_ERRORS failed polls in a row.
export async function watch({ fetch, write, print, sleep, file }) {
  let last = null
  let lastNews = null
  let errors = 0
  // A state or value watch with no target stays `running`, so it polls until its monitor stops or expires.
  for (let poll = 1; ; poll += 1) {
    try {
      const state = settle(await fetch())
      errors = 0
      // Right after a rerun, GitHub shows the previous attempt as ended for a few seconds: a run found ended on the
      // first poll is read once more before the watch believes it.
      if (poll > 1 || !DONE.has(state.status)) {
        // The file follows every step for the band; Claude gets a line only on news.
        const text = JSON.stringify(state)
        if (text !== last) write(text)
        const line = watchLine(state, file)
        const now = news(state, line)
        if (now !== lastNews) print(line)
        last = text
        lastNews = now
        if (DONE.has(state.status)) return 0
      }
    } catch (err) {
      errors += 1
      if (errors >= MAX_ERRORS) {
        print(String(err.stderr || err.message).trim())
        return 1
      }
    }
    await sleep(POLL_MS)
  }
}
