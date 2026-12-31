import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const bankDir = path.join(root, 'src', 'data', 'questions');
const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const MIN_PER_LEVEL = 80;
const MIN_TOTAL = 500;
const COMPARISON_FOCUSES = [
  'Tenses', 'Modal verbs', 'Conditionals', 'Passive voice',
  'Articles', 'Prepositions', 'Subject-verb agreement', 'Reported speech',
];

function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/\(\s*item\s+\d+\s*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function hasMultipleSentences(text) {
  const breaks = String(text ?? '').match(/[.!?]+["'”’)\]]*(?=\s+[A-Z0-9"'“])/g);
  return Boolean(breaks && breaks.length > 0);
}

let all = [];
const perLevel = {};
const warnings = [];
const errors = [];

for (const level of levels) {
  const file = path.join(bankDir, `${level.toLowerCase()}.json`);
  if (!fs.existsSync(file)) {
    errors.push(`Missing question bank: ${file}`);
    continue;
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    errors.push(`Invalid JSON in ${file}: ${e.message}`);
    continue;
  }
  if (!Array.isArray(data)) {
    errors.push(`${file} does not export a JSON array`);
    continue;
  }
  perLevel[level] = data.length;
  all = all.concat(data);
}

const seen = new Set();
const seenContent = new Map();
const perType = {};
const perCategory = {};
const comparisonFocuses = new Set();
const comparisonPerLevel = {};

for (const q of all) {
  if (q.id) {
    if (seen.has(q.id)) errors.push(`Duplicate id: ${q.id}`);
    seen.add(q.id);
  } else {
    errors.push('Question missing id');
  }

  if (typeof q.question !== 'string' || q.question.trim().length < 5) {
    errors.push(`${q.id || '?'}: question is empty or too short`);
  } else if (hasMultipleSentences(q.question.trim())) {
    errors.push(`${q.id}: prompt has multiple sentences; questions must be single-sentence`);
  }

  if ('passage' in q) {
    errors.push(`${q.id}: contains a passage; paragraph-based questions are not allowed`);
  }

  if (typeof q.question === 'string' && Array.isArray(q.options)) {
    const signature = `${normalizeText(q.question)}|${q.options.map(normalizeText).join('|')}`;
    if (seenContent.has(signature)) {
      errors.push(`${q.id}: duplicates the content of ${seenContent.get(signature)}`);
    } else {
      seenContent.set(signature, q.id);
    }
  }

  if (typeof q.active !== 'boolean') {
    errors.push(`${q.id || '?'}: missing boolean active status`);
  } else if (q.active === false) {
    errors.push(`${q.id || '?'}: question is inactive; activate it or remove it from the bank`);
  }

  if (typeof q.difficultyParameter !== 'number' || !Number.isFinite(q.difficultyParameter)) {
    errors.push(`${q.id || '?'}: missing numeric difficultyParameter`);
  } else if (q.difficultyParameter < -4 || q.difficultyParameter > 4) {
    errors.push(`${q.id || '?'}: difficultyParameter outside provisional [-4, 4] logit range`);
  }

  if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some((option) => typeof option !== 'string' || !option.trim())) {
    errors.push(`${q.id || '?'}: must have exactly 4 non-empty options`);
  } else if (new Set(q.options.map((option) => option.trim())).size !== 4) {
    errors.push(`${q.id || '?'}: duplicate options`);
  }

  if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) {
    errors.push(`${q.id || '?'}: invalid correctIndex`);
  }

  if (!['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(q.level)) {
    errors.push(`${q.id || '?'}: invalid level ${q.level}`);
  }

  if (typeof q.explanation !== 'string' || q.explanation.trim().length < 20) {
    errors.push(`${q.id || '?'}: missing useful explanation`);
  }

  perType[q.type] = (perType[q.type] || 0) + 1;
  perCategory[q.category] = (perCategory[q.category] || 0) + 1;
  if (q.type === 'sentence-comparison') {
    comparisonPerLevel[q.level] = (comparisonPerLevel[q.level] || 0) + 1;
    if (q.comparison && q.comparison.focus) comparisonFocuses.add(q.comparison.focus);
  }
}

if (all.length < MIN_TOTAL) errors.push(`Total questions ${all.length} < ${MIN_TOTAL}`);
for (const level of levels) {
  const count = perLevel[level] || 0;
  if (count < MIN_PER_LEVEL) errors.push(`Level ${level}: ${count} < ${MIN_PER_LEVEL}`);
  if ((comparisonPerLevel[level] || 0) < 4) warnings.push(`Level ${level} comparison items: ${comparisonPerLevel[level] || 0}`);
}

for (const focus of COMPARISON_FOCUSES) {
  if (!comparisonFocuses.has(focus)) errors.push(`Missing comparison focus: ${focus}`);
}

console.log(`TOTAL: ${all.length}`);
console.log('PER LEVEL:', JSON.stringify(perLevel, null, 2));
console.log('PER TYPE:', JSON.stringify(perType, null, 2));
console.log('PER CATEGORY:', JSON.stringify(perCategory, null, 2));
console.log('COMPARISON FOCUSES:', [...comparisonFocuses].sort());
console.log('COMPARISON PER LEVEL:', JSON.stringify(comparisonPerLevel, null, 2));

if (warnings.length) {
  console.log('WARNINGS:');
  for (const w of warnings) console.log(' -', w);
}

if (errors.length) {
  console.log('ERRORS:');
  for (const e of errors) console.log(' -', e);
  process.exit(1);
}

console.log('VALIDATION PASSED');
