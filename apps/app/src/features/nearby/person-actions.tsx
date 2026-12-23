import { dismiss, type Person, undoDismissal } from '@miradas/api-client';
import Undo2 from 'lucide-react-native/icons/undo-2';
import X from 'lucide-react-native/icons/x';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';
import { Button } from '@/ui/button';
import { RoundButton } from '@/ui/round-button';
import { Text } from '@/ui/text';
import { nearby } from './nearby';
import { SafetyButtons, type Someone } from './safety-buttons';
import { useSend } from './use-send';

/** «Quitar», which can be undone, and one tap away from blocking and reporting (FR-013, FR-017). */
export function PersonActions({
  person,
  onBlock,
  onReport,
}: {
  person: Person | undefined;
  onBlock: (person: Someone) => void;
  onReport: (person: Someone) => void;
}) {
  const { t } = useTranslation();
  const [removed, setRemoved] = useState<Person>();
  // Gone by itself is as good as taken out.
  const { busy, message, send } = useSend({ gone: '', failed: t('nearby.failed') });

  const remove = async ({ id }: Person) => {
    const result = await send((signal) => dismiss({ path: { id }, signal }));
    if (result !== 'done' && result !== 'gone') return;
    nearby.drop(id);
    if (result === 'gone') return;
    setRemoved(person);
    AccessibilityInfo.announceForAccessibility(t('nearby.removed', { name: person?.name }));
  };
  const undo = async ({ id }: Person) => {
    const result = await send((signal) => undoDismissal({ path: { id }, signal }));
    if (result !== 'done' && result !== 'gone') return;
    setRemoved(undefined);
    await nearby.refresh();
  };

  return (
    <>
      {message ? (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {message}
        </Text>
      ) : null}
      {removed && (
        <>
          <Text>{t('nearby.removed', { name: removed.name })}</Text>
          <Button
            kind="secondary"
            icon={Undo2}
            label={t('nearby.undo')}
            disabled={busy}
            onPress={() => undo(removed)}
          />
        </>
      )}
      {person && (
        <View className="flex-row justify-center">
          <RoundButton
            outer="flex-1"
            icon={X}
            label={t('nearby.remove')}
            disabled={busy}
            onPress={() => remove(person)}
          />
          <SafetyButtons person={person} outer="flex-1" onBlock={onBlock} onReport={onReport} />
        </View>
      )}
    </>
  );
}
