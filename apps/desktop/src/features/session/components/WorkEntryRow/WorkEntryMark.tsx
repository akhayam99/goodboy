import { ICON_SIZE, Ring, StatusDot, cn, tintClasses } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { pullRequestStateToneOf } from '../../../branch/pullRequestStateToneOf';
import type { WorkEntry } from '../../work/workTypes';

type Props = {
  readonly entry: Pick<WorkEntry, 'state' | 'results' | 'rows'>;
};

const RING_PX = 16;

export const WorkEntryMark = ({ entry }: Props) => {
  const { state, results, rows } = entry;
  if (state === 'needsYou') {
    const Icon = CONCEPT_ICONS.questions;
    return <Icon size={ICON_SIZE.notice} className={tintClasses('warning').icon} />;
  }
  if (state === 'running') {
    return <Ring size={RING_PX} fraction={null} isIndeterminate tone="info" />;
  }
  if (state === 'notOk') {
    const Icon = CONCEPT_ICONS.runFailed;
    return <Icon size={ICON_SIZE.notice} className={tintClasses('danger').icon} />;
  }
  if (state === 'stopped') {
    return <StatusDot tone="neutral" size="sm" />;
  }
  const request = results.requests.at(-1);
  if (request !== undefined) {
    const { icon: Icon, iconClass } = pullRequestStateToneOf({ state: request.state ?? 'open' });
    return <Icon size={ICON_SIZE.notice} className={cn(iconClass)} />;
  }
  const artifact = results.artifacts.at(-1);
  if (artifact !== undefined) {
    const Icon = CONCEPT_ICONS[artifact.kind];
    return <Icon size={ICON_SIZE.notice} className="text-muted-foreground" />;
  }
  if (rows.length > 0) {
    const Icon = CONCEPT_ICONS.runDone;
    return <Icon size={ICON_SIZE.notice} className={tintClasses('success').icon} />;
  }
  return <StatusDot tone="neutral" size="sm" />;
};
