import { cutText } from './cutText';
import { maskKeys } from './maskKeys';

type Params = { readonly text: string };

const MAX_READ = 20_000;

export const maskReadKeys = ({ text }: Params): string =>
  maskKeys({ text: cutText({ text, max: MAX_READ }) });
