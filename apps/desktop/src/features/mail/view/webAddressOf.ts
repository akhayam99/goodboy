type Params = { readonly text: string };

const MAX_ADDRESS = 4_000;
const WEB = /^https?:[/]{2}/i;

export const webAddressOf = ({ text }: Params): URL | null => {
  if (text.length > MAX_ADDRESS || !WEB.test(text)) {
    return null;
  }
  try {
    const url = new URL(text);
    return url.hostname === '' ? null : url;
  } catch {
    return null;
  }
};
