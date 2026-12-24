// fill-report.json and unanswered.json. Written only to the paths in the pack's `outputs`, during the
// run (as soon as the company link is found, after each page) and at the end.
import { writeFile, access } from 'node:fs/promises';
import path from 'node:path';

export function newReport(pack) {
  return {
    jobId: pack.job.id,              // read by the JOBS app: keep at the top level
    discoveredApplyUrl: null,        // the company application page reached from LinkedIn (never linkedin.com)
    version: 1,
    job: { id: pack.job.id, company: pack.job.company, role: pack.job.role, link: pack.job.link },
    startedAt: new Date().toISOString(),
    endedAt: null,
    endedBy: null,
    pages: [],       // { url, title, at, blockers: [kind], fields: [] }
    unanswered: [],  // { question, page, options?, required?, reason }
    ticked: [],      // every box the tool ticked: { label, page, source, row }
    cookies: [],     // cookie banners: { page, action: rejected|left, button?, reason?, row? }
    corrections: [], // fields the tool filled and the user changed: { question, toolValue, userValue, page, toSheet } (learned by the JOBS app)
  };
}

export async function writeReports(pack, report) {
  const write = async (p, data) => {
    await access(path.dirname(p));   // the company folder must already exist: never create folders
    await writeFile(p, JSON.stringify(data, null, 2) + '\n', 'utf8');
  };
  await write(pack.outputs.report, report);
  await write(pack.outputs.unanswered, report.unanswered);
}

export function summary(report) {
  const fields = report.pages.flatMap(p => p.fields);
  const by = s => fields.filter(f => f.status === s).length;
  return [
    `Pages seen: ${report.pages.length}`,
    `Fields: ${by('filled')} filled, ${by('check')} to check, ${by('missing')} need you` + (by('optional') ? `, ${by('optional')} optional left empty` : ''),
    `Unanswered questions: ${report.unanswered.length}`,
    `Boxes ticked: ${report.ticked.length}${report.ticked.map(t => '\n  ☑ ' + t.label).join('')}`,
    ...(report.discoveredApplyUrl ? [`Company application page: ${report.discoveredApplyUrl}`] : []),
  ].join('\n');
}
