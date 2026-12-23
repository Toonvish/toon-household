/**
 * Whether a text has a word of at least `letters` letters. Headlines take a smaller size for one: Chrome on Android often
 * does not hyphenate German, and "Waschmaschin-e" is what is left.
 */
export function hasLongWord(text: string, letters: number): boolean {
  return text.split(/[\s-]+/).some((word) => word.length >= letters);
}
