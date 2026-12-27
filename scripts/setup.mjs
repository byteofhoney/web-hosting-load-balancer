// Prepares this laptop: installs packages, builds the website and creates the
// .env files from the examples. Existing .env files are kept.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function npm(folder, command) {
  console.log(`\n== ${folder}: npm ${command}`)
  const { status } = spawnSync(`npm ${command}`, {
    cwd: path.join(root, folder),
    stdio: 'inherit',
    shell: true,
  })
  if (status !== 0) {
    console.error(`\n"npm ${command}" failed in ${folder}/`)
    process.exit(1)
  }
}

const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 20 || (major === 20 && minor < 19)) {
  console.error(`Node.js 20.19 or newer is needed, this is ${process.version}`)
  process.exit(1)
}

for (const folder of ['frontend', 'server', 'load-balancer']) npm(folder, 'ci')
npm('frontend', 'run build')

for (const file of ['server/.env.server-a', 'server/.env.server-b', 'load-balancer/.env']) {
  const target = path.join(root, file)
  if (fs.existsSync(target)) {
    console.log(`Kept    ${file}`)
  } else {
    fs.copyFileSync(`${target}.example`, target)
    console.log(`Created ${file}`)
  }
}
console.log('\nReady.')
