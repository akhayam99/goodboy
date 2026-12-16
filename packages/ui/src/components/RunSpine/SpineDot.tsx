import { cn } from '../../cn';
import { ICON_SIZE } from '../../iconSize';
import { MessageCircleQuestionMark } from '../../icons';
import type { Tone } from '../../tint';
import { StatusDot } from '../StatusDot';
import { SPINE_LANE_X_PX, SPINE_RING_PX } from './spineLayout';
import type { SpineLane } from './spineTypes';

export type SpineDotTone = 'fact' | 'ok' | 'bad' | 'warn' | 'neutral' | 'question';

export type SpineDotProps = {
  readonly tone: SpineDotTone;
  readonly lane: SpineLane;
  readonly label?: string;
};

const TONE_OF: Record<Exclude<SpineDotTone, 'question'>, Tone> = {
  fact: 'neutral',
  ok: 'success',
  bad: 'danger',
  warn: 'warning',
  neutral: 'neutral',
};

const POSITION = 'absolute top-1/2 -translate-x-1/2 -translate-y-1/2';

export const SpineDot = ({ tone, lane, label }: SpineDotProps) => {
  const left = SPINE_LANE_X_PX[lane];
  if (tone === 'question') {
    return (
      <span
        {...(label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
        data-spine-dot="question"
        style={{ left, width: SPINE_RING_PX, height: SPINE_RING_PX }}
        className={cn(
          POSITION,
          'inline-flex items-center justify-center rounded-full bg-background text-warning',
        )}
      >
        <MessageCircleQuestionMark size={ICON_SIZE.notice} weight="bold" aria-hidden />
      </span>
    );
  }
  return (
    <span data-spine-dot={tone} style={{ left }} className={POSITION}>
      <StatusDot
        tone={TONE_OF[tone]}
        size={tone === 'fact' ? 'md' : 'sm'}
        {...(label === undefined ? {} : { ariaLabel: label })}
      />
    </span>
  );
};
