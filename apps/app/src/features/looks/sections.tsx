import { useIsFocused, useRouter } from 'expo-router';
import Blend from 'lucide-react-native/icons/blend';
import Eye from 'lucide-react-native/icons/eye';
import UserRound from 'lucide-react-native/icons/user-round';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { SectionMenu } from '@/ui/section-menu';
import { meeting, newMutual, useLooks } from './looks';
import { totalNew } from './looks-state';

const SECTIONS = ['nearby', 'looks', 'profile'] as const;
const ICONS = { nearby: Blend, looks: Eye, profile: UserRound };
type Section = (typeof SECTIONS)[number];
const RETRY_MS = 5_000;

/**
 * The menu, with how many looks are new (FR-014). Where it is shown, «Os habéis mirado» also opens by itself: not over
 * a question or a report that someone is writing.
 */
export function Sections({ current }: { current: Section }) {
  const { t } = useTranslation();
  const router = useRouter();
  const counts = useLooks();
  const count = totalNew(counts);
  const mutual = counts?.mutual ?? 0;
  const focused = useIsFocused();

  useEffect(() => {
    if (!focused || mutual === 0) return;
    let left = false;
    let again: ReturnType<typeof setTimeout> | undefined;
    const open = async () => {
      const person = await newMutual();
      if (left) return;
      if (person === null) again = setTimeout(open, RETRY_MS);
      if (!person) return;
      meeting.person = person;
      router.push('/miradas/nueva');
    };
    void open();
    return () => {
      left = true;
      clearTimeout(again);
    };
  }, [focused, mutual, router]);

  // «Cerca» is always under the other two, so that going back leads to it.
  const go = (section: string) => {
    if (section === 'nearby') return router.dismissTo('/cerca');
    const href = section === 'looks' ? '/miradas' : '/perfil';
    if (current === 'nearby') router.push(href);
    else router.replace(href);
  };
  return (
    <SectionMenu
      current={SECTIONS.indexOf(current)}
      onSelect={go}
      items={SECTIONS.map((key) => ({
        key,
        label: t(`sections.${key}`),
        icon: ICONS[key],
        count: key === 'looks' ? count : 0,
        spoken: t('sections.new', { label: t(`sections.${key}`), count }),
      }))}
    />
  );
}
