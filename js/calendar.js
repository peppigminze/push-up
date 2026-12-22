/** Kalenderdatei mit täglicher Erinnerung, in Ortszeit. */
export function reminderIcs(time, startKey, year) {
  const d = startKey.replaceAll('-', ''), t = time.replace(':', '') + '00';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Liegestuetz-Jahr//DE', 'BEGIN:VEVENT',
    `UID:liegestuetz-jahr-${year}@push-up`, `DTSTAMP:${d}T000000Z`, `DTSTART:${d}T${t}`, 'DURATION:PT10M',
    `RRULE:FREQ=DAILY;UNTIL=${year}1231T235959`, 'SUMMARY:Liegestütze', 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Liegestütze', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
