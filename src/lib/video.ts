// Videos (home section B4 and the Foto e video page), managed from the panel. Instagram and YouTube only.
// Players come from those sites, which may set their own cookies. So they load with the page only
// after the visitor says yes ("Carica sempre i video", remembered on the device). Before that,
// YouTube shows its real preview served from our domain, Instagram a band photo, and a tap loads one video.

export type Video = { id: string; url: string; titolo: string; in_evidenza: boolean };
export type Fonte = 'instagram' | 'youtube';
export type Embed = { fonte: Fonte; src: string; verticale: boolean; anteprima: string | null };

/** A public Instagram post/reel or YouTube link → its player address and preview, or null. */
export function embed(url: string): Embed | null {
  const ig = url.match(/^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/);
  if (ig) {
    const tipo = ig[1].startsWith('reel') ? 'reel' : ig[1];
    return { fonte: 'instagram', src: `https://www.instagram.com/${tipo}/${ig[2]}/embed/`, verticale: true, anteprima: null };
  }
  const yt = url.match(/^https:\/\/(?:(?:www|m)\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) {
    // youtube-nocookie: YouTube's player that sets no cookies until the video is played.
    return { fonte: 'youtube', src: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0`, verticale: url.includes('/shorts/'), anteprima: `/api/anteprima/${yt[1]}` };
  }
  return null;
}

export const NOME_FONTE = { instagram: 'Instagram', youtube: 'YouTube' } as const;

// ---------- Consent to load the players with the page ----------
const CHIAVE = 'msa-video-esterni';
export const consensoVideo = (): boolean => { try { return localStorage.getItem(CHIAVE) === 'si'; } catch { return false; } };
export function salvaConsensoVideo(si: boolean) {
  try { if (si) localStorage.setItem(CHIAVE, 'si'); else localStorage.removeItem(CHIAVE); } catch { /* private mode */ }
  document.dispatchEvent(new CustomEvent('consenso-video', { detail: si }));
}

/** The player iframe. `avvia` asks YouTube to start playing (only after a tap). */
export function lettore(e: Embed, titolo: string, avvia = false): HTMLIFrameElement {
  const f = Object.assign(document.createElement('iframe'), {
    src: avvia && e.fonte === 'youtube' ? `${e.src}&autoplay=1` : e.src,
    title: `${titolo}, video da ${NOME_FONTE[e.fonte]}`,
    allow: 'autoplay; encrypted-media; picture-in-picture; web-share; fullscreen',
    loading: 'lazy',
  });
  f.setAttribute('allowfullscreen', '');
  return f;
}

/**
 * The consent bar shown above a block of videos: one button to load them always, or to stop.
 * Returns the element; it updates itself when the choice changes anywhere on the page.
 */
export function barraConsenso(): HTMLElement {
  const barra = Object.assign(document.createElement('div'), { className: 'consenso-video' });
  const disegna = () => {
    const si = consensoVideo();
    const testo = Object.assign(document.createElement('p'), {
      textContent: si
        ? 'I video si caricano da Instagram e YouTube, che possono usare i loro cookie.'
        : 'I video sono su Instagram e YouTube, che possono usare i loro cookie: per questo si caricano solo se vuoi.',
    });
    const tasto = Object.assign(document.createElement('button'), {
      type: 'button',
      className: si ? 'consenso-no' : 'consenso-si',
      textContent: si ? 'Non caricarli più' : 'Carica sempre i video',
    });
    tasto.addEventListener('click', () => salvaConsensoVideo(!si));
    const info = Object.assign(document.createElement('a'), { href: '/privacy#video', textContent: 'Privacy' });
    barra.replaceChildren(testo, tasto, info);
  };
  document.addEventListener('consenso-video', disegna);
  disegna();
  return barra;
}
