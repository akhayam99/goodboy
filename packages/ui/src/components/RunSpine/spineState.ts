import {
  Check,
  Clock,
  Hand,
  Lock,
  MessageCircleQuestionMark,
  Minus,
  Pause,
  Square,
  X,
  type IconGlyph,
} from '../../icons';

export const SPINE_STATES = [
  'done',
  'failed',
  'needsYou',
  'running',
  'queued',
  'refused',
  'stopped',
  'blocked',
  'needsApproval',
  'skipped',
  'paused',
  'timedOut',
] as const;

export type SpineState = (typeof SPINE_STATES)[number];

export type SpineRingShape = 'solid' | 'dashed' | 'arc' | 'bare';

type SpineStateDrawing = {
  readonly shape: SpineRingShape;
  readonly icon: IconGlyph | null;
  readonly iconSize: number;
  readonly textClass: string;
  readonly strokeClass: string;
};

export const SPINE_STATE_DRAWING = {
  done: {
    shape: 'solid',
    icon: Check,
    iconSize: 12,
    textClass: 'text-success',
    strokeClass: 'stroke-success',
  },
  failed: {
    shape: 'solid',
    icon: X,
    iconSize: 12,
    textClass: 'text-danger',
    strokeClass: 'stroke-danger',
  },
  needsYou: {
    shape: 'bare',
    icon: MessageCircleQuestionMark,
    iconSize: 20,
    textClass: 'text-warning',
    strokeClass: 'stroke-warning',
  },
  running: {
    shape: 'arc',
    icon: null,
    iconSize: 12,
    textClass: 'text-info',
    strokeClass: 'stroke-info',
  },
  queued: {
    shape: 'dashed',
    icon: null,
    iconSize: 12,
    textClass: 'text-faint-foreground',
    strokeClass: 'stroke-faint-foreground',
  },
  refused: {
    shape: 'solid',
    icon: Minus,
    iconSize: 12,
    textClass: 'text-danger',
    strokeClass: 'stroke-danger-edge',
  },
  stopped: {
    shape: 'solid',
    icon: Square,
    iconSize: 10,
    textClass: 'text-muted-foreground',
    strokeClass: 'stroke-muted-foreground',
  },
  blocked: {
    shape: 'solid',
    icon: Lock,
    iconSize: 12,
    textClass: 'text-faint-foreground',
    strokeClass: 'stroke-faint-foreground',
  },
  needsApproval: {
    shape: 'bare',
    icon: Hand,
    iconSize: 18,
    textClass: 'text-warning',
    strokeClass: 'stroke-warning',
  },
  skipped: {
    shape: 'dashed',
    icon: Minus,
    iconSize: 12,
    textClass: 'text-faint-foreground',
    strokeClass: 'stroke-faint-foreground',
  },
  paused: {
    shape: 'solid',
    icon: Pause,
    iconSize: 12,
    textClass: 'text-muted-foreground',
    strokeClass: 'stroke-muted-foreground',
  },
  timedOut: {
    shape: 'solid',
    icon: Clock,
    iconSize: 12,
    textClass: 'text-danger',
    strokeClass: 'stroke-danger',
  },
} as const satisfies Record<SpineState, SpineStateDrawing>;
