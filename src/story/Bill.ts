/** Barrow's bill: every knock, written down. */
export interface BillLine {
  label: string;
  price: number;
}

/** What a knock breaks, in this order, over and over. */
const KNOCKS: readonly BillLine[] = [
  { label: 'WING PAINT', price: 40 },
  { label: 'BENT ANTENNA', price: 65 },
  { label: 'MY FEELINGS', price: 10 },
  { label: 'ONE HINGE', price: 30 },
  { label: 'THE GOOD BOLT', price: 15 },
  { label: 'HULL PLATE', price: 80 },
];
const SHOT_DOWN: BillLine = { label: 'NEARLY EVERYTHING', price: 900 };

export class Bill {
  readonly lines: BillLine[] = [];
  knocks = 0;

  knock(): BillLine {
    return this.add(KNOCKS[this.knocks++ % KNOCKS.length]!);
  }

  shotDown(): BillLine {
    return this.add(SHOT_DOWN);
  }

  get total(): number {
    return this.lines.reduce((sum, l) => sum + l.price, 0);
  }

  /** The same things together, in the order they first happened. */
  get summary(): (BillLine & { count: number })[] {
    const out = new Map<string, BillLine & { count: number }>();
    for (const l of this.lines) {
      const seen = out.get(l.label);
      if (seen) {
        seen.count++;
        seen.price += l.price;
      } else out.set(l.label, { ...l, count: 1 });
    }
    return [...out.values()];
  }

  private add(line: BillLine): BillLine {
    this.lines.push(line);
    return line;
  }
}
