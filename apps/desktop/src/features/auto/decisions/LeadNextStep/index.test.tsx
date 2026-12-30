// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import {
  registerDelegationDecisionPort,
  type DelegationDecisionPort,
} from '../../delegationDecisionPort';
import { anAgent } from '@goodboy/types/testing';
import { aDelegation, aView, FIXTURE_ROOT, FIXTURE_SESSION } from '../../testing/autoViewFixtures';
import { LONG_BRIEF } from '../../../../app/components/MockScene/scenes/surfaces/browser-start/longBriefs';
import { LeadChatUnderTest } from '../../testing/LeadChatUnderTest';

const SENT = { blockedOverBudget: false };

type Store = Awaited<ReturnType<typeof importStore>>;

let useAppStore: Store;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  registerDelegationDecisionPort({ port: null });
});

const PROPOSAL = aDelegation({
  key: 'impl',
  role: 'implementer',
  state: 'awaiting_confirm',
  alternatives: [
    { label: 'Spawn a tester first', role: 'tester' },
    { label: 'Ask a reviewer to look', role: 'reviewer' },
  ],
});

type CardParams = {
  readonly task?: string;
};

const renderCard = ({ task }: CardParams = {}) => {
  const request = { ...PROPOSAL.request, ...(task !== undefined && { task }) };
  const view = aView({ phase: 'waiting', delegations: [{ ...PROPOSAL, request }] });
  useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [view] } });
  return render(
    <LeadChatUnderTest
      view={view}
      rootAgent={anAgent({ id: FIXTURE_ROOT })}
      onOpenArtifact={vi.fn()}
    />,
  );
};

const mockSend = () => {
  const sendTurn = vi.fn(async () => SENT);
  useAppStore.setState({ sendTurn });
  return sendTurn;
};

const hintBox = () => {
  if (screen.queryByRole('textbox', { name: 'Add a hint' }) === null) {
    fireEvent.click(screen.getByRole('button', { name: 'Add a hint' }));
  }
  return screen.getByRole('textbox', { name: 'Add a hint' });
};

const pickedLabel = () =>
  screen.getAllByRole('radio').find((option) => option.getAttribute('aria-checked') === 'true')
    ?.textContent;

