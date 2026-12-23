import { createModerationCode, type ModerationCode } from '@miradas/api-client';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ask } from '@/features/chat/chats';
import { useBack } from '@/features/nearby/use-send';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { countdown } from './standing-state';

/** The first of the two steps to enter the moderation page, only for who moderates (story 1). */
export function ModerationCodeScreen({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [code, setCode] = useState<ModerationCode>();
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [now, setNow] = useState(() => Date.now());
  useBack(onClose);
  useEffect(() => {
    if (!code) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [code]);

  const create = async () => {
    setState('busy');
    const answer = await ask((signal) => createModerationCode({ signal }));
    setNow(Date.now());
    setCode(answer?.data);
    setState(answer?.data ? 'idle' : 'failed');
  };
  const left = code ? countdown(code.expiresAt, now) : null;
  return (
    <FormScreen title={t('standing.code.title')} body={t('standing.code.body')}>
      {code && left && (
        <>
          <Text
            selectable
            variant="display"
            className="text-center"
            // Read one by one, not as a number.
            accessibilityLabel={[...code.code].join(' ')}
          >
            {code.code}
          </Text>
          <Text variant="muted" className="text-center">
            {t('standing.code.left', { left })}
          </Text>
        </>
      )}
      {code && !left && <Text variant="strong">{t('standing.code.over')}</Text>}
      {state === 'failed' && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {t('standing.failed')}
        </Text>
      )}
      <Button
        kind={left ? 'secondary' : 'primary'}
        label={t(code ? 'standing.code.another' : 'standing.code.create')}
        disabled={state === 'busy'}
        onPress={() => void create()}
      />
      <Button kind="secondary" label={t('standing.back')} onPress={onClose} />
    </FormScreen>
  );
}
