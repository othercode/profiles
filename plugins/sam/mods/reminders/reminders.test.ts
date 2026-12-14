import { expect, mock, test } from 'claude-code/testing'

const HOME = '/home/u'
const PROJECT = '/work/project'

// A fake disk: each key is a file's absolute path and its value the file's text.
type Disk = Record<string, string>

// Answers $.fs.list and $.fs.read from the fake disk, and Claude Code's prompt.submit with the context it received.
function stubEngine(on, disk: Disk, env: Record<string, string> = {}) {
  mock.env(on, { HOME, ...env })
  on('fs.list', ($, e) => {
    const dir = e.path.replace(/\/$/, '') + '/'
    const names = Object.keys(disk).filter((p) => p.startsWith(dir) && !p.slice(dir.length).includes('/'))
    if (names.length === 0) return { deny: `ENOENT: no such file or directory, scandir '${e.path}'` }
    return { value: names.map((p) => ({ name: p.slice(dir.length), kind: 'file', size: disk[p].length, mtimeMs: 0, isLink: false })) }
  })
  on('fs.read', ($, e) => (e.path in disk ? { value: disk[e.path] } : { deny: `ENOENT: no such file or directory, open '${e.path}'` }))
  on('session.start', () => ({ cwd: PROJECT }))
  const contexts: (readonly string[] | undefined)[] = []
  on('prompt.submit', ($, e) => {
    contexts.push(e.context)
    return { text: e.text }
  })
  return contexts
}

// Profiles as second plugins: at session start each registers its roots with SAM, as a real profile does. A test
// plugin runs apart from this file, so each one spells its roots inside it.
const django = {
  name: 'django',
  register(on) {
    on('session.start', async ($, e, next) => {
      await $.sam.register('/plugins/django')
      return next(e)
    })
  },
}
const twice = {
  name: 'twice',
  register(on) {
    on('session.start', async ($, e, next) => {
      await $.sam.register('/plugins/django')
      await $.sam.register('/plugins/django/')
      return next(e)
    })
  },
}
const empty = {
  name: 'empty',
  register(on) {
    on('session.start', async ($, e, next) => {
      await $.sam.register('/plugins/empty')
      return next(e)
    })
  },
}

const start = ($) => $.session.start({ surface: 'terminal', isInteractive: true, cwd: PROJECT })
const prompt = ($, text: string) => $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })

test('reminders from the user, the registered profiles and the project add up, in that order', { plugins: [django] }, async ($, on) => {
  const contexts = stubEngine(on, {
    [`${HOME}/.claude/reminders/mine.reminder`]: 'deploy\tUser: check the pipeline first.',
    '/plugins/django/reminders/django.reminder': 'deploy\tProfile: run the migrations.',
    [`${PROJECT}/.claude/reminders/project.reminder`]: 'deploy\tProject: deploy only on Fridays.',
  })
  await start($)
  await prompt($, 'Can you deploy this?')
  expect(contexts).toEqual([['User: check the pipeline first.\nProfile: run the migrations.\nProject: deploy only on Fridays.']])
})

test('a pattern ignores case, and a prompt that matches nothing gets no reminder', async ($, on) => {
  const contexts = stubEngine(on, { [`${HOME}/.claude/reminders/git.reminder`]: 'commit|push\tNever commit on master.' })
  await start($)
  await prompt($, 'PUSH the branch')
  await prompt($, 'read the README')
  expect(contexts).toEqual([['Never commit on master.'], undefined])
})

test('comments, blank lines, lines with no message, bad patterns and other files are skipped', async ($, on) => {
  const contexts = stubEngine(on, {
    [`${HOME}/.claude/reminders/mixed.reminder`]: [
      '# a comment that mentions deploy',
      '',
      'deploy',
      '([\tA bad pattern.',
      'deploy\tThe only reminder.',
    ].join('\n'),
    [`${HOME}/.claude/reminders/old.rules`]: 'deploy\tA rules file.',
    [`${HOME}/.claude/reminders/notes.md`]: 'deploy\tA markdown file.',
  })
  await start($)
  await prompt($, 'deploy')
  expect(contexts).toEqual([['The only reminder.']])
})

test('files in one folder load in alphabetical order', async ($, on) => {
  const contexts = stubEngine(on, {
    [`${HOME}/.claude/reminders/b.reminder`]: 'x\tSecond.',
    [`${HOME}/.claude/reminders/a.reminder`]: 'x\tFirst.',
  })
  await start($)
  await prompt($, 'x')
  expect(contexts).toEqual([['First.\nSecond.']])
})

test('an edit to a reminder file applies from the next prompt', async ($, on) => {
  const disk: Disk = { [`${HOME}/.claude/reminders/r.reminder`]: 'x\tOld.' }
  const contexts = stubEngine(on, disk)
  await start($)
  await prompt($, 'x')
  disk[`${HOME}/.claude/reminders/r.reminder`] = 'x\tNew.'
  await prompt($, 'x')
  expect(contexts).toEqual([['Old.'], ['New.']])
})

test('a root registered twice loads once', { plugins: [twice] }, async ($, on) => {
  const contexts = stubEngine(on, { '/plugins/django/reminders/django.reminder': 'x\tOnce.' })
  await start($)
  await prompt($, 'x')
  expect(contexts).toEqual([['Once.']])
})

test('missing folders break nothing', { plugins: [empty] }, async ($, on) => {
  const contexts = stubEngine(on, {})
  await start($)
  await prompt($, 'anything')
  expect(contexts).toEqual([undefined])
})

test('a prompt that is not the user\'s own, such as a task notification, gets no reminder', async ($, on) => {
  const contexts = stubEngine(on, { [`${HOME}/.claude/reminders/r.reminder`]: 'x\tMine.' })
  await start($)
  await $.prompt.submit({ text: 'x', wait: false, origin: { kind: 'task-notification' } })
  expect(contexts).toEqual([undefined])
})

test('the reminders keep the context other hooks attached', async ($, on) => {
  const contexts = stubEngine(on, { [`${HOME}/.claude/reminders/r.reminder`]: 'x\tMine.' })
  await start($)
  await $.prompt.submit({ text: 'x', wait: false, origin: { kind: 'composer' }, context: ['Theirs.'] })
  expect(contexts).toEqual([['Theirs.', 'Mine.']])
})

for (const name of ['SAM_NO_HOOKS', 'SAM_NO_MODS']) {
  test(name + ' turns the reminders off', async ($, on) => {
    const contexts = stubEngine(on, { [`${HOME}/.claude/reminders/r.reminder`]: 'x\tMine.' }, { [name]: '1' })
    await start($)
    await prompt($, 'x')
    expect(contexts).toEqual([undefined])
  })
}
