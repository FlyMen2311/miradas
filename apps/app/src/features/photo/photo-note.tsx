import { askPhotoReview, type Me } from '@miradas/api-client';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';
import { ask } from '@/features/chat/chats';
import { Button } from '@/ui/button';
import { GlassPanel } from '@/ui/glass-panel';
import { Text } from '@/ui/text';

type Sent = Me['newPhoto'];

/** What is happening with the last photo sent; nothing if everyone can see it (spec 007, story 3). */
export function PhotoNote({ photo, onChange }: { photo: Sent; onChange: () => void }) {
  const { t } = useTranslation();
  if (!photo) return null;
  if (photo.state !== 'rejected') {
    return (
      <Box>
        <Text accessibilityLiveRegion="polite" variant="strong">
          {t(`photo.${photo.state}.title`)}
        </Text>
        <Text>{t(`photo.${photo.state}.body`)}</Text>
      </Box>
    );
  }
  return (
    <Box>
      <Rejection photo={photo} />
      <Button kind="small" label={t('photo.rejected.change')} onPress={onChange} />
    </Box>
  );
}

/** Why the last one was refused, where another is chosen, and a person's opinion if it is thought to be a mistake. */
export function RejectedPhoto({ photo }: { photo: Sent }) {
  const { t } = useTranslation();
  const [state, setState] = useState<'idle' | 'busy' | 'asked' | 'final' | 'failed'>('idle');
  if (photo?.state !== 'rejected') return null;
  const askPerson = async () => {
    setState('busy');
    const status = (await ask((signal) => askPhotoReview({ signal })))?.response?.status;
    const result = status === 204 ? 'asked' : status === 409 ? 'final' : 'failed';
    setState(result);
    AccessibilityInfo.announceForAccessibility(t(`photo.rejected.${result}`));
  };
  const told = state === 'asked' || state === 'final' || state === 'failed';
  return (
    <Box>
      <Rejection photo={photo} />
      {told && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {t(`photo.rejected.${state}`)}
        </Text>
      )}
      {state !== 'asked' && state !== 'final' && (
        <Button
          kind="small"
          label={t('photo.rejected.ask')}
          disabled={state === 'busy'}
          onPress={() => void askPerson()}
        />
      )}
    </Box>
  );
}

function Rejection({ photo }: { photo: NonNullable<Sent> }) {
  const { t } = useTranslation();
  return (
    <>
      <Text variant="strong">{t('photo.rejected.title')}</Text>
      {photo.reason && <Text>{t(`photo.rejected.${photo.reason}`)}</Text>}
    </>
  );
}

function Box({ children }: { children: ReactNode }) {
  return <GlassPanel className="gap-2 p-5">{children}</GlassPanel>;
}
