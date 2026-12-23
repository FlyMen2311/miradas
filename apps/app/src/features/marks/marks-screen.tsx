import { getMarks, type Mark, type Me, putProfile, removeMark } from '@miradas/api-client';
import X from 'lucide-react-native/icons/x';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { answered } from '@/features/api/answered';
import { SafetyButtons, type Someone } from '@/features/nearby/safety-buttons';
import { useActing } from '@/features/nearby/use-acting';
import { useBack, useSend } from '@/features/nearby/use-send';
import { longDate } from '@/features/register/birth-date-state';
import { useSave } from '@/features/register/use-save';
import { Button } from '@/ui/button';
import { FormScreen } from '@/ui/form-screen';
import { RoundButton, usePlace } from '@/ui/round-button';
import { Text } from '@/ui/text';

/** The second chance, from the profile: turning it on and off, and whom one has marked (spec 006, story 3). */
export function MarksScreen(props: Props) {
  // Blocking and reporting take its place: on coming back, the marks are read again without that person.
  const acting = useActing(NOTHING);
  return acting.screen ?? <Marks {...props} onBlock={acting.block} onReport={acting.report} />;
}

type Props = { me: Me; onMe: (me: Me) => void; onClose: () => void };
type Acting = { onBlock: (person: Someone) => void; onReport: (person: Someone) => void };

function Marks({ me, onMe, onClose, onBlock, onReport }: Props & Acting) {
  const { t } = useTranslation();
  const [leaving, setLeaving] = useState(false);
  const { busy, message, save } = useSave((saved) => {
    setLeaving(false);
    onMe(saved);
  });
  const { marks, drop, read } = useMarks(me.secondChance);
  const back = useCallback(() => (leaving ? setLeaving(false) : onClose()), [leaving, onClose]);
  useBack(back);
  const turn = (secondChance: boolean) =>
    save((signal) => putProfile({ body: { secondChance }, signal }));

  const problem = message && (
    <Text accessibilityLiveRegion="polite" variant="strong">
      {message}
    </Text>
  );
  if (leaving) {
    return (
      <FormScreen title={t('marks.turnOff.title')} body={t('marks.turnOff.body')}>
        {problem}
        <Button label={t('marks.turnOff.confirm')} disabled={busy} onPress={() => turn(false)} />
        <Button kind="secondary" label={t('profile.cancel')} disabled={busy} onPress={back} />
      </FormScreen>
    );
  }
  return (
    <FormScreen title={t('question.secondChance.title')} body={t('question.secondChance.body')}>
      {problem}
      {me.secondChance ? (
        <>
          <Text variant="heading">{t('marks.title')}</Text>
          {marks === 'loading' && (
            <Text accessibilityLiveRegion="polite">{t('marks.loading')}</Text>
          )}
          {marks === 'error' && (
            <>
              <Text accessibilityLiveRegion="polite">{t('marks.error')}</Text>
              <Button label={t('serverStatus.down.retry')} onPress={read} />
            </>
          )}
          {Array.isArray(marks) && marks.length === 0 && <Text>{t('marks.empty')}</Text>}
          {Array.isArray(marks) &&
            marks.map((mark) => (
              <Row
                key={mark.id}
                mark={mark}
                onRemoved={() => drop(mark.id)}
                onBlock={onBlock}
                onReport={onReport}
              />
            ))}
          <Button
            kind="secondary"
            label={t('marks.turnOff.action')}
            onPress={() => setLeaving(true)}
          />
        </>
      ) : (
        <Button
          label={t('question.secondChance.activate')}
          disabled={busy}
          onPress={() => turn(true)}
        />
      )}
      <Button kind="secondary" label={t('looks.back')} disabled={busy} onPress={onClose} />
    </FormScreen>
  );
}

const NOTHING = () => {};

function useMarks(on: boolean) {
  const [marks, setMarks] = useState<Mark[] | 'loading' | 'error'>('loading');
  const latest = useRef(0);
  const read = useCallback(() => {
    latest.current += 1;
    const asked = latest.current;
    setMarks('loading');
    void answered((signal) => getMarks({ signal })).then((answer) => {
      if (asked === latest.current) setMarks(answer?.data?.marks ?? 'error');
    });
  }, []);
  useEffect(() => {
    if (on) read();
    return () => {
      latest.current += 1;
    };
  }, [on, read]);
  const drop = (id: string) =>
    setMarks((shown) => (Array.isArray(shown) ? shown.filter((one) => one.id !== id) : shown));
  return { marks, drop, read };
}

/** Only the name and until when: neither the photo nor when they met (FR-010). */
function Row({
  mark,
  onRemoved,
  onBlock,
  onReport,
}: { mark: Mark; onRemoved: () => void } & Acting) {
  const { t } = useTranslation();
  const { id, name } = mark;
  const place = usePlace();
  const { busy, message, send } = useSend({ gone: '', failed: t('nearby.failed') });
  const remove = async () => {
    const result = await send((signal) => removeMark({ path: { id }, signal }));
    if (result === 'done' || result === 'gone') onRemoved();
  };
  return (
    <View className="gap-3 rounded-panel border border-glass-border bg-glass px-5 py-4">
      <View className="gap-1">
        <Text variant="strong">{name}</Text>
        <Text variant="caption">
          {t('marks.until', { date: longDate(mark.expiresAt.slice(0, 10)) })}
        </Text>
      </View>
      {message ? (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {message}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap justify-center gap-y-3">
        <RoundButton
          outer={place}
          icon={X}
          label={t('marks.remove')}
          accessibilityLabel={t('marks.removeWho', { name })}
          disabled={busy}
          onPress={remove}
        />
        <SafetyButtons person={mark} who outer={place} onBlock={onBlock} onReport={onReport} />
      </View>
    </View>
  );
}
