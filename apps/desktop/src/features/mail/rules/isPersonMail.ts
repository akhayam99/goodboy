import { hasCompanyName } from './hasCompanyName';
import { hasOwnAddress } from './hasOwnAddress';
import { MAIL_ROLE_ADDRESS } from './MAIL_ROLE_ADDRESS';
import { mailClosingOf } from './mailClosingOf';
import { mailMoneyStateOf } from './mailMoneyStateOf';
import { mailNamePartsOf } from './mailNamePartsOf';
import type { MailItem } from './mailRuleTypes';
import { MAIL_WORDS } from './mailWords';
import { PERSONAL_MAIL_DOMAINS } from './PERSONAL_MAIL_DOMAINS';

type Params = {
  readonly mail: MailItem;
  readonly isWrittenTo: boolean;
  readonly isAnswer: boolean;
};

type Sign = readonly [isSeen: boolean, points: number];

type SignsParams = { readonly signs: ReadonlyArray<Sign> };

const COMPANY_POINTS = 4;
const MANY_LINKS = 8;
const SOME_LINKS = 4;
const FEW_LINKS = 2;
const LINK = /https?:\/\/[^\s<>"')\]]{1,2000}/gi;
const FIRST_PERSON =
  /(?<!\p{L})(?:I(?:['’](?:m|d|ve|ll)| am| was| saw| would| have| need| wrote| read)|[Mm]i chiamo|[Ss]ono \p{Lu}\p{Ll}{1,30}|[Vv]olevo|[Vv]orrei|[Hh]o (?:visto|letto|trovato)|[Ii]ch (?:bin|habe|möchte|würde)|[Jj]e (?:suis|voudrais|vous)|[Mm]e llamo|[Qq]uer[ií]a)(?!\p{L})/u;
const MACHINE_SUBJECTS = [
  MAIL_WORDS.invoice,
  MAIL_WORDS.receipt,
  MAIL_WORDS.unpaid,
  MAIL_WORDS.order,
  MAIL_WORDS.act,
];

const pointsOf = ({ signs }: SignsParams): number =>
  signs.reduce((sum, [isSeen, points]) => sum + (isSeen ? points : 0), 0);

export const isPersonMail = ({ mail, isWrittenTo, isAnswer }: Params): boolean => {
  const { from, headers, subject } = mail;
  const isShared = MAIL_ROLE_ADDRESS.shared.test(from.address);
  const isCampaignAddress = MAIL_ROLE_ADDRESS.campaign.test(from.address);
  if (isAnswer || (isWrittenTo && !isShared && !isCampaignAddress)) {
    return true;
  }
  const text = mailClosingOf({ text: mail.text });
  const links = new Set(text.match(LINK) ?? []).size;
  const isCompany = hasCompanyName({ from });
  const nameLength = mailNamePartsOf({ from }).words.length;
  const isUnattended = MAIL_WORDS.noReply.test(text);
  const isLeavable = MAIL_WORDS.unsubscribe.test(text);
  const isCampaign = MAIL_WORDS.campaign.test(subject);
  const isMoved = mailMoneyStateOf({ mail }) === 'moved';
  const isByHand = links === 0 && MAIL_WORDS.ask.test(text);
  const isPaying = isMoved && !isByHand && (isCompany || isShared);
  const isAsking =
    !isPaying &&
    ((links === 0 && text.includes('?')) || (links <= FEW_LINKS && MAIL_WORDS.ask.test(text)));
  const domain = from.address.slice(from.address.lastIndexOf('@') + 1).toLowerCase();
  const against = pointsOf({
    signs: [
      [isCampaignAddress, 3],
      [isUnattended, 3],
      [headers['x-auto-response-suppress'] !== undefined, 3],
      [headers['feedback-id'] !== undefined, 2],
      [headers['x-campaign-id'] !== undefined || headers['x-campaignid'] !== undefined, 2],
      [isLeavable, 2],
      [isCompany, 2],
      [isCampaign, 2],
      [isMoved || MACHINE_SUBJECTS.some((pattern) => pattern.test(subject)), 2],
      [isMoved && isShared, 1],
      [links >= SOME_LINKS, 1],
      [links >= MANY_LINKS, 1],
      [isShared, 1],
      [isShared && nameLength === 0, 1],
    ],
  });
  const inFavour = pointsOf({
    signs: [
      [PERSONAL_MAIL_DOMAINS.has(domain), 3],
      [hasOwnAddress({ from }), 3],
      [isAsking && !isUnattended && !isLeavable && !isCampaign, 2],
      [FIRST_PERSON.test(text), 2],
      [nameLength >= 2 && !isCompany, 1],
      [isWrittenTo, 1],
    ],
  });
  return against - inFavour < COMPANY_POINTS;
};
