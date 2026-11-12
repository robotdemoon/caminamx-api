/** Archivo de calendario (.ics) con un evento por experiencia de la reserva. */
export interface IcsEvent { uid: string; startUtc: Date; durationHours: number; summary: string; location: string; description: string }

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Líneas > 75 octetos se parten (RFC 5545). */
function fold(line: string): string {
  const out: string[] = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > (out.length ? 74 : 75)) { out.push(cur); cur = ch; } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export function buildIcs(events: IcsEvent[], now = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Camina Mexico//Reservas//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of events) {
    const end = new Date(e.startUtc.getTime() + e.durationHours * 3_600_000);
    lines.push('BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${fmt(now)}`, `DTSTART:${fmt(e.startUtc)}`, `DTEND:${fmt(end)}`,
      `SUMMARY:${esc(e.summary)}`, `LOCATION:${esc(e.location)}`, `DESCRIPTION:${esc(e.description)}`,
      'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.summary)}`, 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** "10:00" / "8:00" + fecha local de Guadalajara (UTC-6 todo el año desde 2022) → instante UTC. */
export function localToUtc(date: string, hour: string): Date {
  const [h, m = 0] = hour.split(':').map(Number);
  return new Date(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-06:00`);
}

/** "2 h" / "2.5 h" / "7 h" → horas (por defecto 2). */
export function parseHours(duration: string | undefined): number {
  const n = parseFloat((duration ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 2;
}
