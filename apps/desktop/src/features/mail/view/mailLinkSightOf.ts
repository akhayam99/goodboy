import { imitatedSiteOf } from './imitatedSiteOf';
import { isForwardingLink } from './isForwardingLink';
import type { MailLinkRef, MailLinkSender, MailLinkSight } from './mailProseTypes';
import { registrableDomainOf } from './registrableDomainOf';
import { shownHostOf } from './shownHostOf';
import { webAddressOf } from './webAddressOf';
import { wordsHostsOf } from './wordsHostsOf';

type Params = {
  readonly link: MailLinkRef;
  readonly sender: MailLinkSender;
};

type HostParams = { readonly host: string };

const NUMBERS = /^(?:\d{1,3}\.){3}\d{1,3}$|^\[/;
const ENCODED_NAME = /(?:^|\.)xn--/;
const DELICATE = /log-?in|sign-?in|account|password|token|verif|confirm|pay|checkout|invoice/i;

const siteOf = ({ host }: HostParams): string =>
  NUMBERS.test(host) ? host : registrableDomainOf({ domain: host });

export const mailLinkSightOf = ({ link, sender }: Params): MailLinkSight | null => {
  const url = webAddressOf({ text: link.address });
  if (url === null) {
    return null;
  }
  const bareHost = url.hostname.replace(/\.$/, '');
  const host = shownHostOf({ host: url.host });
  const site = siteOf({ host: bareHost });
  const senderSite = registrableDomainOf({ domain: sender.domain });
  const isSenderSite = sender.domain !== '' && site === senderSite;
  const isOwn = isSenderSite && sender.isTrusted;
  if (url.username !== '' || url.password !== '') {
    return {
      tone: 'warning',
      host,
      note: `goes to ${host}`,
      reason: 'The address starts with another name and hides the real site.',
    };
  }
  const shown = wordsHostsOf({ words: link.words ?? '' }).find(
    (candidate) => siteOf({ host: candidate }) !== site,
  );
  if (shown !== undefined) {
    return {
      tone: 'warning',
      host,
      note: `goes to ${host}`,
      reason: `The words say ${shownHostOf({ host: shown })}, the link goes to another site.`,
    };
  }
  if (NUMBERS.test(bareHost)) {
    return {
      tone: 'warning',
      host,
      note: `${host}, no site name`,
      reason: 'The link goes to a number, not to a site with a name.',
    };
  }
  const imitated = isOwn
    ? null
    : imitatedSiteOf({ host: bareHost, path: url.pathname, senderSite });
  if (imitated !== null) {
    return {
      tone: 'warning',
      host,
      note: `${host}, looks like ${imitated}`,
      reason: `The name looks like ${imitated}, but it isn't one of their known sites.`,
    };
  }
  if (ENCODED_NAME.test(bareHost)) {
    return {
      tone: 'warning',
      host,
      note: `${host}, unusual letters`,
      reason: 'The name of the site has letters that can look like others.',
    };
  }
  const isPlain = url.protocol === 'http:';
  if (isPlain && (url.search !== '' || DELICATE.test(url.pathname))) {
    return {
      tone: 'warning',
      host,
      note: `${host}, not encrypted`,
      reason: 'Others on the network can read what you see and write there.',
    };
  }
  if (isForwardingLink({ url, host: bareHost })) {
    return {
      tone: 'through',
      host,
      note: link.words === null ? null : `through ${host}`,
      reason: 'This site counts the click and sends you on. The last site is unknown.',
    };
  }
  if (isOwn) {
    return { tone: 'same', host, note: null, reason: 'Same site as the sender.' };
  }
  return {
    tone: 'other',
    host,
    note: link.words === null ? null : host,
    reason: isSenderSite ? "Can't confirm who sent this mail." : 'Not the site of the sender.',
  };
};
