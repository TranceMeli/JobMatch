// Führt alle Prüfungen aus und legt die Rohergebnisse in TestResults/ ab.
//   node scripts/run-tests.mjs                  alles, danach das Dashboard
//   node scripts/run-tests.mjs frontend         nur ein Teil (frontend | backend | e2e), ohne Dashboard
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const FRONTEND = path.join(ROOT, 'frontend')
const RESULTS = path.join(ROOT, 'TestResults')
const PARTS = ['frontend', 'backend', 'e2e']

const only = process.argv[2]
if (only && !PARTS.includes(only)) {
  console.error(`Unbekannter Teil „${only}“. Möglich: ${PARTS.join(', ')}`)
  process.exit(2)
}

/** Startet einen Befehl und gibt Exit-Code und Ausgabe zurück. `save` schreibt stdout in eine Ergebnisdatei. */
function run(label, command, { cwd = ROOT, env = {}, save } = {}) {
  const started = Date.now()
  return new Promise((resolve) => {
    const child = spawn(command, { cwd, shell: true, env: { ...process.env, ...env } })
    let stdout = ''
    let all = ''
    child.stdout.on('data', (d) => { stdout += d; all += d })
    child.stderr.on('data', (d) => { all += d })
    child.on('close', (code) => {
      if (save) writeFileSync(path.join(RESULTS, save), stdout)
      console.log(`${code === 0 ? '✓' : save ? '! Funde:' : '✗'} ${label} (${((Date.now() - started) / 1000).toFixed(1)} s)`)
      if (code !== 0 && !save) console.log(all)
      resolve(code === 0)
    })
  })
}

const out = (file) => `"${path.join(RESULTS, file)}"`

async function frontend() {
  const [lint, tests, secrets] = await Promise.all([
    run('ESLint', `npx eslint . -f json -o ${out('eslint.json')}`, { cwd: FRONTEND }),
    run('Vitest', `npx vitest run --reporter=default --reporter=json --outputFile.json=${out('vitest.json')}`, { cwd: FRONTEND }),
    // Erst bauen, dann den Build zusammen mit Dateien und Git-Historie durchsuchen
    run('Frontend-Build', 'npx vite build --outDir ../artifacts/frontend --emptyOutDir', { cwd: FRONTEND })
      .then((built) => built && run('Secret-Scan', 'node scripts/secret-scan.mjs')),
    // Funde lassen den Schritt nicht scheitern – darüber entscheidet das Quality Gate im Dashboard
    run('npm audit (ausgeliefert)', 'npm audit --omit=dev --json', { cwd: FRONTEND, save: 'npm-prod.json' }),
    run('npm audit (alles)', 'npm audit --json', { cwd: FRONTEND, save: 'npm-all.json' }),
  ])
  return lint && tests && secrets
}

const BUILD = '--artifacts-path artifacts' // eigener Ordner: ein laufender Dev-Server sperrt sonst die DLLs

function buildBackend() {
  return run('Backend-Build', `dotnet build backend.Tests ${BUILD}`)
}

async function backend() {
  const [ok] = await Promise.all([
    run('xUnit', `dotnet test backend.Tests --no-build ${BUILD} --logger "trx;LogFileName=backend.trx" --results-directory "${RESULTS}"`),
    run('NuGet-Scan', 'dotnet list backend/backend.csproj package --vulnerable --include-transitive --format json', { save: 'nuget.json' }),
  ])
  return ok
}

function e2e() {
  return run('Playwright', 'npx playwright test', {
    cwd: FRONTEND,
    env: {
      E2E_RESULTS: path.join(RESULTS, 'e2e.json'),
      E2E_BACKEND_DLL: path.join(ROOT, 'artifacts', 'bin', 'backend', 'debug', 'backend.dll'),
    },
  })
}

// Alte Ergebnisse entfernen, damit ein abgebrochener Lauf nicht mit alten Zahlen grün aussieht
const FILES = {
  frontend: ['eslint.json', 'vitest.json', 'npm-prod.json', 'npm-all.json', 'secrets.json'],
  backend: ['backend.trx', 'nuget.json'],
  e2e: ['e2e.json'],
}
mkdirSync(RESULTS, { recursive: true })
for (const part of only ? [only] : PARTS) {
  for (const file of FILES[part]) rmSync(path.join(RESULTS, file), { force: true })
}

let ok = true
if (only === 'frontend') {
  ok = await frontend()
} else {
  const built = await buildBackend()
  if (only === 'backend') {
    ok = built && (await backend())
  } else if (only === 'e2e') {
    ok = built && (await e2e())
  } else {
    await Promise.all([frontend(), built && backend()])
    // Erst danach und allein, damit die Ladezeitmessung nicht durch parallele Tests verfälscht wird
    if (built) await e2e()
    ok = await new Promise((resolve) => {
      spawn(process.execPath, [path.join(import.meta.dirname, 'make-dashboard.mjs')], { stdio: 'inherit' })
        .on('close', (code) => resolve(code === 0))
    })
  }
}
process.exit(ok ? 0 : 1)
