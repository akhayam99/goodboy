import type { ModelState } from '../../../shared/speechModel/transcribeTypes';

type Params = {
  readonly state: ModelState;
};

export const isReplyVoiceOnItsWay = ({ state }: Params): boolean =>
  state === 'queued' || state === 'verifying' || state === 'downloading';
