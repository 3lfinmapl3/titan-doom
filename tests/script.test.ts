/**
 * docs/story/SCRIPT.md is where the story is written and reviewed. It has to
 * hold every line of the game, word for word, with its speaker, mood and
 * pauses, and nothing else. A failure here lists the lines that differ: either
 * the author has changed the script, or somebody forgot to write it down.
 */
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const FILES = import.meta.glob<string>(['../docs/story/SCRIPT.md', '../src/story/*.ts'], { query: '?raw', import: 'default', eager: true });
const read = (file: string): string => FILES[`../${file}`]!;
/** Which arguments of a call hold the mood and the text, and the mood when it isn't given. */
interface Shape {
  text: number;
  mood: number;
  usual: string;
}
const IN_FLIGHT: Record<string, Shape> = {
  voss: { mood: 0, text: 1, usual: '' }, barrow: { mood: 0, text: 1, usual: '' }, pilot: { text: 0, mood: 2, usual: 'calm' },
};
const IN_HANGAR: Record<string, Shape> = {
  barrow: { text: 0, mood: 1, usual: 'calm' }, pilot: { text: 0, mood: 1, usual: 'calm' },
};
/** `say` names its speaker first; what goes through the translator is marked in the script by a note, not by another name. */
const IN_ROOM: Record<string, Shape> = {
  voss: { mood: 0, text: 1, usual: '' }, barrow: { mood: 0, text: 1, usual: '' }, pilot: { mood: 0, text: 1, usual: '' }, say: { mood: 1, text: 2, usual: '' },
};
const IN_LANE: Record<string, Shape> = {
  ...IN_FLIGHT, wrecker: { mood: 0, text: 1, usual: '' }, through: { mood: 9, text: 0, usual: 'stern' }, think: { mood: 9, text: 0, usual: 'thinking' }, once: { mood: 1, text: 2, usual: '' }, say: { mood: 1, text: 2, usual: '' },
};
const SOURCES: readonly (readonly [string, Record<string, Shape>])[] = [
  ['src/story/OpeningMission.ts', IN_FLIGHT], ['src/story/ThreeBlinks.ts', IN_FLIGHT], ['src/story/HangarVisit.ts', IN_HANGAR],
  ['src/story/StationVisit.ts', IN_ROOM], ['src/story/Violet.ts', IN_LANE], ['src/story/VioletHome.ts', IN_ROOM],
];

/** Every text an expression can turn out as. Null: decided elsewhere, so this call is only passing it on. */
function texts(e: ts.Expression | undefined): string[] | null {
  if (!e) return null;
  if (ts.isStringLiteralLike(e)) return [e.text];
  if (ts.isTemplateExpression(e)) return [e.head.text + e.templateSpans.map((s) => `{PILOT}${s.literal.text}`).join('')];
  if (ts.isConditionalExpression(e)) return [...(texts(e.whenTrue) ?? []), ...(texts(e.whenFalse) ?? [])];
  return null;
}

function spoken(): string[] {
  const out: string[] = [];
  for (const [file, shapes] of SOURCES) {
    const source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
    const visit = (n: ts.Node): void => {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.expression.kind === ts.SyntaxKind.ThisKeyword) {
        const name = n.expression.name.text;
        const shape = shapes[name];
        if (shape) {
          const who = name === 'say' ? texts(n.arguments[0])?.[0] : name === 'through' || name === 'think' ? 'pilot' : name === 'once' ? 'barrow' : name;
          const moods = texts(n.arguments[shape.mood]) ?? [shape.usual];
          for (const text of texts(n.arguments[shape.text]) ?? []) for (const mood of moods) if (who) out.push(line(who, mood, text));
        } else if (name === 'alarm' || name === 'warn') for (const text of texts(n.arguments[0]) ?? []) out.push(line('ship', 'alert', text));
      }
      // this.radio = { text, alert }
      if (ts.isObjectLiteralExpression(n)) {
        const field = (key: string): ts.Expression | undefined =>
          n.properties.filter(ts.isPropertyAssignment).find((p) => p.name.getText() === key)?.initializer;
        const alert = field('alert');
        if (alert) for (const text of texts(field('text')) ?? []) out.push(line('ship', alert.kind === ts.SyntaxKind.TrueKeyword ? 'alert' : 'calm', text));
      }
      ts.forEachChild(n, visit);
    };
    visit(source);
  }
  return out;
}

const NAMES: Record<string, string> = { pilot: '{PILOT}', little: 'LITTLE ONE' };
const line = (who: string, mood: string, text: string): string => `${NAMES[who] ?? who.toUpperCase()} (${mood}): ${text.replace(/\|(?:([\d.]+)\|)?/g, (_, s?: string) => (s ? `(pause ${s} s) ` : '(pause) '))}`;

/** Stage directions inside a line stand in italics. The author may write "(Pause 0.5s)", "status ?" or two words for a mood: the first one counts. */
const tidy = (text: string): string =>
  text.replace(/\*\([^)]*\)\*\s*/g, '').replace(/\(pause\s*([\d.]+)?\s*s?\)\s*/gi, (_, s?: string) => (s ? `(pause ${s} s) ` : '(pause) ')).replace(/ +([?!,])/g, '$1').trim();

function written(): string[] {
  return [...read('docs/story/SCRIPT.md').matchAll(/^> \*\*(.+?)\*\* \((\w+)[^)]*\): (.+?)\s*$/gm)].map(([, who, mood, text]) => `${who} (${mood}): ${tidy(text!)}`);
}

describe('the story script', () => {
  it('holds every line of the game, word for word, and nothing else', () => {
    const game = new Set(spoken());
    const script = new Set(written());
    expect(game.size).toBeGreaterThan(180);
    expect({ onlyInTheScript: [...script].filter((l) => !game.has(l)), onlyInTheGame: [...game].filter((l) => !script.has(l)) }).toEqual({ onlyInTheScript: [], onlyInTheGame: [] });
  });
});
