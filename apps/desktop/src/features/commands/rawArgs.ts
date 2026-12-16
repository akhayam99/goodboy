export type StepRef = `step${number}`;

export type RawArg = string | number | { readonly spoken: string } | { readonly from: StepRef };

export type RawArgs = { readonly [name: string]: RawArg };
