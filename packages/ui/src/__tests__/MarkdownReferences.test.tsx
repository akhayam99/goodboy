// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Markdown } from '../components/Markdown';
import { MarkdownReferenceContext } from '../components/Markdown/markdownReferenceContext';
import { parseInline } from '../components/Markdown/parseInline';

afterEach(cleanup);

const referenceOf = (text: string) => parseInline({ text }).find((n) => n.kind === 'reference');

describe('Markdown stable references', () => {
  it.each([
    ['agent', '[[agent:5f15a1|Scout]]', '5f15a1', 'Scout'],
    ['file', '[[file:src/webhook.ts#88|webhook.ts:88]]', 'src/webhook.ts#88', 'webhook.ts:88'],
    ['doc', '[[doc:art-9|Rollout plan]]', 'art-9', 'Rollout plan'],
    ['plan', '[[plan:art-3|Retry plan]]', 'art-3', 'Retry plan'],
    ['pr', '[[pr:318|#318]]', '318', '#318'],
    ['question', '[[question:q-1|Which region?]]', 'q-1', 'Which region?'],
    ['comment', '[[comment:gh:PRRT_42|Theo on webhook.ts]]', 'gh:PRRT_42', 'Theo on webhook.ts'],
  ] as const)('reads a %s reference', (kind, text, id, label) => {
    expect(referenceOf(text)).toEqual({ kind: 'reference', reference: { kind, id, label } });
  });

  it('keeps the words around a reference', () => {
    expect(parseInline({ text: 'ask [[agent:a1|Scout]] now' }).map((n) => n.kind)).toEqual([
      'text',
      'reference',
      'text',
    ]);
  });

  it('prints only the label for an unknown kind', () => {
    expect(parseInline({ text: 'see [[ticket:77|Retry bug]] here' })).toEqual([
      { kind: 'text', value: 'see Retry bug here' },
    ]);
  });

  it('keeps the brackets literal inside inline code', () => {
    expect(parseInline({ text: '`[[agent:a1|Scout]]`' })).toEqual([
      { kind: 'code', value: '[[agent:a1|Scout]]' },
    ]);
  });

  it('keeps the brackets literal inside a fenced block', () => {
    const { container } = render(<Markdown text={'```\n[[agent:a1|Scout]]\n```'} />);
    expect(container.textContent).toContain('[[agent:a1|Scout]]');
  });

  it.each(['[[', '[[agent', '[[agent:5f15', '[[agent:5f15|Sco', '[[agent:5f15|Scout]'])(
    'hides a half-streamed tail %s',
    (tail) => {
      expect(parseInline({ text: `Ask ${tail}` })).toEqual([{ kind: 'text', value: 'Ask ' }]);
    },
  );

  it('renders the label as plain text without a provider', () => {
    const { container } = render(<Markdown text="Ask [[agent:a1|Scout]] about it" />);
    expect(container.textContent).toBe('Ask Scout about it');
  });

  it('renders through the provided renderer', () => {
    render(
      <MarkdownReferenceContext.Provider
        value={{
          renderReference: ({ kind, id, label }) => (
            <button type="button" data-testid="ref">{`${kind}|${id}|${label}`}</button>
          ),
        }}
      >
        <Markdown text="Ask [[agent:a1|Scout]] and [[file:src/a.ts#3|a.ts:3]]" />
      </MarkdownReferenceContext.Provider>,
    );
    expect(screen.getAllByTestId('ref').map((node) => node.textContent)).toEqual([
      'agent|a1|Scout',
      'file|src/a.ts#3|a.ts:3',
    ]);
  });
});
