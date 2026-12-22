import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import type { Access } from './location-access';

/** What the location is for, before the system asks (FR-008), or how to fix what is missing. */
export function PermissionScreen({
  access,
  onAsk,
}: {
  access: Exclude<Access, 'ready'>;
  onAsk: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <FormScreen
      title={t(`visibility.access.${access}.title`)}
      body={t(`visibility.access.${access}.body`)}
    >
      {access === 'ask' && <Text variant="muted">{t('visibility.access.ask.note')}</Text>}
      <Button
        label={t(`visibility.access.${access}.action`)}
        onPress={() => (access === 'ask' ? onAsk() : void Linking.openSettings())}
      />
      <Button kind="secondary" label={t('visibility.back')} onPress={() => router.back()} />
    </FormScreen>
  );
}
