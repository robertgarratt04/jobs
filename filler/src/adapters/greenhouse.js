// Greenhouse (boards.greenhouse.io, job-boards.greenhouse.io and the embedded form): stable ids.
// Returns { label } (the answer-sheet question to match), { section } for the education block, or null.
const IDS = {
  first_name: 'First name', last_name: 'Last name', preferred_name: 'Preferred name', email: 'Email', phone: 'Phone number',
  candidate_location: 'Location (city) field', 'auto_complete_input': 'Location (city) field',
};
export function greenhouse(f) {
  const id = f.id || '', name = f.name || '';
  if (IDS[id]) return { label: IDS[id] };
  const n = name.match(/^job_application\[(first_name|last_name|email|phone|location)\]$/);
  if (n) return { label: n[1] === 'location' ? 'Location (city) field' : IDS[n[1]] };
  // Education block: school--0, degree--0, discipline--0, start-month--0 … (new boards) and
  // job_application[educations][][school_name_id] … (old boards).
  const e = (id + ' ' + name).match(/\b(school|degree|discipline|start-month|start-year|end-month|end-year)--\d+\b|educations\]\[\]\[(school_name_id|degree_id|discipline_id|start_date|end_date)\]/);
  if (e) return { section: 'Education' };
  if (/^education_/.test(id)) return { section: 'Education' };
  return null;
}
