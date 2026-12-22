// The photo step (spec 002, story 4): choose, look, save. A failure of the network keeps the chosen photo.

export type PhotoError = 'noCamera' | 'unreadable' | 'notAPhoto' | 'tooLarge' | 'offline';

export type PhotoState = { uri: string | null; busy: boolean; error: PhotoError | null };

export type PhotoEvent =
  | { type: 'picked'; uri: string }
  | { type: 'save' | 'discard' }
  | { type: 'failed'; error: PhotoError };

export const initialPhoto: PhotoState = { uri: null, busy: false, error: null };

export function photoReducer(state: PhotoState, event: PhotoEvent): PhotoState {
  if (event.type === 'failed') {
    // Sending again the same file would fail again.
    const useless = event.error === 'notAPhoto' || event.error === 'tooLarge';
    return { uri: useless ? null : state.uri, busy: false, error: event.error };
  }
  if (state.busy) return state;
  switch (event.type) {
    case 'picked':
      return { uri: event.uri, busy: false, error: null };
    case 'discard':
      return initialPhoto;
    case 'save':
      return state.uri ? { ...state, busy: true, error: null } : state;
  }
}

export function photoResult(
  status: number | undefined,
): 'saved' | 'notAPhoto' | 'tooLarge' | 'signed-out' | 'offline' {
  if (status === 200) return 'saved';
  if (status === 415) return 'notAPhoto';
  if (status === 413) return 'tooLarge';
  if (status === 401) return 'signed-out';
  return 'offline';
}

const LONGEST_SIDE = 1600;

/** The side to resize so that the longest is 1600, or null if the image is already small enough. */
export function smallerSide(
  width: number,
  height: number,
): { width: number } | { height: number } | null {
  if (Math.max(width, height) <= LONGEST_SIDE) return null;
  return width >= height ? { width: LONGEST_SIDE } : { height: LONGEST_SIDE };
}
