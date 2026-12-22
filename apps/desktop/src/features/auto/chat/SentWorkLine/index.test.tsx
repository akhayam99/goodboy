// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { AgentId, SessionId } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { ObjectMenuContext } from '../../../actions/components/ObjectMenuProvider/objectMenuContext';
import { SentWorkLine } from '.';

afterEach(cleanup);

describe('SentWorkLine', () => {
  it('says the agent and the task, and opens that agent on click', () => {
    const onOpen = vi.fn();
    const agentId = brandId<AgentId>({ value: 'agent-impl' });
    render(
      <SentWorkLine
        sessionId={brandId<SessionId>({ value: 'session-1' })}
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

  it('opens the agent menu on right click', () => {
    const open = vi.fn();
    const agentId = brandId<AgentId>({ value: 'agent-impl' });
    render(
      <ObjectMenuContext.Provider value={{ open }}>
        <SentWorkLine
          sessionId={brandId<SessionId>({ value: 'session-1' })}
          work={{ key: 'k', agentId, name: 'Implementer', task: 'Retry', beforeMs: 1 }}
          onOpen={vi.fn()}
        />
      </ObjectMenuContext.Provider>,
    );
    fireEvent.contextMenu(screen.getByText('Implementer'));
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0]?.[0]).toMatchObject({
      target: { kind: 'agent', agentId },
    });
  });
});
