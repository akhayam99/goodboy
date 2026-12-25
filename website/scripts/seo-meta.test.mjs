import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { clipText } from '../src/prerender/clipText.ts';
import { fitTitle } from '../src/prerender/fitTitle.ts';
import { guideTitle } from '../src/prerender/guideTitle.ts';
import { llmsFullTxt } from '../src/prerender/llmsFullTxt.ts';

describe('guideTitle', () => {
  it('adds the site name when the whole title fits in 60 characters', () => {
    assert.equal(
      guideTitle({ title: 'Context handoff between coding agents' }),
      'Context handoff between coding agents | Goodboy',
    );
  });

  it('leaves the title bare when the suffix would pass 60 characters', () => {
    const title = 'Use Claude Code, Codex, Cursor, Gemini and Copilot together';
    assert.equal(guideTitle({ title }), title);
  });

  it('keeps a title that is exactly 60 characters with the suffix', () => {
    const title = 'T'.repeat(50);
    assert.equal(guideTitle({ title }).length, 60);
  });
});

describe('fitTitle', () => {
  it('returns a title that fits unchanged', () => {
    assert.equal(fitTitle({ title: 'Goodboy 0.1.0: Fix startup' }), 'Goodboy 0.1.0: Fix startup');
  });

  it('cuts at the last clause that fits', () => {
    assert.equal(
      fitTitle({ title: 'Goodboy 0.12.0: Right click any object, reach any action from Cmd+K' }),
      'Goodboy 0.12.0: Right click any object',
    );
    assert.equal(
      fitTitle({ title: 'Keyboard and terminal: a shell in the git worktree and shortcuts' }),
      'Keyboard and terminal: a shell in the git worktree',
    );
  });

  it('cuts at a word when no clause fits, with no ellipsis', () => {
    assert.equal(
      fitTitle({
        title: 'Goodboy 0.20.0: One agent works through every comment of a pull request',
      }),
      'Goodboy 0.20.0: One agent works through every comment of a',
    );
  });

  it('never returns more than 60 characters', () => {
    ['x'.repeat(200), 'word '.repeat(40), 'a, b, c, '.repeat(20)].forEach((title) => {
      assert.ok(fitTitle({ title }).length <= 60, title);
    });
  });
});

describe('clipText', () => {
  it('returns a text that fits unchanged', () => {
    assert.equal(clipText({ text: 'A short line.' }), 'A short line.');
  });

  it('ends on the last whole sentence that fits in 155 characters', () => {
    const first = `${'First sentence words '.repeat(4)}end.`;
    const text = `${first} ${'Second sentence words '.repeat(6)}end.`;
    assert.equal(clipText({ text }), first);
  });

  it('keeps a short first sentence whole and adds the topics that fit', () => {
    const lead = 'Talk to agents and steer them while they work.';
    const text = `${lead} ${'Second sentence words '.repeat(8)}end.`;
    const topics = ['Workspace chat', 'Steer a running agent', 'What an agent was told', 'Stop'];
    const described = clipText({ text, topics });
    assert.ok(described.startsWith(`${lead} Covers Workspace chat`));
    assert.ok(described.endsWith('.'));
    assert.ok(!described.endsWith('...'));
    assert.ok(described.length >= 70 && described.length <= 155);
  });

  it('clips at a word with an ellipsis when the first sentence is too long', () => {
    const clipped = clipText({ text: 'word '.repeat(60) });
    assert.ok(clipped.endsWith('...'));
    assert.ok(clipped.length <= 155);
  });
});

