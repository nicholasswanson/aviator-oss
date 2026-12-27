import {execFileSync, spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {lstatSync, mkdirSync, realpathSync, rmdirSync} from 'node:fs'
import {devNull} from 'node:os'
import path from 'node:path'

const now = () => new Date().toISOString()
const split0 = text => text.split('\0').filter(Boolean)

function canonical(dir) {
  try { return realpathSync(dir) }
  catch { throw new Error('The original checkout or its run directory is missing.') }
}

// Git variables inherited from an editor or a hook can point at the original index.
function environment(cwd) {
  const env = {...process.env, PWD:cwd}
  for (const name of Object.keys(env)) {
    if (/^GIT_/i.test(name)) delete env[name]
    if (/^PATH$/i.test(name)) env[name] = env[name].split(path.delimiter).filter(p => path.isAbsolute(p)).join(path.delimiter)
  }
  return env
}

function git(cwd, ...args) {
  const options = ['-c', 'core.hooksPath='+devNull, '-c', 'core.fsmonitor=false',
    '-c', 'submodule.recurse=false', '-c', 'maintenance.auto=false', '-c', 'gc.auto=0']
  try {
    return execFileSync('git', [...options, ...args], {
      cwd, env:{...environment(cwd), GIT_OPTIONAL_LOCKS:'0', GIT_TERMINAL_PROMPT:'0', GIT_NO_LAZY_FETCH:'1'},
      encoding:'utf8', timeout:60000, maxBuffer:16e6, stdio:['ignore','pipe','pipe']
    }).replace(/\n$/, '')
  } catch {
    // Child-process errors can contain absolute paths, command arguments and file contents.
    throw new Error('Cannot read or prepare this Git checkout. Check the repository, commit and run ID.')
  }
}

// A tracked .gitattributes can select a configured process during checkout or diff.
function withoutFilters(cwd) {
  const names = split0(git(cwd, 'config', '--null', '--name-only', '--list'))
  return names.filter(k => /^filter\..+\.(clean|smudge|process|required)$/.test(k))
    .flatMap(k => ['-c', k + (k.endsWith('.required') ? '=false' : '=')])
}

function location(root, runId, base) {
  if (typeof runId !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(runId)) {
    throw new Error('Invalid run ID.')
  }
  if (typeof base !== 'string' || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(base)) {
    throw new Error('A full base commit ID is required.')
  }
  const repo = canonical(root)
  if (canonical(git(repo, 'rev-parse', '--show-toplevel')) !== repo) {
    throw new Error('Use the root of a Git checkout.')
  }
  const key = createHash('sha256').update(repo).digest('hex').slice(0,12)
  const worktree = path.join(path.dirname(repo), '.aviator-'+key+'-'+runId)
  return {repo, worktree, branch:'aviator/'+runId, base}
}

export function prepareRun({root, runId, base}) {
  const revision = base ?? git(root, 'rev-parse', '--verify', 'HEAD^{commit}')
  const {repo, worktree, branch} = location(root, runId, revision)
  const filters = withoutFilters(repo)
  // Reserve a fresh sibling. Never reuse an existing directory, symlink or branch.
  try { mkdirSync(worktree, {mode:0o700}) }
  catch { throw new Error('Cannot create a new sibling checkout. Check permissions and use a fresh run ID.') }
  try {
    git(repo, ...filters, 'worktree', 'add', '--no-track', '-b', branch, worktree, revision)
  } catch (error) {
    try { rmdirSync(worktree) } catch {} // Empty reservation only.
    throw error
  }
  return {runId, status:'running', startedAt:now(), ...inspectRun({root:repo, runId, base:revision})}
}

const common = dir => canonical(path.resolve(dir, git(dir, 'rev-parse', '--git-common-dir')))

// Git identifies committed content. File metadata is a live-change hint for drafts,
// including edits to an already dirty file. Only a clean commit can anchor approval.
function fingerprint(worktree, base, head, files, changes) {
  const hash = createHash('sha256').update(JSON.stringify([base,head,files,changes]))
  for (const entry of changes) {
    const name = path.join(worktree, entry.slice(3))
    let stat
    try { stat = lstatSync(name, {bigint:true}) }
    catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') continue
      throw new Error('Cannot inspect a changed file.')
    }
    hash.update([stat.ino,stat.mode,stat.size,stat.ctimeNs,stat.mtimeNs].join('/')+'\n')
  }
  return hash.digest('hex')
}

