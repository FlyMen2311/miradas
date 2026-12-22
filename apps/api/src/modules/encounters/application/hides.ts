/** What other modules need from this one: that someone stops being visible at once. */
export interface Hides {
  hide(userId: string): Promise<void>;
}
