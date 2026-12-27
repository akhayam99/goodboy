import { ICON_SIZE, TruncatedText, cn } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { countNoun } from '../../../../../shared/utils/countNoun';
import { pullRequestStateToneOf } from '../../../../branch/pullRequestStateToneOf';
import type { WorkResults } from '../../../work/workTypes';

type Props = {
  readonly results: WorkResults;
};

export const TrailResults = ({ results }: Props) => {
  const request = results.requests.at(-1);
  if (request !== undefined) {
    const { icon: Icon, iconClass } = pullRequestStateToneOf({ state: request.state ?? 'none' });
    return (
      <>
        <Icon size={ICON_SIZE.row} aria-hidden className={cn(iconClass)} />
        <span className="tabular-nums">{request.label}</span>
      </>
    );
  }
  const report = results.reports.at(-1);
  if (report !== undefined) {
    const Icon = CONCEPT_ICONS.report;
    return (
      <>
        <Icon size={ICON_SIZE.row} aria-hidden />
        <TruncatedText className="min-w-0">{report.title}</TruncatedText>
      </>
    );
  }
  if (results.files === null) {
    return null;
  }
  const Icon = CONCEPT_ICONS.diff;
  return (
    <>
      <Icon size={ICON_SIZE.row} aria-hidden />
      <span className="tabular-nums">{countNoun({ count: results.files.count, one: 'file' })}</span>
    </>
  );
};
