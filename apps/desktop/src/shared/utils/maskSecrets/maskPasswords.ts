type Params = {
  readonly text: string;
  readonly isAboutCode?: boolean;
};

const PASSWORD_VALUE =
  /(?<!\p{L})((?:password|passwort|kennwort|contrase[nñ]a|mot de passe|passcode|pin)[ \t]{0,3}(?:temporanea|temporary|provvisoria|provisoire|temporal)?[ \t]{0,3}[:=][ \t]{0,3}|(?:password|passwort|kennwort|contrase[nñ]a|mot de passe|passcode|pin)[ \t]{1,3}(?:is|[eè]|ist|est|es)[ \t]{1,3}(?=[^\s]{0,40}[\d!#$%^&*]))[^\s]{1,200}/giu;
const PLAIN_NUMBER = /^\d{1,9}[.,;:!?)]{0,3}$/;

export const maskPasswords = ({ text, isAboutCode = false }: Params): string =>
  text.replace(PASSWORD_VALUE, (found: string, lead: string) =>
    isAboutCode && PLAIN_NUMBER.test(found.slice(lead.length)) ? found : `${lead}[secret]`,
  );
