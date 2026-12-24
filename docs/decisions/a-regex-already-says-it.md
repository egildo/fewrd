# A regex already says it

**Status:** settled in December 2026.

## Context

The Markdown lab began with six more words than the two it kept, [`opaque`](an-opaque-tag-closes-its-inside.md) and [`same`](a-same-atom-repeats-what-stood-before.md). The [closed vocabulary](../principles.md#a-closed-vocabulary) admits a word only when the existing ones cannot say what is needed, so the lab's conf was written again without each.

## Decision

None of these is part of the conf:

- **Flags and `effects`**, zero-width rows that other tags place, to mark where a line starts or ends. A lookbehind in the root tag's pattern says "at a line start", and `[^¶]*` as the last atom stops at the line's end.
- **Counted atoms**, `times`, `min` and `max`. The last conf had none left. Repeating the atom, or a tag that grows from itself, says it.
- **`skip`**, any gap up to the next atom. It is the regex atom `/[\s\S]*/`.
- **`stop`**, a gap that may hold no row of some tags. A negative lookahead in the regex atom says it: `/[^`¶]*/`, or `(?:(?!¶¶)[\s\S])*`.
- **A search from `^` or `$`.** It was there for the first line, which has no flag before it; the lookbehind covers it.

## Consequences

- The conf reads every sample as before, and agrees with commonmark on slightly more random texts.
- `stop` was also an index: with it a gap ended at the nearest stop row, where a regex atom between two atoms tries every row on its far side. Without these words the lab takes about as long on 4 kB of Markdown and nearly three times as long on 17 kB. fewrd works at subject length, so that is no reason to keep one.
- A forced twin brings in no derivation of its own, as before. The lab had changed that for a list of one item; its conf now builds such a list itself.
