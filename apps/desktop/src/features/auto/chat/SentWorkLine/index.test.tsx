// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { AgentId } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { SentWorkLine } from '.';

afterEach(cleanup);

describe('SentWorkLine', () => {
  it('says the agent and the task, and opens that agent on click', () => {
    const onOpen = vi.fn();
    const agentId = brandId<AgentId>({ value: 'agent-impl' });
    render(
      <SentWorkLine
        work={{
          key: 'k',
          agentId,
          name: 'Implementer',
          task: 'Make the notify-relay retry idempotent',
          beforeMs: 1,
        }}
        onOpen={onOpen}
      />,
    );

    screen.getByText('Implementer');
    screen.getByText('Make the notify-relay retry idempotent');
    fireEvent.click(screen.getByRole('button', { name: /^Open Implementer/ }));
    expect(onOpen).toHaveBeenCalledWith(agentId);
  });
});
