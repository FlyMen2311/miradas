import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler } from 'react-native';
import { answered } from '@/features/api/answered';
import { type Outcome, outcome } from './report-state';

type Send = (signal: AbortSignal) => Promise<{ response?: Response | undefined }>;

/** Sends something once at a time, and keeps how it went. */
export function useSend(messages: Record<'gone' | 'failed', string>) {
  const [state, setState] = useState<'idle' | 'busy' | Outcome>('idle');
  const sending = useRef(false);

  const send = async (run: Send): Promise<Outcome | undefined> => {
    if (sending.current) return undefined;
    sending.current = true;
    setState('busy');
    const result = outcome((await answered(run))?.response?.status);
    sending.current = false;
    setState(result);
    if (result !== 'done') AccessibilityInfo.announceForAccessibility(messages[result]);
    return result;
  };

  const message = state === 'gone' || state === 'failed' ? messages[state] : undefined;
  return { busy: state === 'busy', done: state === 'done', message, send };
}

/** Android's back button leaves this step, not the whole screen. */
export function useBack(onBack: () => void) {
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack]);
}
