// Runs both servers and the load balancer on this one laptop (development).
// Ctrl+C stops all three.
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const children = []

function run(folder, env) {
  const child = spawn(process.execPath, [`--env-file=${env}`, 'src/index.js'], {
    cwd: path.join(root, folder),
    stdio: 'inherit',
  })
  children.push(child)
  return child
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    children.forEach((child) => child.kill())
    process.exit(0)
  })
}

// Resolves when the server answers, or stops waiting if it exits or takes too long.
async function ready(child, port) {
  for (let i = 0; i < 50 && child.exitCode === null; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) return
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

// The servers go first, so the load balancer finds them at its first check.
const serverA = run('server', '.env.server-a')
const serverB = run('server', '.env.server-b')
await Promise.all([ready(serverA, 3001), ready(serverB, 3002)])
run('load-balancer', '.env')
