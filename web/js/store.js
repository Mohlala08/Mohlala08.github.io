// Everything a learner saves stays in THIS browser (localStorage). Nothing is sent to a server.
// Keys are versioned so the format can change later (e.g. when optional accounts/sync are added).
const KEYS = { marks: 'uniprep.marks.v1', apps: 'uniprep.applications.v1', checklist: 'uniprep.checklist.v1' };

function read(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export const STATUSES = [
  ['planning', 'Planning to apply'],
  ['applied', 'Applied'],
  ['docs', 'Documents outstanding'],
  ['pending', 'Waiting for outcome'],
  ['provisional', 'Provisional offer'],
  ['accepted', 'Accepted'],
  ['waitlisted', 'Waiting list'],
  ['declined', 'Not successful'],
  ['withdrawn', 'I withdrew']
];

export const getMarks = () => read(KEYS.marks, null);
export const saveMarks = rows => write(KEYS.marks, rows);

export const getApplications = () => read(KEYS.apps, []);
export function saveApplications(list) {
  const ok = write(KEYS.apps, list);
  window.dispatchEvent(new CustomEvent('uniprep:apps', { detail: list.length }));
  return ok;
}
export const isSaved = programmeId => getApplications().some(a => a.programmeId === programmeId);

/** Adds or removes a programme. Returns true if it is now saved. */
export function toggleApplication(item) {
  const list = getApplications();
  const i = list.findIndex(a => a.programmeId === item.programmeId);
  if (i >= 0) { list.splice(i, 1); saveApplications(list); return false; }
  list.unshift({ id: newId(), status: 'planning', reference: '', appliedOn: '', notes: '', savedAt: new Date().toISOString(), ...item });
  saveApplications(list);
  return true;
}
export function addManual({ institution, programme, uniId = null }) {
  const list = getApplications();
  list.unshift({ id: newId(), programmeId: null, uniId, programme, institution, status: 'planning', reference: '', appliedOn: '', notes: '', savedAt: new Date().toISOString() });
  saveApplications(list);
}
export function updateApplication(id, patch) {
  const list = getApplications().map(a => (a.id === id ? { ...a, ...patch } : a));
  saveApplications(list);
}
export function removeApplication(id) { saveApplications(getApplications().filter(a => a.id !== id)); }

export const getChecklist = () => read(KEYS.checklist, {});
export const saveChecklist = c => write(KEYS.checklist, c);

/** Backup file a learner can keep (e.g. send to their own WhatsApp/email) and import on another phone. */
export function exportBackup() {
  return JSON.stringify({ app: 'uniprep', version: 1, exportedAt: new Date().toISOString(),
    marks: getMarks(), applications: getApplications(), checklist: getChecklist() }, null, 2);
}
export function importBackup(text) {
  const data = JSON.parse(text);
  if (data?.app !== 'uniprep' || !Array.isArray(data.applications)) throw new Error('This is not an Elevate Uni Prep backup file.');
  const clean = data.applications.filter(a => a && typeof a === 'object' && typeof (a.programme ?? a.name) === 'string')
    .map(a => ({ ...a, id: typeof a.id === 'string' ? a.id : newId() }));
  saveApplications(clean);
  if (data.checklist && typeof data.checklist === 'object') saveChecklist(data.checklist);
  if (Array.isArray(data.marks)) saveMarks(data.marks);
  return clean.length;
}

function newId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
