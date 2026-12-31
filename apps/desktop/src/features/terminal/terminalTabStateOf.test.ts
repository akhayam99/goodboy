// @vitest-environment node
import { brandId, type WorkspaceId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { TerminalTab, TerminalTabId } from '../../shared/types/terminal';
import { terminalTabStateOf } from './terminalTabStateOf';

const TAB: TerminalTab = {
  id: brandId<TerminalTabId>({ value: 'tab-harborline-dev' }),
  owner: {
    kind: 'workspace',
    workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
  },
  title: 'dev',
  cwd: null,
  status: 'running',
  createdAt: 0,
};

const stateAfter = ({ code }: { readonly code: number }) =>
  terminalTabStateOf({ tab: TAB, isBusy: false, exit: { code, command: 'pnpm dev' } });

describe('terminalTabStateOf', () => {
  it.each([0, 130, 143, -1_073_741_510])('is idle after a command that ended with %i', (code) => {
    expect(stateAfter({ code })).toBe('idle');
  });

  it.each([1, 137, 139, -1_073_741_819])(
    'has failed after a command that ended with %i',
    (code) => {
      expect(stateAfter({ code })).toBe('failed');
    },
  );
});
