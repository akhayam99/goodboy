// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PlanPartBlock } from '.';
import type { PlanPartRow } from '../../../planPartRows';

afterEach(cleanup);

const rowOf = (touches: ReadonlyArray<string>): PlanPartRow => ({
  index: 0,
  clusterId: null,
  after: [],
  title: 'Add the retry guard',
  instructions: 'Guard the retry path in notify-relay.',
  doneWhen: [],
  touches,
  node: { state: 'queued', label: 'Queued' },
  agentId: null,
  model: null,
  effort: null,
});

describe('PlanPartBlock', () => {
  it('says a part lists no files instead of claiming it touches every file', () => {
    render(
      <PlanPartBlock row={rowOf([])}>
        <span>Part</span>
      </PlanPartBlock>,
    );

    screen.getByText('Lists no files');
    expect(screen.queryByText('Touches every file')).toBeNull();
  });

  it('opens the files it folded', () => {
    const touches = ['a', 'b', 'c', 'd', 'e'].map((name) => `notify-relay/src/retry/${name}.ts`);
    render(
      <PlanPartBlock row={rowOf(touches)}>
        <span>Part</span>
      </PlanPartBlock>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show 3 more' }));

    screen.getByRole('button', { name: 'Show fewer' });
    expect(screen.getByRole('group', { name: 'Part 1 touches' }).textContent).toContain(
      'notify-relay/src/retry/e.ts',
    );
  });
});
