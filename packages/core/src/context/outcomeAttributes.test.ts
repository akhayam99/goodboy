import { describe, expect, it } from 'vitest';
import { parseOutcomeLine, stripOutcomeLine } from '../auto/outcome';
import { stripControlMarkers } from './marker-parsing';

const LINE = 'Request 42 unchanged: the files never landed.';

const MESSAGES: ReadonlyArray<readonly [string, string, string]> = [
  ['English', `<<outcome verdict="not_ok">>${LINE}<</outcome>>`, LINE],
  [
    'Italian',
    '<<outcome verdict="not_ok" perché="è fermo">>Così com’è: niente è cambiato.<</outcome>>',
    'Così com’è: niente è cambiato.',
  ],
  [
    'German',
    '<<outcome verdict=„not_ok“>>Prüfung läuft nicht.<</outcome>>',
    'Prüfung läuft nicht.',
  ],
  ['French', '<<outcome verdict=«not_ok»>>Rien n’a changé.<</outcome>>', 'Rien n’a changé.'],
  ['curly quotes', `<<outcome verdict=“not_ok”>>${LINE}<</outcome>>`, LINE],
  ['no quotes', `<<outcome verdict=not_ok>>${LINE}<</outcome>>`, LINE],
  ['a quote never closed', `<<outcome verdict="not_ok>>${LINE}<</outcome>>`, LINE],
  ['one bracket', `<outcome verdict="not_ok">${LINE}</outcome>`, LINE],
  ['a bracket in the value', `<<outcome reason="a > b">>${LINE}<</outcome>>`, LINE],
  ['two lines', `<<outcome\n  verdict="not_ok">>${LINE}<</outcome>>`, LINE],
  ['an attribute on the close', `<<outcome>>${LINE}<</outcome verdict="not_ok">>`, LINE],
  ['upper case', `<<OUTCOME VERDICT="not_ok">>${LINE}<</OUTCOME>>`, LINE],
];

const CUT_ANYWHERE = MESSAGES.filter(([name]) => name !== 'one bracket' && name !== 'upper case');

const LEFTOVER = /<<|verdict|outcome|not_ok|>>/i;

describe('an outcome marker with attributes', () => {
  it.each(MESSAGES)('is read and hidden: %s', (_name, marker, line) => {
    const text = `The files stay out.\n\n${marker}`;

    expect(parseOutcomeLine({ text })).toBe(line);
    expect(stripOutcomeLine({ text })).toBe('The files stay out.');
    expect(stripControlMarkers(text)).toBe('The files stay out.');
  });

  it.each(CUT_ANYWHERE)(
    'never shows a piece of itself wherever the stream is cut: %s',
    (_name, marker) => {
      const text = `The files stay out.\n\n${marker}\n\nDetails.`;
      for (let at = 1; at <= text.length; at += 1) {
        const live = text.slice(0, at);
        for (const shown of [
          stripControlMarkers(live),
          stripControlMarkers(stripOutcomeLine({ text: live })),
          parseOutcomeLine({ text: live }) ?? '',
        ]) {
          expect(shown, live).not.toMatch(LEFTOVER);
        }
      }
    },
  );

  it('keeps the text around a block of another kind that quotes the marker', () => {
    const text = 'Before.\n<<goal>>End with <<outcome verdict=ok>> last.<</goal>>\nAfter.';

    expect(stripControlMarkers(text)).toBe('Before.\n\nAfter.');
  });

  it('keeps prose that only speaks of an outcome in one bracket', () => {
    const text = 'Sort by <outcome of the run> and a > b.';

    expect(stripControlMarkers(text)).toBe(text);
  });
});
