import type { IntegrationGlyphProvider } from '../../../shared/components/IntegrationGlyph';
import type { StudioPlace } from '../../../store';

export const isAppScopeOverlay = ({ overlay }: { readonly overlay: StudioPlace }): boolean => {
  switch (overlay.kind) {
    case 'settings':
    case 'guide':
    case 'changelog':
      return true;
    case 'addWorkspace':
    case 'workflow':
    case 'inbox':
    case 'impact':
    case 'notifications':
    case 'chat':
    case 'calendar':
    case 'yourList':
    case 'calendarMeeting':
    case 'terminal':
    case 'browser':
    case 'monitoring':
    case 'connections':
      return false;
    default: {
      const unreachable: never = overlay;
      return unreachable;
    }
  }
};

type FooterPlace = 'link' | 'guide' | 'inbox' | 'workflows' | 'settings' | 'impact' | 'changelog';

export type FooterTarget = {
  readonly place: FooterPlace | null;
  readonly tool: IntegrationGlyphProvider | null;
};
