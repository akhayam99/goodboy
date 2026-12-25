import type { InvokeHandlers } from '../invokeMock';

type OpenCall = {
  readonly args: { readonly sessionId: string; readonly url: string };
};

type SaveCall = {
  readonly args: {
    readonly id: string;
    readonly owner: Readonly<Record<string, string>>;
    readonly url: string;
    readonly title: string;
  };
};

type Handlers = {
  readonly handlers: InvokeHandlers;
  readonly opened: ReadonlyArray<string>;
};

export const browserTabHandlersOf = (): Handlers => {
  const opened: string[] = [];
  return {
    opened,
    handlers: {
      browser_tab_rows_list: [],
      browser_tab_open: ({ args }: OpenCall) => {
        opened.push(args.url);
        return {
          id: `live-${opened.length}`,
          sessionId: args.sessionId,
          url: args.url,
          title: '',
          state: 'live',
          isShown: false,
          hiddenSinceMs: null,
          openerId: null,
          isPasskeyBlocked: false,
        };
      },
      browser_tab_row_save: ({ args }: SaveCall) => ({
        id: args.id,
        sessionId: args.owner['sessionId'] ?? null,
        projectId: args.owner['projectId'] ?? null,
        workspaceId: args.owner['workspaceId'] ?? null,
        url: args.url,
        title: args.title,
        position: 0,
        createdAt: 1,
        updatedAt: 1,
      }),
    },
  };
};
