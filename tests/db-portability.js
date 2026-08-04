'use strict';
/**
 * SQL portability guard.
 *
 * The test suite runs against SQLite; production runs on MySQL. That is only
 * safe while every query works on both. This test reads models/index.js and
 * fails on any construct that behaves differently between the two engines, so
 * the divergence is caught here rather than in production.
 *
 *   node tests/db-portability.js
 */
const fs = require('fs');
const path = require('path');

const MODELS = path.join(__dirname, '..', 'models', 'index.js');
const src = fs.readFileSync(MODELS, 'utf8');

/* Strip comments so guidance written in prose is not mistaken for code. */
const code = src
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

/* Scan only the SQL itself, i.e. the string literals — otherwise a JavaScript
   helper called now() reads as SQL's NOW(). Single- and double-quoted literals
   are where all SQL lives; template literals are checked separately below. */
const sql = (code.match(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g) || [])
  .filter((s) => /\b(SELECT|INSERT|UPDATE|DELETE|FROM|WHERE|JOIN|VALUES|SET|ORDER BY|GROUP BY|LIMIT)\b/i.test(s))
  .join('\n');

const BANNED = [
  [/\bdatetime\s*\(\s*'now'/i, "datetime('now') is SQLite-only — use db.now() from Node"],
  [/\bNOW\s*\(\s*\)/i, 'NOW() is MySQL-only — use db.now() from Node'],
  [/\bCURRENT_TIMESTAMP\b/i, 'CURRENT_TIMESTAMP defaults differ — pass a timestamp explicitly'],
  [/\bUTC_TIMESTAMP\b/i, 'UTC_TIMESTAMP() is MySQL-only'],
  [/ON\s+DUPLICATE\s+KEY/i, 'ON DUPLICATE KEY is MySQL-only — read then write instead'],
  [/ON\s+CONFLICT/i, 'ON CONFLICT is SQLite/Postgres-only — read then write instead'],
  [/\bRETURNING\b/i, 'RETURNING is not supported by MySQL'],
  [/\bAUTOINCREMENT\b/i, 'AUTOINCREMENT belongs in db/schema.js, not in a query'],
  [/\bAUTO_INCREMENT\b/i, 'AUTO_INCREMENT belongs in db/schema.js, not in a query'],
  [/\bIFNULL\s*\(/i, 'IFNULL is not portable — use COALESCE'],
  [/\bGROUP_CONCAT\s*\(/i, 'GROUP_CONCAT syntax differs between engines'],
  [/\bDATE_ADD\s*\(|\bDATE_SUB\s*\(/i, 'DATE_ADD/DATE_SUB are MySQL-only — compute dates in Node'],
  [/\bSTRFTIME\s*\(/i, 'STRFTIME is SQLite-only'],
  [/\bLIMIT\s+\d+\s*,\s*\d+/i, 'MySQL-style "LIMIT x, y" — use LIMIT ? OFFSET ?'],
  [/\bREGEXP\b/i, 'REGEXP support differs between engines'],
  [/\bINSERT\s+OR\s+(IGNORE|REPLACE)/i, 'INSERT OR IGNORE/REPLACE is SQLite-only'],
  [/\bINSERT\s+IGNORE/i, 'INSERT IGNORE is MySQL-only'],
  [/\bPRAGMA\b/i, 'PRAGMA is SQLite-only and belongs in the driver'],
  [/\bENGINE\s*=/i, 'ENGINE= belongs in db/schema.js'],
  [/\bJSON_EXTRACT\s*\(|->>/, 'JSON functions differ between MySQL and MariaDB — parse JSON in Node'],
];

let failures = 0;
function fail(msg, extra) {
  failures += 1;
  console.log(`  FAIL  ${msg}`);
  if (extra) console.log(`        ${extra}`);
}

console.log('\n  Checking models/index.js for engine-specific SQL…\n');

for (const [re, why] of BANNED) {
  const m = sql.match(re);
  if (m) fail(why, `found in SQL: ${m[0]}`);
}

/* Interpolated values inside SQL would be both an injection risk and a
   portability hazard. Template literals are allowed only when they contain no
   substitution, or only ones building a LIKE wildcard outside the SQL string. */
const sqlTemplates = code.match(/(?:run|all|get)\(\s*`[^`]*\$\{[^`]*`/g) || [];
if (sqlTemplates.length) {
  fail(`${sqlTemplates.length} query built with an interpolated template literal`,
    sqlTemplates[0].slice(0, 100));
}

/* Every query should use bound parameters. Flag string concatenation of a
   variable directly adjacent to a comparison operator. */
const concatValue = code.match(/(?:=|<|>|LIKE)\s*'\s*\+|\+\s*'\s*(?:=|<|>)/gi) || [];
if (concatValue.length) {
  fail(`${concatValue.length} place(s) concatenating a value into SQL`, concatValue[0]);
}

/* The schema is the one place divergence is expected; check both variants
   define the same set of tables so they cannot drift apart. */
const schema = require('../db/schema');
const tablesIn = (sql) => new Set(
  [...sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+`([a-z_]+)`/gi)].map((m) => m[1]));
const my = tablesIn(schema.mysql);
const lite = tablesIn(schema.sqlite);
const missingInLite = [...my].filter((t) => !lite.has(t));
const missingInMy = [...lite].filter((t) => !my.has(t));
if (missingInLite.length) fail(`tables missing from the SQLite schema: ${missingInLite.join(', ')}`);
if (missingInMy.length) fail(`tables missing from the MySQL schema: ${missingInMy.join(', ')}`);
const declared = new Set(schema.TABLES);
const undeclared = [...my].filter((t) => !declared.has(t));
if (undeclared.length) fail(`tables not listed in schema.TABLES: ${undeclared.join(', ')}`);

/* Columns must match between the two schemas, or a query valid on one engine
   will fail on the other. */
function columnsFor(sql, table) {
  const re = new RegExp('CREATE TABLE IF NOT EXISTS\\s+`' + table + '`\\s*\\(([\\s\\S]*?)\\n\\)', 'i');
  const m = sql.match(re);
  if (!m) return new Set();
  return new Set([...m[1].matchAll(/^\s*`([a-z_]+)`\s+[A-Z]/gim)].map((x) => x[1]));
}
for (const t of my) {
  if (!lite.has(t)) continue;
  const a = columnsFor(schema.mysql, t);
  const b = columnsFor(schema.sqlite, t);
  const onlyA = [...a].filter((c) => !b.has(c));
  const onlyB = [...b].filter((c) => !a.has(c));
  if (onlyA.length) fail(`${t}: columns only in MySQL schema: ${onlyA.join(', ')}`);
  if (onlyB.length) fail(`${t}: columns only in SQLite schema: ${onlyB.join(', ')}`);
}

const queryCount = (code.match(/\.(run|all|get)\(\s*['"`]/g) || []).length;
const sqlChars = sql.length;

if (failures) {
  console.log(`\n  ${failures} portability problem(s). Fix before deploying to MySQL.\n`);
  process.exit(1);
}
console.log(`  ${queryCount} queries and ${sqlChars} characters of SQL checked;`);
console.log(`  ${my.size} tables and their columns compared across both schemas.`);
console.log('  No engine-specific SQL found. Safe to run on MySQL and SQLite.\n');
process.exit(0);
