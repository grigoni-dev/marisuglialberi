// Videos shown in the home (section B4), managed from the panel. Instagram and YouTube only.
// Nothing loads from those sites until someone taps "Guarda": then the player replaces the poster.

export type Video = { id: string; url: string; titolo: string; in_evidenza: boolean };
export type Embed = { fonte: 'instagram' | 'youtube'; src: string; verticale: boolean };

/** A public Instagram post/reel or YouTube link → the address of its player, or null. */
export function embed(url: string): Embed | null {
  const ig = url.match(/^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(p|reels?|tv)\/([\w-]+)/);
  if (ig) {
    const tipo = ig[1].startsWith('reel') ? 'reel' : ig[1];
    return { fonte: 'instagram', src: `https://www.instagram.com/${tipo}/${ig[2]}/embed/`, verticale: true };
  }
  const yt = url.match(/^https:\/\/(?:(?:www|m)\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) {
    const corto = url.includes('/shorts/');
    // youtube-nocookie: YouTube's player that sets no cookies until the video is played.
    return { fonte: 'youtube', src: `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&rel=0`, verticale: corto };
  }
  return null;
}

export const NOME_FONTE = { instagram: 'Instagram', youtube: 'YouTube' } as const;
