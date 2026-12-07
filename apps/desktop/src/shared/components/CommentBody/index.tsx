import { ClampedProse, Markdown, type ClampLines } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { SessionMediaScope } from '../SessionMediaScope';

type Props = {
  readonly body: string;
  readonly isClamped?: boolean;
  readonly clampLines?: ClampLines;
  readonly sessionId?: SessionId | null;
};

const COMMENT_BODY_CLASS =
  'text-prose text-foreground [&_li]:text-prose [&_p]:text-prose [&_img]:max-h-80';

export const CommentBody = ({
  body,
  isClamped = false,
  clampLines = 3,
  sessionId = null,
}: Props) => {
  const text = body.trim();

  if (text === '') {
    return <p className="text-prose italic text-faint-foreground">(empty)</p>;
  }
  if (isClamped) {
    return <ClampedProse text={text} lines={clampLines} className={COMMENT_BODY_CLASS} />;
  }
  return (
    <SessionMediaScope sessionId={sessionId}>
      <Markdown text={text} className={COMMENT_BODY_CLASS} />
    </SessionMediaScope>
  );
};
