import { Check, Circle, Square, X } from '@goodboy/ui/icons';
import { ICON_SIZE, StatusDot } from '@goodboy/ui';
import type { RunMenuRow } from '../../runMenuGroupsOf';

type Props = {
  readonly glyph: NonNullable<RunMenuRow['lastRun']>['glyph'] | null;
};

export const RunMenuGlyph = ({ glyph }: Props) => {
  if (glyph === 'running') {
    return <StatusDot tone="info" size="sm" pulsing />;
  }
  if (glyph === 'passed') {
    return <Check size={ICON_SIZE.row} className="text-success" />;
  }
  if (glyph === 'failed') {
    return <X size={ICON_SIZE.row} className="text-danger" />;
  }
  if (glyph === 'stopped') {
    return <Square size={ICON_SIZE.row} className="text-faint-foreground" />;
  }
  return <Circle size={ICON_SIZE.row} className="text-faint-foreground" />;
};
