// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PlanWithCount } from '@goodboy/types';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../../actions/components/ObjectMenuProvider';
import { PLAN_FIXTURE_SESSION } from '../../../../../test/planFixtures';
import { seedPlanDrawer, type PlanDrawerSeed } from '../../../../../test/planDrawerFixtures';
import type { ArtifactListRow as Row } from '../../../artifactListRows';
import { ListGrid } from '@goodboy/ui';
import { ArtifactWorkRow } from './index';
import { ARTIFACTS_GRID_COLUMNS } from '../artifactsGridColumns';

type RowOfParams = {
  readonly plan: PlanWithCount;
  readonly group: Row['group'];
};

const rowOf = ({ plan, group }: RowOfParams): Row => ({
  id: `artifact:${plan.id}`,
  target: { kind: 'artifact', artifactId: plan.id },
  kind: 'plan',
  title: plan.title,
  state: null,
  group,
  at: plan.createdAt,
  deletedAt: null,
  partCount: 0,
  parts: [],
  runBy: null,
  isPlanRunning: false,
  isFaint: false,
});

const renderRow = (seed: PlanDrawerSeed, group: Row['group'] = 'needs') => {
  const { plan } = seedPlanDrawer(seed);
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <ListGrid label="Artifacts" columns={ARTIFACTS_GRID_COLUMNS}>
          <ArtifactWorkRow
            row={rowOf({ plan, group })}
            rowKey={`artifact:${plan.id}`}
            sessionId={PLAN_FIXTURE_SESSION}
            isPartsOpen={false}
            onTogglePartsOf={() => undefined}
            onOpenRow={() => undefined}
          />
        </ListGrid>
      </ObjectMenuProvider>
    </ToastProvider>,
  );
};

const primary = (name: string): HTMLElement => screen.getByRole('button', { name });

afterEach(cleanup);

describe('the primary of a plan row follows the plan rule', () => {
  it('is Run plan, filled, for a session plan', () => {
    renderRow({ run: 'none' });

    expect(primary('Run plan').getAttribute('data-filled')).toBe('true');
  });

  it('has no button on a row outside Needs you: the opened plan and right click hold its verbs', () => {
    renderRow({ run: 'none' }, 'ready');

    expect(screen.queryByRole('button', { name: 'Run plan' })).toBeNull();
  });

  it('has no primary for a plan that already ran', () => {
    renderRow({ status: 'consumed' });

    expect(screen.queryByRole('button', { name: 'Approve and start Implement' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Run plan' })).toBeNull();
  });
});

describe('an artifact row shows one action', () => {
  it('has no Delete button on the row', () => {
    renderRow({ run: 'none' });

    expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull();
  });

  it('keeps Delete in the right click menu of the row', () => {
    renderRow({ run: 'none' });

    fireEvent.contextMenu(screen.getByRole('button', { name: /^Plan / }));

    screen.getByRole('menuitem', { name: /^Delete\b/ });
  });

  it('draws no kind column: the glyph says it', () => {
    renderRow({ run: 'none' });

    expect(screen.queryByTestId('artifact-row-kind')).toBeNull();
  });
});

describe('an artifact row asks beside its button', () => {});

describe('an artifact row opens its parts from the initial cell', () => {
  it('puts the chevron before the title and toggles the parts from it', () => {
    const { plan } = seedPlanDrawer({ run: 'none' });
    const onTogglePartsOf = vi.fn();
    const base = rowOf({ plan, group: 'ready' });
    const row: Row = {
      ...base,
      partCount: 2,
      parts: [
        { index: 0, title: 'Add the ledger', nodeState: 'done', nodeLabel: 'Done' },
        { index: 1, title: 'Wire the webhook', nodeState: 'queued', nodeLabel: 'Queued' },
      ],
    };
    render(
      <ToastProvider>
        <ObjectMenuProvider>
          <ListGrid label="Artifacts" columns={ARTIFACTS_GRID_COLUMNS}>
            <ArtifactWorkRow
              row={row}
              rowKey={row.id}
              sessionId={PLAN_FIXTURE_SESSION}
              isPartsOpen={false}
              onTogglePartsOf={onTogglePartsOf}
              onOpenRow={() => undefined}
            />
          </ListGrid>
        </ObjectMenuProvider>
      </ToastProvider>,
    );

    const toggle = screen.getByRole('button', { name: `Show parts of ${row.title}` });
    const titleCell = toggle.closest('[data-artifact-row-title]');
    expect(titleCell?.firstElementChild).toBe(toggle);
    fireEvent.click(toggle);
    expect(onTogglePartsOf).toHaveBeenCalledWith(row.id);
  });
});
