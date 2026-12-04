// The discovery log: every charted world, harvest, salvage and warning, newest
// first, capped so the panel never grows past the screen.
export function createLogbook() {
  return { entries: [], time: 0 };
}

export function addLogEntry(log, text, kind = 'info') {
  log.entries.unshift({ text, kind, at: log.time });
  if (log.entries.length > 40) log.entries.length = 40;
}
