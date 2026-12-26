import { Button } from '@goodboy/ui';
import type { BranchPrimary, BranchStepVerbs } from '../../../branchPrimary';
import type { MergeBoxRow } from './mergeBox';
import { shownStepsOf } from './shownStepsOf';
import { StepVerb, type StepVerbControls } from './StepVerb';

export type RowVerbsProps = {
  readonly controls: StepVerbControls;
  readonly byStep: BranchStepVerbs;
  readonly replace: BranchPrimary | null;
  readonly isOffline: boolean;
  readonly onRead: () => void;
};

type Props = RowVerbsProps & {
  readonly row: MergeBoxRow;
};

export const RowVerbs = ({ row, controls, byStep, replace, isOffline, onRead }: Props) => {
  const shown = shownStepsOf({ row, byStep, isOffline });
  return (
    <>
      {row.glyph === 'fixes' && (
        <Button size="sm" variant="ghost" onClick={onRead}>
          Read them
        </Button>
      )}
      {row.id === 'online' && replace !== null && !isOffline && (
        <StepVerb step="bringIn" action={replace} controls={controls} target={null} />
      )}
      {shown.map(({ step, action }) => (
        <StepVerb
          key={step}
          step={step}
          action={action}
          controls={controls}
          target={row.verbTarget}
        />
      ))}
    </>
  );
};
