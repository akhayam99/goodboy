import { getCurrentWebviewWindow, type WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { invokeCommand } from '../../shared/lib/invokeCommand';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';

const QUIT_ASK_EVENT = 'goodboy://quit-ask';
const QUIT_STOP_EVENT = 'goodboy://quit-stop';

type AskParams = {
  readonly count: number;
};

type AskPayload = AskParams & {
  readonly id: number;
};

type StopResult = {
  readonly stillRunning: number;
};

type ListenParams = {
  readonly onAsk: (params: AskParams) => void;
  readonly onStop: () => Promise<StopResult>;
};

type StopParams = Pick<ListenParams, 'onStop'>;

const stopThenAnswer = async ({ onStop }: StopParams): Promise<void> => {
  try {
    const { stillRunning } = await onStop();
    if (stillRunning > 0) {
      return;
    }
    await invokeCommand<void>('app_quit_stopped');
  } catch (error) {
    console.warn('[window] stopping the agents before the quit failed', error);
  }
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
    page.listen<AskPayload>(QUIT_ASK_EVENT, ({ payload }) => {
      void invokeCommand<void>('app_quit_claim', { id: payload.id });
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

type HeldParams = {
  readonly count: number;
};

export const tellQuitHeld = async ({ count }: HeldParams): Promise<void> => {
  if (appPage() === null) {
    return;
  }
  await invokeCommand<void>('app_quit_held', { count }).catch((error: unknown) => {
    console.warn('[window] the quit was not told about an answer that waits', error);
  });
};

export const confirmAppQuit = (): Promise<void> => invokeCommand<void>('app_quit_confirm');
