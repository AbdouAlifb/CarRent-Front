#!/usr/bin/env node
/**
 * i18n guard (P12, CONVENTIONS §12): no hard-coded French text outside the message catalogues.
 *
 *   npm run i18n:check                          # whole src/, pending areas reported but not failing
 *   npm run i18n:check -- src/features/vehicles # only these paths, strict (pending or not)
 *   npm run i18n:check -- --all                 # whole src/, strict
 *   npm run i18n:check -- --list                # also print every finding of the pending areas
 *
 * It parses every .ts/.tsx file with the TypeScript compiler (so comments never count) and reports
 * string literals, template literals and JSX text that look French:
 *   - a French letter or sign (é, à, ç, œ, «, », ’ …), or
 *   - a French function word in a phrase (le, la, les, des, du, une, pour, vous, votre, avec …), or
 *   - a word that only the French catalogues use (vocabulary built at run time: every word of the French
 *     catalogues and French content modules that no English catalogue or English content module uses,
 *     plus a short list of common interface words), for a phrase, a capitalised word or JSX text.
 * Not inspected: import/export paths, type positions (`'fr' | 'en'`), property names, console.* calls,
 * and any line marked `// i18n-ignore: <reason>` (same line or the line before) or inside a
 * `// i18n-ignore-start` … `// i18n-ignore-end` block — for French values the server expects or stores
 * (e.g. the country «Maroc» posted to the API, the partner form's city names), never for display text.
 *
 * Allowlist (files never scanned), and why:
 *   - src/i18n/** and src/features/<feature>/i18n/**  the message catalogues themselves
 *   - src/features/content/data/{fr,en}/**              long per-locale content (legal, about, FAQ: P14)
 *   - src/services/mock/**                              demo data source (never in an http build)
 *   - *.test.ts(x), src/test/**, __integration__/**     tests assert French and English output
 *
 * Exit code 1 when a non-pending area has a finding (or any area, with --all or explicit paths).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import ts from 'typescript';

const ROOT = resolve(import.meta.dirname, '..');
const SRC = join(ROOT, 'src');

/*
 * Areas still to convert in P12 phase B: reported with their count, never failing the default run.
 * Remove an entry when its feature is converted (the lead does it when merging phase B).
 */
const PENDING = ['src/features/vehicles', 'src/features/booking', 'src/features/experiences', 'src/features/account'];

const ALLOW = [
  /^src\/i18n\//,
  /^src\/features\/[^/]+\/i18n\//,
  /^src\/features\/content\/data\/(fr|en)\//,
  /^src\/services\/mock\//,
  /\.test\.tsx?$/,
  /^src\/test\//,
  /__integration__\//,
];

const args = process.argv.slice(2);
const strictAll = args.includes('--all');
const listPending = args.includes('--list');
const only = args.filter((a) => !a.startsWith('--')).map((a) => relative(ROOT, resolve(ROOT, a)).replace(/\\/g, '/'));

/* ── Files ── */
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(name) && !name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}
const rel = (p) => relative(ROOT, p).replace(/\\/g, '/');
const allFiles = walk(SRC).map(rel);

/* ── Vocabulary ── */
const ACCENT = /[àâæçéèêëîïôœùûüÿÀÂÆÇÉÈÊËÎÏÔŒÙÛÜŸ«»’]/;
/* Function words that English never uses on their own (so «on», «son», «plus», «par» are not here). */
const FUNCTION_WORDS = new Set(
  'le la les des du de une un pour est sont pas vous votre vos nous notre nos cette ces cet avec sans sur dans au aux et ou en ne que qui mon ma mes ton ta tes sa ses leur leurs il elle ils elles je tu se lui très'.split(
    ' ',
  ),
);
/* Common interface words without accents (the catalogue vocabulary adds the rest at run time). */
const UI_WORDS =
  'accueil adresse aide ajouter annuler appliquer avis bienvenue carte chargement choisir compte confirmer connexion connecter continuer contact demande devise envoyer erreur expirer favoris fermer filtres gratuit heure heures inscription jour jours langue lire location louer modifier moins mois motos nouveau nouvelle ouvrir partager partenaire passer payer prix profil quitter rechercher recherche reprendre retirer retour supprimer trier valider voir voiture voitures voyage voyages'.split(
    ' ',
  );
const WORD = /[A-Za-zÀ-ÖØ-öø-ÿœŒ]+/g;

/** Every string value in a catalogue or content module (cheap: the literals of the file). */
function literalsOf(file) {
  const src = ts.createSourceFile(file, readFileSync(join(ROOT, file), 'utf8'), ts.ScriptTarget.Latest, true);
  const out = [];
  const visit = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) out.push(n.text);
    else if (ts.isTemplateExpression(n)) out.push(n.head.text, ...n.templateSpans.map((s) => s.literal.text));
    n.forEachChild(visit);
  };
  visit(src);
  return out;
}
const words = (strings) => new Set(strings.flatMap((s) => s.toLowerCase().match(WORD) ?? []));
const frSources = allFiles.filter(
  (f) => /\/i18n\/(?:[^/]+\/)?fr\.ts$/.test(f) || /^src\/features\/content\/data\/fr\//.test(f),
);
const enSources = allFiles.filter(
  (f) => /\/i18n\/(?:[^/]+\/)?en\.ts$/.test(f) || /^src\/features\/content\/data\/en\//.test(f),
);
const enWords = words(enSources.flatMap(literalsOf));
const FRENCH_ONLY = new Set(
  [...words(frSources.flatMap(literalsOf)), ...UI_WORDS].filter(
    (w) => w.length >= 3 && !enWords.has(w) && !ACCENT.test(w),
  ),
);

