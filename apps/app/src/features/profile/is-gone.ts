/**
 * Whether the answer to deleting the account means that it no longer exists. Without a session there is none either:
 * it is what a second try gets when the first one arrived but its answer was lost.
 */
export const isGone = (status: number | undefined) => status === 204 || status === 401;
