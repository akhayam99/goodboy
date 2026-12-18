import { invokeCommand } from '../../../shared/lib/invokeCommand';

export const voiceEngineWarm = (): Promise<void> => invokeCommand<void>('voice_engine_warm');
