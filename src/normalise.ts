// Matching runs on a normalised copy; nothing outside the engine sees it.
// NFKC, dash variants → `-`, curly quotes → straight, every whitespace run →
// one space. `at[j]` maps a copy boundary back to an original one. A character is
// normalised with the marks on it, so `e` + U+0301 is `é`, however it was typed.

export interface Normal {
  text: string;
  /** Original boundary of each copy boundary, per UTF-16 unit: `text.length + 1` entries. */
  at: number[];
}

const DASHES = /[‐-―−]/g;
const QUOTES = /[‘-‟]/g;
/**
 * A character: one whitespace, or a code point and what combines with it: marks (but
 * not variation selectors, which only ask for a look), Hangul vowels and finals, half-width voicing.
 */
const CHARACTER = /\s|[^](?:(?!\p{Variation_Selector})[\p{M}\u1160-\u11FF\uFF9E\uFF9F])*/uy;
const straight = (q: string) => ('“”„‟'.includes(q) ? '"' : "'");

export function normalise(original: string): Normal {
  let text = '';
  const at: number[] = [];
  let inSpace = false;
  for (let i = 0; i < original.length; ) {
    const c = original.charCodeAt(i);
    // ASCII with no mark on it, most of any text: NFKC and the dash and quote rules leave it alone.
    if (c < 0x80 && !(original.charCodeAt(i + 1) >= 0x300)) {
      if (c === 32 || (c >= 9 && c <= 13)) {
        if (!inSpace) {
          at.push(i);
          text += ' ';
        }
        inSpace = true;
      } else {
        at.push(i);
        text += original[i];
        inSpace = false;
      }
      i++;
      continue;
    }
    CHARACTER.lastIndex = i;
    const char = CHARACTER.exec(original)![0];
    if (/^\s$/.test(char)) {
      if (!inSpace) {
        at.push(i);
        text += ' ';
      }
      inSpace = true;
    } else {
      const piece = char.normalize('NFKC').replace(DASHES, '-').replace(QUOTES, straight);
      // One entry per UTF-16 unit of the copy: the boundaries inside one character
      // all map to its start, and no row may have an edge there (`isBoundary`).
      for (let j = 0; j < piece.length; j++) at.push(i);
      text += piece;
      inSpace = false;
    }
    i += char.length;
  }
  at.push(original.length);
  return { text, at };
}

/** Whether a copy boundary is one of the original's too, and not inside an expanded character or a surrogate pair. */
export const isBoundary = (at: readonly number[], j: number): boolean => at[j] !== at[j - 1];
