// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { desktopSources, isTestSource } from '../helpers/sourceImports';

const DESKTOP_SRC = join(__dirname, '..', '..');
const TAKES_DICTATION = /\bDICTATION_TARGETS\.\w+/;
const WAITS = /\blastWords=\{|\buseLastWords\b|<AgentComposer\b[\s\S]*?\bonSend=\{/;

const WAITS_ELSEWHERE: Readonly<Record<string, string>> = {
  'features/capture/components/NotesPanel/NoteField.tsx':
    'the box saves through useNoteBox, which calls awaitLastWords; an open note saves as you type',
  'features/palette/components/PaletteOverlay/PaletteInputRow.tsx':
    'Enter runs the row you see, it sends no words',
};

type PathParams = {
  readonly path: string;
};

const textOf = ({ path }: PathParams): string => readFileSync(join(DESKTOP_SRC, path), 'utf8');

const dictated = desktopSources().filter(
  (path) =>
    !isTestSource(path) && !path.includes('/MockScene/') && TAKES_DICTATION.test(textOf({ path })),
);

describe('a box that takes dictation and sends', () => {
  it('sends through the shared wait, so its last words are never lost', () => {
    const alone = dictated.filter(
      (path) => WAITS_ELSEWHERE[path] === undefined && !WAITS.test(textOf({ path })),
    );

    expect(
      alone,
      'send through useLastWords and pass lastWords to the field (docs/features/voice.md, Dictate into a field)',
    ).toEqual([]);
  });

  it('finds the boxes it is about, and keeps no exception for a file that is gone', () => {
    expect(dictated.length).toBeGreaterThan(Object.keys(WAITS_ELSEWHERE).length);
    expect(Object.keys(WAITS_ELSEWHERE).filter((path) => !dictated.includes(path))).toEqual([]);
  });
});
