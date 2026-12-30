import { SPARE_ASK } from './SPARE_ASK';
import { spareAsks } from './spareAsks';
import { voiceWarmPool } from './voiceWarmPool';

export const closeVoiceSpare = (): void => {
  spareAsks.cancel({ key: SPARE_ASK });
  voiceWarmPool.close();
};
