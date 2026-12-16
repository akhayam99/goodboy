// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { AgentEvent, AgentEventPart } from '../../../../../auto/graph/agentEventTypes';
import { StoryDid } from './StoryDid';

type RowParams = {
  readonly rowKey: string;
};

type EventParams = RowParams & {
  readonly key: string;
  readonly text: string;
};

const subjectOf = ({ rowKey }: RowParams): AgentEventPart => ({
  kind: 'agent',
  noun: 'Implementer',
  number: '2.1',
  rowKey,
  agentId: null,
});

const eventOf = ({ key, rowKey, text }: EventParams): AgentEvent => ({
  key,
  kind: 'changed_files',
  atMs: Date.UTC(2026, 9, 13, 12, 4),
  tone: 'neutral',
  requestIndex: 0,
  subjectKey: rowKey,
  subjectAgentId: null,
  otherAgentIds: [],
  parts: [subjectOf({ rowKey }), { kind: 'text', text }],
  detail: null,
});

afterEach(cleanup);

describe('the Did lines of an agent story', () => {
  it('drops the agent own name from its lines', () => {
    render(
      <StoryDid
        ownRowKey="row-impl"
        events={[eventOf({ key: 'one', rowKey: 'row-impl', text: 'changed 2 files, not pushed' })]}
      />,
    );

    expect(screen.queryByText('changed 2 files, not pushed')).not.toBeNull();
    expect(screen.queryByText(/Implementer 2\.1/)).toBeNull();
  });

  it('keeps the subject when the line belongs to another row', () => {
    render(
      <StoryDid
        ownRowKey="row-lead"
        events={[eventOf({ key: 'two', rowKey: 'row-impl', text: 'said ok' })]}
      />,
    );

    expect(screen.queryByText('Implementer 2.1 said ok')).not.toBeNull();
  });
});
