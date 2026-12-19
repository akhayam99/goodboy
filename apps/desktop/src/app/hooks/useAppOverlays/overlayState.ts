import type { IntegrationGlyphProvider } from '../../../shared/components/IntegrationGlyph';
import type { StudioPlace } from '../../../store';

export const isAppScopeOverlay = ({ overlay }: { readonly overlay: StudioPlace }): boolean => {
  switch (overlay.kind) {
    case 'settings':
    case 'guide':
    case 'changelog':
      return true;
    case 'addWorkspace':
    case 'inbox':
    case 'impact':
    case 'notifications':
    case 'chat':
    case 'calendar':
    case 'workspace':
    case 'voice':
    case 'yourList':
    case 'calendarMeeting':
    case 'connections':
      return false;
    default: {
      const unreachable: never = overlay;
      return unreachable;
    }
  }
};

type FooterPlace = 'link' | 'guide' | 'inbox' | 'settings' | 'impact' | 'changelog';

export type FooterTarget = {
  readonly place: FooterPlace | null;
  readonly tool: IntegrationGlyphProvider | null;
};
