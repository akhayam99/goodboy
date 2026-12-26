export const MAIL_CODE_SHAPE = [
  String.raw`\d(?:[ \u00a0]\d){3,7}`,
  String.raw`\d{3,4}[ \u00a0-]\d{3,4}`,
  String.raw`\d{3,8}`,
  String.raw`[A-Z0-9]{2,5}-[A-Z0-9]{2,5}`,
  String.raw`(?=[A-Z0-9]{0,7}\d)(?=[A-Z0-9]{0,7}[A-Z])[A-Z0-9]{5,8}`,
].join('|');
