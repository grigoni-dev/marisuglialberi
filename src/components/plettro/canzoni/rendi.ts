// Song as HTML: chords above the words, chorus marked, chords as buttons that open the diagram.
import type { Canzone, Pezzo } from '../../../lib/plettro/songs/canzone';
import { sezioneDi, TUTTA } from '../../../lib/plettro/songs/parti';
import { scriviSimbolo, type Simbolo } from '../../../lib/plettro/songs/simboli';
import type { Notazione } from '../../../lib/plettro/theory/notes';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ETICHETTE = { ritornello: 'Ritornello', strofa: '', bridge: 'Bridge', tab: '' } as const;

/**
 * Returns the HTML and the list of shown chords; buttons carry data-ch, the index in that list.
 * `trasforma` applies transposition, capo and simplification. `parte` gives the text of the
 * player's own part for a section key: it is shown under that section's label (and at the top
 * for the whole song). Parts are not lyric lines: they never carry the `pl-r` class.
 */
export function rendiCanzone(
  c: Canzone, trasforma: (s: Simbolo) => Simbolo, notazione: Notazione, interattivo = true,
  parte?: { nome: string; testo: (chiave: string) => string | null },
) {
  const blocco = (chiave: string | null) => {
    const t = chiave !== null && parte?.testo(chiave);
    return t ? `<div class="pl-parte"><span class="pl-parte-chi">${esc(parte!.nome)}</span><pre>${esc(t)}</pre></div>` : '';
  };
  const accordi: Simbolo[] = [];
  const indice = new Map<string, number>();
  const bottone = (s: Simbolo) => {
    const t = trasforma(s);
    const nome = scriviSimbolo(t, notazione);
    let i = indice.get(nome);
    if (i === undefined) { i = accordi.length; accordi.push(t); indice.set(nome, i); }
    return interattivo
      ? `<button type="button" class="pl-ch" data-ch="${i}">${esc(nome)}</button>`
      : `<b class="pl-ch">${esc(nome)}</b>`;
  };
  const pezzo = (p: Pezzo, soloAccordi = false) => {
    if (!p.accordo && !p.grezzo) return esc(p.testo);
    const sopra0 = p.accordo ? bottone(p.accordo) : `<b class="pl-ch pl-ch-grezzo">${esc(p.grezzo!)}</b>`;
    // Chord-only lines (intro, riffs): no empty lyric row under the chords.
    if (soloAccordi) return `<span class="pl-ac">${sopra0}</span>${esc(p.testo)}`;
    const sopra = sopra0;
    // The chord sits on the first word, so lines can still wrap between words.
    const [, primo, resto] = /^(\S*)([\s\S]*)$/.exec(p.testo)!;
    return `<span class="pl-ac">${sopra}<span>${primo ? esc(primo) : '&nbsp;'}</span></span>${esc(resto)}`;
  };
  let h = blocco(TUTTA);
  let aperte = 0;
  for (const r of c.righe) {
    switch (r.tipo) {
      case 'vuota': h += '<div class="pl-vuota"></div>'; break;
      case 'commento': h += `<p class="pl-com">${esc(r.testo)}</p>${blocco(sezioneDi(r))}`; break;
      case 'tab': h += `<pre class="pl-tab">${esc(r.testo)}</pre>`; break;
      case 'inizio': {
        const et = r.etichetta || ETICHETTE[r.sezione];
        h += `<div class="pl-sez pl-sez-${r.sezione}">${et ? `<p class="pl-com">${esc(et)}</p>` : ''}${blocco(sezioneDi(r))}`;
        aperte++;
        break;
      }
      case 'fine': if (aperte) { h += '</div>'; aperte--; } break;
      case 'testo': {
        const conAccordi = r.pezzi.some((p) => p.accordo || p.grezzo);
        const solo = conAccordi && r.pezzi.every((p) => !p.testo.trim());
        h += `<p class="pl-r${conAccordi ? ' pl-r-acc' : ''}${solo ? ' pl-r-solo' : ''}">${r.pezzi.map((p) => pezzo(p, solo)).join('')}</p>`;
      }
    }
  }
  h += '</div>'.repeat(aperte);
  return { html: h, accordi };
}
