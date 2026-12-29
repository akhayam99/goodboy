type Params = {
  readonly text: string;
};

const PING = /(?<![A-Za-z0-9_])(?:@|&#0{0,6}64;|&#x0{0,6}40;|&commat;)(?=\S)/gi;
const ORDER_LINE = /^[ \t]{0,8}\/(?=[a-z])/gimu;

export const harmlessTaskTextOf = ({ text }: Params): string =>
  text.replace(PING, '').replace(ORDER_LINE, '');
