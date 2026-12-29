// @vitest-environment happy-dom
import { Markdown } from '@goodboy/ui';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { slackMrkdwnToMarkdown } from './slackMrkdwnToMarkdown';

afterEach(cleanup);

type DrawParams = {
  readonly text: string;
};

const draw = ({ text }: DrawParams): HTMLElement =>
  render(<Markdown text={slackMrkdwnToMarkdown({ text })} />).container;

describe('a message of Slack on the page', () => {
  it.each([
    ['use &lt;Button&gt; not &lt;/b&gt;', 'use <Button> not </b>'],
    ['&lt;&lt;facts&gt;&gt; here', '<<facts>> here'],
    ['2*3*4, **two**, __init__, a_b_c', '2*3*4, **two**, __init__, a_b_c'],
    ['path C:\\_tmp\\*', 'path C:\\_tmp\\*'],
    ['# not a title', '# not a title'],
    ['![a](b) and [[file: x]]', '![a](b) and [[file: x]]'],
  ])('shows every character of "%s"', (text, expected) => {
    expect(draw({ text }).textContent).toBe(expected);
  });

  it('never loads a picture that a message only spells out', () => {
    const container = draw({
      text: '&lt;img src="https://acme.test/p.png"&gt; ![p](https://acme.test/p.png)',
    });
    expect(container.querySelector('img, video')).toBeNull();
    expect(container.textContent).toContain('<img src="https://acme.test/p.png">');
  });

  it('draws bold, italic, strike, code, a link and a quote', () => {
    const container = draw({
      text: '*b* _i_ ~s~ `c` <https://acme.test/x_y|l>\n&gt; q',
    });
    expect(container.querySelector('strong')?.textContent).toBe('b');
    expect(container.querySelector('em')?.textContent).toBe('i');
    expect(container.querySelector('del')?.textContent).toBe('s');
    expect(container.querySelector('code')?.textContent).toBe('c');
    expect(container.querySelector('a')?.getAttribute('href')).toBe('https://acme.test/x_y');
    expect(container.querySelector('blockquote')?.textContent).toBe('q');
  });

  it('draws a list and the words after it apart', () => {
    const container = draw({ text: '• one\n• two\nafter' });
    expect([...container.querySelectorAll('li')].map((item) => item.textContent)).toEqual([
      'one',
      'two',
    ]);
    expect(container.textContent).toContain('after');
  });
});
