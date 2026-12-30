import { askedCommandOf } from './askedCommandOf';
import { commandToolOf } from './commandToolOf';
import { onceGrantOf } from './onceGrantOf';
import { onceReachOf, onceWordsOf } from './onceReachOf';
import {
  actionNounOf,
  commandPrefix,
  oncePatternText,
  prefixRuleFor,
  toolClassOf,
} from './permissionActionPatterns';
import { ruleRefusalOf } from './ruleRefusalOf';

type Params = {
  readonly isWindows: boolean;
};

type Asked<TReader extends (params: never) => unknown> = Omit<Parameters<TReader>[0], 'isWindows'>;

const readerFor = ({ isWindows }: Params) => ({
  actionNounOf: ({ ...asked }: Asked<typeof actionNounOf>) => actionNounOf({ ...asked, isWindows }),
  askedCommandOf: ({ ...asked }: Asked<typeof askedCommandOf>) =>
    askedCommandOf({ ...asked, isWindows }),
  commandPrefix: ({ ...asked }: Asked<typeof commandPrefix>) =>
    commandPrefix({ ...asked, isWindows }),
  commandToolOf: ({ ...asked }: Asked<typeof commandToolOf>) =>
    commandToolOf({ ...asked, isWindows }),
  onceGrantOf: ({ ...asked }: Asked<typeof onceGrantOf>) => onceGrantOf({ ...asked, isWindows }),
  oncePatternText: ({ ...asked }: Asked<typeof oncePatternText>) =>
    oncePatternText({ ...asked, isWindows }),
  onceReachOf: ({ ...asked }: Asked<typeof onceReachOf>) => onceReachOf({ ...asked, isWindows }),
  onceWordsOf: ({ ...asked }: Asked<typeof onceWordsOf>) => onceWordsOf({ ...asked, isWindows }),
  prefixRuleFor: ({ ...asked }: Asked<typeof prefixRuleFor>) =>
    prefixRuleFor({ ...asked, isWindows }),
  ruleRefusalOf: ({ ...asked }: Asked<typeof ruleRefusalOf>) =>
    ruleRefusalOf({ ...asked, isWindows }),
  toolClassOf: ({ ...asked }: Asked<typeof toolClassOf>) => toolClassOf({ ...asked, isWindows }),
});

const ON_WINDOWS = readerFor({ isWindows: true });

const ON_MAC_AND_LINUX = readerFor({ isWindows: false });

export const askReaderOf = ({ isWindows }: Params): ReturnType<typeof readerFor> =>
  isWindows ? ON_WINDOWS : ON_MAC_AND_LINUX;
