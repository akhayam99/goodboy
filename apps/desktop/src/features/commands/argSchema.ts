import type { ArgSpec } from './argSpec';

export type ArgSchema<A> = { readonly [K in keyof A]-?: ArgSpec };
