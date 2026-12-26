import { REVIEW_SOURCE_LABEL } from '@goodboy/core/review-source';
import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../../../../actions/actionIntentOf';
import type { SessionId } from '@goodboy/types';
import type { RunGraphMade } from '../../../../../../auto/graph/runGraphTypes';
import { countWordOf } from '../../countWordOf';
import { openTarget } from '../../../../../../open/openTarget';

type Props = {
  readonly sessionId: SessionId;
  readonly made: RunGraphMade;
};

export const StoryMade = ({ sessionId, made }: Props) => {
  const { changedFileCount, changedTotals, isPushed, pullRequest, reportCount, questionCount } =
    made;
  const prUrl = pullRequest === null ? null : pullRequest.url;
  return (
    <ul className="flex flex-wrap items-center gap-x-default gap-y-tight">
      {changedFileCount > 0 ? (
        <li data-made="files">
          {countWordOf({ count: changedFileCount, noun: 'file' })}
          {changedTotals === null ? null : (
            <span className="tabular-nums">
              <span className="text-success">{` +${changedTotals.added}`}</span>
              <span className="text-danger">{` -${changedTotals.removed}`}</span>
            </span>
          )}
        </li>
      ) : null}
      {isPushed ? <li data-made="pushed">Pushed</li> : null}
      {pullRequest === null ? null : (
        <li data-made="pull-request">
          {prUrl === null ? (
            'Pull request'
          ) : (
            <Button
              variant="quiet"
              size="xs"
              intent={actionIntentOf({ verb: 'open' })}
              onClick={(event) =>
                void openTarget({
                  target: { kind: 'web', url: prUrl },
                  sessionId,
                  event,
                  place: 'outside',
                })
              }
            >
              {pullRequest.host === null
                ? 'Pull request'
                : `Pull request on ${REVIEW_SOURCE_LABEL[pullRequest.host]}`}
            </Button>
          )}
        </li>
      )}
      {reportCount > 0 ? (
        <li data-made="report">{countWordOf({ count: reportCount, noun: 'report' })}</li>
      ) : null}
      {questionCount > 0 ? (
        <li data-made="question" className="text-warning">
          {countWordOf({ count: questionCount, noun: 'question' })}
        </li>
      ) : null}
    </ul>
  );
};
