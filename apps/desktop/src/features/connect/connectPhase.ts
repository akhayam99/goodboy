import type { ConnectProof } from './connectProof';
import type { TokenShape } from './tokenShapes';

export type ConnectFailure =
  | { readonly kind: 'foreign'; readonly shape: TokenShape }
  | { readonly kind: 'notAKey' }
  | { readonly kind: 'refused' }
  | { readonly kind: 'denied' }
  | { readonly kind: 'notFound' }
  | { readonly kind: 'insecure' }
  | { readonly kind: 'noAnswer' }
  | { readonly kind: 'hostError' }
  | { readonly kind: 'waiting'; readonly seconds: number };

export type ConnectPhase<P extends ConnectProof> =
  | { readonly kind: 'open' }
  | { readonly kind: 'paste' }
  | { readonly kind: 'checking' }
  | ConnectFailure
  | { readonly kind: 'weak'; readonly proof: P }
  | { readonly kind: 'otherAccount'; readonly proof: P }
  | { readonly kind: 'empty'; readonly proof: P }
  | { readonly kind: 'changed'; readonly proof: P }
  | { readonly kind: 'choosing'; readonly proof: P }
  | { readonly kind: 'saving'; readonly proof: P }
  | { readonly kind: 'notSaved'; readonly proof: P }
  | { readonly kind: 'done'; readonly proof: P };
