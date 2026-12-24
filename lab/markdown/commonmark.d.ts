// The part of commonmark the lab calls; the package ships no types.
declare module 'commonmark' {
  export type Walker = { next(): { entering: boolean; node: { type: string } } | null };
  export class Parser {
    parse(src: string): { walker(): Walker };
  }
}
