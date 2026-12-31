import { isRecord } from '@goodboy/types/helpers';
import { cutText } from '../../../shared/utils/maskSecrets/cutText';
import { maskWorkSecrets } from '../../../shared/utils/maskSecrets/maskWorkSecrets';
import { hasForeignLink } from '../../mail/work/hasForeignLink';
import { A_LINK_LEFT_OUT } from './A_LINK_LEFT_OUT';
import { BUG_LOOK_LIMITS } from './BUG_LOOK_LIMITS';
import type { BugAccount } from './bugLookTypes';
import { withoutLinks } from './withoutLinks';

type Params = { readonly told: unknown };

type LineParams = Params & { readonly max: number };

type TextParams = { readonly text: string };

const { names: MAX_NAMES, nameChars, accountChars } = BUG_LOOK_LIMITS;
const MAX_TOLD_NAMES = 100;

const toldLineOf = ({ told, max }: LineParams): string =>
  typeof told === 'string'
    ? cutText({
        text: withoutLinks({ text: maskWorkSecrets({ text: told }).replace(/\s+/g, ' ').trim() }),
        max,
      })
    : '';

const WORD = /[\p{L}\p{N}]/u;

const saysNothing = ({ text }: TextParams): boolean =>
  !WORD.test(text.replaceAll(A_LINK_LEFT_OUT, ''));

const isLinked = ({ text }: TextParams): boolean =>
  hasForeignLink({ text, allowed: '', isAboutCode: true });

export const bugAccountFrom = ({ told }: Params): BugAccount | null => {
  if (!isRecord(told)) {
    return null;
  }
  const happens = toldLineOf({ told: told['happens'], max: accountChars });
  const expected = toldLineOf({ told: told['expected'], max: accountChars });
  const when = toldLineOf({ told: told['when'], max: accountChars });
  const repeat = toldLineOf({ told: told['repeat'], max: accountChars });
  if (saysNothing({ text: happens })) {
    return null;
  }
  const asked = Array.isArray(told['names']) ? told['names'].slice(0, MAX_TOLD_NAMES) : [];
  const names = asked
    .filter((name: unknown) => typeof name === 'string' && !isLinked({ text: name }))
    .map((name: unknown) => toldLineOf({ told: name, max: nameChars }))
    .filter((name) => name !== '');
  return { happens, expected, when, repeat, names: [...new Set(names)].slice(0, MAX_NAMES) };
};
