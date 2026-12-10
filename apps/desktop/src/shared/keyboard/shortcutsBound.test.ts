// @vitest-environment node
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { LOCAL_SHORTCUTS } from './testing/localShortcuts';
import { SHORTCUTS } from './registry';
import { bindingsIn } from './testing/bindingsIn';
import { boundShortcutIds } from './testing/boundShortcutIds';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');
const registryIds: ReadonlyArray<string> = Object.keys(SHORTCUTS);
const localIds: ReadonlyArray<string> = Object.keys(LOCAL_SHORTCUTS);

describe('every shortcut of the registry has a reader', () => {
  it('scans the app and the packages, never an empty sweep', () => {
    const bound = boundShortcutIds();

    expect(bound.size).toBeGreaterThan(100);
    expect(bound.has('palette.open')).toBe(true);
  });

  it('recognises a binding on one line and on several, and nothing else', () => {
    expect(bindingsIn({ text: "useShortcut('palette.open', open);" })).toEqual(['palette.open']);
    expect(bindingsIn({ text: "registerShortcut(\n    'search.open',\n    open,\n  );" })).toEqual([
      'search.open',
    ]);
    expect(bindingsIn({ text: 'useShortcut(id, open);' })).toEqual([]);
    expect(bindingsIn({ text: "shortcutGlyphs('palette.open')" })).toEqual([]);
  });

  it('binds every dispatcher shortcut through useShortcut or registerShortcut', () => {
    const bound = boundShortcutIds();
    const unbound = registryIds.filter((id) => !localIds.includes(id) && !bound.has(id));

    expect(
      unbound,
      'bind the id with useShortcut, or declare who reads it in shared/keyboard/testing/localShortcuts.ts',
    ).toEqual([]);
  });

  it('names a reader that exists and mentions the key for every local shortcut', () => {
    const problems = Object.entries(LOCAL_SHORTCUTS).flatMap(([id, reader]) => {
      const full = join(REPO_ROOT, reader.file);
      if (!existsSync(full)) {
        return [`${id}: ${reader.file} does not exist`];
      }
      return readFileSync(full, 'utf8').includes(reader.mentions)
        ? []
        : [`${id}: ${reader.file} no longer mentions ${reader.mentions}`];
    });

    expect(problems).toEqual([]);
  });

  it('declares a shortcut local only while the registry has it and nothing binds it', () => {
    const bound = boundShortcutIds();

    expect(localIds.filter((id) => !registryIds.includes(id))).toEqual([]);
    expect(localIds.filter((id) => bound.has(id))).toEqual([]);
  });

  it('binds only ids the registry owns', () => {
    const unknown = [...boundShortcutIds()].filter((id) => !registryIds.includes(id));

    expect(unknown).toEqual([]);
  });
});
