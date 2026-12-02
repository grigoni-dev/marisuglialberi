// Pause for every game: the pause button, P or Esc, and an automatic pause when the player
// leaves the page (another app, a call, another tab). The game picture is veiled while paused,
// so nobody can stop and study the next move.
import { staScrivendo } from './tasti';
import { riprendiAudio, sospendiAudio } from './audio';

type Partita = { pausa(): void; riprendi(): void };

let partita: Partita | null = null;
let ferma = false;

function aggiorna() {
  document.querySelectorAll<HTMLElement>('[data-pausa-schermo]').forEach((el) => (el.hidden = !ferma));
  document.querySelectorAll<HTMLButtonElement>('[data-pausa]').forEach((b) => {
    b.disabled = !partita;
    b.setAttribute('aria-pressed', String(ferma));
  });
  if (ferma) document.querySelector<HTMLElement>('[data-riprendi]')?.focus({ preventScroll: true });
}

/** A game has started: the pause controls now act on it. */
export function inGioco(p: Partita) {
  partita = p;
  ferma = false;
  aggiorna();
}

/** The game is over or was closed. */
export function fuoriGioco() {
  partita = null;
  ferma = false;
  aggiorna();
}

export function pausa() {
  if (!partita || ferma) return;
  ferma = true;
  partita.pausa();
  sospendiAudio();
  aggiorna();
}

export function riprendi() {
  if (!partita || !ferma) return;
  ferma = false;
  riprendiAudio();
  partita.riprendi();
  aggiorna();
}

const cambia = () => (ferma ? riprendi() : pausa());

window.addEventListener('keydown', (e) => {
  if (!partita || e.repeat || staScrivendo(e)) return;
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); cambia(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(); });
window.addEventListener('blur', pausa);
document.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest('[data-pausa], [data-riprendi]');
  if (!t) return;
  if (t.matches('[data-riprendi]')) riprendi();
  else cambia();
});
