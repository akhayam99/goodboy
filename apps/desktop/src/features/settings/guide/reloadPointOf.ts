import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { isOffered } from '../../../shared/platform/isOffered';

type ReloadPoint = {
  readonly term: string;
  readonly desc: string;
};

export const reloadPointOf = (): ReloadPoint =>
  isOffered({ thing: 'menuBar' })
    ? {
        term: 'Menu bar and reload',
        desc: `The macOS menu bar carries every key. ${shortcutGlyphs('view.reload')} reloads where you are: the Browser tab when it has the keyboard, else the session. Reload Goodboy in the View menu reloads the whole app.`,
      }
    : { term: 'Reload', desc: `${shortcutGlyphs('view.reload')} reloads the session you are in.` };
