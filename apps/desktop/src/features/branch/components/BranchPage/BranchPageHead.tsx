import type { ComponentProps } from 'react';
import { PANE_RHYTHM, cn } from '@goodboy/ui';
import type { PullRequestHost, PullRequestState } from '@goodboy/types';
import { branchFocusOf } from '../../branchFocusOf';
import { BranchHeader } from '../BranchHeader';
import { BranchStartLine } from '../BranchStartLine';
import { BranchTabStrip } from '../BranchTabStrip';
import { BranchTarget } from './BranchTarget';
import { ownPlaceOf } from './BranchTarget/ownPlaceOf';
import { BranchTabActionsSlot } from './BranchTabActionsSlot';

type Props = {
  readonly names: ReadonlyArray<string | null | undefined>;
  readonly focused: ReturnType<typeof branchFocusOf>;
  readonly pr: PullRequestState | null;
  readonly host: PullRequestHost;
  readonly start: ComponentProps<typeof BranchStartLine>['start'];
  readonly header: Omit<ComponentProps<typeof BranchHeader>, 'title' | 'isPath' | 'line'>;
  readonly strip: ComponentProps<typeof BranchTabStrip>;
  readonly onSlot: ComponentProps<typeof BranchTabActionsSlot>['onSlot'];
};

const CHANGE_BASE_ID = 'diff.changeBase';

export const BranchPageHead = ({
  names,
  focused,
  pr,
  host,
  start,
  header,
  strip,
  onSlot,
}: Props) => {
  const branchName = names.find((name) => name != null && name !== '') ?? '';
  const { diffControls } = header.controls;
  const branchLine = (
    <BranchTarget
      pr={pr}
      host={host}
      base={start.configuredBase ?? 'main'}
      startLine={<BranchStartLine start={start} />}
      ownPlace={ownPlaceOf(header.controls)}
      onChangeBase={
        diffControls.actions.some((action) => action.id === CHANGE_BASE_ID)
          ? () => diffControls.trigger({ actionId: CHANGE_BASE_ID })
          : null
      }
    />
  );
  return (
    <div className={cn('flex min-w-0 flex-col', PANE_RHYTHM.head.rows)}>
      <BranchHeader
        {...header}
        title={focused?.title ?? branchName}
        isPath={focused?.kind === 'file'}
        line={focused === null ? branchLine : focused.line}
      />
      <BranchTabStrip {...strip} />
      <BranchTabActionsSlot onSlot={onSlot} />
    </div>
  );
};
