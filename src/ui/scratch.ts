/** Where the letters of Barrow's translator stand. Engine-free. */

/** The most letters in a row. */
export const ROW = 24;

/** Whole words, row after row. Returns the place of every letter. */
export function rows(text: string, most = ROW): { row: number; column: number }[] {
  const out: { row: number; column: number }[] = [];
  let row = 0;
  let column = 0;
  for (const word of text.split(' ')) {
    if (column > 0 && column + word.length > most) {
      row++;
      column = 0;
    }
    for (let i = 0; i <= word.length; i++) out.push({ row, column: column++ });
  }
  return out.slice(0, text.length);
}
