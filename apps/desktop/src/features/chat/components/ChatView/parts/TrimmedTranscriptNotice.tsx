import { Notice } from '@goodboy/ui';

type Props = {
  readonly title: string;
};

export const TrimmedTranscriptNotice = ({ title }: Props) => (
  <Notice
    tone="info"
    placement="transcript"
    title={title}
    body="Goodboy deletes the transcript of an archived session after a while, to save space."
  />
);
