import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { MicPermission } from '../voiceTypes';

export const voiceMicPermission = (): Promise<MicPermission> =>
  invokeCommand<MicPermission>('voice_mic_permission');
