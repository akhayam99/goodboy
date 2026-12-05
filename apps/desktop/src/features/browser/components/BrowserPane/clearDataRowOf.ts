import type { MenuConfirm } from '@goodboy/ui';
import type { BrowserDataScope } from '../../types';

type Params = {
  readonly host: string | null;
  readonly extraHosts: ReadonlyArray<string>;
  readonly isWholeStore: boolean;
  readonly clear: (params: ScopeParams) => void;
};

type ScopeParams = {
  readonly scope: BrowserDataScope;
};

type SelectParams = {
  readonly clear: (params: ScopeParams) => void;
};

type ClearDataRow = {
  readonly label: string;
  readonly confirm: MenuConfirm;
  readonly onSelect: (choice: string | null) => void;
};

const LABEL = 'Clear browser data';
const LOSS = 'Open tabs close and reopen, so unsaved form text is lost.';
const EVERYTHING = `Cookies, storage and cache of every site in this workspace go. Signs you out of all of them. ${LOSS}`;

const selectOf =
  ({ clear }: SelectParams) =>
  (choice: string | null): void =>
    clear({ scope: choice === 'site' ? 'site' : 'everything' });

export const clearDataRowOf = ({ host, extraHosts, isWholeStore, clear }: Params): ClearDataRow => {
  const onSelect = selectOf({ clear });
  if (isWholeStore || host === null) {
    return {
      label: LABEL,
      onSelect,
      confirm: {
        role: 'danger',
        title: LABEL,
        description: EVERYTHING,
        confirmLabel: LABEL,
      },
    };
  }
  const site = host;
  return {
    label: LABEL,
    onSelect,
    confirm: {
      role: 'danger',
      title: LABEL,
      description: EVERYTHING,
      confirmLabel: LABEL,
      options: [
        {
          id: 'site',
          label: `This site, ${site}`,
          description: `Cookies, storage and cache of ${extraHosts.length === 0 ? 'this site' : 'these sites'} go. Other sites keep their data. ${LOSS}`,
          ...(extraHosts.length === 0
            ? {}
            : {
                notes: [
                  `${site}, this site`,
                  ...extraHosts.map((extra) => `${extra}, a sign-in this tab went through`),
                ],
              }),
        },
        { id: 'everything', label: 'Everything', description: EVERYTHING },
      ],
    },
  };
};
