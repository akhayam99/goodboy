// @vitest-environment happy-dom

import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { useSentenceRoom } from '.';

const LINE_PX = 32;
const TEXT = 'Two sessions are at work. One pull request is ready to merge.';

let width = 900;

type Props = {
  readonly place: string;
};

const Sentence = ({ place }: Props) => {
  const { sentenceRef, room } = useSentenceRoom({ text: TEXT });
  return (
    <p key={place} ref={sentenceRef} data-room={room}>
      {TEXT}
    </p>
  );
};

const roomNow = (): string | null => screen.getByText(TEXT).getAttribute('data-room');

afterEach(() => {
  cleanup();
  width = 900;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useSentenceRoom', () => {
  it('goes on fitting the sentence after it moved to another place of the page', () => {
    const { resizeAll } = installFakeResizeObserver();
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function widthOf(
      this: HTMLElement,
    ) {
      return this.isConnected ? width : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() =>
      width < 600 ? LINE_PX * 8 : LINE_PX,
    );
    const { rerender } = render(<Sentence place="under the request" />);
    act(resizeAll);
    rerender(<Sentence place="above the box" />);

    width = 300;
    act(resizeAll);
    expect(roomNow()).not.toBe('full');

    width = 900;
    act(resizeAll);
    expect(roomNow()).toBe('full');
  });
});
