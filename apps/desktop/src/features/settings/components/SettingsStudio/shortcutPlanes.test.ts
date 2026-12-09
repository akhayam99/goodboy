// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SHORTCUTS } from '../../../../shared/keyboard/registry';
import { SHORTCUT_PLANES } from './shortcutPlanes';

const MODIFIERS = ['cmd', 'shift', 'alt', 'ctrl'];

type ComboParams = {
  readonly combo: string;
};

const modifiersOf = ({ combo }: ComboParams): ReadonlyArray<string> =>
  combo
    .split('+')
    .filter((part) => MODIFIERS.includes(part))
    .sort();

describe('SHORTCUT_PLANES', () => {
  it('puts every example on the modifiers of its plane, so the table is the rule', () => {
    for (const plane of SHORTCUT_PLANES) {
      const expected = [...plane.modifiers].sort();
      for (const example of plane.examples) {
        for (const id of [example.first, example.last ?? example.first]) {
          expect(
            modifiersOf({ combo: SHORTCUTS[id].combo }),
            `${id} sits on ${SHORTCUTS[id].combo}, not on the ${plane.key} plane`,
          ).toEqual(expected);
        }
      }
    }
  });

  it('names five distinct planes and never lists one example twice', () => {
    const shape = SHORTCUT_PLANES.map((plane) => [...plane.modifiers].sort().join('+'));
    const examples = SHORTCUT_PLANES.flatMap((plane) => plane.examples.map((e) => e.first));

    expect(SHORTCUT_PLANES.map((plane) => plane.key)).toEqual([
      'app',
      'session',
      'lens',
      'place',
      'pane',
    ]);
    expect(new Set(shape).size).toBe(shape.length);
    expect(new Set(examples).size).toBe(examples.length);
  });

  it('keeps Find on the first plane and Search everything on the second', () => {
    const [app, session] = SHORTCUT_PLANES;

    expect(app?.examples.map((example) => example.first)).toContain('find.view');
    expect(session?.examples.map((example) => example.first)).toContain('search.open');
  });
});
