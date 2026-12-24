import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly languages: ReadonlyArray<string>;
};

export const voiceReplyDownload = ({ languages }: Params): Promise<unknown> =>
  invokeCommand<unknown>('voice_reply_model_download', { languages });
