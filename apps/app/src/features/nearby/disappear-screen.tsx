import { disappear } from '@miradas/api-client';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';
import { looks, refreshLists } from '@/features/looks/looks';
import { visibility } from '@/features/visibility/visibility';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { Text } from '@/ui/text';
import { nearby } from './nearby';
import { useSend } from './use-send';

/** «Desaparecer de Cerca»: hides and erases every coincidence, for both sides, once confirmed (FR-018). */
export function DisappearScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { busy, message, send } = useSend({
    gone: t('nearby.disappear.failed'),
    failed: t('nearby.disappear.failed'),
  });
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/cerca'));

  const confirm = async () => {
    // This phone first: it stops sending where it is even if the server cannot be reached.
    await visibility.hide();
    if ((await send((signal) => disappear({ signal }))) !== 'done') return;
    nearby.clear();
    // The pending looks went too; who one has already looked at stays.
    void Promise.all([looks.refresh(), refreshLists()]);
    AccessibilityInfo.announceForAccessibility(t('nearby.disappear.done'));
    leave();
  };
  return (
    <FormScreen title={t('nearby.disappear.title')} body={t('nearby.disappear.body')}>
      {message && (
        <Text accessibilityLiveRegion="polite" className="font-medium">
          {message}
        </Text>
      )}
      <Button
        label={t(busy ? 'nearby.sending' : 'nearby.disappear.confirm')}
        disabled={busy}
        onPress={confirm}
      />
      <Button kind="secondary" label={t('nearby.cancel')} disabled={busy} onPress={leave} />
    </FormScreen>
  );
}
