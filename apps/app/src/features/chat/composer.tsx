import SendHorizontal from 'lucide-react-native/icons/send-horizontal';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import { BarBackground } from '@/ui/bar-background';
import { Icon } from '@/ui/icon';
import { Springy } from '@/ui/springy';
import { Text } from '@/ui/text';
import { canSend, lengthOf, MAX_TEXT, type Thread } from './chat-state';

/** Where a message is written. What is half written stays in its chat. */
export function Composer({ thread }: { thread: Thread }) {
  const { t } = useTranslation();
  const [text, setText] = useState(thread.draft);
  const write = (next: string) => {
    thread.draft = next;
    setText(next);
  };
  const over = lengthOf(text) - MAX_TEXT;
  const ready = canSend(text);
  return (
    <View className="gap-2 border-t border-glass-border px-4 py-3">
      <BarBackground side="bottom" />
      {over > 0 && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {t('chat.over', { count: over })}
        </Text>
      )}
      <View className="flex-row items-end gap-2">
        <TextInput
          accessibilityLabel={t('chat.field')}
          placeholder={t('chat.field')}
          placeholderTextColorClassName="accent-text-muted"
          className="max-h-32 min-h-button flex-1 rounded-button border border-text-muted bg-glass px-5 py-3 font-sans text-body text-text"
          value={text}
          onChangeText={write}
          multiline
          testID="chat-text"
        />
        <Springy
          accessibilityLabel={t('chat.send')}
          disabled={!ready}
          className="min-h-button min-w-14 items-center justify-center rounded-full bg-button"
          onPress={() => {
            thread.send(text);
            write('');
          }}
        >
          <Icon of={SendHorizontal} colour="--color-button-text" />
        </Springy>
      </View>
    </View>
  );
}
