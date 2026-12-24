// ATS adapters: deterministic hints from stable attributes, tried before the answer-sheet matching.
// A hint is { label?: answer-sheet question, section?: block the field is in, fullName?, selfid? }.
import { greenhouse } from './greenhouse.js';
import { lever } from './lever.js';
import { workday } from './workday.js';

const ADAPTERS = [workday, greenhouse, lever];
export function adapterHint(f) {
  for (const a of ADAPTERS) { const h = a(f); if (h) return h; }
  return null;
}
