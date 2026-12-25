import {
  BrowserClipboardProvider,
  ClipboardAddon,
  type IClipboardProvider,
} from '@xterm/addon-clipboard';
import type { IDisposable, ITerminalAddon } from '@xterm/xterm';

const OSC_CLIPBOARD = 52;

const CLIPBOARD_QUERY = '?';

type Params = {
  readonly canCopy: () => boolean;
};

type Activate = ITerminalAddon['activate'];

type WriteText = IClipboardProvider['writeText'];

class OutputClipboardAddon implements ITerminalAddon {
  private readonly canCopy: Params['canCopy'];
  private readonly disposables: IDisposable[] = [];

  constructor({ canCopy }: Params) {
    this.canCopy = canCopy;
  }

  private readonly writeText: WriteText = async (selection, text) => {
    if (text === '' || !this.canCopy()) {
      return;
    }
    await new BrowserClipboardProvider().writeText(selection, text);
  };

  activate: Activate = (term) => {
    const copier = new ClipboardAddon(undefined, {
      readText: () => '',
      writeText: this.writeText,
    });
    copier.activate(term);
    const ignoredQuery = term.parser.registerOscHandler(
      OSC_CLIPBOARD,
      (data) => data.split(';')[1] === CLIPBOARD_QUERY,
    );
    this.disposables.push(copier, ignoredQuery);
  };

  dispose = (): void => {
    for (const disposable of this.disposables.splice(0)) {
      disposable.dispose();
    }
  };
}

export const outputClipboardAddon = ({ canCopy }: Params): ITerminalAddon =>
  new OutputClipboardAddon({ canCopy });
