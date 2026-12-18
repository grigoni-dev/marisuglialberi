import { describe, expect, it } from 'vitest';
import type { Brano, Scaletta } from '../../../components/plettro/canzoni/archivio';
import { accoda, branoDaRiga, rigaDaBrano, sincronizza, type Locale, type Remoto, type RigaBrano, type RigaScaletta } from '../../../components/plettro/canzoni/sincronia';

const brano = (id: string, extra: Partial<Brano> = {}): Brano => ({
  id, titolo: `Canzone ${id}`, artista: 'Noi', chordpro: '{title: x}\n[C]la la\n', preferita: false, trasporto: 0, capo: 0,
  semplifica: 0, bpm: null, battute: 2, battiti: 4, velocita: 20, creata: 1, aggiornata: 1, ...extra,
});

function localeFinto(b: Brano[] = [], s: Scaletta[] = []) {
  const B = new Map(b.map((x) => [x.id, x]));
  const S = new Map(s.map((x) => [x.id, x]));
  const l: Locale = {
    brani: async () => [...B.values()], scalette: async () => [...S.values()],
    scriviBrano: async (x) => { B.set(x.id, x); }, scriviScaletta: async (x) => { S.set(x.id, x); },
    togliBrano: async (id) => { B.delete(id); }, togliScaletta: async (id) => { S.delete(id); },
  };
  return { l, B, S };
}

function remotoFinto(b: RigaBrano[] = [], s: RigaScaletta[] = []) {
  const B = new Map(b.map((x) => [x.id, x]));
  const S = new Map(s.map((x) => [x.id, x]));
  let rete = true;
  let t = 1000;
  const giu = () => { if (!rete) throw new Error('offline'); };
  const r: Remoto = {
    brani: async () => { giu(); return [...B.values()]; },
    scalette: async () => { giu(); return [...S.values()]; },
    salvaBrano: async (x) => { giu(); B.set(x.id, { ...x, aggiornata: new Date(t++).toISOString(), aggiornata_da: 'u1' }); },
    salvaScaletta: async (x) => { giu(); S.set(x.id, { ...x, aggiornata: new Date(t++).toISOString(), aggiornata_da: 'u1' }); },
    eliminaBrano: async (id) => { giu(); B.delete(id); },
    eliminaScaletta: async (id) => { giu(); S.delete(id); },
  };
  return { r, B, S, rete: (v: boolean) => { rete = v; } };
}

