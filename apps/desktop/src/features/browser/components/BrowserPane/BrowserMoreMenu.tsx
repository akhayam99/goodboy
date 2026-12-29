import { AppWindow, ChevronDown, Code, Link2, Trash2 } from '@goodboy/ui/icons';
import {
  AnchoredPopover,
  ICON_SIZE,
  MENU_MAX_WIDTH,
  MenuTriggerButton,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  useDropdown,
  type MenuEntry,
} from '@goodboy/ui';
import { useEffect } from 'react';
import { AppMenuList } from '../../../actions/AppMenuList';
import { ObjectOverflowMenu } from '../../../actions/ObjectOverflowMenu';
import { isOffered } from '../../../../shared/platform/isOffered';
import type { BrowserPaneModel } from '../../types';
import { browserClearRowsOf } from './browserClearRowsOf';
import { browserDevelopRowsOf } from './browserDevelopRowsOf';
import { browserMoreOffOf } from './browserMoreRows';
import { browserTabRowsOf } from './browserTabRowsOf';
import { clearDataRowOf } from './clearDataRowOf';
import { SiteDataPanel } from './SiteDataPanel';
import { devicePresetOf } from '../../devicePresets';
import { browserTabTargetOf } from './browserTabTargetOf';

type Props = {
  readonly model: BrowserPaneModel;
};

const OMIT_CLOSE: ReadonlyArray<string> = ['browserTab.close'];
const MENU_LABEL = 'Page menu';
const PANEL_LABEL = 'Site data';

export const BrowserMoreMenu = ({ model }: Props) => {
  const dropdown = useDropdown({
    width: 'min-w-[200px]',
    maxWidth: MENU_MAX_WIDTH,
    expectedHeight: 240,
    expectedWidth: 260,
  });
  const panel = useDropdown({
    width: POPOVER_WIDTH_CLASS.wide,
    expectedHeight: 320,
    expectedWidth: POPOVER_WIDTH_PX.wide,
  });
  const panelRef = panel.popupRef;
  const isPanelOpen = panel.open;
  useEffect(() => {
    if (isPanelOpen) {
      panelRef.current?.focus();
    }
  }, [isPanelOpen, panelRef]);
  const shown = model.shown;
  const isOff = browserMoreOffOf({
    hasAddress: model.address !== '',
    hasTab: shown !== null,
    hasView: model.hasShownView,
    isPinShown: shown?.isPin === true,
    canOpenOutside: model.canOpenOutside,
  });
  const clearData = clearDataRowOf({
    host: model.siteHost,
    extraHosts: model.siteTrail,
    workspace: model.workspaceName,
    isWholeStore: !isOffered({ thing: 'browserPageTools' }),
    clear: model.clearData,
  });
  const entries: ReadonlyArray<MenuEntry> = [
    ...(model.figmaLink.isShown
      ? [
          {
            kind: 'item' as const,
            key: 'linkFigmaFrame',
            label: 'Link this frame to the session',
            icon: Link2,
            isDisabled: !model.figmaLink.canLink,
            hint: model.figmaLink.canLink ? null : 'Select a frame first',
            onSelect: model.figmaLink.link,
          },
        ]
      : []),
    {
      kind: 'item',
      key: 'thisTab',
      label: 'This tab',
      icon: AppWindow,
      children: browserTabRowsOf({ model, isOff }),
      onSelect: () => undefined,
    },
    {
      kind: 'item',
      key: 'develop',
      label: 'Develop',
      icon: Code,
      hint: isOff.isWidthOff ? null : devicePresetOf({ id: model.devicePreset }).label,
      children: browserDevelopRowsOf({ model, isOff, onShowSiteData: panel.toggle }),
      onSelect: () => undefined,
    },
    { kind: 'separator', key: 'clear-end' },
    {
      kind: 'item',
      key: 'clearData',
      label: 'Clear data',
      icon: Trash2,
      children: browserClearRowsOf({ clearData, isOff }),
      onSelect: () => undefined,
    },
  ];

  return (
    <AnchoredPopover
      dropdown={panel}
      role="dialog"
      ariaLabel={PANEL_LABEL}
      tabIndex={-1}
      anchorClassName="shrink-0"
      trigger={
        shown === null ? (
          <AnchoredPopover
            dropdown={dropdown}
            trigger={
              <MenuTriggerButton
                label={MENU_LABEL}
                tooltip={MENU_LABEL}
                isOpen={dropdown.open}
                size="compact"
                onClick={() => {
                  panel.close();
                  dropdown.toggle();
                }}
              >
                <ChevronDown size={ICON_SIZE.row} aria-hidden />
              </MenuTriggerButton>
            }
          >
            <AppMenuList label={MENU_LABEL} entries={entries} onClose={dropdown.close} />
          </AnchoredPopover>
        ) : (
          <ObjectOverflowMenu
            target={browserTabTargetOf({ model, tab: shown.tab, isPin: shown.isPin })}
            label={MENU_LABEL}
            tooltip={MENU_LABEL}
            trigger={<ChevronDown size={ICON_SIZE.row} aria-hidden />}
            anchorKey={`browser-tab:${shown.tab.id}`}
            omit={OMIT_CLOSE}
            footer={entries}
            onOpen={panel.close}
          />
        )
      }
    >
      {model.siteRecords.canList ? (
        <SiteDataPanel
          siteRecords={model.siteRecords}
          passkeys={model.passkeys}
          readKey={model.shownLiveId}
        />
      ) : null}
    </AnchoredPopover>
  );
};
