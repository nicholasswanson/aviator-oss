import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {prepareRun, inspectRun, runAgent} from '../src/runner.mjs'

const git = (cwd, ...args) => execFileSync('git', args, {cwd, encoding:'utf8', stdio:'pipe'}).trim()
const put = (cwd, name, data) => writeFileSync(path.join(cwd, name), data)
function checkout(t) {
  const parent = mkdtempSync(path.join(tmpdir(), 'aviator-run-'))
  t.after(() => rmSync(parent, {recursive:true, force:true}))
  const root = path.join(parent, 'product repo')
  mkdirSync(root)
  git(root, 'init', '-b', 'main')
  git(root, 'config', 'user.name', 'Aviator Test')
  git(root, 'config', 'user.email', 'fixture@example.invalid')
  git(root, 'config', 'commit.gpgSign', 'false')
  put(root, 'journey.md', 'First visit')
  put(root, 'keep.md', 'Keep me')
  put(root, '.gitignore', '.env\n')
  git(root, 'add', '.')
  git(root, 'commit', '-m', 'A starting point')
  return {root, runId:'run-ac1d', base:git(root, 'rev-parse', 'HEAD')}
}
function agent(run, script, options) {
  return runAgent({...run, command:process.execPath, args:['-e', script], brief:'Improve first visit', ...options})
}

test('manual handoff pins a clean base, reports the actual delta and preserves the original checkout', t => {
  const run = checkout(t)
  const {root, base} = run
  put(root, 'later.md', 'Other work')
  git(root, 'add', '.')
  git(root, 'commit', '-m', 'Move main forward')
  put(root, 'journey.md', 'Local draft')
  const record = prepareRun(run)
  assert.equal(record.status, 'running')
  assert.equal(record.base, base)
  assert.equal(record.head, base)
  assert.equal(record.branch, 'aviator/run-ac1d')
  assert.equal(record.dirty, false)
  const dir = record.worktree
  assert.equal(path.dirname(dir), path.dirname(root))
  assert.equal(readFileSync(path.join(dir, 'journey.md'), 'utf8'), 'First visit')
  assert.equal(existsSync(path.join(dir, 'later.md')), false)
  put(dir, 'journey.md', 'Welcome back')
  git(dir, 'add', '.')
  git(dir, 'commit', '-m', 'Improve welcome')
  const committed = inspectRun(run)
  assert.deepEqual(committed.files, ['journey.md'])
  assert.notEqual(committed.head, base)
  assert.equal(committed.dirty, false)
  git(dir, 'mv', 'keep.md', 'new name.md')
  put(dir, 'a separate note.md', 'Untracked')
  put(dir, '.env', 'Ignored')
  const delta = inspectRun(run)
  assert.deepEqual(delta.files, ['a separate note.md','journey.md','keep.md','new name.md'])
  assert.equal(delta.dirty, true)
  assert.equal(inspectRun(run).fingerprint, delta.fingerprint)
  put(dir, 'a separate note.md', 'Revisited')
  const edited = inspectRun(run)
  assert.equal(edited.head, delta.head)
  assert.deepEqual(edited.files, delta.files)
  assert.notEqual(edited.fingerprint, delta.fingerprint)
  assert.equal(git(root, 'branch', '--show-current'), 'main')
  assert.equal(readFileSync(path.join(root, 'journey.md'), 'utf8'), 'Local draft')
  assert.throws(() => prepareRun(run), /fresh run ID/)
  git(dir, 'switch', '--detach')
  assert.throws(() => inspectRun(run), /no longer matches/)
})

test('brief is literal stdin and the command runs only in its branch, with no output in events', async t => {
  const run = checkout(t)
  const events = []
  const script = `
    const fs = require('node:fs')
    const text = fs.readFileSync(0,'utf8')
    fs.writeFileSync('notes.md', text + process.argv[1])
    process.stdout.write('private stdout')
    process.stderr.write('private stderr')
    setTimeout(() => fs.writeFileSync('journey.md', 'Hello'), 1400)
  `
  const brief = 'Return to a saved draft.\n$(echo wrong > injected)\n'
  const arg = '&& echo wrong > injected'
  const result = await runAgent({...run, brief, command:process.execPath, args:['-e', script, arg],
    onUpdate:async e => { events.push(e) }})
  assert.equal(result.status, 'review')
  assert.equal(result.exitCode, 0)
  assert.deepEqual(result.files, ['journey.md','notes.md'])
  assert.equal(readFileSync(path.join(result.worktree,'notes.md'),'utf8'), brief+arg)
  assert.equal(events[0].status, 'running')
  assert.deepEqual(events[0].files, [])
  assert.ok(events.some(e => e.status === 'running' && e.files.includes('notes.md')))
  assert.deepEqual(events.at(-1), result)
  assert.doesNotMatch(JSON.stringify(events), /private|injected|saved draft/)
  assert.equal(git(run.root, 'status', '--porcelain'), '')
  assert.equal(git(run.root, 'rev-parse', 'HEAD'), run.base)
})