describe('canzoniere della band: sincronizzazione', () => {
  it('la riga non porta le cose personali (preferita) né i campi di servizio', () => {
    const r = rigaDaBrano(brano('a', { preferita: true, remota: true, capo: 3, melodia: null }));
    expect(r.dati).toMatchObject({ capo: 3, chordpro: expect.any(String) });
    expect(r.dati).not.toHaveProperty('preferita');
    expect(r.dati).not.toHaveProperty('remota');
    expect(r.dati).not.toHaveProperty('id');
    const b = branoDaRiga({ ...r, aggiornata: '2026-12-18T10:00:00Z', aggiornata_da: 'u2' }, true);
    expect(b).toMatchObject({ id: 'a', capo: 3, preferita: true, remota: true, modificataDa: 'u2' });
  });

  it('le parti per strumento viaggiano con la canzone', () => {
    const parti = { basso: { ritornello: 'A A F F' } };
    const r = rigaDaBrano(brano('a', { parti }));
    expect(r.dati.parti).toEqual(parti);
    expect(branoDaRiga(r).parti).toEqual(parti);
  });

  it('la coda tiene solo l’ultima modifica di ogni elemento', () => {
    let c = accoda([], 'b', 'x');
    c = accoda(c, 's', 'x');
    c = accoda(c, 'b', 'x', true);
    expect(c).toEqual(['s:x', 'b-:x']);
  });

  it('invia la coda e poi copia qui le canzoni della band', async () => {
    const { l, B } = localeFinto([brano('mia')]);
    const { r, B: RB } = remotoFinto([{ id: 'band1', titolo: 'Della band', artista: '', dati: { chordpro: '[G]ciao', capo: 2 } }]);
    const e = await sincronizza(l, r, ['b:mia']);
    expect(e).toMatchObject({ inviate: 1, inSospeso: false, coda: [] });
    expect(RB.has('mia')).toBe(true);
    expect(B.get('mia')?.remota).toBe(true);
    expect(B.get('band1')).toMatchObject({ capo: 2, remota: true });
  });

  it('senza rete la coda resta, e niente viene cancellato', async () => {
    const { l, B } = localeFinto([brano('a', { remota: true }), brano('b')]);
    const { r, rete } = remotoFinto([]);
    rete(false);
    const e = await sincronizza(l, r, ['b:b']);
    expect(e).toMatchObject({ inSospeso: true, coda: ['b:b'] });
    expect(B.has('a')).toBe(true);
  });

  it('quello che un altro ha eliminato sparisce anche qui; le canzoni solo locali restano', async () => {
    const { l, B, S } = localeFinto([brano('vecchia', { remota: true }), brano('personale')], [{ id: 'sc', nome: 'X', brani: [], aggiornata: 1, remota: true }]);
    const { r } = remotoFinto([]);
    await sincronizza(l, r, []);
    expect(B.has('vecchia')).toBe(false);
    expect(B.has('personale')).toBe(true);
    expect(S.has('sc')).toBe(false);
  });

  it('una scaletta inviata si porta dietro le sue canzoni', async () => {
    const { l } = localeFinto([brano('c1'), brano('c2', { remota: true })], [{ id: 'sc', nome: 'Osteria', brani: ['c1', 'c2'], aggiornata: 1 }]);
    const { r, B, S } = remotoFinto([{ id: 'c2', titolo: 'c2', artista: '', dati: {} }]);
    await sincronizza(l, r, ['s:sc']);
    expect(S.get('sc')?.brani).toEqual(['c1', 'c2']);
    expect(B.has('c1')).toBe(true);
  });

  it('eliminare invia la cancellazione', async () => {
    const { l } = localeFinto();
    const { r, B, S } = remotoFinto([{ id: 'x1', titolo: 'x', artista: '', dati: {} }], [{ id: 's1', nome: 's', brani: [], voci: {} }]);
    await sincronizza(l, r, ['b-:x1', 's-:s1']);
    expect(B.size).toBe(0);
    expect(S.size).toBe(0);
  });

  it('le preferite restano personali dopo l’aggiornamento', async () => {
    const { l, B } = localeFinto([brano('a', { remota: true, preferita: true, aggiornata: 5 })]);
    const { r } = remotoFinto([{ id: 'a', titolo: 'A', artista: '', dati: { capo: 4 }, aggiornata: new Date(9).toISOString() }]);
    await sincronizza(l, r, []);
    expect(B.get('a')).toMatchObject({ capo: 4, preferita: true });
  });

  it('i titoli del repertorio ancora vuoti su questo dispositivo lasciano il posto alla copia della band', async () => {
    const { l, B } = localeFinto([
      brano('loc1', { titolo: 'Magnolia', chordpro: '{title: Magnolia}\n', repertorio: true }),
      brano('loc2', { titolo: 'Sex Bomb', chordpro: '{title: Sex Bomb}\n[C]bomb\n', repertorio: true }),
    ]);
    const { r } = remotoFinto([
      { id: 'r1', titolo: 'Magnolia', artista: 'Negrita', dati: {} },
      { id: 'r2', titolo: 'Sex Bomb', artista: 'Tom Jones', dati: {} },
    ]);
    await sincronizza(l, r, []);
    expect(B.has('loc1')).toBe(false);
    // Already filled in here: kept, so nothing written is lost.
    expect(B.has('loc2')).toBe(true);
  });
});
