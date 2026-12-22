import { getCurrentWindow } from '@tauri-apps/api/window';
import { formatError } from '@goodboy/ui';
import { isTauriRuntime } from '../../../shared/lib/isTauriRuntime';

type ChangeParams = {
  readonly isInFront: boolean;
};

type Params = {
  readonly onChange: (params: ChangeParams) => void;
};

export const watchWindowInFront = ({ onChange }: Params): (() => void) => {
  if (!isTauriRuntime()) {
    const onFocus = (): void => onChange({ isInFront: true });
    const onBlur = (): void => onChange({ isInFront: false });
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
    };
  }
  const watching = getCurrentWindow().onFocusChanged(({ payload: isInFront }) =>
    onChange({ isInFront }),
  );
  watching.catch((error: unknown) =>
    console.warn(`window focus watch failed: ${formatError(error)}`),
  );
  return () => {
    void watching.then((stop) => stop()).catch(() => undefined);
  };
};
