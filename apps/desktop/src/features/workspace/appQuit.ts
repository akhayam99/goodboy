import { getCurrentWebviewWindow, type WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { invokeCommand } from '../../shared/lib/invokeCommand';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';

const QUIT_ASK_EVENT = 'goodboy://quit-ask';
const QUIT_STOP_EVENT = 'goodboy://quit-stop';

type AskParams = {
  readonly count: number;
};

type ListenParams = {
  readonly onAsk: (params: AskParams) => void;
  readonly onStop: () => Promise<void>;
};

type StopParams = Pick<ListenParams, 'onStop'>;

const stopThenAnswer = async ({ onStop }: StopParams): Promise<void> => {
  try {
    await onStop();
  } catch (error) {
    console.warn('[window] stopping the agents before the quit failed', error);
  }
  await invokeCommand<void>('app_quit_stopped');
};

const appPage = (): WebviewWindow | null => {
  if (!isTauriRuntime()) {
    return null;
  }
  try {
    return getCurrentWebviewWindow();
  } catch {
    return null;
  }
};

export const listenAppQuit = async ({ onAsk, onStop }: ListenParams): Promise<() => void> => {
  const page = appPage();
  if (page === null) {
    return () => undefined;
  }
  const stops = await Promise.all([
    page.listen<AskParams>(QUIT_ASK_EVENT, ({ payload }) => {
      void invokeCommand<void>('app_quit_claim');
      onAsk({ count: payload.count });
    }),
    page.listen(QUIT_STOP_EVENT, () => void stopThenAnswer({ onStop })),
  ]);
  return () => {
    if (!isTauriRuntime()) {
      return;
    }
    stops.forEach((stop) => stop());
  };
};

export const confirmAppQuit = (): Promise<void> => invokeCommand<void>('app_quit_confirm');
