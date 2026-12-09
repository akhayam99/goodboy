// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { FlowHealth } from '@goodboy/db';
import { NAMES } from '../../../../../shared/utils/names';
import { FlowPanel } from '.';

afterEach(cleanup);

const HEALTH: FlowHealth = {
  medianSessionHours: 2,
  p90SessionHours: 6,
  medianQuestionHours: 1.5,
  answeredQuestions: 4,
  questionBlockedSessions: 2,
  staleQuestions: 1,
  failedAgents: 1,
  budgetAlerts: 1,
  sessions: [],
};

const renderFlow = () =>
  render(
    <FlowPanel
      sectionRef={{ current: null }}
      agentDurations={{
        data: {
          totalAgents: 2,
          byKind: [{ kind: 'implementer', agents: 2, medianHours: 1, p90Hours: 3 }],
        },
        error: null,
      }}
      flowHealth={{ data: HEALTH, error: null }}
      isLoading={false}
      onOpenSession={vi.fn()}
    />,
  );

describe('FlowPanel', () => {
  it('shows each number once, under one name', () => {
    renderFlow();

    expect(screen.getAllByText(NAMES.needsYou)).toHaveLength(1);
    expect(screen.queryByText('Median wall-clock')).toBeNull();
    expect(screen.queryByText('Blocked on a question')).toBeNull();
    expect(screen.queryByText('Waiting on open questions')).toBeNull();
    expect(screen.queryByText('Where flow blocks')).toBeNull();
    expect(screen.queryByText('Failed run agents')).toBeNull();
  });

  it('writes the budget alert count with the right plural', () => {
    renderFlow();

    screen.getByText('1 budget alert');
    screen.getByText('1 over a day');
  });

  it('names the duration columns once, not on every row', () => {
    renderFlow();

    expect(screen.getAllByText('Median')).toHaveLength(1);
    expect(screen.getAllByText('Slowest 10%')).toHaveLength(1);
    expect(screen.queryByText(/^median /)).toBeNull();
  });
});
