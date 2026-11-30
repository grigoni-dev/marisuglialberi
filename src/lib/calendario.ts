// "Aggiungi al calendario": one gig as a calendar event. Pure functions, used both by the
// .ics endpoint (server) and by the pages (browser).
// iPhone and computers open the .ics file straight into their calendar; Android's Google
// Calendar can't open .ics files, so there the link goes to Google Calendar's "new event" page.

export type GigCalendario = { id: string; data: string; ora: string | null; citta: string; locale: string | null; privato: boolean };

const DURATA_ORE = 3;
const dove = (c: GigCalendario) => (c.privato ? `Festa privata, ${c.citta}` : c.locale ? `${c.locale}, ${c.citta}` : c.citta);
const titolo = (c: GigCalendario) => (c.privato ? 'Mari sugli alberi (festa privata)' : 'Mari sugli alberi dal vivo');

/** Italian wall-clock time → UTC instant (handles summer time). */
function daRoma(data: string, ora: string): Date {
  const [y, mo, d] = data.split('-').map(Number);
  const [h, mi] = ora.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  // How far Rome is from UTC at that moment, read from the time zone database.
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(new Date(guess)).map((x) => [x.type, x.value]),
  );
  const romaComeUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return new Date(guess - (romaComeUtc - guess));
}

const utc = (d: Date) => d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
const giorno = (iso: string) => iso.replace(/-/g, '');
const giornoDopo = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

/** Start and end in calendar format: UTC times, or whole days when the time isn't known yet. */
function quando(c: GigCalendario): { inizio: string; fine: string; tuttoIlGiorno: boolean } {
  if (!c.ora) return { inizio: giorno(c.data), fine: giorno(giornoDopo(c.data)), tuttoIlGiorno: true };
  const inizio = daRoma(c.data, c.ora);
  return { inizio: utc(inizio), fine: utc(new Date(inizio.getTime() + DURATA_ORE * 3600_000)), tuttoIlGiorno: false };
}

/** Google Calendar's prefilled "new event" page (opens the app on Android). */
export function urlGoogle(c: GigCalendario, sito: string): string {
  const q = quando(c);
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: titolo(c),
    dates: `${q.inizio}/${q.fine}`,
    location: dove(c),
    details: `Tutte le date: ${new URL('/date', sito).href}`,
    ctz: 'Europe/Rome',
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

/** The .ics file for one gig, with a reminder the day before. */
export function corpoIcs(c: GigCalendario, sito: string, adesso = new Date()): string {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const q = quando(c);
  const data = (k: string, v: string) => (q.tuttoIlGiorno ? `${k};VALUE=DATE:${v}` : `${k}:${v}`);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mari sugli alberi//Date//IT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${c.id}@marisuglialberi.it`,
    `DTSTAMP:${utc(adesso)}`,
    data('DTSTART', q.inizio),
    data('DTEND', q.fine),
    `SUMMARY:${esc(titolo(c))}`,
    `LOCATION:${esc(dove(c))}`,
    `DESCRIPTION:${esc(`Tutte le date: ${new URL('/date', sito).href}`)}`,
    `URL:${new URL('/date', sito).href}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(`Domani: ${titolo(c)}`)}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

/** On Android, point "Aggiungi al calendario" links to Google Calendar instead of the .ics file. */
export function sistemaLinkCalendario(radice: ParentNode = document) {
  if (!/Android/i.test(navigator.userAgent)) return;
  for (const a of radice.querySelectorAll<HTMLAnchorElement>('a[data-google]')) {
    a.href = a.dataset.google!;
    a.target = '_blank';
    a.rel = 'noopener';
  }
}
