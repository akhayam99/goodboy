import { hasForeignLink } from '../../mail/work/hasForeignLink';
import { A_LINK_LEFT_OUT } from './A_LINK_LEFT_OUT';

type Params = { readonly text: string };

export const withoutLinks = ({ text }: Params): string =>
  text
    .split(/(\s+)/)
    .map((word) =>
      hasForeignLink({ text: word, allowed: '', isAboutCode: true }) ? A_LINK_LEFT_OUT : word,
    )
    .join('');
