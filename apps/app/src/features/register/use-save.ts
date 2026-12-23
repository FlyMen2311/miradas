import type { Me } from '@miradas/api-client';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';
import { answered } from '@/features/api/answered';
import { authClient } from '@/features/auth/auth-client';

type Answer = { data?: Me; error?: unknown; response?: Response };

/** Sends one answer: a second tap while it travels does nothing, and a failure keeps what was chosen. */
export function useSave(onSaved: (me: Me) => void) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'offline' | 'invalid' | 'notAllowed' | null>(null);
  const sending = useRef(false);
  const message = error ? t(`question.error.${error}`) : undefined;

  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  const save = async (request: (signal: AbortSignal) => Promise<Answer>) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    const answer = await answered(request);
    sending.current = false;
    setBusy(false);
    if (answer?.data) onSaved(answer.data);
    else if (answer?.response?.status === 401) authClient.signOut();
    else if ((answer?.error as { code?: string } | undefined)?.code === 'NAME_NOT_ALLOWED') {
      setError('notAllowed');
    } else setError(answer?.response?.status === 400 ? 'invalid' : 'offline');
  };

  return { busy, message, save, clear: () => setError(null) };
}