describe('llmsFullTxt', () => {
  const guide = {
    path: '/how-to-test',
    published: '2026-11-01',
    updated: '2026-11-02',
    title: 'How to test',
    definition: 'A test is a check.',
    sections: [
      {
        id: 'one',
        heading: 'Run it',
        paragraphs: ['Run the suite.'],
        steps: [{ text: 'Start it', command: 'pnpm test' }],
        links: [{ label: 'Docs', href: '/docs/setup' }],
      },
    ],
    faq: { heading: 'Questions', items: [{ question: 'Why?', answer: 'Because.' }] },
  };
  const ade = {
    published: '2026-11-01',
    updated: '2026-11-02',
    title: 'What is an ADE?',
    definition: 'An ADE runs agents.',
    names: { heading: 'Other names', text: 'Also called an agent workbench.' },
    compare: {
      heading: 'Compare',
      intro: 'Rows.',
      columns: ['IDE', 'Terminal', 'ADE'],
      rows: [{ label: 'Who drives', ide: 'You', terminal: 'You', ade: 'Agents' }],
    },
    jobs: {
      heading: 'Jobs',
      intro: 'Six jobs.',
      items: [{ id: 'a', title: 'Run agents', need: 'Many.', how: 'One each.', links: [] }],
    },
    choose: {
      heading: 'Choose',
      intro: 'Six questions.',
      items: [{ id: 'c', question: 'Parallel?', answer: 'Look for a board.' }],
    },
    faq: { heading: 'Common questions', items: [{ question: 'Free?', answer: 'Yes.' }] },
  };
  const doc = {
    area: 'setup',
    title: 'Setup',
    intro: 'Install it.',
    headings: [],
    body: '### Steps\n\nRun it. See [the board](board.md#lanes), [this part](#steps) and ![a shot](../shot.png).',
  };
  const text = llmsFullTxt({
    origin: 'https://getgoodboy.dev',
    adePath: '/agentic-development-environment',
    docPath: (area) => `/docs/${area}`,
    docHref: ({ href }) => `https://getgoodboy.dev/resolved/${href}`,
    guides: [guide],
    ade,
    docs: [doc],
  });

  it('turns every relative link of a doc into an absolute url', () => {
    assert.match(text, /\[the board\]\(https:\/\/getgoodboy\.dev\/resolved\/board\.md#lanes\)/);
    assert.match(text, /\[this part\]\(https:\/\/getgoodboy\.dev\/docs\/setup#steps\)/);
    assert.match(text, /!\[a shot\]\(https:\/\/getgoodboy\.dev\/resolved\/\.\.\/shot\.png\)/);
  });

  it('gives each page its own heading with its canonical url', () => {
    assert.match(
      text,
      /^# What is an ADE\?\n\nURL: https:\/\/getgoodboy\.dev\/agentic-development-environment$/m,
    );
    assert.match(
      text,
      /^# How to test\n\nURL: https:\/\/getgoodboy\.dev\/how-to-test\nUpdated: 2026-11-02$/m,
    );
    assert.match(text, /^# Setup\n\nURL: https:\/\/getgoodboy\.dev\/docs\/setup$/m);
  });

  it('carries the definition, sections, steps, links and faq of a guide', () => {
    assert.ok(text.includes('A test is a check.'));
    assert.ok(text.includes('## Run it'));
    assert.ok(text.includes('1. Start it\n   `pnpm test`'));
    assert.ok(text.includes('- [Docs](https://getgoodboy.dev/docs/setup)'));
    assert.ok(text.includes('### Why?\n\nBecause.'));
  });

  it('fences a multi-line command so none of its lines becomes a heading', () => {
    const multi = llmsFullTxt({
      origin: 'https://getgoodboy.dev',
      adePath: '/agentic-development-environment',
      docPath: (area) => `/docs/${area}`,
      docHref: ({ href }) => href,
      guides: [
        {
          ...guide,
          sections: [
            {
              ...guide.sections[0],
              steps: [
                { text: 'Import it', command: '@AGENTS.md\n\n## Claude Code\n\nUse plan mode.' },
              ],
            },
          ],
        },
      ],
      ade,
      docs: [doc],
    });
    assert.ok(
      multi.includes(
        '1. Import it\n   ```\n   @AGENTS.md\n\n   ## Claude Code\n\n   Use plan mode.\n   ```\n',
      ),
    );
    assert.doesNotMatch(multi, /^## Claude Code$/m);
  });

  it('fences a brief template whose lines look like markdown headings', () => {
    const command =
      '# payments-api\n\n## Commands\n\n- Test: pnpm test\n\n## Never\n\n- Never edit src/generated/.';
    const out = llmsFullTxt({
      origin: 'https://getgoodboy.dev',
      adePath: '/agentic-development-environment',
      docPath: (area) => `/docs/${area}`,
      docHref: ({ href }) => href,
      guides: [
        {
          ...guide,
          sections: [{ ...guide.sections[0], steps: [{ text: 'Start here', command }] }],
        },
      ],
      ade,
      docs: [doc],
    });
    assert.doesNotMatch(out, /^## (Commands|Never)$/m);
    assert.doesNotMatch(out, /^# payments-api$/m);
    assert.ok(out.includes('   ## Commands\n'));
  });

  it('carries the compare rows and jobs of the ade page and the body of a doc', () => {
    assert.ok(text.includes('## Other names\n\nAlso called an agent workbench.'));
    assert.ok(text.includes('- ADE: Agents'));
    assert.ok(text.includes('Need: Many.'));
    assert.ok(text.includes('Install it.\n\n### Steps\n\nRun it.'));
  });

  it('ends with one newline', () => {
    assert.match(text, /[^\n]\n$/);
  });
});
