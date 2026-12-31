import type { BrowserStepReason, BrowserStepWhat } from '@goodboy/types';

type Params = {
  readonly what: BrowserStepWhat;
  readonly reason: BrowserStepReason;
  readonly fileCount: number;
};

const thingOf = ({ what }: Pick<Params, 'what'>): string => {
  if (what === 'click') {
    return 'the button';
  }
  if (what === 'follow') {
    return 'the link';
  }
  return what === 'open' || what === 'scroll' || what === 'read' ? 'the page' : 'the field';
};

export const stepFailureOf = ({ what, reason, fileCount }: Params): string => {
  switch (reason) {
    case 'gone':
      return `${thingOf({ what })} was gone`;
    case 'changed':
      return 'the page changed';
    case 'moved':
      return 'the page moved on';
    case 'covered':
      return `something covered ${thingOf({ what })}`;
    case 'notTypable':
      return "the text didn't go in";
    case 'focusMoved':
      return 'the page moved to another field';
    case 'noOption':
      return 'that option was not there';
    case 'slow':
    case 'noAnswer':
      return 'the page was slow';
    case 'signIn':
      return 'the page asked to sign in';
    case 'away':
      return 'the tab was on another site';
    case 'never':
      return 'only you can do that';
    case 'fileRefused':
      return fileCount === 1 ? "that file can't go there" : "one of the files can't go there";
    case 'noFileField':
      return 'no file field was in sight';
    case 'notFileField':
      return "that isn't the file field";
    case 'oneFileOnly':
      return 'that field takes one file';
    case 'disabled':
      return `${thingOf({ what })} was off`;
    case 'uploadFailed':
      return 'the upload failed';
    case 'uploadUnfinished':
      return 'the upload never finished';
    case 'fileTurnedDown':
      return `the page turned down the ${fileCount === 1 ? 'file' : 'files'}`;
    case 'stillUploading':
      return 'the page was still uploading';
    case 'nothingNew':
      return 'the page showed nothing new';
    default: {
      const exhaustive: never = reason;
      return exhaustive;
    }
  }
};