test('a nonzero exit preserves partial work, empty success and missing executables fail closed', async t => {
  const run = checkout(t)
  const result = await agent(run, `require('fs').writeFileSync('new.md','half done');process.exit(9)`)
  assert.equal(result.status, 'failed')
  assert.equal(result.exitCode, 9)
  assert.deepEqual(result.files, ['new.md'])
  assert.equal(existsSync(result.worktree), true)
  const empty = await agent({...run, runId:'run-empty'}, '')
  assert.equal(empty.status, 'failed')
  assert.match(empty.message, /no file changes/)
  const missing = await agent({...run, runId:'run-missing'}, '', {command:path.join(run.root,'does-not-exist')})
  assert.equal(missing.status, 'failed')
  assert.ok(!missing.message.includes(run.root))
})

test('timeouts and cancellation are terminal, never a successful review', async t => {
  const run = checkout(t)
  const forever = 'setInterval(() => {}, 1000)'
  const timeout = await agent(run, forever, {timeoutMs:100})
  assert.equal(timeout.status, 'failed')
  assert.match(timeout.message, /time limit/)
  const controller = new AbortController()
  const events = []
  const cancelled = await agent({...run, runId:'run-2'}, forever, {
    signal:controller.signal,
    onUpdate:e => {
      events.push(e.status)
      if (e.status === 'running') setTimeout(() => controller.abort(), 150)
    }
  })
  assert.equal(cancelled.status, 'cancelled')
  assert.deepEqual(events, ['running', 'cancelled'])
})

test('revoking a run before dispatch leaves the branch alone', async t => {
  const run = checkout(t)
  const controller = new AbortController()
  const result = await agent(run, `require('fs').writeFileSync('artifact','unexpected')`, {
    signal:controller.signal, onUpdate:() => controller.abort()
  })
  assert.equal(result.status, 'cancelled')
  assert.deepEqual(result.files, [])
})

test('a successful executable that abandons the assigned branch cannot claim review', async t => {
  const run = checkout(t)
  const result = await agent(run, `
    require('child_process').execFileSync('git',['switch','-c','elsewhere'])
    require('fs').writeFileSync('wrong-branch','unexpected')
  `)
  assert.equal(result.status, 'failed')
  assert.equal(result.exitCode, 0)
  assert.match(result.message, /verify the checkout/)
})

test('rejects forged IDs, relative commands, shell-like commands and an unpinned report', async t => {
  const run = checkout(t)
  for (const runId of ['../escape','-f','a/b','a b','']) {
    assert.throws(() => prepareRun({...run, runId}), /Invalid run ID/)
  }
  assert.throws(() => prepareRun({...run, base:'HEAD'}), /full base commit/)
  assert.throws(() => inspectRun({...run, base:undefined}), /full base commit/)
  await assert.rejects(agent(run, '', {command:'./agent'}), /absolute agent/)
  await assert.rejects(agent(run, '', {command:'agent --flag'}), /absolute agent/)
  assert.equal(git(run.root, 'branch', '--list', 'aviator/*'), '')
})

test('refuses a substituted checkout even if its contents look identical', {skip:process.platform==='win32'}, t => {
  const run = checkout(t)
  const record = prepareRun(run)
  git(run.root, 'worktree', 'remove', record.worktree)
  symlinkSync(run.root, record.worktree, 'dir')
  assert.throws(() => inspectRun(run), /no longer matches/)
  assert.throws(() => prepareRun(run), /fresh run ID/)
})

test('Git hooks and checkout filters are suppressed in preparation and inspection', {skip:process.platform==='win32'}, t => {
  const run = checkout(t)
  const hooks = path.join(run.root, '.git', 'hooks')
  const marker = path.join(path.dirname(run.root), 'unexpected')
  put(run.root, '.gitattributes', '*.md filter=local\n')
  git(run.root, 'add', '.gitattributes')
  git(run.root, 'commit', '-m', 'A tracked filter')
  git(run.root, 'config', 'filter.local.smudge', 'touch "'+marker+'"; cat')
  git(run.root, 'config', 'filter.local.clean', 'touch "'+marker+'"; cat')
  git(run.root, 'config', 'filter.local.required', 'true')
  writeFileSync(path.join(hooks, 'post-checkout'), '#!/bin/sh\ntouch "'+marker+'"\n', {mode:0o755})
  const record = prepareRun({root:run.root, runId:run.runId})
  put(record.worktree, 'keep.md', 'New')
  assert.deepEqual(inspectRun({...run, base:record.base}).files, ['keep.md'])
  assert.equal(existsSync(marker), false)
})
