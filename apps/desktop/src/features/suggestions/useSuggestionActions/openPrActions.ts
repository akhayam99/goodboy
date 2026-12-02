import type { MountId, SessionId } from '@goodboy/types';
import { stopCancellable } from '../../../shared/lib/processCancel/stopCancellable';
import { NAMES } from '../../../shared/utils/names';
import { scribeKeyOf } from '../../../store/slices/scribe/scribeKeyOf';
import type {
  OpenScribePullRequestInput,
  RequestScribeInput,
  StopScribeInput,
} from '../../../store/slices/scribe/types';
import type { ScribeRequestState } from '../types';
import type { SuggestionActions } from '.';

type ScribeKeyParams = {
  readonly key: string;
};

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly scribe: ScribeRequestState | null;
  readonly requestScribe: (input: RequestScribeInput) => Promise<string>;
  readonly openScribePullRequest: (input: OpenScribePullRequestInput) => Promise<void>;
  readonly stopScribe: (input: StopScribeInput) => Promise<void>;
  readonly isScribeCreating: (input: ScribeKeyParams) => boolean;
};

const STOP_IN_OTHER_WINDOW = 'It is running in another window.';

export const openPrActions = ({
  sessionId,
  mountId,
  scribe,
  requestScribe,
  openScribePullRequest,
  stopScribe,
  isScribeCreating,
}: Params): SuggestionActions => {
  const key = scribeKeyOf({ mountId, kind: 'pr' });
  if (scribe === 'creating') {
    return {
      primary: null,
      onDismiss: null,
      stop: {
        label: 'Stop',
        ariaLabel: 'Stop opening the pull request',
        failureTitle: "Couldn't stop opening the pull request",
        run: async () => {
          const isStopped = await stopCancellable({ key });
          if (!isStopped && isScribeCreating({ key })) {
            throw new Error(STOP_IN_OTHER_WINDOW);
          }
        },
      },
    };
  }
  if (scribe === 'writing') {
    return {
      primary: null,
      onDismiss: null,
      stop: {
        label: 'Stop',
        ariaLabel: 'Stop writing the pull request text',
        failureTitle: "Couldn't stop the writing",
        run: () => stopScribe({ key }),
      },
    };
  }
  return {
    primary: {
      label: NAMES.openPullRequest,
      shortLabel: NAMES.openPullRequest,
      isDisabled: false,
      failureTitle: "Couldn't open the pull request",
      run: async () => {
        if (scribe === 'ready') {
          await openScribePullRequest({ key });
          return;
        }
        await requestScribe({
          sessionId,
          mountId,
          task: { kind: 'pr', closedPrNumber: null, references: [], isDraft: false, base: null },
        });
      },
    },
    onDismiss: null,
  };
};
