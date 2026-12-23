import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text as NativeText, View } from 'react-native';
import { Button } from '@/ui/button';
import { Rise } from '@/ui/rise';
import { Text } from '@/ui/text';
import { dayOf, type Item } from './chat-state';

const timeOf = (at: string) => {
  const date = new Date(at);
  const two = (number: number) => String(number).padStart(2, '0');
  return `${two(date.getHours())}:${two(date.getMinutes())}`;
};

/** A message, one that has not left yet or the day that heads some. A link in a text is only text (FR-004). */
export function Bubble({
  item,
  name,
  arriving,
  onRetry,
  onDiscard,
}: {
  item: Item;
  name: string;
  /** It came with the chat open: it slides in, unless the phone asks for less motion. */
  arriving: boolean;
  onRetry: (id: string) => void;
  onDiscard: (id: string) => void;
}) {
  const { t, i18n } = useTranslation();
  // As it was when it came: once sent, it is still the same bubble.
  const [rises] = useState(arriving);
  if (item.kind === 'day') {
    const near = dayOf(item.at, new Date());
    return (
      <Text variant="caption" className="py-2 text-center">
        {near === 'before'
          ? item.at.toLocaleDateString(i18n.language, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })
          : t(`chat.${near}`)}
      </Text>
    );
  }
  const { text } = item.kind === 'message' ? item.message : item.pending;
  const mine = item.kind === 'pending' || item.message.mine;
  const failure = item.kind === 'pending' ? item.pending.failure : undefined;
  const unsent = t(failure ? 'chat.unsent' : 'chat.sending');
  const time = item.kind === 'message' ? timeOf(item.message.sentAt) : unsent;
  const place = `max-w-[85%] gap-1 py-1 ${mine ? 'self-end items-end' : 'self-start items-start'}`;
  const content = (
    <>
      <View
        accessible
        accessibilityLabel={t(mine ? 'chat.mine' : 'chat.theirs', { name, time, text })}
        className={`gap-1 rounded-panel px-4 py-2 ${mine ? 'rounded-br-md bg-button' : 'rounded-bl-md border border-glass-border bg-glass-solid'}`}
      >
        <NativeText className={`font-sans text-body ${mine ? 'text-button-text' : 'text-text'}`}>
          {text}
        </NativeText>
        {!failure && (
          <NativeText
            className={`self-end font-sans text-caption ${mine ? 'text-button-text' : 'text-text-muted'}`}
          >
            {time}
          </NativeText>
        )}
      </View>
      {failure && item.kind === 'pending' && (
        <View className="gap-2">
          <Text accessibilityLiveRegion="polite" variant="strong">
            {t(`chat.failure.${failure}`, { name, count: item.pending.wait ?? 0 })}
          </Text>
          <View className="flex-row flex-wrap justify-end gap-2">
            <Button
              kind="secondary"
              label={t('chat.discard')}
              onPress={() => onDiscard(item.key)}
            />
            <Button label={t('chat.retry')} onPress={() => onRetry(item.key)} />
          </View>
        </View>
      )}
    </>
  );
  if (!rises) return <View className={place}>{content}</View>;
  return (
    <Rise order={0} quick className={place}>
      {content}
    </Rise>
  );
}
