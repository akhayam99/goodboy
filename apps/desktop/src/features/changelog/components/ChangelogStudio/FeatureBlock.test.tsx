// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { FeatureBlock } from './FeatureBlock';
import { FixRow } from './FixRow';

afterEach(cleanup);

const releaseText = 'Press **Ask again**, or run `git pull`.';

describe('the text of a release note', () => {
  it('draws the name of a button and a command, never their marks', () => {
    render(
      <>
        <FeatureBlock
          version="0.66.12"
          feature={{
            title: 'Ask a reviewer again',
            area: 'review',
            screen: null,
            image: null,
            theme: null,
            prs: [2947],
            paragraphs: [releaseText],
          }}
          headingLevel={2}
          hasBefore={false}
        />
        <FixRow fix={{ text: releaseText, area: 'review', prs: [2947] }} />
      </>,
    );
    expect(screen.getAllByText('Ask again').map((node) => node.tagName)).toEqual([
      'STRONG',
      'STRONG',
    ]);
    expect(screen.getAllByText('git pull').map((node) => node.tagName)).toEqual(['CODE', 'CODE']);
    expect(document.body.textContent).not.toContain('**');
  });
});