describe('the next step card', () => {
  it('shows the proposed child as the primary and the alternatives, never a prose question', () => {
    renderCard();

    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(pickedLabel()).toContain('Start implementer');
    expect(pickedLabel()).toContain('Recommended');
    screen.getByText('Spawn a tester first');
    screen.getByText('Ask a reviewer to look');
    screen.getByRole('button', { name: 'Continue' });
  });

  it('folds a long brief under a goal and short steps and keeps the keys while it is open', () => {
    renderCard({ task: LONG_BRIEF });
    const card = screen.getByRole('group', { name: 'What comes next?' });
    const limits = /use only the browser commands as offered/;

    within(card).getByText(
      'Add the top pages of last week to the description of the refunds report',
    );
    expect(within(card).getAllByRole('listitem')).toHaveLength(5);
    expect(card.textContent).not.toMatch(limits);

    fireEvent.click(within(card).getByRole('button', { name: 'Show the full brief' }));
    expect(card.textContent).toMatch(limits);
    fireEvent.keyDown(card, { key: '2' });
    expect(pickedLabel()).toContain('Spawn a tester first');
    within(card).getByRole('button', { name: 'Continue' });
  });

  it('marks the waiting state with one warning dot and no rail, label or fill', () => {
    const { container } = renderCard();
    const card = screen.getByRole('group', { name: 'What comes next?' });

    expect(card.querySelectorAll('[data-testid="tone-bar"]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-decision] .bg-warning-mark')).toHaveLength(1);
    expect(card.innerHTML).not.toMatch(/text-warning|bg-warning\/|border-warning|bg-elevated/);
  });

  it('shows the choices as one radio group with Recommended as a tag on the first', () => {
    renderCard();
    const group = screen.getByRole('radiogroup', { name: 'What comes next?' });

    expect(within(group).getAllByRole('radio')).toHaveLength(4);
    expect(within(group).getAllByText('Recommended')).toHaveLength(1);
    expect(screen.getAllByRole('radio')[0]?.textContent).toContain('Recommended');
  });

  it('keeps the hint field behind Add a hint until asked and then focuses it', () => {
    renderCard();

    expect(screen.queryByRole('textbox', { name: 'Add a hint' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add a hint' }));

    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Add a hint' }));
    expect(screen.queryByRole('button', { name: 'Add a hint' })).toBeNull();
  });

  it('moves the pick with the arrow keys and keeps focus on the chosen chip', () => {
    renderCard();
    const [first, second] = screen.getAllByRole('radio');
    first?.focus();

    fireEvent.keyDown(first ?? document.body, { key: 'ArrowRight' });
    expect(pickedLabel()).toContain('Spawn a tester first');
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(second ?? document.body, { key: 'ArrowLeft' });
    expect(pickedLabel()).toContain('Start implementer');
  });

  it('sends the hint after it is opened and the Enter key is pressed in it', async () => {
    const port = vi.fn<DelegationDecisionPort>(async () => 'confirmed');
    registerDelegationDecisionPort({ port });
    renderCard();

    fireEvent.change(hintBox(), { target: { value: 'keep it small' } });
    fireEvent.keyDown(hintBox(), { key: 'Enter' });

    await waitFor(() =>
      expect(port).toHaveBeenCalledWith({
        delegationId: 'delegation-impl',
        decision: 'confirm',
        hint: 'keep it small',
      }),
    );
  });

  it('picks with the keys 1 to 3 inside the card and ignores them while the hint is typed in', () => {
    renderCard();
    const card = screen.getByRole('group', { name: 'What comes next?' });

    fireEvent.keyDown(card, { key: '2' });
    expect(pickedLabel()).toContain('Spawn a tester first');
    fireEvent.keyDown(card, { key: '3' });
    expect(pickedLabel()).toContain('Ask a reviewer to look');
    fireEvent.keyDown(hintBox(), { key: '1' });
    expect(pickedLabel()).toContain('Ask a reviewer to look');
    fireEvent.keyDown(card, { key: '1' });
    expect(pickedLabel()).toContain('Start implementer');
  });

  it('confirms the primary with the hint and without a model turn', async () => {
    const port = vi.fn<DelegationDecisionPort>(async () => 'confirmed');
    registerDelegationDecisionPort({ port });
    const sendTurn = mockSend();
    renderCard();

    fireEvent.change(hintBox(), { target: { value: 'keep the retry cap' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(port).toHaveBeenCalledOnce());
    expect(port).toHaveBeenCalledWith({
      delegationId: 'delegation-impl',
      decision: 'confirm',
      hint: 'keep the retry cap',
    });
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('declines first and then tells Auto the structured next step', async () => {
    const order: string[] = [];
    const port = vi.fn<DelegationDecisionPort>(async ({ decision }) => {
      order.push(decision);
      return 'declined';
    });
    registerDelegationDecisionPort({ port });
    const sendTurn = vi.fn(async () => {
      order.push('message');
      return SENT;
    });
    useAppStore.setState({ sendTurn });
    renderCard();

    fireEvent.keyDown(screen.getByRole('group', { name: 'What comes next?' }), { key: '2' });
    fireEvent.change(hintBox(), { target: { value: 'cover the idempotency path' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(sendTurn).toHaveBeenCalledOnce());
    expect(order).toEqual(['decline', 'message']);
    expect(port).toHaveBeenCalledWith({ delegationId: 'delegation-impl', decision: 'decline' });
    expect(sendTurn).toHaveBeenCalledWith({
      sessionId: FIXTURE_SESSION,
      agentId: FIXTURE_ROOT,
      content: 'Next step: tester\ncover the idempotency path',
    });
  });

  it('keeps one primary that reads Continue whichever option is picked, with the hint behind a press', () => {
    renderCard();

    expect(screen.getAllByRole('button', { name: 'Continue' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('radio', { name: /Spawn a tester first/ }));
    expect(screen.getAllByRole('button', { name: 'Continue' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Spawn a tester first/ })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Add a hint' })).toBeNull();
  });

  it('sends no message when the decline lost to another window', async () => {
    registerDelegationDecisionPort({ port: async () => 'lost' });
    const sendTurn = mockSend();
    renderCard();

    fireEvent.click(screen.getByRole('radio', { name: /Spawn a tester first/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await screen.findByText(/No longer open/);
    expect(sendTurn).not.toHaveBeenCalled();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('says the confirm lost and offers nothing more to press', async () => {
    registerDelegationDecisionPort({ port: async () => 'lost' });
    renderCard();

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await screen.findByText(/No longer open/);
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  });

  it('keeps the pick and the hint when the start fails and offers Retry on the same delegation', async () => {
    const port = vi
      .fn<DelegationDecisionPort>()
      .mockRejectedValueOnce(new Error('database is locked'))
      .mockResolvedValueOnce('confirmed');
    registerDelegationDecisionPort({ port });
    renderCard();

    fireEvent.change(hintBox(), { target: { value: 'small diff' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await screen.findByText(/database is locked/);
    expect(hintBox().getAttribute('value')).toBe('small diff');
    expect(pickedLabel()).toContain('Start implementer');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(port).toHaveBeenCalledTimes(2));
    expect(port).toHaveBeenLastCalledWith({
      delegationId: 'delegation-impl',
      decision: 'confirm',
      hint: 'small diff',
    });
  });

  it('keeps the card as Declined, Auto was not told when the message fails, and Tell Auto sends only the message', async () => {
    const port = vi.fn<DelegationDecisionPort>(async () => 'declined');
    registerDelegationDecisionPort({ port });
    const sendTurn = vi
      .fn()
      .mockRejectedValueOnce(new Error('no route to Auto'))
      .mockResolvedValueOnce(SENT);
    useAppStore.setState({ sendTurn });
    renderCard();

    fireEvent.click(screen.getByRole('radio', { name: /Spawn a tester first/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await screen.findByText('You declined the step, and the message to the Lead failed.');
    fireEvent.click(screen.getByRole('button', { name: 'Resend answer' }));

    await waitFor(() => expect(sendTurn).toHaveBeenCalledTimes(2));
    expect(port).toHaveBeenCalledOnce();
    expect(sendTurn).toHaveBeenLastCalledWith({
      sessionId: FIXTURE_SESSION,
      agentId: FIXTURE_ROOT,
      content: 'Next step: tester',
    });
    await waitFor(() =>
      expect(
        screen.queryByText('You declined the step, and the message to the Lead failed.'),
      ).toBeNull(),
    );
  });

  it('declines for Not now and tells nothing', async () => {
    const port = vi.fn<DelegationDecisionPort>(async () => 'declined');
    registerDelegationDecisionPort({ port });
    const sendTurn = mockSend();
    renderCard();

    fireEvent.click(screen.getByRole('radio', { name: 'Not now' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() =>
      expect(port).toHaveBeenCalledWith({ delegationId: 'delegation-impl', decision: 'decline' }),
    );
    expect(sendTurn).not.toHaveBeenCalled();
  });

  it('says so inline when no window can take the answer', async () => {
    registerDelegationDecisionPort({ port: null });
    renderCard();

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await screen.findByText(/can't take this answer/);
    screen.getByRole('button', { name: 'Retry' });
  });
});
