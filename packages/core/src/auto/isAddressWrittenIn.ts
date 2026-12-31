import { writtenAddressesOf } from './writtenAddressesOf';

type Params = {
  readonly address: string;
  readonly text: string;
};

export const isAddressWrittenIn = ({ address, text }: Params): boolean => {
  const { href, protocol } = new URL(address);
  return writtenAddressesOf({ text, protocol }).some((url) => url.href === href);
};
