// The games listen to the keyboard on the whole window. While someone is typing in a field
// (the nickname, the Instagram handle) the keys must reach the field, not the game:
// otherwise "a" moves left and never gets typed.
export function staScrivendo(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  return !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
}
