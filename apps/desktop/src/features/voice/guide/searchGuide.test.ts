// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { featureSectionsOf } from './featureSectionsOf';
import type { GuideSection } from './guideSection';
import { searchGuide } from './searchGuide';

type SectionParams = Pick<GuideSection, 'chapterId' | 'heading' | 'text'>;

const section = ({ chapterId, heading, text }: SectionParams): GuideSection => ({
  source: 'guide',
  chapterId,
  page: chapterId,
  heading,
  text,
});

const SECTIONS: ReadonlyArray<GuideSection> = [
  section({
    chapterId: 'board',
    heading: 'Columns',
    text: 'Sessions move across the columns of the board.',
  }),
  section({
    chapterId: 'commits',
    heading: 'Rebase',
    text: 'Rebase moves a branch that is behind onto the latest base.',
  }),
  section({
    chapterId: 'commits',
    heading: 'Force push',
    text: 'Replaces the online branch only when nothing newer is there.',
  }),
  section({
    chapterId: 'voice',
    heading: 'Hold to talk',
    text: 'Hold the key and say what you want done.',
  }),
  section({
    chapterId: 'voice',
    heading: 'Passwords',
    text: 'It never types into a prompt that asks for a password.',
  }),
  section({
    chapterId: 'calendar',
    heading: 'Reminders',
    text: 'A reminder rings at its hour and stays on Your list.',
  }),
];

describe('searchGuide', () => {
  it('gives the section whose heading holds the word before one that only mentions it', () => {
    const found = searchGuide({ sections: SECTIONS, query: 'rebase a branch' });

    expect(found[0]?.heading).toBe('Rebase');
  });

  it('finds a plural by its singular and ignores the words every question has', () => {
    const found = searchGuide({ sections: SECTIONS, query: 'how do reminders work' });

    expect(found.map((hit) => hit.heading)).toEqual(['Reminders']);
  });

  it('gives at most three sections', () => {
    const many = Array.from({ length: 9 }, (_, index) =>
      section({ chapterId: 'board', heading: `Card ${index}`, text: 'A card on the board.' }),
    );

    expect(searchGuide({ sections: many, query: 'card' })).toHaveLength(3);
  });

  it('gives nothing for words the guide never uses, and nothing for filler alone', () => {
    expect(searchGuide({ sections: SECTIONS, query: 'send an email to a customer' })).toEqual([]);
    expect(searchGuide({ sections: SECTIONS, query: 'how does this work' })).toEqual([]);
  });

  it('gives one section per heading, joined from its two best parts, best first', () => {
    const parts = [
      section({ chapterId: 'voice', heading: 'Languages', text: 'Voice opens from the dock.' }),
      section({
        chapterId: 'voice',
        heading: 'Languages',
        text: 'Voice listens for Italian and English.',
      }),
      section({ chapterId: 'voice', heading: 'Languages', text: 'A third line on voice.' }),
    ];

    const found = searchGuide({ sections: parts, query: 'voice italian english' });

    expect(found).toHaveLength(1);
    expect(found[0]?.text.startsWith('Voice listens for Italian and English.')).toBe(true);
    expect(found[0]?.text).not.toContain('A third line');
  });

  it('puts a guide chapter before a feature page that says the same', () => {
    const same = 'Rebase moves a branch onto the latest base.';
    const found = searchGuide({
      sections: [
        {
          ...section({ chapterId: 'commits', heading: 'Rebase on main', text: same }),
          source: 'feature',
        },
        section({ chapterId: 'commits', heading: 'Rebase', text: same }),
      ],
      query: 'rebase',
    });

    expect(found[0]?.source).toBe('guide');
  });

  it('gives nothing when the only word left is one the guide never uses', () => {
    expect(searchGuide({ sections: SECTIONS, query: 'android app' })).toEqual([]);
  });

  it('drops a section that holds less than half of the words', () => {
    const found = searchGuide({ sections: SECTIONS, query: 'password prompt terminal token' });

    expect(found.map((hit) => hit.heading)).toEqual(['Passwords']);
  });
});

describe('featureSectionsOf', () => {
  const SOURCE = [
    '# Voice control',
    '',
    'Say what you want done.',
    '',
    '### Hold to talk',
    '',
    'Hold **⌥ Space** and talk.',
    '',
    '<picture>',
    '  <img src="x.png" />',
    '</picture>',
    '',
    '- Release the key and the `phrase` ends.',
    '- [Settings](../settings.md) sets the key.',
    '',
    '#### In a field',
    '',
    'The words go into the field.',
    '',
    '## Under the hood',
    '',
    '- `useVoiceTalkKey` registers the hold.',
  ].join('\n');

  it('reads one section per paragraph or bullet, with its page and heading, as plain text', () => {
    expect(featureSectionsOf({ chapterId: 'voice', source: SOURCE })).toEqual([
      {
        source: 'feature',
        chapterId: 'voice',
        page: 'Voice control',
        heading: 'Voice control',
        text: 'Say what you want done.',
      },
      {
        source: 'feature',
        chapterId: 'voice',
        page: 'Voice control',
        heading: 'Hold to talk',
        text: 'Hold ⌥ Space and talk.',
      },
      {
        source: 'feature',
        chapterId: 'voice',
        page: 'Voice control',
        heading: 'Hold to talk',
        text: 'Release the key and the phrase ends.',
      },
      {
        source: 'feature',
        chapterId: 'voice',
        page: 'Voice control',
        heading: 'Hold to talk',
        text: 'Settings sets the key.',
      },
      {
        source: 'feature',
        chapterId: 'voice',
        page: 'Voice control',
        heading: 'Hold to talk: In a field',
        text: 'The words go into the field.',
      },
    ]);
  });

  it('never reads the part for contributors', () => {
    const texts = featureSectionsOf({ chapterId: 'voice', source: SOURCE }).map(
      (found) => found.text,
    );

    expect(texts.join(' ')).not.toContain('useVoiceTalkKey');
  });
});
