// @vitest-environment happy-dom
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createDecisionDesk, type DecisionDesk } from '../../decisionDesk';
import { DecisionDeskContext } from '../../decisionDeskContext';
import { useDecisionOffscreen } from '../../hooks/useDecisionOffscreen';
import { DecisionAsk } from '../DecisionAsk';
import { DecisionHook } from '.';

type BoxParams = {
  readonly element: Element | null;
  readonly top: number;
  readonly height: number;
};

const placeAt = ({ element, top, height }: BoxParams) => {
  if (element === null) {
    throw new Error('nothing to place');
  }
  element.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: top, width: 700, height });
};

type ProbeProps = {
  readonly desk: DecisionDesk;
  readonly moreCount: number;
  readonly onSuspendAnchor: () => void;
};

const Probe = ({ desk, moreCount, onSuspendAnchor }: ProbeProps) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const offscreen = useDecisionOffscreen({ desk, scrollerRef });
  return (
    <DecisionDeskContext.Provider value={desk}>
      <div ref={scrollerRef} data-testid="chat">
        <DecisionAsk
          id="push"
          asker="The Lead asks"
          question="Push hl/credit-once?"
          short="A push waits for you"
          main={{ label: 'Push', isBusy: false, isDisabled: false }}
          isKeyAllowed={false}
          onAnswer={() => undefined}
        />
      </div>
      {offscreen === null ? null : (
        <DecisionHook
          decision={offscreen}
          moreCount={moreCount}
          onSuspendAnchor={onSuspendAnchor}
        />
      )}
    </DecisionDeskContext.Provider>
  );
};

type MountParams = {
  readonly moreCount?: number;
};

const mount = ({ moreCount = 0 }: MountParams = {}) => {
  const desk = createDecisionDesk();
  const onSuspendAnchor = vi.fn();
  render(<Probe desk={desk} moreCount={moreCount} onSuspendAnchor={onSuspendAnchor} />);
  const chat = screen.getByTestId('chat');
  const card = screen.getByRole('group', { name: 'Push hl/credit-once?' });
  placeAt({ element: chat, top: 100, height: 600 });
  return { chat, card, desk, onSuspendAnchor };
};

const hook = () => screen.queryByRole('button', { name: /A push waits for you/ });

afterEach(cleanup);

describe('DecisionHook', () => {
  it('shows only while the decision is out of view, and says how many more wait', async () => {
    const { chat, card } = mount({ moreCount: 2 });
    expect(hook()).toBeNull();
    placeAt({ element: card, top: 900, height: 160 });
    fireEvent.scroll(chat);
    await waitFor(() => expect(hook()?.textContent).toContain('2 more'));
    placeAt({ element: card, top: 300, height: 160 });
    fireEvent.scroll(chat);
    await waitFor(() => expect(hook()).toBeNull());
  });

  it('takes the person to the card: one scroll that holds the anchor, and the focus', async () => {
    const { chat, card, onSuspendAnchor } = mount();
    const scrollIntoView = vi.fn();
    card.scrollIntoView = scrollIntoView;
    placeAt({ element: card, top: -400, height: 160 });
    fireEvent.scroll(chat);
    await waitFor(() => expect(hook()).not.toBeNull());
    act(() => hook()?.click());
    expect(onSuspendAnchor).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' });
    expect(document.activeElement).toBe(card);
  });

  it('moves neither the scroll nor the focus when it appears', async () => {
    const { chat, card } = mount();
    chat.scrollTop = 40;
    const focused = document.activeElement;
    placeAt({ element: card, top: 900, height: 160 });
    fireEvent.scroll(chat);
    await waitFor(() => expect(hook()).not.toBeNull());
    expect(chat.scrollTop).toBe(40);
    expect(document.activeElement).toBe(focused);
  });
});
