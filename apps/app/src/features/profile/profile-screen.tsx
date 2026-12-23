// The answers of sign-up, to read and change (spec 002, story 3). The birth date is shown but cannot be changed.
import { type Me, withdrawSeeks } from '@miradas/api-client';
import { useRouter } from 'expo-router';
import Camera from 'lucide-react-native/icons/camera';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';
import { signOutHere } from '@/features/auth/auth-client';
import { Sections } from '@/features/looks/sections';
import { MarksScreen } from '@/features/marks/marks-screen';
import { OwnPhoto } from '@/features/photo/own-photo';
import { PhotoScreen } from '@/features/photo/photo-screen';
import { longDate } from '@/features/register/birth-date-state';
import { MeScreen } from '@/features/register/me-screen';
import {
  AgeRangeQuestion,
  GenderQuestion,
  NameQuestion,
  SeeksQuestion,
} from '@/features/register/questions';
import { useSave } from '@/features/register/use-save';
import { hideHere } from '@/features/visibility/visibility';
import { Button } from '@/ui/button';
import { CancelButton } from '@/ui/cancel-button';
import { FormScreen } from '@/ui/form-screen';
import { GlassPanel } from '@/ui/glass-panel';
import { Icon } from '@/ui/icon';
import { RoundButton } from '@/ui/round-button';
import { Springy } from '@/ui/springy';
import { Text } from '@/ui/text';

const QUESTIONS = {
  name: NameQuestion,
  gender: GenderQuestion,
  seeks: SeeksQuestion,
  ageRange: AgeRangeQuestion,
};
type Editing = keyof typeof QUESTIONS | 'secondChance' | 'withdraw' | 'photo' | null;

export function ProfileScreen() {
  return <MeScreen>{(me, { replace }) => <Answers me={me} onSaved={replace} />}</MeScreen>;
}

function Answers({ me, onSaved }: { me: Me; onSaved: (me: Me) => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [editing, setEditing] = useState<Editing>(null);
  // Counts the changes of the photo, so that the new one is read.
  const [photoVersion, setPhotoVersion] = useState(0);
  const done = (saved: Me) => {
    onSaved(saved);
    setEditing(null);
  };

  if (editing === 'photo') {
    return (
      <PhotoScreen
        onSaved={(saved) => {
          setPhotoVersion((version) => version + 1);
          done(saved);
        }}
        onCancel={() => setEditing(null)}
      />
    );
  }
  if (editing === 'withdraw') {
    return <Withdraw onDone={done} onCancel={() => setEditing(null)} />;
  }
  if (editing === 'secondChance') {
    return <MarksScreen me={me} onMe={onSaved} onClose={() => setEditing(null)} />;
  }
  if (editing) {
    const Question = QUESTIONS[editing];
    return (
      <Question
        me={me}
        submitLabel={t('profile.save')}
        onSaved={done}
        onCancel={() => setEditing(null)}
      />
    );
  }

  const none = t('profile.none');
  const rows: [keyof typeof QUESTIONS | 'secondChance', string][] = [
    ['name', me.name ?? none],
    ['gender', me.gender ? t(`question.gender.${me.gender}`) : none],
    ['seeks', me.seeks?.map((gender) => t(`question.seeks.${gender}`)).join(', ') ?? none],
    ['ageRange', me.ageMin ? t('profile.ages', { min: me.ageMin, max: me.ageMax }) : none],
    ['secondChance', t(me.secondChance ? 'profile.on' : 'profile.off')],
  ];

  return (
    <FormScreen
      bare
      title={t('profile.title')}
      {...(me.complete ? { footer: <Sections current="profile" /> } : {})}
    >
      <View className="items-center gap-3">
        {me.hasPhoto ? (
          <View>
            <View className="h-40 w-40 overflow-hidden rounded-full border-4 border-glass-border bg-glass">
              <OwnPhoto version={photoVersion} />
            </View>
            <RoundButton
              bare
              onPhoto
              outer="absolute bottom-0 right-0"
              icon={Camera}
              label={t('profile.change.photo')}
              onPress={() => setEditing('photo')}
            />
          </View>
        ) : (
          <Button
            kind="secondary"
            icon={Camera}
            label={t('profile.change.photo')}
            onPress={() => setEditing('photo')}
          />
        )}
        {me.name && (
          <Text variant="heading" className="text-center">
            {me.name}
          </Text>
        )}
      </View>
      <GlassPanel className="px-5 py-2">
        {me.birthDate && (
          <View className="gap-1 py-3">
            <Text variant="caption">{t('profile.birthDate')}</Text>
            <Text variant="strong">{longDate(me.birthDate)}</Text>
          </View>
        )}
        {rows.map(([row, value]) => (
          <Springy
            key={row}
            accessibilityLabel={t(`profile.change.${row}`)}
            accessibilityValue={{ text: value }}
            className="min-h-button flex-row items-center gap-3 border-t border-glass-border py-3"
            onPress={() => setEditing(row)}
          >
            <View className="flex-1 gap-1">
              <Text variant="caption">{t(`profile.${row}`)}</Text>
              <Text variant="strong">{value}</Text>
            </View>
            <Icon of={ChevronRight} colour="--color-text-muted" />
          </Springy>
        ))}
      </GlassPanel>
      {me.seeks && (
        <Button
          kind="quiet"
          label={t('profile.withdraw.action')}
          onPress={() => setEditing('withdraw')}
        />
      )}
      {!me.complete && <Button label={t('profile.back')} onPress={() => router.back()} />}
      <SignOut />
      <Button
        kind="quiet"
        label={t('profile.delete')}
        onPress={() => router.push('/perfil/borrar')}
      />
    </FormScreen>
  );
}

/** Closes the session here and on the server. Without a connection it says so, instead of leaving it open there. */
function SignOut() {
  const { t } = useTranslation();
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const signOut = async () => {
    setState('busy');
    const closed = await signOutHere(hideHere);
    if (!closed) {
      AccessibilityInfo.announceForAccessibility(t('profile.signOut.failed'));
      setState('failed');
    }
  };
  return (
    <>
      {state === 'failed' && (
        <Text accessibilityLiveRegion="polite" variant="strong">
          {t('profile.signOut.failed')}
        </Text>
      )}
      <Button
        kind="secondary"
        label={t('profile.signOut.action')}
        disabled={state === 'busy'}
        onPress={signOut}
      />
    </>
  );
}

function Withdraw({ onDone, onCancel }: { onDone: (me: Me) => void; onCancel: () => void }) {
  const { t } = useTranslation();
  const { busy, message, save } = useSave(onDone);
  return (
    <FormScreen title={t('profile.withdraw.title')} body={t('profile.withdraw.body')}>
      {message && <Text accessibilityLiveRegion="polite">{message}</Text>}
      <Button
        label={t('profile.withdraw.confirm')}
        disabled={busy}
        onPress={() => save((signal) => withdrawSeeks({ signal }))}
      />
      <CancelButton disabled={busy} onPress={onCancel} />
    </FormScreen>
  );
}
