// Plettro: one client script for all sections, routed by hash.
import { ACCORDI, GRUPPI_ACCORDI, nomeAccordo, nomeAccordoPc, tipoAccordo, toni, type IdAccordo } from '../../lib/plettro/theory/chords';
import { accordiDellaTonalita, NOMI_FUNZIONE, PROGRESSIONI, tonalitaDellAccordo, type Funzione, type Modo } from '../../lib/plettro/theory/diatonic';
import { haTerzaMinore, nomeNota, radice } from '../../lib/plettro/theory/notes';
import { passi, scala, SCALE, type IdScala } from '../../lib/plettro/theory/scales';
import { etichettaPosizione, midiPosizione, migliore, posizioni, type Posizione } from '../../lib/plettro/theory/voicings';
import { LEZIONI } from '../../lib/plettro/lezioni';
import { Suonatore } from '../../lib/plettro/audio/synth';
import { diagramma, legenda, manico, scalaSemitoni, schedaTono } from './disegni';
import { S, salva } from './stato';
import { Accordatore } from './accordatore';
import { VistaCanzoni } from './canzoni/vista';
import { Band } from './canzoni/band';
import { MotoreMetronomo, VistaMetronomo } from './metronomo';
import { VistaVoce } from './voce/vista';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const suono = new Suonatore();
suono.la = S.a4;
const nm = (pc: number, minore: boolean) => nomeNota(radice(pc, minore), S.nota);
const COLORE_FUNZIONE: Record<Funzione, string> = { T: 'var(--g-radice)', S: 'var(--g-terza)', D: 'var(--g-settima)' };

function fondamentali(el: HTMLElement, valore: number, minore: boolean, scegli: (pc: number) => void) {
  el.innerHTML = Array.from({ length: 12 }, (_, pc) => `<button type="button" data-pc="${pc}" aria-pressed="${pc === valore}">${nm(pc, minore)}</button>`).join('');
  el.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-pc]');
    if (b) scegli(Number(b.dataset.pc));
  };
}

function segna(el: HTMLElement, attr: string, valore: string) {
  el.querySelectorAll<HTMLElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === valore)));
}

const suonaPosizione = (p: Posizione | undefined) => p && suono.pennata(midiPosizione(p.tasti));

/* ---------- Accordi ---------- */

function posizioneScelta() {
  const V = posizioni(S.root, S.type);
  return S.shape >= 0 && V[S.shape] ? V[S.shape] : migliore(V);
}

function vistaAccordi() {
  const c = tipoAccordo(S.type);
  const T = toni(S.root, c.intervalli);
  const nome = nomeAccordoPc(S.root, S.type, S.nota);
  fondamentali($('#a-root'), S.root, haTerzaMinore(c.intervalli), (pc) => { S.root = pc; S.shape = -1; disegna(); });
  $('#a-types').innerHTML = GRUPPI_ACCORDI.map((g) => `<p class="pl-lbl">${g}</p><div class="pl-chips">${ACCORDI.filter((x) => x.gruppo === g).map((x) => `<button type="button" class="pl-chip" data-t="${x.id}" aria-pressed="${x.id === S.type}">${x.nome}</button>`).join('')}</div>`).join('');
  $('#a-name').textContent = nome;
  $('#a-full').textContent = `${nomeNota(T[0].nota, S.nota)} ${c.nome.toLowerCase()}: ${T.map((t) => nomeNota(t.nota, S.nota)).join(' – ')}`;
  $('#a-mood').textContent = c.carattere;
  $('#a-tones').innerHTML = T.map((t) => schedaTono(t, S.nota)).join('');
  $('#a-ladder').innerHTML = scalaSemitoni(T);
  $('#a-why').textContent = c.perche;

  const V = posizioni(S.root, S.type);
  $('#a-shapes').innerHTML = V.length
    ? V.map((v, i) => `<button type="button" class="pl-forma" data-i="${i}" aria-pressed="${i === S.shape}">${diagramma(v, T, S.nota, `${nome}, ${etichettaPosizione(v)}`)}<small>${etichettaPosizione(v)}</small></button>`).join('')
    : '<p class="pl-muto">Nessuna forma comoda trovata per questo accordo.</p>';
  segna($('#a-lab'), 'l', S.lab);
  $('#a-fb').innerHTML = manico(T, S.lab, S.nota, S.shape >= 0 && V[S.shape] ? V[S.shape].tasti : null);
  $('#a-leg').innerHTML = legenda(T);

  const tonalita = tonalitaDellAccordo(S.root, S.type);
  $('#a-keystxt').textContent = tonalita.length
    ? `${nome} fa parte di queste tonalità. Toccane una per vedere gli altri accordi che ci stanno bene insieme.`
    : `${nome} non nasce in modo naturale da una scala maggiore o minore: si usa come accordo «di colore» o di passaggio. Prova le versioni Maggiore o Settima per vedere le tonalità.`;
  $('#a-keys').innerHTML = tonalita.map((k) => `<button type="button" data-k="${k.tonica}" data-m="${k.modo}" data-s="${k.settime ? 1 : 0}"><b>${k.accordo.romano}</b> in ${nm(k.tonica, k.modo === 'minor')} ${k.modo === 'major' ? 'maggiore' : 'minore'} <span>· ${NOMI_FUNZIONE[k.accordo.funzione].toLowerCase()}</span></button>`).join('');
}

