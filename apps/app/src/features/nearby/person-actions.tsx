import { dismiss, type NearbyPerson, unmarkPerson } from '@miradas/api-client';
import Sparkles from 'lucide-react-native/icons/sparkles';
import X from 'lucide-react-native/icons/x';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';
import { useFailed } from '@/features/standing/standing';
import { RoundButton, usePlace } from '@/ui/round-button';
import { Text } from '@/ui/text';
import { nearby } from './nearby';
import { SafetyButtons, type Someone } from './safety-buttons';
import { useSend } from './use-send';

/** «Quitar», which can be undone, marking in secret, and one tap away from blocking and reporting (FR-013, FR-017). */
export function PersonActions({
  person,
  onRemoved,
  onMark,
  onBlock,
  onReport,
}: {
  person: NearbyPerson | undefined;
  onRemoved: (person: NearbyPerson) => void;
  onMark: (person: NearbyPerson) => void;
  onBlock: (person: Someone) => void;
  onReport: (person: Someone) => void;
}) {
  const { t } = useTranslation();
  const trouble = useFailed();
  const place = usePlace();
  // Gone by itself is as good as taken out.
  const { busy, message, send } = useSend({ gone: '', failed: trouble });

  const remove = async (person: NearbyPerson) => {
    const { id, name, marked } = person;
    const result = await send((signal) => dismiss({ path: { id }, signal }));
    if (result !== 'done' && result !== 'gone') return;
    nearby.drop(id);
    if (result === 'gone') return;
    onRemoved(person);
    AccessibilityInfo.announceForAccessibility(
      t(marked ? 'nearby.removedMarked' : 'nearby.removed', { name }),
    );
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
      {person && (
        <View className="flex-row flex-wrap justify-center gap-y-3">
          <RoundButton
            outer={place}
            icon={X}
            label={t('nearby.remove')}
            disabled={busy}
            onPress={() => remove(person)}
          />
          <RoundButton
            outer={place}
            icon={Sparkles}
            label={t(person.marked ? 'marks.remove' : 'marks.mark')}
            accessibilityLabel={t(person.marked ? 'marks.removeWho' : 'marks.markWho', {
              name: person.name,
            })}
            disabled={busy}
            onPress={() => (person.marked ? unmark(person) : onMark(person))}
          />
          <SafetyButtons person={person} outer={place} onBlock={onBlock} onReport={onReport} />
        </View>
      )}
    </>
  );
}
