#!/usr/bin/env node
// `pnpm apps:check` reads apps/ and the workflows that build or smoke the app images, and checks they agree.
//
// A bundled app is a folder in apps/ with a server entry (src/server.tsx or src/server.ts) that depends on @shopnex/app:
// what Dockerfile.app builds, what scripts/dev.mjs starts, and what scripts/build-node-bundle.mjs bundles. Each one needs
// its image built and pushed, or the compose file cannot pull it and a profile that is meant to start answers nothing:
// cashfree and kitna were added to apps/ with no demo.yml step, so the demo had no image for them while every workflow
// stayed green.
//
// Errors (exit 1):
//   - a bundled app is not in the demo.yml apps matrix (the images that are pushed), the ci.yaml app-image matrix (the
//     smoke test), release.yaml's images matrix (the released tags) or the compose file's services;
//   - one of those matrices names a folder apps/ does not have.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (file) => readFileSync(join(root, file), 'utf8')

// The helpers, read as text: a YAML parser would say nothing about which *step* or *matrix* a value sits in
const errors = []

// ── the apps: a folder with a server entry *and* @shopnex/app in its dependencies — the two things Dockerfile.app
// builds. (apps/docs and apps/admin-ui also have src/server.*, but neither depends on @shopnex/app.)
const apps = readdirSync(join(root, 'apps'), { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .flatMap((e) => {
    const dir = join(root, 'apps', e.name)
    const file = join(dir, 'package.json')
    const entry = ['src/server.tsx', 'src/server.ts'].some((f) => existsSync(join(dir, f)))
    if (!entry || !existsSync(file)) return []
    const pkg = JSON.parse(readFileSync(file, 'utf8'))
    return pkg.dependencies?.['@shopnex/app'] ? [e.name] : []
  })
  .sort()

// ── the `app: [a, b, c]` matrix of a workflow's job
function matrixApps(workflow, job) {
  const lines = read(`.github/workflows/${workflow}`).split('\n')
  const jobAt = lines.findIndex((l) => new RegExp(`^  ${job}:\\s*$`).test(l))
  if (jobAt === -1) {
    errors.push(`${workflow}: no \`${job}\` job`)
    return []
  }
  // The job's own block ends at the next job (two spaces, a name, a colon) or the end of the file
  const body = lines.slice(jobAt + 1)
  const end = body.findIndex((l) => /^ {2}[a-zA-Z][\w-]*:\s*$/.test(l))
  const block = (end === -1 ? body : body.slice(0, end)).join('\n')
  const match = block.match(/^\s*app:\s*\[([^\]]*)\]/m)
  if (!match) {
    errors.push(`${workflow}: the \`${job}\` job has no \`app: [...]\` matrix`)
    return []
  }
  return match[1]
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean)
}

// ── demo.yml: the images pushed to GHCR, which the demo compose pulls by name
const demo = matrixApps('demo.yml', 'apps')
const ci = matrixApps('ci.yaml', 'app-image')
const release = read('.github/workflows/release.yaml')
const compose = read('deploy/docker-compose.yml')

for (const app of apps) {
  if (!demo.includes(app))
    errors.push(
      `apps/${app}: not in the demo.yml apps matrix, so its :edge image is never pushed (deploy/docker-compose.yml pulls <repo>-${app})`,
    )
  if (!ci.includes(app))
    errors.push(`apps/${app}: not in the ci.yaml app-image matrix, so its image is never smoke-tested`)
  if (!release.includes(`app: ${app},`))
    errors.push(`apps/${app}: not in release.yaml's images matrix, so no tag is released`)
  if (!new RegExp(`^  ${app}:\\s*$|^  ${app}:\\s`, 'm').test(compose))
    errors.push(`apps/${app}: no ${app} service in deploy/docker-compose.yml`)
}
for (const app of demo)
  if (!apps.includes(app)) errors.push(`demo.yml: apps matrix names ${app}, which apps/ does not have`)
for (const app of ci)
  if (!apps.includes(app)) errors.push(`ci.yaml: app-image matrix names ${app}, which apps/ does not have`)

// ── output
const list = (items, indent = '  ') => items.map((i) => `${indent}${i}`).join('\n')
console.log(`${apps.length} bundled apps: ${apps.join(', ')}.`)
if (errors.length) {
  console.error(`\nErrors (${errors.length}):\n${list(errors)}`)
  process.exit(1)
}
console.log('\nEvery bundled app has its image built, tested and released.')
