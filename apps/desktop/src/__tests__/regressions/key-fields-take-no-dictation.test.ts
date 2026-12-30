// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { desktopSources, isTestSource } from '../helpers/sourceImports';

const DESKTOP_SRC = join(__dirname, '..', '..');
const HAS_FIELD = /<(?:Input|input|Textarea|textarea|SearchField|DraftField)\b/;
const HAS_PASSWORD = /type="password"/;
const IS_MARKED = /\bNO_DICTATION\b/;
const KEY_PLACES: ReadonlyArray<string> = [
  'features/connect/',
  'features/connections/',
  'features/providers/',
  'features/permissions/',
  'features/mail/connect/',
  'features/calendar/connect/',
  'features/browser/',
  'features/scripts/',
];

const MARKED_BY_PARENT: Readonly<Record<string, string>> = {
  'features/connections/components/CustomProviders/AddCustomProviderForm/ModelRow.tsx':
    'features/connections/components/CustomProviders/AddCustomProviderForm/index.tsx',
  'features/browser/components/BrowserToolsDock/BrowserConsole.tsx':
    'features/browser/components/BrowserToolsDock/index.tsx',
  'features/browser/components/BrowserToolsDock/NetworkTab.tsx':
    'features/browser/components/BrowserToolsDock/index.tsx',
};

type PathParams = {
  readonly path: string;
};

const textOf = ({ path }: PathParams): string => readFileSync(join(DESKTOP_SRC, path), 'utf8');

const isMarked = ({ path }: PathParams): boolean =>
  IS_MARKED.test(textOf({ path: MARKED_BY_PARENT[path] ?? path }));

const sources = desktopSources().filter(
  (path) => !isTestSource(path) && !path.includes('/MockScene/') && path.endsWith('.tsx'),
);

const fields = sources.filter((path) => {
  const text = textOf({ path });
  const isInKeyPlace = KEY_PLACES.some((place) => path.startsWith(place));
  return HAS_PASSWORD.test(text) || (isInKeyPlace && HAS_FIELD.test(text));
});

describe('a field that holds a key, a command or a web address', () => {
  it('carries the one mark that keeps spoken text out', () => {
    expect(
      fields.filter((path) => !isMarked({ path })),
      'spread NO_DICTATION on the field or on its form (docs/features/voice.md, Dictate into a field)',
    ).toEqual([]);
  });

  it('finds the fields it is about, and keeps no entry for a file that is gone', () => {
    expect(fields.length).toBeGreaterThan(Object.keys(MARKED_BY_PARENT).length);
    expect(Object.keys(MARKED_BY_PARENT).filter((path) => !fields.includes(path))).toEqual([]);
  });

  it('marks the box of the assistant, where speech stays a turn', () => {
    expect(isMarked({ path: 'features/voice/components/AssistantPane/AssistantInput.tsx' })).toBe(
      true,
    );
  });
});
