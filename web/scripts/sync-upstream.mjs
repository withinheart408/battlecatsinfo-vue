// Sync the Vue rewrite with upstream battlecatsinfo/battlecatsinfo.github.io.
// See web/UPSTREAM.md for the conflict-resolution checklist.
import { execFileSync, spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = path.resolve(webDir, '..')

function git(args, options = {}) {
  return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', ...options })
}

function runNpm(script) {
  console.log(`\n[upstream] npm run ${script} (web)`)
  const result = spawnSync('npm', ['run', script], {
    cwd: webDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  if (result.status !== 0) {
    console.error(`[upstream] FAILED: npm run ${script}`)
    process.exit(result.status ?? 1)
  }
}

console.log('[upstream] fetching origin ...')
try {
  git(['fetch', 'origin'], { stdio: 'inherit' })
} catch (err) {
  console.error('[upstream] git fetch failed. GitHub 需设置 HTTPS_PROXY/HTTP_PROXY（本机 127.0.0.1:7897）。')
  process.exit(1)
}

const behind = git(['rev-list', '--count', 'HEAD..origin/master']).trim()
if (behind === '0') {
  console.log('[upstream] 已是最新，无上游更新。')
  process.exit(0)
}
console.log(`[upstream] origin/master 有 ${behind} 个新提交：`)
console.log(git(['log', '--oneline', 'HEAD..origin/master']).trimEnd())

const merge = spawnSync('git', ['merge', '--no-edit', 'origin/master'], {
  cwd: repoRoot,
  stdio: 'inherit',
})
if (merge.status !== 0) {
  const conflicted = spawnSync('git', ['diff', '--name-only', '--diff-filter=U'], {
    cwd: repoRoot,
    encoding: 'utf8',
  }).stdout.trim()
  console.error('\n[upstream] 合并冲突，请按 web/UPSTREAM.md 的冲突表解决后提交：')
  console.error(conflicted || '(无法读取冲突列表，请运行 git status)')
  process.exit(merge.status ?? 1)
}

for (const script of ['data', 'lint', 'typecheck', 'test', 'build', 'e2e']) {
  runNpm(script)
}
console.log('\n[upstream] 同步完成；确认无误后 git push mit main 并部署 web/dist。')