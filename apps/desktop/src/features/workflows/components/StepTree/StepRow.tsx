import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { GripVertical } from '@goodboy/ui/icons';
import {
  cn,
  ICON_SIZE,
  Reveal,
  Tooltip,
  WORK_META_COLUMN,
  WorkMeta,
  WorkNode,
  StatusDot,
} from '@goodboy/ui';
import type { EffortLevel } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';
import type { StepDraft } from '../../engine';
import { WEIGHT_LABEL } from '../../engine/WEIGHT_LABEL';
import { EFFORT_LABEL } from '../../../chat/utils/chat-constants';
import { ROLE_LABEL, type AgentKind } from '../../../session/agent-kind';
import { AgentKindChip } from '../../../../shared/components/AgentKindChip';

import { StepTreeGutter } from './StepTreeGutter';
import type { StepLaneSpan } from './StepTreeLane';

type Props = {
  readonly step: StepDraft;
  readonly ordinal: number;
  readonly kind: AgentKind;
  readonly weight: WeightClass;
  readonly effort: EffortLevel | null;
  readonly span: StepLaneSpan;
  readonly identityIndex: number;
  readonly isExpanded: boolean;
  readonly isEdited: boolean;
  readonly isDragging: boolean;
  readonly disabled: boolean;
  readonly editor: ReactNode;
  readonly onToggle: () => void;
  readonly onStartDrag: (event: PointerEvent) => void;
  readonly onMoveUp: () => void;
  readonly onMoveDown: () => void;
};

export const StepRow = ({
  step,
  ordinal,
  kind,
  weight,
  effort,
  span,
  identityIndex,
  isExpanded,
  isEdited,
  isDragging,
  disabled,
  editor,
  onToggle,
  onStartDrag,
  onMoveUp,
  onMoveDown,
}: Props) => {
  const displayName = step.name.trim() === '' ? ROLE_LABEL[step.role] : step.name.trim();

  const onGripKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      onMoveUp();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      onMoveDown();
    }
  };

  return (
    <li className={cn('flex min-w-0 gap-2', isDragging && 'opacity-40')} data-plan-step={step.key}>
      <StepTreeGutter
        span={span}
        identityIndex={identityIndex}
        node={
          <WorkNode
            state="queued"
            mark={{ kind: 'index', value: String(ordinal) }}
            label={`Step ${ordinal}, not started`}
          />
        }
      />
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col rounded-lg border',
          isExpanded ? 'border-border-soft bg-subtle' : 'border-transparent',
        )}
      >
        <div
          className={cn(
            'group/plan-row flex h-8 min-w-0 items-center gap-2 rounded-md pr-1 transition-colors',
            !isExpanded && 'hover:bg-hover',
          )}
        >
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={isExpanded}
            aria-label={`Step ${ordinal}: ${displayName}`}
            className="flex h-full min-w-0 flex-1 items-center gap-tight rounded-md pl-2 text-left"
          >
            <AgentKindChip kind={kind} label={ROLE_LABEL[step.role]} />
            <span
              className={cn(
                'min-w-0 truncate text-body text-foreground',
                isExpanded && 'font-medium',
              )}
            >
              {displayName}
            </span>
            {isEdited ? (
              <span className="inline-flex shrink-0 items-center">
                <StatusDot size="sm" tone="warning" />
                <span className="sr-only">Edited</span>
              </span>
            ) : null}
          </button>
          <WorkMeta
            isPlanned
            routing={
              <span
                data-testid="step-weight"
                className="min-w-0 truncate text-meta text-muted-foreground"
              >
                {effort === null
                  ? WEIGHT_LABEL[weight]
                  : `${WEIGHT_LABEL[weight]} · ${EFFORT_LABEL[effort]}`}
              </span>
            }
          />
          <span className={WORK_META_COLUMN.menu}>
            <Tooltip content="Reorder">
              <button
                type="button"
                onPointerDown={onStartDrag}
                onKeyDown={onGripKeyDown}
                disabled={disabled}
                aria-label={`Reorder step ${ordinal} (drag or arrow keys)`}
                className="inline-flex size-6 cursor-grab touch-none items-center justify-center rounded-md text-faint-foreground hover:bg-hover hover:text-foreground active:cursor-grabbing disabled:cursor-not-allowed"
              >
                <GripVertical size={ICON_SIZE.control} aria-hidden />
              </button>
            </Tooltip>
          </span>
        </div>
        <Reveal open={isExpanded}>{editor}</Reveal>
      </div>
    </li>
  );
};
