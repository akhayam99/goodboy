import type { ComponentProps } from 'react';
import { PANE_RHYTHM, cn } from '@goodboy/ui';
import type { PullRequestHost, PullRequestState } from '@goodboy/types';
import { pullRequestKindOf } from '../../../../shared/utils/pullRequestKind';
import type { PullRequestTitleEdit } from '../../hooks/usePullRequestTitleEdit';
import { pullRequestNumberLabel } from '../../pullRequestNumberLabel';
import { requestNounLabel } from '../../requestNounLabel';
import type { RequestVerdict } from '../../requestVerdictOf';
import { BranchHeader } from '../BranchHeader';
import { BranchStartLine } from '../BranchStartLine';
import { BranchTabStrip } from '../BranchTabStrip';
import { PullRequestTitle } from '../PullRequestTab/PullRequestTitle';
import { BranchHeadLine } from './BranchHeadLine';
import { BranchTarget } from './BranchTarget';
import { ownPlaceOf } from './BranchTarget/ownPlaceOf';
import { BranchTabActionsSlot } from './BranchTabActionsSlot';
import { BranchTitleNote } from './BranchTitleNote';

type Props = {
  readonly names: ReadonlyArray<string | null | undefined>;
  readonly pr: PullRequestState | null;
  readonly host: PullRequestHost;
  readonly verdict: RequestVerdict | null;
  readonly titleEdit: PullRequestTitleEdit;
  readonly start: ComponentProps<typeof BranchStartLine>['start'];
  readonly header: Omit<ComponentProps<typeof BranchHeader>, 'title' | 'line'>;
  readonly strip: ComponentProps<typeof BranchTabStrip>;
  readonly onSlot: ComponentProps<typeof BranchTabActionsSlot>['onSlot'];
};

const CHANGE_BASE_ID = 'diff.changeBase';

export const BranchPageHead = ({
  names,
  pr,
  host,
  verdict,
  titleEdit,
  start,
  header,
  strip,
  onSlot,
}: Props) => {
  const branchName = names.find((name) => name != null && name !== '') ?? '';
  const { diffControls } = header.controls;
  const target = (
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
        title={
          pr === null || pr.title.trim() === '' ? (
            branchName
          ) : (
            <PullRequestTitle title={pr.title} edit={titleEdit} noun={requestNounLabel({ host })} />
          )
        }
        line={
          pr === null || verdict === null ? (
            target
          ) : (
            <BranchHeadLine
              state={pullRequestKindOf({ state: pr.state, isDraft: pr.isDraft })}
              verdict={verdict}
              number={pullRequestNumberLabel({ host, number: pr.number })}
              branch={pr.headBranch === '' ? branchName : pr.headBranch}
              target={target}
            />
          )
        }
      />
      <BranchTitleNote edit={titleEdit} />
      <BranchTabStrip {...strip} />
      <BranchTabActionsSlot onSlot={onSlot} />
    </div>
  );
};
