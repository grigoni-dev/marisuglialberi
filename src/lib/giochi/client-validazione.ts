// Shared by the browser and the API: the optional Instagram handle of a player.

/** "" → null (not given); a valid handle → it, lowercase, without "@" or link; anything else → false. */
export function instagramValido(grezzo: string): string | null | false {
  const t = grezzo.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '').toLowerCase();
  if (!t) return null;
  return /^[a-z0-9._]{1,30}$/.test(t) ? t : false;
}
