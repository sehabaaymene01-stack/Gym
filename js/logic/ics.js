// iCalendar export: the reliable way to get reminders on iPhone without a push server.
// The iOS Calendar app fires the VALARM alerts even when the web app is closed.

function pad(n) { return String(n).padStart(2, '0'); }
function stamp(d) {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
}
function local(date, time) {
  return `${date.replace(/-/g, '')}T${(time || '08:00').replace(':', '')}00`;
}
function esc(s) {
  return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}
function fold(line) {
  const out = [];
  let s = line;
  while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); }
  out.push(s);
  return out.join('\r\n');
}

/**
 * events: [{ uid, date, time, durationMin, title, description, alarmMin, rrule }]
 */
export function buildICS(events, tz = 'Africa/Algiers') {
  const now = stamp(new Date());
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Forme//Personal coach//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    // Algeria has no DST: fixed UTC+1
    'BEGIN:VTIMEZONE', `TZID:${tz}`, 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'END:STANDARD', 'END:VTIMEZONE',
  ];
  for (const e of events) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${e.uid}@forme.app`);
    lines.push(`DTSTAMP:${now}`);
    lines.push(`DTSTART;TZID=${tz}:${local(e.date, e.time)}`);
    lines.push(`DURATION:PT${Math.max(5, Math.round(e.durationMin || 15))}M`);
    lines.push(fold(`SUMMARY:${esc(e.title)}`));
    if (e.description) lines.push(fold(`DESCRIPTION:${esc(e.description)}`));
    if (e.rrule) lines.push(`RRULE:${e.rrule}`);
    if (e.alarmMin !== null && e.alarmMin !== undefined) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${esc(e.title)}`), `TRIGGER:-PT${e.alarmMin}M`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
