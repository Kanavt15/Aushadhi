// Measures the answers that are found on the device: node tests/measureAsk.mjs [--split held_out] [--show] [--save]
import { writeFileSync } from 'node:fs'
import { runnerImport } from 'vite'

const has = name => process.argv.includes(`--${name}`), split = has('split') ? process.argv[process.argv.indexOf('--split') + 1] : 'development'
const { measure, summarise } = (await runnerImport('./tests/askDevice.ts')).module
const rows = await measure(split), summary = { split, ...summarise(rows) }
for (const r of rows) {
  const wrong = r.outcome !== r.expected || !r.rightPlants || r.rightActions === false || r.sourceAnswers === false
  if (!has('show') && !wrong) continue
  console.log(`\n${r.outcome === r.expected ? ' ' : 'X'} ${r.id} ${r.expected} > ${r.outcome}${r.rightPlants ? '' : ' PLANT'}${r.rightActions === false ? ' ACTION' : ''} source:${r.sourceAnswers} | ${r.question}`)
  if (has('show')) for (const c of r.claims) console.log(`    ${c.quote ? 'quote' : 'note '} ${c.evidence.padEnd(17)} ${c.text}`)
}
console.log(JSON.stringify(summary, null, 2))
if (has('save')) writeFileSync(`../evals/results/device-${split}.json`, JSON.stringify({ summary, answers: rows.map(({ ms, ...r }) => ({ ...r, claims: r.claims.map(c => ({ text: c.text, evidence: c.evidence, quote: !!c.quote, sources: c.sources.map(s => s.id) })) })) }, null, 1) + '\n')
