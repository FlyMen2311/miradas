import EyeOff from 'lucide-react-native/icons/eye-off';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text as NativeText, View } from 'react-native';
import { Button } from '@/ui/button';
import { Icon } from '@/ui/icon';
import { Rise } from '@/ui/rise';
import { Text } from '@/ui/text';
import { dayOf, type Item } from './chat-state';

const timeOf = (at: string) => {
  const date = new Date(at);
  const two = (number: number) => String(number).padStart(2, '0');
  return `${two(date.getHours())}:${two(date.getMinutes())}`;
};

/** What the filter took for grave: who receives it decides whether to see it (spec 007, FR-014). */
function Covered({
  label,
  className,
  onShow,
  onReport,
}: {
  label: string;
  className: string;
  onShow: () => void;
  onReport: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View className={className}>
      <View className="gap-2 rounded-panel rounded-bl-md border border-glass-border bg-glass-solid px-4 py-3">
        <View className="flex-row items-center gap-2">
          <Icon of={EyeOff} colour="--color-text-muted" />
          <Text accessibilityLabel={label} className="shrink">
            {t('chat.covered.text')}
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Button kind="small" label={t('chat.covered.show')} onPress={onShow} />
          <Button kind="small" label={t('nearby.report.action')} onPress={onReport} />
        </View>
      </View>
    </View>
  );
}

/** A message, one that has not left yet or the day that heads some. A link in a text is only text (FR-004). */
export function Bubble({
  item,
  name,
  arriving,
  onRetry,
  onDiscard,
  onReport,
}: {
  item: Item;
  name: string;
  /** It came with the chat open: it slides in, unless the phone asks for less motion. */
  arriving: boolean;
  onRetry: (id: string) => void;
  onDiscard: (id: string) => void;
  onReport: () => void;
}) {
  const { t, i18n } = useTranslation();
  // As it was when it came: once sent, it is still the same bubble.
  const [rises] = useState(arriving);
  const [shown, setShown] = useState(false);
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
  if (item.kind === 'message' && item.message.covered && !shown) {
    return (
      <Covered
        label={t('chat.covered.from', { name, time })}
        className={place}
        onShow={() => setShown(true)}
        onReport={onReport}
      />
    );
  }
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
