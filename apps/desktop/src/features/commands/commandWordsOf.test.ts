import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { commandWordsOf } from './commandWordsOf';
import { EVERYDAY_WORDS } from './everydayWords';
import { COMMAND_MAP } from './map/commandMap';

const MEASURED_WORDS = resolve(
  process.cwd(),
  'src-tauri/helpers/transcribe/tests/speech/command_words.json',
);

describe('commandWordsOf', () => {
  it('lists for each language the words only its phrases use, the most used first', () => {
    const words = commandWordsOf({ languages: ['it', 'en'] });
    expect(Object.keys(words)).toEqual(['it', 'en']);
    expect(words.it?.slice(0, 2)).toEqual(['la', 'il']);
    expect(words.en?.[0]).toBe('the');
    expect(words.it).not.toContain('branch');
    expect(words.en).not.toContain('branch');
    expect(words.it?.length).toBeLessThanOrEqual(128);
  });

  it('holds only words a phrase of the catalog says and everyday ones', () => {
    const said = new Set(
      COMMAND_MAP.flatMap((command) => command.phrases.it).flatMap((phrase) =>
        phrase.toLowerCase().split(/[^\p{L}\p{N}]+/u),
      ),
    );
    const words = commandWordsOf({ languages: ['it', 'en'] }).it ?? [];
    expect(words.length).toBeGreaterThan(0);
    expect(words).toEqual(expect.arrayContaining(['sì', 'pure', 'così', 'altrimenti']));
    expect(words.filter((word) => !said.has(word) && !EVERYDAY_WORDS.it.includes(word))).toEqual(
      [],
    );
  });

  it('drops a word another offered language also says', () => {
    const two = commandWordsOf({ languages: ['it', 'en'] });
    const three = commandWordsOf({ languages: ['it', 'en', 'es'] });
    expect(two.it).toContain('la');
    expect(three.it).not.toContain('la');
    expect(three.es?.length).toBeGreaterThan(0);
  });

  it('is the list the speech measure reads', async () => {
    const words = commandWordsOf({ languages: ['it', 'en'] });
    await expect(`${JSON.stringify(words, null, 2)}\n`).toMatchFileSnapshot(MEASURED_WORDS);
  });
});
