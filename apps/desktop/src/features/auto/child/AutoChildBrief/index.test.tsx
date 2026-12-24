// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { MessageAttachment } from '@goodboy/types';
import { aDelegation } from '../../testing/autoViewFixtures';
import { delegationCardOf } from '../../chat/delegationCardOf';
import type { GivenSnapshotItem } from '../../chat/launchSnapshotOf';
import { providerIdOf } from '../../../../shared/utils/providerIdOf';
import { AutoChildBrief } from '.';

const LONG_TASK =
  'The included list inside the Northwind drawer card has no list styling, so the bullets hang outside the card. Make them sit inside the card, aligned with its content, and report the classes and the check results.';

const GIVEN: ReadonlyArray<GivenSnapshotItem> = [
  { kind: 'result', ref: 'result-1', label: 'Scout result', detail: null },
  { kind: 'artifact', ref: 'artifact-1', label: 'Retry audit', detail: null },
];

type ShowParams = {
  readonly images?: ReadonlyArray<MessageAttachment>;
  readonly task: string;
  readonly headTitle?: string;
  readonly fellBackFrom?: string;
  readonly doneWhen?: string;
  readonly given?: ReadonlyArray<GivenSnapshotItem> | null;
};

const show = ({
  task,
  doneWhen,
  given = null,
  images = [],
  headTitle = 'Implementer 5',
  fellBackFrom,
}: ShowParams) => {
  const delegation = aDelegation({ key: 'impl', role: 'implementer', state: 'running' });
  const card = delegationCardOf({
    isReplaced: false,
    isLeadActive: false,
    delegation: {
      ...delegation,
      request: { ...delegation.request, task, ...(doneWhen === undefined ? {} : { doneWhen }) },
    },
    childAgent: null,
  });
  render(
    <AutoChildBrief
      headTitle={headTitle}
      card={fellBackFrom === undefined ? card : { ...card, model: fellBackFrom }}
      routing={{
        provider: providerIdOf({ value: card.provider }),
        model: card.model,
        effort: card.effort,
        route: null,
      }}
      images={images}
      given={given}
    />,
  );
};

afterEach(cleanup);

describe('the brief at the top of an Auto child page', () => {
  it('folds a long task and its done-when line until More opens them, and Less folds them again', () => {
    show({ task: LONG_TASK, doneWhen: 'The bullets sit inside the card.' });

    const more = screen.getByRole('button', { name: 'More' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText(/The bullets sit inside the card/)).toBeNull();
    fireEvent.click(more);
    const less = screen.getByRole('button', { name: 'Less' });
    expect(less.getAttribute('aria-expanded')).toBe('true');
    screen.getByText(/The bullets sit inside the card/);
    fireEvent.click(less);
    expect(screen.queryByText(/The bullets sit inside the card/)).toBeNull();
  });

  it('shows a short task whole, with no More', () => {
    show({ task: 'Fix the retry in payments-api.' });

    expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  });

  it('says the given files on one line that opens the list', () => {
    show({ task: 'Fix the retry in payments-api.', given: GIVEN });

    expect(screen.queryByRole('list', { name: 'Given to the agent' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '2 files given' }));
    const list = screen.getByRole('list', { name: 'Given to the agent' });
    expect(list.textContent).toContain('Scout result');
    expect(list.textContent).toContain('Retry audit');
  });

  it('names the first images it received and counts the rest', () => {
    const images: ReadonlyArray<MessageAttachment> = Array.from({ length: 7 }, (_, index) => ({
      id: `image-${index}`,
      kind: 'image',
      fileName: `northwind-${index}.png`,
      mimeType: 'image/png',
      relPath: `northwind-${index}.png`,
    }));
    show({ task: 'Fix the retry in payments-api.', images });

    const list = screen.getByRole('list', { name: /Images the .* passed on/ });
    expect(list.textContent).toContain('northwind-0.png');
    expect(list.textContent).toContain('northwind-3.png');
    expect(list.textContent).not.toContain('northwind-4.png');
    expect(list.textContent).toContain('+3');
  });

  it('lists no more than a few given files and counts the rest', () => {
    const given: ReadonlyArray<GivenSnapshotItem> = Array.from({ length: 8 }, (_, index) => ({
      kind: 'image',
      ref: `image-${index}`,
      label: `harborline-${index}.png`,
      detail: null,
    }));
    show({ task: 'Fix the retry in payments-api.', given });

    fireEvent.click(screen.getByRole('button', { name: '8 files given' }));
    const list = screen.getByRole('list', { name: 'Given to the agent' });
    expect(list.textContent).toContain('harborline-4.png');
    expect(list.textContent).not.toContain('harborline-5.png');
    expect(list.textContent).toContain('+3');
  });

  it('draws nothing when the head already says the task and the model', () => {
    show({
      task: 'Fix the retry in payments-api.',
      headTitle: 'Implementer 5 · Fix the retry in payments-api',
    });

    expect(screen.queryByRole('region', { name: 'The task' })).toBeNull();
    expect(document.body.textContent).toBe('');
  });

  it('keeps a longer ask, and leaves the model of the head out', () => {
    show({ task: LONG_TASK, headTitle: 'Implementer 5 · The included list inside the Northwind…' });

    const block = screen.getByRole('region', { name: 'The task' });
    expect(block.textContent).toContain('report the classes and the check results');
    expect(block.querySelector('[data-attribution]')).toBeNull();
  });

  it('keeps the attached files and the done-when line of a task the head says', () => {
    show({
      task: 'Fix the retry in payments-api.',
      headTitle: 'Implementer 5 · Fix the retry in payments-api',
      doneWhen: 'One credit per retry.',
      given: GIVEN,
    });

    const block = screen.getByRole('region', { name: 'The task' });
    expect(block.querySelector('[data-auto-child-task]')).toBeNull();
    expect(block.textContent).toContain('Done when: One credit per retry.');
    expect(screen.getByRole('button', { name: '2 files given' })).toBeDefined();
  });

  it('keeps the model line when the app moved the work from another model', () => {
    show({
      task: 'Fix the retry in payments-api.',
      headTitle: 'Implementer 5 · Fix the retry in payments-api',
      fellBackFrom: 'claude-haiku-4-5',
    });

    expect(document.querySelector('[data-attribution]')?.textContent).toContain('→');
  });
});
