// Baut aus den Rohergebnissen in TestResults/ das Test-Dashboard:
//   dashboard.md    Übersicht (in GitHub Actions zugleich die Zusammenfassung des Laufs)
//   dashboard.html  interaktiv: Suche, Filter nach Status und Bereich
// Exit-Code 1, sobald ein blockierendes Quality Gate nicht bestanden ist.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const RESULTS = path.join(ROOT, 'TestResults')
const LCP_BUDGET = 2500
const CLS_BUDGET = 0.1

const SECURITY_CLASSES = ['SecurityTests', 'ProfileTests', 'SessionTests', 'MatchingEdgeCaseTests', 'StartupTests', 'RateLimitTests', 'AccountAccessTests', 'AccountDataTests', 'SafetyTests']

// ---- Einlesen: fehlt eine Datei oder ist sie unlesbar, gilt der Teil als „nicht gelaufen“ ----

function readText(file) {
  const full = path.join(RESULTS, file)
  return existsSync(full) ? readFileSync(full, 'utf8') : null
}

function readJson(file) {
  try {
    return JSON.parse(readText(file))
  } catch {
    return null
  }
}

const decode = (s) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
// eslint-disable-next-line no-control-regex
const clean = (s = '') => s.replace(/\u001b\[[0-9;]*m/g, '').trim()

function readBackend() {
  const xml = readText('backend.trx')
  if (!xml) return null
  return [...xml.matchAll(/<UnitTestResult\b([^>]*?)(?:\/>|>([\s\S]*?)<\/UnitTestResult>)/g)].map(([, attrs, body = '']) => {
    const attr = (name) => decode(attrs.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? '')
    const [head, args = ''] = attr('testName').split(/(?=\()/)
    const parts = head.split('.')
    const cls = parts.at(-2)
    const [h, m, s] = attr('duration').split(':').map(Number)
    return {
      area: SECURITY_CLASSES.includes(cls) ? 'Sicherheit' : parts.includes('Unit') ? 'Backend Unit' : 'Backend Integration',
      group: cls,
      name: parts.at(-1).replaceAll('_', ' ') + args,
      status: { Passed: 'passed', Failed: 'failed' }[attr('outcome')] ?? 'skipped',
      ms: (h * 3600 + m * 60 + s) * 1000 || 0,
      message: clean(decode(body.match(/<Message>([\s\S]*?)<\/Message>/)?.[1] ?? '')),
    }
  })
}

function readFrontend() {
  const json = readJson('vitest.json')
  if (!json) return null
  return json.testResults.flatMap((file) => {
    const group = path.basename(file.name.replaceAll('\\', '/'))
    // Datei lässt sich nicht laden: kein einzelner Test, aber trotzdem ein Fehler
    if (file.status === 'failed' && file.assertionResults.length === 0) {
      return [{ area: 'Frontend', group, name: 'Testdatei konnte nicht geladen werden', status: 'failed', ms: 0, message: clean(file.message) }]
    }
    return file.assertionResults.map((t) => ({
      area: 'Frontend',
      group,
      name: t.fullName,
      status: ['passed', 'failed'].includes(t.status) ? t.status : 'skipped',
      ms: t.duration ?? 0,
      message: clean(t.failureMessages?.join('\n')),
    }))
  })
}

function readE2e() {
  const json = readJson('e2e.json')
  if (!json) return null
  const walk = (suite) => [...(suite.specs ?? []), ...(suite.suites ?? []).flatMap(walk)]
  return json.suites.flatMap(walk).flatMap((spec) =>
    spec.tests.map((t) => ({
      area: spec.title.startsWith('Barrierefreiheit') ? 'Barrierefreiheit' : spec.title.startsWith('Ladezeit') ? 'Ladezeit' : 'End-to-End',
      group: t.projectName,
      name: spec.title,
      status: { expected: 'passed', flaky: 'passed', skipped: 'skipped' }[t.status] ?? 'failed',
      ms: t.results.reduce((sum, r) => sum + r.duration, 0),
      message: clean(t.results.flatMap((r) => r.errors ?? []).map((e) => e.message).join('\n')),
      annotations: t.annotations ?? [],
    })))
}

function readNuget() {
  const json = readJson('nuget.json')
  if (!json?.projects) return null
  const packages = json.projects.flatMap((p) => p.frameworks ?? []).flatMap((f) => [...(f.topLevelPackages ?? []), ...(f.transitivePackages ?? [])])
  return packages.flatMap((p) => (p.vulnerabilities ?? []).map((v) => v.severity.toLowerCase()))
}

// ---- Auswertung ----

const backend = readBackend()
const frontend = readFrontend()
const e2e = readE2e()
const tests = [...(backend ?? []), ...(frontend ?? []), ...(e2e ?? [])]
const count = (list, status) => list.filter((t) => t.status === status).length

const annotations = (e2e ?? []).flatMap((t) => t.annotations)
const metric = (type) => annotations.find((a) => a.type === type)?.description

const NOT_RUN = { status: 'red', result: 'nicht gelaufen' }

/** Grün nur, wenn Tests vorhanden sind und jeder einzelne bestanden hat (übersprungen zählt nicht als bestanden). */
function testGate(area, criterion, source) {
  const list = (source ?? []).filter((t) => t.area === area)
  if (list.length === 0) return { area, criterion, ...NOT_RUN }
  const passed = count(list, 'passed')
  return { area, criterion, status: passed === list.length ? 'green' : 'red', result: `${passed}/${list.length} bestanden` }
}

function lintGate() {
  const base = { area: 'Code-Stil', criterion: 'ESLint ohne Fehler' }
  const json = readJson('eslint.json')
  if (!json) return { ...base, ...NOT_RUN }
  const errors = json.reduce((n, f) => n + f.errorCount, 0)
  const warnings = json.reduce((n, f) => n + f.warningCount, 0)
  return { ...base, status: errors ? 'red' : warnings ? 'yellow' : 'green', result: `${errors} Fehler, ${warnings} Warnungen` }
}

function secretGate() {
  const base = { area: 'Geheimnisse', criterion: 'Keine Schlüssel oder Tokens in Dateien, Git-Historie und Build' }
  const findings = readJson('secrets.json')?.findings
  if (!findings) return { ...base, ...NOT_RUN }
  return { ...base, status: findings.length ? 'red' : 'green', result: `${findings.length} Funde` }
}

function a11yGate() {
  const gate = testGate('Barrierefreiheit', 'WCAG 2.2 AA: axe ohne Verstöße auf allen geprüften Ansichten', e2e)
  const views = annotations.filter((a) => a.type === 'axe')
  if (!views.length) return { ...gate, ...NOT_RUN }
  const violations = views.reduce((n, a) => n + Number(a.description.split(': ').at(-1)), 0)
  return { ...gate, status: violations ? 'red' : gate.status, result: `${violations} Verstöße auf ${views.length} Ansichten, Tests ${gate.result}` }
}

function speedGate() {
  const gate = testGate('Ladezeit', 'LCP < 2,5 s und CLS < 0,1 (gedrosselt)', e2e)
  const lcp = metric('lcp')
  const cls = metric('cls')
  if (lcp === undefined || cls === undefined) return { ...gate, ...NOT_RUN }
  const inBudget = Number(lcp) > 0 && Number(lcp) < LCP_BUDGET && Number(cls) < CLS_BUDGET
  return {
    ...gate,
    status: inBudget ? gate.status : 'red',
    result: `LCP ${(lcp / 1000).toFixed(2).replace('.', ',')} s, CLS ${cls.replace('.', ',')}`,
  }
}

function dependencyGates() {
  const base = { area: 'Abhängigkeiten (ausgeliefert)', criterion: 'Keine hohen oder kritischen Schwachstellen' }
  const prod = readJson('npm-prod.json')?.metadata?.vulnerabilities
  const all = readJson('npm-all.json')?.metadata?.vulnerabilities
  const nuget = readNuget()

  const shipped = !prod || !nuget ? { ...base, ...NOT_RUN } : (() => {
    const severe = prod.high + prod.critical + nuget.filter((s) => s === 'high' || s === 'critical').length
    const total = prod.total + nuget.length
    return { ...base, status: severe ? 'red' : total ? 'yellow' : 'green', result: `${severe} hoch/kritisch, ${total} gesamt` }
  })()

  const devBase = { area: 'Abhängigkeiten (Entwicklung)', criterion: 'Keine hohen oder kritischen Schwachstellen (Hinweis, blockiert nicht)' }
  const dev = !prod || !all ? { ...devBase, status: 'yellow', result: 'nicht gelaufen' } : (() => {
    const severe = all.high + all.critical - prod.high - prod.critical
    return { ...devBase, status: severe ? 'yellow' : 'green', result: `${severe} hoch/kritisch, ${all.total - prod.total} gesamt` }
  })()
  return [shipped, dev]
}

const gates = [
  lintGate(),
  testGate('Backend Unit', 'Alle Tests bestanden', backend),
  testGate('Backend Integration', 'Alle Tests bestanden', backend),
  testGate('Sicherheit', 'Zugriffsschutz, Tokens, Rate-Limit und Profile: alle Tests bestanden', backend),
  testGate('Frontend', 'Alle Tests bestanden', frontend),
  testGate('End-to-End', 'Alle Nutzerwege bestanden, keiner übersprungen', e2e),
  a11yGate(),
  speedGate(),
  secretGate(),
  ...dependencyGates(),
]

const overall = gates.some((g) => g.status === 'red') ? 'red' : gates.some((g) => g.status === 'yellow') ? 'yellow' : 'green'
const ICON = { green: '🟢', yellow: '🟡', red: '🔴' }
const STATUS_TEXT = { green: 'in Ordnung', yellow: 'prüfen', red: 'blockiert' }
const RELEASE = { green: 'Freigabe möglich', yellow: 'Prüfen', red: 'Blockiert' }

// ---- Kontext des Laufs ----

const git = (...args) => {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}
const env = process.env
const repoUrl = env.GITHUB_REPOSITORY ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}` : null
const runUrl = repoUrl && `${repoUrl}/actions/runs/${env.GITHUB_RUN_ID}`
const sha = env.GITHUB_SHA || git('rev-parse', 'HEAD')
const context = {
  branch: env.GITHUB_HEAD_REF || env.GITHUB_REF_NAME || git('branch', '--show-current') || 'unbekannt',
  commit: sha.slice(0, 7),
  dirty: !env.CI && git('status', '--porcelain', '--untracked-files=no') !== '',
  environment: env.CI ? 'GitHub Actions' : 'Lokal',
  commitUrl: repoUrl && `${repoUrl}/commit/${sha}`,
  runUrl,
  time: new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'medium', timeStyle: 'short' }),
}

const totals = {
  total: tests.length,
  passed: count(tests, 'passed'),
  failed: count(tests, 'failed'),
  skipped: count(tests, 'skipped'),
  seconds: Math.round(tests.reduce((n, t) => n + t.ms, 0) / 1000),
}
const rate = totals.total ? (totals.passed / totals.total) * 100 : 0
const percent = (n) => `${n.toFixed(1).replace('.', ',')} %`
const failures = tests.filter((t) => t.status === 'failed')

// Verlauf nur lokal: in der CI startet jeder Lauf mit leerem Ordner
let history = []
if (!env.CI) {
  const saved = readJson('history.json')
  history = [...(Array.isArray(saved) ? saved : []), { time: context.time, commit: context.commit + (context.dirty ? '*' : ''), status: overall, passed: totals.passed, total: totals.total }].slice(-10)
  writeFileSync(path.join(RESULTS, 'history.json'), JSON.stringify(history, null, 2))
}

// ---- Markdown ----

const cell = (s) => String(s).replace(/[\r\n]+/g, ' ').replaceAll('|', '\\|').replaceAll('<', '&lt;')
const short = (s) => (s.length > 200 ? `${s.slice(0, 200)} …` : s)
const table = (head, align, rows) => [`| ${head.join(' | ')} |`, `|${align.join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n')

const md = [
  '# Test-Dashboard – JobMatch',
  `> **Branch:** \`${context.branch}\` · **Commit:** ${repoUrl ? `[${context.commit}](${repoUrl}/commit/${sha})` : `\`${context.commit}\``}${context.dirty ? ' (mit nicht committeten Änderungen)' : ''} · **Umgebung:** ${context.environment} · **Stand:** ${context.time}${runUrl ? ` · [Lauf](${runUrl})` : ''}`,
  `## ${ICON[overall]} Release-Status: ${RELEASE[overall]}`,
  table(['Gesamt', 'Bestanden', 'Fehlgeschlagen', 'Übersprungen', 'Testzeit'], [':--:', ':--:', ':--:', ':--:', ':--:'],
    [[totals.total, `${totals.passed} (${percent(rate)})`, totals.failed, totals.skipped, `${totals.seconds} s`]]),
  '## Quality Gates',
  table(['Bereich', 'Kriterium', 'Ergebnis', 'Status'], ['---', '---', '---', '---'],
    gates.map((g) => [g.area, g.criterion, g.result, `${ICON[g.status]} ${STATUS_TEXT[g.status]}`])),
  ...(failures.length ? ['## Fehler', table(['Test', 'Bereich', 'Meldung'], ['---', '---', '---'], failures.map((t) => [t.name, `${t.area} · ${t.group}`, short(t.message)]))] : []),
  ...(history.length > 1 ? [`<details>\n<summary>Letzte ${history.length} lokale Läufe</summary>\n\n${table(['Zeit', 'Commit', 'Bestanden', 'Status'], ['---', '---', '--:', '---'], history.map((h) => [h.time, h.commit, `${h.passed}/${h.total}`, ICON[h.status]]))}\n\n</details>`] : []),
  runUrl
    ? `Interaktives Dashboard und Playwright-Report liegen als Artefakte am [Lauf](${runUrl}#artifacts).`
    : 'Interaktiv mit Suche und Filtern: `TestResults/dashboard.html`. Playwright-Report: `frontend/playwright-report/index.html`.',
].join('\n\n') + '\n'

writeFileSync(path.join(RESULTS, 'dashboard.md'), md)
if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, md)

// ---- HTML ----

const template = readFileSync(path.join(import.meta.dirname, 'dashboard-template.html'), 'utf8')
const data = {
  context, overall, release: RELEASE[overall], statusText: STATUS_TEXT, totals: { ...totals, rate: percent(rate) }, gates, history,
  tests: tests.map(({ area, group, name, status, ms, message }) => ({ area, group, name, status, ms: Math.round(ms), message })),
}
// „<“ maskieren, damit Testmeldungen das Skript-Element nicht schließen können
writeFileSync(path.join(RESULTS, 'dashboard.html'), template.replace('__DATA__', () => JSON.stringify(data).replaceAll('<', '\\u003c')))

console.log(`\n${ICON[overall]} ${RELEASE[overall]} – ${totals.passed}/${totals.total} Tests bestanden`)
for (const g of gates) console.log(`  ${ICON[g.status]} ${g.area}: ${g.result}`)
console.log(`\nDashboard: ${path.join(RESULTS, 'dashboard.html')}`)
process.exit(overall === 'red' ? 1 : 0)
