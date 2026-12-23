import { dismiss, type NearbyPerson, undoDismissal, unmarkPerson } from '@miradas/api-client';
import Sparkles from 'lucide-react-native/icons/sparkles';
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

/** «Quitar», which can be undone, marking in secret, and one tap away from blocking and reporting (FR-013, FR-017). */
export function PersonActions({
  person,
  onMark,
  onBlock,
  onReport,
}: {
  person: NearbyPerson | undefined;
  onMark: (person: NearbyPerson) => void;
  onBlock: (person: Someone) => void;
  onReport: (person: Someone) => void;
}) {
  const { t } = useTranslation();
  const [removed, setRemoved] = useState<NearbyPerson>();
  // Gone by itself is as good as taken out.
  const { busy, message, send } = useSend({ gone: '', failed: t('nearby.failed') });

  const remove = async ({ id, name, marked }: NearbyPerson) => {
    const result = await send((signal) => dismiss({ path: { id }, signal }));
    if (result !== 'done' && result !== 'gone') return;
    nearby.drop(id);
    if (result === 'gone') return;
    setRemoved(person);
    AccessibilityInfo.announceForAccessibility(
      t(marked ? 'nearby.removedMarked' : 'nearby.removed', { name }),
    );
  };
  const undo = async ({ id }: NearbyPerson) => {
    const result = await send((signal) => undoDismissal({ path: { id }, signal }));
    if (result !== 'done' && result !== 'gone') return;
    setRemoved(undefined);
    await nearby.refresh();
  };
  const unmark = async ({ id }: NearbyPerson) => {
    const result = await send((signal) => unmarkPerson({ path: { id }, signal }));
    if (result === 'done' || result === 'gone') await nearby.refresh();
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
          <Text>
            {t(removed.marked ? 'nearby.removedMarked' : 'nearby.removed', { name: removed.name })}
          </Text>
          <Button
            kind="secondary"
            icon={Undo2}
            label={t('nearby.undo')}
            disabled={busy}
            onPress={() => undo(removed)}
          />
        </>
      )}
      {person?.marked && <Text>{t('marks.marked')}</Text>}
      {person && (
        <View className="flex-row justify-center">
          <RoundButton
            outer="flex-1"
            icon={X}
            label={t('nearby.remove')}
            disabled={busy}
            onPress={() => remove(person)}
          />
          <RoundButton
            outer="flex-1"
            icon={Sparkles}
            label={t(person.marked ? 'marks.remove' : 'marks.mark')}
            accessibilityLabel={t(person.marked ? 'marks.removeWho' : 'marks.markWho', {
              name: person.name,
            })}
            disabled={busy}
            onPress={() => (person.marked ? unmark(person) : onMark(person))}
          />
          <SafetyButtons person={person} outer="flex-1" onBlock={onBlock} onReport={onReport} />
        </View>
      )}
    </>
  );
}
