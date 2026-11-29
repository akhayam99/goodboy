import type { TranscribeView } from './callChipTranscribeTypes';
import type { ChipCall } from './callChipTypes';
import { useCallChipView } from './hooks/useCallChipView';

type ShowFailedParams = {
  readonly call: ChipCall;
  readonly error: unknown;
};

type Props = {
  readonly onShowFailed: (params: ShowFailedParams) => void;
  readonly transcribe: TranscribeView | null;
  readonly canTranscribe: boolean;
};

export const CallChipViewSync = ({ onShowFailed, transcribe, canTranscribe }: Props) => {
  useCallChipView({ onShowFailed, transcribe, canTranscribe });
  return null;
};
