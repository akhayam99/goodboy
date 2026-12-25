// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { AgentStatusIcon } from '.';
import { describeAgentStatus } from '../../../agent-status';
import { stateDescription } from '../../../../../shared/utils/statePresentation';

afterEach(cleanup);

describe('AgentStatusIcon', () => {
  it('exposes the running status to assistive technology', () => {
    render(<AgentStatusIcon status="running" />);

    const name = stateDescription({ presentation: describeAgentStatus({ status: 'running' }) });
    screen.getByRole('img', { name });
  });

  it('never leaves a status readable by colour alone', () => {
    render(<AgentStatusIcon status="skipped" />);

    const name = screen.getByRole('img').getAttribute('aria-label') ?? '';
    expect(name).toContain('Skipped');
    expect(name).toContain('nothing ran for this step');
  });

  it('keeps a stopped agent calm and a blocked agent a warning', () => {
    expect(describeAgentStatus({ status: 'stopped' }).tone).toBe('neutral');
    expect(describeAgentStatus({ status: 'blocked' }).tone).toBe('warning');
    expect(describeAgentStatus({ status: 'stopped' }).icon).not.toBe(
      describeAgentStatus({ status: 'blocked' }).icon,
    );
  });
});
