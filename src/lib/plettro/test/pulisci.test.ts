import { describe, expect, it } from 'vitest';
import { leggiCanzone } from '../songs/canzone';
import { ripulisci } from '../songs/pulisci';

const DA_SITO = `Notte di mezza estate accordi
Edoardo Bennato
Capotasto al 2° tasto
Tonalità: Sol
Accordatura: standard
Stampa
Aggiungi a preferiti
Am x02210
C x32010

Intro:
G   D   Em   C

e|-----0---2---|
B|---1---3-----|

Strofa:
G                   D
Sotto le lucine del bar
Em                    C
tutti quanti a cantare piano



Rit.
G            D
Notte di mezza estate
Em         C
canta con noi

Rit. x2
1.234 visualizzazioni
www.esempio.it`;

describe('pulizia del testo incollato', () => {
  it('toglie titolo, pulsanti, tablature e diagrammi, legge capo e tonalità', () => {
    const p = ripulisci(DA_SITO, { titolo: 'Notte di mezza estate', artista: 'Edoardo Bennato' });
    expect(p.capo).toBe(2);
    expect(p.tonalita).toBe('Sol');
    expect(p.testo).not.toMatch(/accordi$|Stampa|preferiti|x02210|e\|---|visualizzazioni|www\./m);
    expect(p.testo.split('\n')[0]).toBe('Intro:');
    expect(p.testo).not.toMatch(/\n\n\n/);
    expect(p.tolte).toBeGreaterThanOrEqual(12);
  });

  it('il ritornello diventa una sezione; «Rit. x2» da solo resta un’etichetta', () => {
    const p = ripulisci(DA_SITO, { titolo: 'Notte di mezza estate' });
    expect(p.testo).toContain('{soc}\nG            D\nNotte di mezza estate\nEm         C\ncanta con noi\n{eoc}');
    expect(p.testo).toContain('Rit. x2');
    const c = leggiCanzone(p.testo);
    expect(c.righe.some((r) => r.tipo === 'inizio' && r.sezione === 'ritornello')).toBe(true);
  });

  it('gli accordi sopra le parole restano allineati', () => {
    const c = leggiCanzone(ripulisci(DA_SITO).testo);
    const riga = c.righe.find((r) => r.tipo === 'testo' && r.pezzi.some((x) => x.testo.includes('Sotto')));
    expect(riga && riga.tipo === 'testo' && riga.pezzi.map((x) => x.testo)).toEqual(['Sotto le lucine del ', 'bar']);
  });

  it('toglie il markup di Ultimate Guitar e capisce «Capo: 3» e «No capo»', () => {
    expect(ripulisci('Capo: 3rd fret\n[tab][ch]Am[/ch]      [ch]F[/ch]\nQuando arriva[/tab]').testo).toBe('Am      F\nQuando arriva');
    expect(ripulisci('Capo: 3rd fret\n[ch]Am[/ch]').capo).toBe(3);
    expect(ripulisci('No capo\n[C]la').capo).toBe(0);
    expect(ripulisci('[C]la').capo).toBeNull();
  });

  it('non tocca i versi che somigliano a pulsanti ma sono testo', () => {
    const verso = 'Stampa il tuo nome sul mio cuore e poi vattene via lontano da qui per sempre';
    expect(ripulisci(verso).testo).toBe(verso);
    expect(ripulisci('C\nCapodanno a casa mia').testo).toBe('C\nCapodanno a casa mia');
  });
});
