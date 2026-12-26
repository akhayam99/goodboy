import type {
  GhInstallWay,
  GithubSignInOutcome,
  GithubSignInTicket,
} from '../integrations/github/signIn';
import type { ConnectProof } from './connectProof';

export type GithubPhase =
  | { readonly kind: 'looking' }
  | {
      readonly kind: 'noTool';
      readonly way: GhInstallWay;
      readonly isInstalling: boolean;
      readonly error: string | null;
    }
  | { readonly kind: 'ask' }
  | { readonly kind: 'asking' }
  | { readonly kind: 'code'; readonly ticket: GithubSignInTicket }
  | {
      readonly kind: 'waiting';
      readonly ticket: GithubSignInTicket;
      readonly isLong: boolean;
      readonly isCopied: boolean;
    }
  | { readonly kind: 'checking' }
  | { readonly kind: 'ended'; readonly outcome: GithubSignInOutcome }
  | { readonly kind: 'missingRight'; readonly user: string | null }
  | { readonly kind: 'unseen'; readonly user: string; readonly repo: string }
  | { readonly kind: 'done'; readonly proof: ConnectProof };
