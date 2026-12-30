import { useMemo } from 'react';
import { slackSceneAnswers, type SlackSceneVariant } from './slackSceneAnswers';
import { ToolFrameScene } from './ToolFrameScene';

type Props = {
  readonly variant: SlackSceneVariant;
};

const TO_PASTE: ReadonlyArray<string> = ['Create it in Slack'];
const APP = 'xapp-stand-in-key';

export const SlackConnectScene = ({ variant }: Props) => {
  const answers = useMemo(() => slackSceneAnswers({ variant }), [variant]);
  return (
    <ToolFrameScene
      tool="slack"
      answers={answers}
      hasPaste={variant !== 'open' && variant !== 'paste'}
      {...(variant === 'app' && { pasted: APP })}
      {...(variant === 'paste' && { clicks: TO_PASTE })}
    />
  );
};
