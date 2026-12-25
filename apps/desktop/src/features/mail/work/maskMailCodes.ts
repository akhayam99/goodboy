type Params = { readonly text: string };

const CANDIDATE = /(?<![\p{L}\p{N}_])(?:\d{3,4}[ \u00a0-]\d{3,4}|\d{3,8})(?![\p{L}\p{N}_])/gu;
const CUE =
  /(?<!\p{L})(?:codes?|codic[ei]|otp|passcode|pin|2fa|one[- ]time|verification|verifica|password)(?!\p{L})/iu;
const PLAIN_CODE =
  /(?:error|status|exit|source|zip|postal|promo|discount|country|area|response)[ -]?codes?|codic[ei] (?:fiscale|sorgente|sconto|errore|postale|di errore)/giu;
const REACH = 80;

export const maskMailCodes = ({ text }: Params): string =>
  text.replace(CANDIDATE, (found: string, offset: number) => {
    const around = text
      .slice(Math.max(0, offset - REACH), offset + found.length + REACH)
      .replace(PLAIN_CODE, ' ');
    return CUE.test(around) ? '[code]' : found;
  });
