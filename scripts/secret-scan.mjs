// Sucht nach versehentlich eingecheckten Geheimnissen: aktuelle Dateien, gesamte Git-Historie und Frontend-Build.
//   node scripts/secret-scan.mjs              Scan, Ergebnis nach TestResults/secrets.json, Exit-Code 1 bei Funden
//   node scripts/secret-scan.mjs --self-test  prüft, dass die Muster anschlagen
// Erkannt werden bekannte Formate und auffällige Zuweisungen, kein beliebiges Passwort im Fließtext.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const BUILD = path.join(ROOT, 'artifacts', 'frontend')

const RULES = [
  ['Privater Schlüssel', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/g],
  ['AWS-Schlüssel', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g],
  ['GitHub-Token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/g],
  ['Google-API-Schlüssel', /\bAIza[0-9A-Za-z_-]{35}\b/g],
  ['Slack-Token', /\bxox[abprs]-[0-9A-Za-z-]{10,}/g],
  ['API-Schlüssel (sk-…)', /\bsk[-_](?:ant-|proj-|live_|test_)?[A-Za-z0-9_-]{20,}/g],
  ['JWT', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g],
  ['Zugangsdaten in URL', /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@'"<>]+:[^\s:/@'"<>${]{6,}@/gi],
  // Zuweisungen wie "Key": "…", JwtSettings__Key: '…', apiSecret = "…" mit mindestens 24 Zeichen ohne Leerzeichen
  ['Schlüssel in Zuweisung', /(?:key|secret|token|password|passwort|pwd)["']?\s*[:=]\s*["'`]([A-Za-z0-9+/=_.!@#%&*-]{24,})["'`]/gi],
]

// Dateien, die nie ins Repository gehören
const FORBIDDEN_FILES = /(^|\/)(\.env(?!\.example$)(\.[^/]+)?|appsettings\.(?!json$)[^/]+\.json|secrets\.json|[^/]+\.(pfx|p12|pem|key|db|sqlite))$/i

// Bewusst öffentliche Testschlüssel: nur für automatisierte Tests, nie für eine echte Umgebung
const ALLOWED = [
  'test-key-only-for-automated-tests-0123456789abcdef',
  'e2e-test-key-only-for-automated-tests-0123456789',
]

const mask = (s) => `${s.slice(0, 4)}…(${s.length} Zeichen)`

export function scanText(text) {
  return RULES.flatMap(([rule, regex]) =>
    [...text.matchAll(regex)]
      .map((m) => ({ rule, value: m[1] ?? m[0], index: m.index }))
      .filter((hit) => !ALLOWED.includes(hit.value)))
}

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 30 })
const lineOf = (text, index) => text.slice(0, index).split('\n').length

function scanFile(full, name, source) {
  const text = readFileSync(full, 'latin1')
  if (text.includes('\0')) return [] // Binärdatei
  return scanText(text).map((h) => ({ source, where: `${name}:${lineOf(text, h.index)}`, rule: h.rule, value: mask(h.value) }))
}

function scanWorkingTree() {
  // Auch neue, noch nicht committete Dateien – aber nichts, was .gitignore ausschließt
  const files = [...new Set(git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0'))]
    .filter((f) => f && existsSync(path.join(ROOT, f)) && !f.endsWith('/'))
  return files.flatMap((f) => [
    ...(FORBIDDEN_FILES.test(f) ? [{ source: 'Dateien', where: f, rule: 'Datei gehört nicht ins Repository', value: '' }] : []),
    ...scanFile(path.join(ROOT, f), f, 'Dateien'),
  ])
}

function scanHistory() {
  if (git('rev-parse', '--is-shallow-repository').trim() === 'true') {
    throw new Error('Die Git-Historie ist unvollständig (shallow clone). In der CI fetch-depth: 0 setzen.')
  }
  const hits = []
  for (const entry of git('log', '--all', '--no-color', '--no-ext-diff', '-p', '--format=%x01%h').split('\x01').slice(1)) {
    const commit = entry.slice(0, entry.indexOf('\n')).trim()
    for (const block of entry.split(/^diff --git /m).slice(1)) {
      const file = block.match(/^\+\+\+ b\/(.*)$/m)?.[1]?.trim() ?? block.match(/ b\/(.*)$/m)?.[1]?.trim() ?? '?'
      const added = block.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).join('\n')
      for (const h of scanText(added)) hits.push({ source: 'Git-Historie', where: `${commit} ${file}`, rule: h.rule, value: mask(h.value) })
      if (FORBIDDEN_FILES.test(file) && /^new file mode/m.test(block)) hits.push({ source: 'Git-Historie', where: `${commit} ${file}`, rule: 'Datei gehört nicht ins Repository', value: '' })
    }
  }
  return hits
}

function scanBuild() {
  if (!existsSync(BUILD)) throw new Error('Frontend-Build fehlt (artifacts/frontend).')
  return readdirSync(BUILD, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .flatMap((f) => scanFile(path.join(f.parentPath, f.name), path.relative(BUILD, path.join(f.parentPath, f.name)), 'Build'))
}

function selfTest() {
  // Zusammengesetzt, damit dieses Skript nicht sich selbst meldet
  const x = (n, chars = 'aB3dE5gH7j') => chars.repeat(Math.ceil(n / chars.length)).slice(0, n)
  const samples = [
    '-----BEGIN RSA ' + 'PRIVATE KEY-----', 'AKIA' + x(16, 'ABCD1234'), 'ghp_' + x(36), 'AIza' + x(35), 'xoxb-' + x(20),
    'sk-ant-' + x(30), `eyJ${x(12)}.eyJ${x(12)}.${x(12)}`, 'postgres://' + 'admin:' + 'geheim123@db', `"Key"` + `: "${x(32)}"`,
  ]
  samples.forEach((sample, i) => {
    if (!scanText(sample).some((h) => h.rule === RULES[i][0])) throw new Error(`Muster „${RULES[i][0]}“ schlägt nicht an`)
  })
  for (const f of ['.env', 'backend/appsettings.Development.json', 'cert.pfx']) if (!FORBIDDEN_FILES.test(f)) throw new Error(`${f} wird nicht erkannt`)
  for (const f of ['.env.example', 'backend/appsettings.json']) if (FORBIDDEN_FILES.test(f)) throw new Error(`${f} wird fälschlich gemeldet`)
  if (scanText(`Key: '${ALLOWED[0]}'`).length) throw new Error('Testschlüssel wird fälschlich gemeldet')
}

selfTest()
if (process.argv.includes('--self-test')) {
  console.log(`✓ ${RULES.length} Muster schlagen an`)
  process.exit(0)
}

const findings = [...scanWorkingTree(), ...scanHistory(), ...scanBuild()]
mkdirSync(path.join(ROOT, 'TestResults'), { recursive: true })
writeFileSync(path.join(ROOT, 'TestResults', 'secrets.json'), JSON.stringify({ findings }, null, 2))
for (const f of findings) console.log(`${f.source}: ${f.where} – ${f.rule} ${f.value}`)
console.log(findings.length ? `${findings.length} mögliche Geheimnisse gefunden` : 'Keine Geheimnisse gefunden')
process.exit(findings.length ? 1 : 0)
