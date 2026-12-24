// Reads and checks application.json (version 1), written by exportPack() in ../index.html.
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';

const exists = p => access(p).then(() => true, () => false);

export async function readPack(file) {
  if (!file || !String(file).trim()) throw new Error('No application.json path given.');
  file = path.resolve(String(file).trim());
  let raw;
  try { raw = await readFile(file, 'utf8'); }
  catch { throw new Error(`Can't read ${file}`); }
  let pack;
  try { pack = JSON.parse(raw); }
  catch { throw new Error(`${file} isn't valid JSON.`); }

  if (pack?.version !== 1) throw new Error(`Unsupported application.json version: ${pack?.version}. This tool reads version 1.`);
  const job = pack.job || {};
  const http = u => typeof u === 'string' && /^https?:\/\//i.test(u.trim());
  if (!http(job.link) && !http(job.applyUrl)) throw new Error('The pack has no application link (job.link or job.applyUrl).');

  const warnings = [];
  const files = { cv: null, coverLetter: null, transcript: null, ...(pack.files || {}) };
  for (const k of ['cv', 'coverLetter', 'transcript']) {
    if (files[k] && !(await exists(files[k]))) { warnings.push(`${k} file not found: ${files[k]}`); files[k] = null; }
  }

  const outputs = pack.outputs || {};
  for (const k of ['unanswered', 'report']) {
    const p = outputs[k];
    if (!p || !path.isAbsolute(p) || !p.endsWith('.json')) throw new Error(`outputs.${k} must be an absolute .json path.`);
  }

  return {
    file,
    version: 1,
    job: { id: job.id || '', company: job.company || '', role: job.role || '', location: job.location || '',
           link: http(job.link) ? job.link.trim() : '', applyUrl: http(job.applyUrl) ? job.applyUrl.trim() : '', region: job.region === 'US' ? 'US' : 'EU' },
    startUrl: http(job.applyUrl) ? job.applyUrl.trim() : job.link.trim(),   // the company page skips LinkedIn
    files,
    jobAnswers: Array.isArray(pack.jobAnswers) ? pack.jobAnswers : [],
    bank: Array.isArray(pack.bank) ? pack.bank : [],
    answerSheetMarkdown: pack.answerSheetMarkdown || '',
    outputs: { unanswered: outputs.unanswered, report: outputs.report },
    warnings,
  };
}

// The tailored CV must exist before anything opens: never the master CV, never no CV.
export const noCvMessage = company => `No tailored CV for ${company || 'this job'} yet. Make the CV (and letter) in JOBS first.`;
export const missingCv = pack => (pack.files?.cv ? null : noCvMessage(pack.job?.company));

// A summary that is safe to print: no answers.
export function describePack(p) {
  const f = p.files, have = k => f[k] ? path.basename(f[k]) : '—';
  return [
    `${p.job.company} · ${p.job.role}${p.job.location ? ' · ' + p.job.location : ''} (${p.job.region})`,
    `Start: ${p.startUrl}${p.job.applyUrl ? ' (application page)' : ''}`,
    `Files: CV ${have('cv')} · cover letter ${have('coverLetter')} · transcript ${have('transcript')}`,
    `Answers: ${p.jobAnswers.length} for this job, ${p.bank.length} in the bank`,
    ...p.warnings.map(w => `! ${w}`),
  ].join('\n');
}
