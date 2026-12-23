import { type NearbyPerson, undoDismissal } from '@miradas/api-client';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button } from '@/ui/button';
import { Text } from '@/ui/text';
import { nearby } from './nearby';
import { useSend } from './use-send';

/** Long enough to read it and change one's mind, and it does not cover the screen for ever. */
const SHOWN = 30_000;

/** Whom was just taken out and the way back, over the menu: in sight wherever the screen is scrolled to. */
export function UndoRemoval({ person, onClose }: { person: NearbyPerson; onClose: () => void }) {
  const { t } = useTranslation();
  // Gone by itself: there is nothing left to undo.
  const { busy, message, send } = useSend({ gone: '', failed: t('nearby.failed') });

  useEffect(() => {
    const timer = setTimeout(onClose, SHOWN);
    return () => clearTimeout(timer);
  }, [onClose]);

  const undo = async () => {
    const result = await send((signal) => undoDismissal({ path: { id: person.id }, signal }));
    if (result !== 'done' && result !== 'gone') return;
    onClose();
    await nearby.refresh();
  };

  return (
    <View className="mx-6 mb-3 flex-row flex-wrap items-center justify-end gap-x-3 gap-y-2 rounded-panel border border-glass-border bg-glass-solid py-3 pl-5 pr-3">
      <Text variant="small" accessibilityLiveRegion="polite" className="min-w-32 flex-1">
        {message ||
          t(person.marked ? 'nearby.removedMarked' : 'nearby.removed', { name: person.name })}
      </Text>
      <Button kind="small" label={t('nearby.undo')} disabled={busy} onPress={undo} />
    </View>
  );
}