function collegaAccordi() {
  $('#a-types').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-t]');
    if (b) { S.type = b.dataset.t as IdAccordo; S.shape = -1; disegna(); }
  });
  $('#a-shapes').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.pl-forma');
    if (!b) return;
    S.shape = Number(b.dataset.i);
    suonaPosizione(posizioni(S.root, S.type)[S.shape]);
    disegna();
    document.querySelector<HTMLElement>(`#a-shapes [data-i="${S.shape}"]`)?.focus();
  });
  $('#a-play').addEventListener('click', () => suonaPosizione(posizioneScelta()));
  $('#a-arp').addEventListener('click', () => {
    const p = posizioneScelta();
    if (p) suono.arpeggio(midiPosizione(p.tasti));
  });
  $('#a-lab').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (b) { S.lab = b.dataset.l as 'deg' | 'note'; disegna(); }
  });
  $('#a-keys').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    S.kroot = Number(b.dataset.k);
    S.kmode = b.dataset.m as Modo;
    S.sev = b.dataset.s === '1';
    vai('armonia');
  });
}

/* ---------- Scale ---------- */

function vistaScale() {
  const sc = scala(S.scale);
  const T = toni(S.sroot, sc.intervalli);
  fondamentali($('#s-root'), S.sroot, haTerzaMinore(sc.intervalli), (pc) => { S.sroot = pc; disegna(); });
  $('#s-types').innerHTML = SCALE.map((x) => `<button type="button" class="pl-chip" data-s="${x.id}" aria-pressed="${x.id === S.scale}">${x.nome}</button>`).join('');
  $('#s-name').textContent = `${nomeNota(T[0].nota, S.nota)} ${sc.nome.toLowerCase()}`;
  $('#s-pat').innerHTML = `Passi: <b>${passi(sc.intervalli).join(' – ')}</b> <span class="pl-muto">(T = tono, 2 tasti · S = semitono, 1 tasto · T½ = tono e mezzo, 3 tasti)</span>`;
  $('#s-use').textContent = sc.uso;
  $('#s-tones').innerHTML = T.map((t) => schedaTono(t, S.nota)).join('');
  $('#s-ladder').innerHTML = scalaSemitoni(T);
  $('#s-harm').hidden = !(S.scale === 'major' || S.scale === 'minor');
  segna($('#s-lab'), 'l', S.slab);
  $('#s-fb').innerHTML = manico(T, S.slab, S.nota, null);
  $('#s-leg').innerHTML = legenda(T);
}

function collegaScale() {
  $('#s-types').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-s]');
    if (b) { S.scale = b.dataset.s as IdScala; disegna(); }
  });
  $('#s-play').addEventListener('click', () => {
    const base = 52 + ((S.sroot + 8) % 12);
    const ms = [...scala(S.scale).intervalli.map(([, s]) => base + s), base + 12];
    [...ms, ...ms.slice(0, -1).reverse()].forEach((m, i) => suono.pizzica(m, i * 0.28, 0.3));
  });
  $('#s-harm').addEventListener('click', () => {
    S.kroot = S.sroot;
    S.kmode = S.scale as Modo;
    vai('armonia');
  });
  $('#s-lab').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (b) { S.slab = b.dataset.l as 'deg' | 'note'; disegna(); }
  });
}

/* ---------- Armonia ---------- */

let giro: ReturnType<typeof setTimeout> | undefined;
function fermaGiro() {
  clearTimeout(giro);
  document.querySelectorAll('.pl-seq i.on').forEach((x) => x.classList.remove('on'));
}

