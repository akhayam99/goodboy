import { X } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, IconButton, Kbd } from '@goodboy/ui';
import type { Workflow } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { countNoun } from '../../../../shared/utils/countNoun';
import { START_KIND_COPY } from '../../startKind/startKindCopy';
import { liveStepsOf } from './liveStepsOf';

type Props = {
  readonly workflow: Workflow;
  readonly isDisabled: boolean;
  readonly onUse: () => void;
  readonly onHide: () => void;
};

const COPY = START_KIND_COPY.suggestion;

const Icon = CONCEPT_ICONS.workflows;

export const WorkflowSuggestion = ({ workflow, isDisabled, onUse, onHide }: Props) => {
  const count = liveStepsOf({ workflow }).length;
  return (
    <div role="group" aria-label={COPY.group} className="px-2 pb-2">
      <div className="flex min-w-0 items-center gap-2 rounded-md bg-subtle px-3 py-2 text-ui">
        <Icon size={ICON_SIZE.row} aria-hidden className="shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-muted-foreground">
          <span className="text-foreground">{workflow.name}</span>
          {` ${COPY.fits} · ${countNoun({ count, one: 'step' })}`}
        </span>
        <Button variant="quiet" size="xs" disabled={isDisabled} onClick={onUse}>
          {COPY.use}
          <Kbd look="cap">Tab</Kbd>
        </Button>
        <IconButton
          icon={X}
          size="xs"
          variant="ghost"
          label={COPY.hide}
          disabled={isDisabled}
          onClick={onHide}
        />
      </div>
    </div>
  );
};
