/** The present, asked for instead of read, so that the rules about days and years can be tested. */
export type Clock = () => Date;

export const CLOCK = Symbol('Clock');

export const systemClock: Clock = () => new Date();