function vistaArmonia() {
  const minore = S.kmode === 'minor';
  const D = accordiDellaTonalita(S.kroot, S.kmode, S.sev);
  const nomeD = (i: number) => nomeAccordo(D[i].radice.nota, D[i].id, S.nota);
  fondamentali($('#k-root'), S.kroot, minore, (pc) => { S.kroot = pc; disegna(); });
  segna($('#k-mode'), 'm', S.kmode);
  segna($('#k-sev'), 's', S.sev ? '1' : '0');
  $('#k-name').textContent = `${nm(S.kroot, minore)} ${minore ? 'minore' : 'maggiore'}`;
  $('#k-chords').innerHTML = D.map((c, i) => `<button type="button" class="pl-dc" data-i="${i}" style="--c:${COLORE_FUNZIONE[c.funzione]}"><span class="pl-rn">${c.romano}</span><b>${nomeD(i)}</b><span>${NOMI_FUNZIONE[c.funzione]} · ${c.note.map((n) => nomeNota(n.nota, S.nota)).join(' ')}</span></button>`).join('');
  $('#k-note').textContent = (minore ? 'In minore il v è spesso suonato maggiore (V o V7, dalla scala minore armonica) per avere una dominante più forte. ' : '') + 'Tocca un accordo per ascoltarlo, toccalo di nuovo per aprirlo nell\'esploratore.';
  $('#k-prog').innerHTML = PROGRESSIONI[S.kmode].map((p, i) => `<div class="pl-pg"><button type="button" class="pl-play" data-p="${i}" aria-label="Ascolta ${p.nome}"></button><div><div class="pl-seq">${p.gradi.map((d, j) => `<i data-j="${j}">${nomeD(d)}</i>`).join(' – ')}</div><p><b>${p.nome}</b> · ${p.gradi.map((d) => D[d].romano).join(' – ')} · ${p.nota}</p></div></div>`).join('');
}

function collegaArmonia() {
  $('#k-chords').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.pl-dc');
    if (!b) return;
    const c = accordiDellaTonalita(S.kroot, S.kmode, S.sev)[Number(b.dataset.i)];
    if (b.classList.contains('on')) {
      S.root = c.radice.pc;
      S.type = c.id;
      S.shape = -1;
      vai('accordi');
      return;
    }
    suonaPosizione(migliore(posizioni(c.radice.pc, c.id)));
    document.querySelectorAll('.pl-dc').forEach((x) => x.classList.toggle('on', x === b));
  });
  $('#k-prog').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.pl-play');
    if (!b) return;
    fermaGiro();
    const D = accordiDellaTonalita(S.kroot, S.kmode, S.sev);
    const p = PROGRESSIONI[S.kmode][Number(b.dataset.p)];
    const riga = b.parentElement!;
    let j = 0;
    const passo = () => {
      riga.querySelectorAll<HTMLElement>('.pl-seq i').forEach((x) => x.classList.toggle('on', Number(x.dataset.j) === j % p.gradi.length));
      if (j >= p.gradi.length * 2) return fermaGiro();
      const c = D[p.gradi[j % p.gradi.length]];
      const pos = migliore(posizioni(c.radice.pc, c.id));
      if (pos) {
        const m = midiPosizione(pos.tasti);
        suono.pennata(m);
        suono.pennata(m, 0.65, 0.02);
      }
      j++;
      giro = setTimeout(passo, 1300);
    };
    passo();
  });
  $('#k-mode').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (b) { S.kmode = b.dataset.m as Modo; fermaGiro(); disegna(); }
  });
  $('#k-sev').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (b) { S.sev = b.dataset.s === '1'; fermaGiro(); disegna(); }
  });
}

/* ---------- Lezioni ---------- */

function vistaLezioni() {
  const fatte = new Set(S.done);
  const prima = LEZIONI.findIndex((_, j) => !fatte.has(j));
  const barra = $('#l-bar');
  barra.style.width = `${(fatte.size / LEZIONI.length) * 100}%`;
  barra.parentElement!.setAttribute('aria-valuenow', String(fatte.size));
  barra.parentElement!.setAttribute('aria-valuemax', String(LEZIONI.length));
  $('#l-count').textContent = `${fatte.size} su ${LEZIONI.length} fatte`;
  $('#l-list').innerHTML = LEZIONI.map((l, i) => `<details${i === prima ? ' open' : ''}><summary><span class="pl-n${fatte.has(i) ? ' ok' : ''}">${fatte.has(i) ? '<span class="pl-spunta" aria-label="fatta"></span>' : i + 1}</span>${l.titolo}</summary><div class="pl-corpo">${l.paragrafi.map((p) => `<p>${p}</p>`).join('')}<div class="pl-bottoni">${l.esempi.map((a, j) => `<button type="button" class="pl-link" data-l="${i}" data-a="${j}">${a.testo}<span class="pl-freccia" aria-hidden="true"></span></button>`).join('')}<button type="button" class="pl-chip" data-d="${i}">${fatte.has(i) ? 'Segna come da rivedere' : 'Fatto'}</button></div></div></details>`).join('');
}

