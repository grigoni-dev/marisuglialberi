import { describe, expect, it } from 'vitest';
import type { Brano } from '../../../components/plettro/canzoni/archivio';
import { applica, cambiataPerLaBand, pulisci, separa, sincronizzaPersonali, type RigaImpostazioni } from '../../../components/plettro/canzoni/personali';

const brano = (extra: Partial<Brano> = {}): Brano => ({
  id: 'a', titolo: 'Canzone', artista: 'Noi', chordpro: '[C]la', preferita: false, trasporto: 2, capo: 3,
  semplifica: 0, bpm: 90, battute: 2, battiti: 4, velocita: 20, creata: 1, aggiornata: 1, ...extra,
});

describe('impostazioni personali', () => {
  it('pulisce i valori: solo numeri interi nei limiti', () => {
    expect(pulisci({ capo: 5, semplifica: 2, velocita: 30, dim: 22 })).toEqual({ capo: 5, semplifica: 2, velocita: 30, dim: 22 });
    expect(pulisci({ capo: 12, semplifica: 1.5, velocita: 'x', dim: 8, altro: 1 })).toEqual({});
    expect(pulisci(null)).toEqual({});
  });

  it('il membro vede la canzone con i suoi valori, la tonalità resta della band', () => {
    const v = applica(brano(), { capo: 0, semplifica: 2, dim: 30 });
    expect(v).toMatchObject({ capo: 0, semplifica: 2, velocita: 20, trasporto: 2 });
    expect(v).not.toHaveProperty('dim');
    expect(applica(brano(), undefined)).toMatchObject({ capo: 3 });
  });

  it('cambiare il capo nel lettore lo rende personale e la canzone resta com’era', () => {
    const orig = brano();
    const vista = applica(orig, undefined);
    vista.capo = 5;
    const s = separa(vista, orig, undefined);
    expect(s.personali).toEqual({ capo: 5 });
    expect(s.brano.capo).toBe(3);
    expect(s.cambiate).toBe(true);
    expect(cambiataPerLaBand(s.brano, orig)).toBe(false);
  });

  it('un valore già personale resta personale anche se torna uguale a quello della canzone', () => {
    const orig = brano();
    const vista = applica(orig, { capo: 5, dim: 24 });
    vista.capo = 3;
    const s = separa(vista, orig, { capo: 5, dim: 24 });
    expect(s.personali).toEqual({ capo: 3, dim: 24 });
    expect(s.cambiate).toBe(true);
  });

  it('una modifica della band (BPM) va alla canzone, non alle impostazioni', () => {
    const orig = brano();
    const vista = applica(orig, { capo: 0 });
    vista.bpm = 120;
    const s = separa(vista, orig, { capo: 0 });
    expect(s.cambiate).toBe(false);
    expect(s.brano).toMatchObject({ bpm: 120, capo: 3 });
    expect(cambiataPerLaBand(s.brano, orig)).toBe(true);
  });

  it('invia la coda delle canzoni già nella band, tiene le altre, poi legge l’account', async () => {
    const salvate: RigaImpostazioni[] = [];
    const remoto = {
      tutte: async () => [{ brano_id: 'a', dati: { capo: 5 } }, { brano_id: 'b', dati: { capo: 1 } }, ...salvate],
      salva: async (r: RigaImpostazioni[]) => { salvate.push(...r); },
    };
    const mie = { a: { capo: 5 }, c: { capo: 2 }, x: { capo: 4 } };
    const e = await sincronizzaPersonali(mie, ['a', 'c', 'x'], new Set(['a', 'b']), new Set(['a', 'b', 'c']), remoto);
    expect(salvate).toEqual([{ brano_id: 'a', dati: { capo: 5 } }]);
    // c is only on this device: it waits; x no longer exists: dropped.
    expect(e).toMatchObject({ coda: ['c'], inSospeso: false });
    expect(e.ricevute).toEqual({ a: { capo: 5 }, b: { capo: 1 } });
  });

  it('senza rete la coda resta intera', async () => {
    const remoto = { tutte: async () => [], salva: async () => { throw new Error('offline'); } };
    const e = await sincronizzaPersonali({ a: { capo: 1 } }, ['a'], new Set(['a']), new Set(['a']), remoto);
    expect(e).toEqual({ coda: ['a'], ricevute: {}, inSospeso: true });
  });
});
