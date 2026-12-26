import type { Agent } from '@goodboy/types';
import { useTranscriptTrim } from '../../../hooks/useTranscriptTrim';
import { TrimmedTranscriptNotice } from './TrimmedTranscriptNotice';

type Props = {
  readonly agent: Agent | null;
};

export const TrimmedTranscriptStart = ({ agent }: Props) => {
  const trim = useTranscriptTrim({ agent });
  if (trim.kind !== 'trimmed') {
    return null;
  }
  return (
    <li>
      <TrimmedTranscriptNotice title="The start of this transcript is no longer stored" />
    </li>
  );
};