function collegaLezioni() {
  $('#l-list').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.d != null) {
      const i = Number(b.dataset.d);
      const s = new Set(S.done);
      if (s.has(i)) s.delete(i);
      else s.add(i);
      S.done = [...s];
      disegna();
      return;
    }
    const a = LEZIONI[Number(b.dataset.l)].esempi[Number(b.dataset.a)];
    if (a.sezione === 'voce') {
      // Harmony lessons open the matching exercise in the Voice section.
      voce.prepara(a.esercizio, a.frase, a.tipo);
      location.hash = 'voce/armonia';
      scrollTo({ top: 0 });
      return;
    }
    if (a.sezione === 'accordi') Object.assign(S, { root: a.root, type: a.type, shape: -1 });
    else if (a.sezione === 'scale') Object.assign(S, { sroot: a.sroot, scale: a.scale });
    else Object.assign(S, { kroot: a.kroot, kmode: a.kmode, sev: a.sev });
    vai(a.sezione);
  });
}

/* ---------- Routing ---------- */

const VISTE = ['canzoni', 'accordi', 'scale', 'armonia', 'lezioni', 'voce', 'metronomo', 'accordatore'] as const;
type Vista = (typeof VISTE)[number];
/** Theory sections share one tab ("Teoria") and a second row of links. */
const TEORIA: readonly Vista[] = ['accordi', 'scale', 'armonia', 'lezioni'];
const gruppo = (v: Vista) => (TEORIA.includes(v) ? 'teoria' : v);
const accordatore = new Accordatore(suono, () => salva());
const motore = new MotoreMetronomo(suono);
const metronomo = new VistaMetronomo(motore);
const canzoni = new VistaCanzoni(suono, motore);
// The band's shared songbook: after a sync, the library redraws.
const band = new Band(() => void canzoni.ridisegna());
canzoni.band = band;
const voce = new VistaVoce(suono);
/** Section from the hash ("#canzoni/abc?s=1" → canzoni); songs are the default. */
const attuale = (): Vista => {
  const h = location.hash.slice(1).split(/[/?]/)[0] as Vista;
  return VISTE.includes(h) ? h : 'canzoni';
};

function vai(v: Vista) {
  if (location.hash !== `#${v}`) location.hash = v;
  else disegna();
  scrollTo({ top: 0 });
}

function disegna() {
  const v = attuale();
  for (const x of VISTE) $(`#v-${x}`).hidden = x !== v;
  document.querySelectorAll<HTMLAnchorElement>('.pl-schede a').forEach((a) => {
    if (a.dataset.gruppo === gruppo(v)) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  $('#teoria-nav').hidden = gruppo(v) !== 'teoria';
  document.querySelectorAll<HTMLAnchorElement>('#teoria-nav a').forEach((a) => {
    if (a.getAttribute('href') === `#${v}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  segna($('#nota'), 'n', S.nota);
  if (v !== 'armonia') fermaGiro();
  if (v !== 'accordatore') accordatore.ferma();
  if (v !== 'canzoni') canzoni.lascia();
  if (v !== 'voce') voce.lascia();
  const resto = (x: string) => location.hash.slice(1).replace(new RegExp(`^${x}/?`), '');
  ({
    canzoni: () => void canzoni.disegna(resto('canzoni')),
    accordi: vistaAccordi,
    scale: vistaScale,
    armonia: vistaArmonia,
    lezioni: vistaLezioni,
    voce: () => void voce.disegna(resto('voce')),
    metronomo: () => metronomo.disegna(),
    accordatore: () => accordatore.disegna(),
  })[v]();
  salva();
}

$('#nota').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button');
  if (b) { S.nota = b.dataset.n as 'it' | 'en'; disegna(); }
});
addEventListener('hashchange', () => { disegna(); scrollTo({ top: 0 }); });
collegaAccordi();
collegaScale();
collegaArmonia();
collegaLezioni();
accordatore.collega();
canzoni.collega();
band.collega();
void band.avvia();
metronomo.collega(suono);
voce.collega();
disegna();
document.documentElement.classList.add('pl-pronto');

// Offline support (stage mode): only in production, scoped to /plettro/.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('/plettro/sw.js', { scope: '/plettro/' });
      const pronto = await navigator.serviceWorker.ready;
      const risorse = performance.getEntriesByType('resource').map((r) => r.name);
      pronto.active?.postMessage({ tipo: 'precarica', risorse });
    } catch {
      // No offline support: the app still works online.
    }
  });
}
