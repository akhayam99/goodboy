import { useEffect, useState } from 'react';
import { LogPane } from '../../../../../../features/session/central/log/LogPane';
import { seedActivityAutoRun } from '../../activity/seedActivityAutoRun';
import { ShellFrame } from '../../shellChrome';
import { ATTN_NOISE_SESSION, seedAttnNoiseScene } from './attnNoiseSeed';

export const AttnNoiseSeenScene = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedAttnNoiseScene();
    seedActivityAutoRun({ sessionId: ATTN_NOISE_SESSION.id, hasQuestion: false });
    setIsReady(true);
  }, []);

  if (!isReady) {
    return null;
  }

  return (
    <ShellFrame session={ATTN_NOISE_SESSION} main={<LogPane session={ATTN_NOISE_SESSION} />} />
  );
};
