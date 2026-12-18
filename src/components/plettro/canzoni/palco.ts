// Auto-scroll, screen wake lock and full screen for the stage.

/** Smooth auto-scroll of the window at a given speed (px/s); stops at the bottom. */
export class Scorrimento {
  private raf = 0;
  private prima = 0;
  private resto = 0;
  velocita = 20;
  constructor(private quandoFinisce: () => void) {}

  get attivo() {
    return this.raf !== 0;
  }

  avvia() {
    if (this.raf) return;
    this.prima = performance.now();
    this.resto = 0;
    const passo = (ora: number) => {
      const dt = Math.min(0.1, (ora - this.prima) / 1000);
      this.prima = ora;
      this.resto += this.velocita * dt;
      const px = Math.floor(this.resto);
      if (px >= 1) {
        this.resto -= px;
        window.scrollBy(0, px);
      }
      const fondo = Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 2;
      if (fondo) { this.ferma(); this.quandoFinisce(); return; }
      this.raf = requestAnimationFrame(passo);
    };
    this.raf = requestAnimationFrame(passo);
  }

  ferma() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}

/** Keeps the screen on while needed; re-acquired when the page comes back to the foreground. */
export class SchermoAcceso {
  private lock: WakeLockSentinel | null = null;
  private voluto = false;
  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (this.voluto && document.visibilityState === 'visible') void this.prendi();
    });
  }
  private async prendi() {
    try {
      this.lock = (await navigator.wakeLock?.request('screen')) ?? null;
    } catch {
      this.lock = null; // not supported or refused (low battery): the app works anyway
    }
  }
  async accendi() {
    this.voluto = true;
    if (!this.lock) await this.prendi();
  }
  async rilascia() {
    this.voluto = false;
    await this.lock?.release().catch(() => undefined);
    this.lock = null;
  }
}

export async function schermoIntero(si: boolean) {
  try {
    if (si && !document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    if (!si && document.fullscreenElement) await document.exitFullscreen?.();
  } catch {
    // iPhone Safari has no Fullscreen API: the stage layout already hides everything else.
  }
}

/** One "page" forward or back, as a pedal would do. */
export function pagina(direzione: 1 | -1) {
  const ridotto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollBy({ top: direzione * window.innerHeight * 0.8, behavior: ridotto ? 'auto' : 'smooth' });
}
