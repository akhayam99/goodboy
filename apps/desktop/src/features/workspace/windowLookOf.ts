import { LogicalPosition } from '@tauri-apps/api/dpi';
import type { WebviewOptions } from '@tauri-apps/api/webview';
import type { ScrollBarStyle, WindowOptions } from '@tauri-apps/api/window';
import type { ProviderPlatform } from '@goodboy/types';

type WindowLook = Pick<
  WindowOptions,
  | 'titleBarStyle'
  | 'hiddenTitle'
  | 'trafficLightPosition'
  | 'scrollBarStyle'
  | 'minHeight'
  | 'preventOverflow'
> &
  Pick<WebviewOptions, 'useHttpsScheme'>;

type Params = {
  readonly platform: ProviderPlatform;
};

const [FLUENT_OVERLAY] = ['fluentOverlay'].filter(
  (style): style is ScrollBarStyle => style === 'fluentOverlay',
);

const PLAIN: WindowLook = {};

const LOOKS = new Map<ProviderPlatform, WindowLook>([
  [
    'darwin',
    {
      titleBarStyle: 'overlay',
      hiddenTitle: true,
      trafficLightPosition: new LogicalPosition(14, 22),
    },
  ],
  [
    'win32',
    {
      scrollBarStyle: FLUENT_OVERLAY,
      useHttpsScheme: false,
      minHeight: 600,
      preventOverflow: true,
    },
  ],
]);

export const windowLookOf = ({ platform }: Params): WindowLook => LOOKS.get(platform) ?? PLAIN;
