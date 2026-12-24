type Data = Record<string, unknown>;

/**
 * Who opens what a notice announces. Android can start the app again while the one just closed is still going away, in
 * the same process: for a moment there are two, and the one that nobody sees may be told of the touch.
 */
export function createTouches() {
  let newest = 0;
  let taken: { by: number; data: Data } | null = null;
  return {
    /** An app has been drawn: from here on, it is the one that is seen. */
    enter: () => ++newest,
    /** What this app has to open now, if anything. */
    take(app: number, touched: Data | null): Data | null {
      if (app !== newest) return null;
      const data = touched ?? (taken && taken.by !== app ? taken.data : null);
      if (data) taken = { by: app, data };
      return data;
    },
    /** The person has left the app: what they touched has been seen. */
    leave() {
      taken = null;
    },
  };
}
