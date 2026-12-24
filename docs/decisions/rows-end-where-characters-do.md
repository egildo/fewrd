# Rows end where characters do

**Status:** settled in December 2026.

## Context

`find` matches on the normalised copy, where `…` takes three positions, `½` three and an emoji two, for one character of the original. A row could end between them. Mapping it back gave it another span, or one zero characters wide: `/1/u` on `½` was a row at `(0,0)`, and a date followed by `…` had a second place in the copy to end at, so `dom` asked its resolver about another text and threw on a chart `find` had just made. A character typed as a letter and a mark, `e` followed by U+0301, was never composed, since each code point was normalised alone, so `/perché/iu` did not find it.

## Decision

`normalise` works on a character with the marks on it, and a row's edge is an edge of the original text: neither a root match nor a composed row may start or end inside a character. A mark after a space stays on its own, and a variation selector, which only asks for a look, is not part of the character before it.

## Consequences

- Decomposed accents are found, and so are Hangul typed as single letters and half-width kana with their voicing marks.
- A digit inside `½` is not a row; `/1⁄2/u` finds the whole of it.
- Every row's edge has one place in the copy and one in the original, so `dom` maps a chart back without guessing.
- The chart of a text with such a character changes, though `conf.version` does not: a chart cached by an earlier fewrd must be dropped.
- A pattern is not normalised. Composing it would change what it means: in `e` + U+0301 + `?` the `?` is on the mark alone. An accented letter in a pattern has to be typed as one character.
