import type { Chat } from '@miradas/api-client';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text as NativeText, Pressable, View } from 'react-native';
import { SafetyButtons, type Someone } from '@/features/nearby/safety-buttons';
import { PrivatePhoto } from '@/features/photo/private-photo';
import { Text } from '@/ui/text';

/** Someone to talk with: the last message, and how many are unread, said with words and not only with colour. */
export function ChatRow({
  chat,
  onBlock,
  onReport,
}: {
  chat: Chat;
  onBlock: (person: Someone) => void;
  onReport: (person: Someone, talked: boolean) => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { id, name, age, last, unread } = chat;
  const written = last?.covered ? t('chat.covered.text') : last?.text.replace(/\s+/g, ' ');
  const text = written ?? t('chat.start');
  const latest = last?.mine ? t('chat.you', { text }) : text;
  const news = unread > 0 ? t('chat.unread', { count: unread }) : '';
  const open = () => router.push(`/miradas/${id}`);
  return (
    <View className="gap-2 rounded-panel border border-glass-border bg-glass p-3">
      <View className="flex-row flex-wrap items-center gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('chat.open', { name })}
          accessibilityValue={{ text: [news, latest].filter(Boolean).join('. ') }}
          className="min-h-touch min-w-40 flex-1 flex-row items-center gap-3 active:opacity-80"
          onPress={open}
        >
          {/* The coloured ring says that there is something new. */}
          <View
            className={`h-16 w-16 overflow-hidden rounded-full border-2 bg-glass ${unread > 0 ? 'border-accent' : 'border-glass-border'}`}
          >
            <PrivatePhoto
              path={`/looks/mutual/${id}/photo`}
              label={t('nearby.photo', { name })}
              unseen=""
              className="h-full w-full"
            />
          </View>
          <Text variant="strong" className="flex-1">
            {t('nearby.person', { name, age })}
          </Text>
        </Pressable>
        <SafetyButtons
          person={chat}
          who
          bare
          onBlock={onBlock}
          onReport={(person) => onReport(person, last !== undefined)}
        />
      </View>
      {/* Across the whole row, to be read. The button above has already said it. */}
      <Pressable
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="flex-row flex-wrap items-center gap-2 px-2 pb-1 active:opacity-80"
        onPress={open}
      >
        <Text
          variant={unread > 0 ? 'strong' : 'muted'}
          numberOfLines={2}
          className="min-w-40 flex-1"
        >
          {latest}
        </Text>
        {unread > 0 && (
          <View className="rounded-full bg-marked px-3 py-1">
            <NativeText className="font-medium text-caption text-text">{news}</NativeText>
          </View>
        )}
      </Pressable>
    </View>
  );
}