/* ── Detection ── */
const hasLetters = (s) => /[A-Za-zÀ-ÿ]{2,}/.test(s);
const looksTechnical = (s) =>
  /^[\w.-]*\/[\w./:?=&%#-]*$/.test(s) || // paths
  /^[\w-]+(\.[\w-]+)+$/.test(s) || // message keys, file names
  /^(https?:|mailto:|tel:)\S*$/.test(s) || // URLs
  /^[A-Z0-9_]+$/.test(s) || // server codes (EMAIL_EXISTS)
  /^[a-z][\w]*(-[\w]+)+( [a-z][\w]*(-[\w]+)*)*$/.test(s) || // class lists (`l-wrap m-page`)
  /sans-serif|monospace/.test(s); // font stacks

/** Why a text looks French, or null. `ui`: JSX text or a phrase, where a single French-only word counts. */
function frenchReason(text, ui) {
  const s = text.trim();
  if (!s || !hasLetters(s) || looksTechnical(s)) return null;
  if (ACCENT.test(s)) return 'French letter or sign';
  const ws = s.match(WORD) ?? [];
  const phrase = /\S\s+\S/.test(s);
  if (phrase) {
    const fw = ws.find((w) => FUNCTION_WORDS.has(w.toLowerCase()));
    if (fw) return `French word «${fw}»`;
  }
  if (phrase || ui || /^[A-Z]/.test(s)) {
    const w = ws.find((x) => FRENCH_ONLY.has(x.toLowerCase()));
    if (w) return `French word «${w}»`;
  }
  return null;
}

/** Nodes whose strings are not text (module paths, types, property names, console calls). */
function skipped(node) {
  const p = node.parent;
  if (!p) return false;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isExternalModuleReference(p)) return true;
  if (ts.isLiteralTypeNode(p)) return true;
  if ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isPropertyDeclaration(p)) && p.name === node)
    return true;
  if (ts.isElementAccessExpression(p) && p.argumentExpression === node) return true;
  if (ts.isCallExpression(p) && p.expression.kind === ts.SyntaxKind.ImportKeyword) return true;
  for (let a = p; a; a = a.parent) {
    if (
      ts.isCallExpression(a) &&
      ts.isPropertyAccessExpression(a.expression) &&
      ts.isIdentifier(a.expression.expression) &&
      a.expression.expression.text === 'console'
    )
      return true;
    if (ts.isStatement(a)) break;
  }
  return false;
}

function scan(file) {
  const text = readFileSync(join(ROOT, file), 'utf8');
  const lines = text.split('\n');
  // `// i18n-ignore-start` … `// i18n-ignore-end` blocks (lists of server values).
  const inBlock = new Set();
  for (let i = 0, on = false; i < lines.length; i += 1) {
    if (/i18n-ignore-start/.test(lines[i])) on = true;
    if (on) inBlock.add(i);
    if (/i18n-ignore-end/.test(lines[i])) on = false;
  }
  const ignored = (line) =>
    inBlock.has(line) || /i18n-ignore/.test(lines[line] ?? '') || /i18n-ignore/.test(lines[line - 1] ?? '');
  const src = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const found = [];
  const report = (node, value, ui) => {
    if (skipped(node)) return;
    const reason = frenchReason(value, ui);
    if (!reason) return;
    const line = src.getLineAndCharacterOfPosition(node.getStart(src)).line;
    if (ignored(line)) return;
    found.push({ file, line: line + 1, text: value.trim().replace(/\s+/g, ' ').slice(0, 80), reason });
  };
  const visit = (n) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) report(n, n.text, false);
    else if (ts.isTemplateExpression(n))
      report(n, [n.head.text, ...n.templateSpans.map((s) => s.literal.text)].join('0'), true);
    else if (ts.isJsxText(n)) report(n, n.text, true);
    n.forEachChild(visit);
  };
  visit(src);
  return found;
}

/* ── Run ── */
const scanned = allFiles.filter((f) => !ALLOW.some((r) => r.test(f)));
const inScope = only.length ? scanned.filter((f) => only.some((o) => f === o || f.startsWith(`${o}/`))) : scanned;
const findings = inScope.flatMap(scan);

const areaOf = (f) => {
  const m = f.match(/^src\/features\/[^/]+/) ?? f.match(/^src\/[^/]+/);
  return m ? m[0] : f;
};
const isPending = (f) => !strictAll && !only.length && PENDING.some((p) => f === p || f.startsWith(`${p}/`));

const byArea = new Map();
for (const f of findings) {
  const a = areaOf(f.file);
  byArea.set(a, (byArea.get(a) ?? 0) + 1);
}
const failing = findings.filter((f) => !isPending(f.file));
for (const f of findings) {
  if (isPending(f.file) && !listPending) continue;
  console.log(`${f.file}:${f.line}  ${f.reason}  «${f.text}»`);
}
console.log('\nFrench-looking strings per area:');
const areas = [...new Set([...inScope.map(areaOf)])].sort();
for (const a of areas) {
  const n = byArea.get(a) ?? 0;
  const tag = PENDING.includes(a) && !strictAll && !only.length ? ' (pending: P12 phase B)' : '';
  if (n || tag) console.log(`  ${a.padEnd(32)} ${String(n).padStart(5)}${tag}`);
}
console.log(`  ${'total'.padEnd(32)} ${String(findings.length).padStart(5)}`);
if (failing.length) {
  console.error(`\ni18n:check failed: ${failing.length} French string(s) outside the catalogues (CONVENTIONS §12).`);
  process.exit(1);
}
console.log('\ni18n:check passed.');