export function inspectRun({root, runId, base}) {
  const {repo, worktree, branch} = location(root, runId, base)
  if (canonical(worktree) !== worktree ||
      canonical(git(worktree, 'rev-parse', '--show-toplevel')) !== worktree ||
      common(repo) !== common(worktree) ||
      git(worktree, 'branch', '--show-current') !== branch) {
    throw new Error('The run checkout or branch no longer matches this task.')
  }
  const head = git(worktree, 'rev-parse', '--verify', 'HEAD')
  if (head !== base) git(worktree, 'merge-base', '--is-ancestor', base, head)
  const filters = withoutFilters(worktree)
  const changes = split0(git(worktree, ...filters, 'status', '--porcelain=v1', '-z',
    '--no-renames', '--ignore-submodules=all', '--untracked-files=all'))
  const tracked = split0(git(worktree, ...filters, 'diff', '--name-only', '-z',
    '--no-renames', '--no-ext-diff', '--no-textconv', '--ignore-submodules=all', base, '--'))
  const added = changes.filter(s => s.startsWith('?? ')).map(s => s.slice(3))
  const files = [...new Set([...tracked, ...added])].sort()
  return {worktree, branch, base, head, files, dirty:changes.length > 0,
    fingerprint:fingerprint(worktree, base, head, files, changes)}
}

export async function runAgent({root, runId, base, brief, command, args=[], onUpdate=()=>{},
  signal, timeoutMs=30*60*1000}) {
  if (typeof command !== 'string' || !path.isAbsolute(command) || command.includes('\0') ||
      !Array.isArray(args) || args.some(s => typeof s !== 'string' || s.includes('\0'))) {
    throw new Error('Supply an absolute agent executable and a list of literal arguments.')
  }
  if (typeof brief !== 'string' || !brief.trim()) throw new Error('Supply a task brief.')
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2147483647) throw new Error('Invalid timeout.')
  if (typeof onUpdate !== 'function') throw new Error('Invalid run callback.')
  signal?.throwIfAborted()
  let record = prepareRun({root, runId, base})
  const options = {root, runId, base:record.base}
  const publish = snapshot => onUpdate(structuredClone(snapshot))
  await publish(record)
  let child, message, cancelled = false, exitCode = null
  const grouped = process.platform !== 'win32'
  if (signal?.aborted) cancelled = true
  else {
    try {
      child = spawn(command, args, {
        cwd:record.worktree, env:environment(record.worktree), detached:grouped,
        shell:false, stdio:['pipe','ignore','ignore']
      })
    } catch { message = 'Could not start the configured agent.' }
  }
  if (child) {
    const closed = new Promise(resolve => {
      child.once('error', () => { message ??= 'Could not start the configured agent.' })
      child.once('close', resolve)
    })
    function kill(kind) {
      if (!child.pid) return
      try { if (grouped) process.kill(-child.pid, kind)
        else child.kill(kind)
      } catch {} // The process may have exited just before cancellation.
    }
    let force, ended = false
    function stop(reason) {
      if (ended || message || cancelled) return
      if (reason) message = reason
      else cancelled = true
      kill('SIGTERM')
      force = setTimeout(() => kill('SIGKILL'), 1500)
    }
    const abort = () => stop()
    signal?.addEventListener('abort', abort, {once:true})
    const timeout = setTimeout(() => stop('The agent exceeded its time limit.'), timeoutMs)
    child.stdin.on('error', () => stop('The agent could not read the brief.'))
    child.stdin.end(brief)
    let pending, updateError
    const timer = setInterval(() => {
      if (pending || cancelled || message) return
      let next
      try { next = inspectRun(options) } catch { return } // Recheck after the agent exits.
      if (next.fingerprint === record.fingerprint) return
      record = {...record, ...next}
      pending = Promise.resolve().then(() => publish(record)).catch(error => {
        updateError = error
        stop('Unable to record progress.')
      }).finally(() => { pending = undefined })
    }, 750)
    exitCode = await closed
    ended = true
    clearInterval(timer)
    clearTimeout(timeout)
    clearTimeout(force)
    if (force && grouped) kill('SIGKILL')
    signal?.removeEventListener('abort', abort)
    await pending
    if (updateError) throw updateError
    if (exitCode !== 0) message ??= 'The agent exited unsuccessfully.'
  }
  try { record = {...record, ...inspectRun(options)} }
  catch { message = 'Cannot verify the checkout. Inspect the run branch before continuing.' }
  if (!record.files.length) message ??= 'The agent left no file changes to review.'
  if (cancelled) message = 'The run was cancelled.'
  const status = cancelled ? 'cancelled' : message ? 'failed' : 'review'
  const result = {...record, status, finishedAt:now(), exitCode, ...(message && {message})}
  await publish(result)
  return result
}
