import type { Person } from '@miradas/api-client';
import Ban from 'lucide-react-native/icons/ban';
import Flag from 'lucide-react-native/icons/flag';
import { useTranslation } from 'react-i18next';
import { RoundButton } from '@/ui/round-button';

/** Blocking and reporting, one tap away wherever someone appears (principle II). `who` names them where there are more. */
export function SafetyButtons({
  person,
  who = false,
  bare = false,
  outer,
  onBlock,
  onReport,
}: {
  person: Person;
  who?: boolean;
  bare?: boolean;
  outer?: string;
  onBlock: (person: Person) => void;
  onReport: (person: Person) => void;
}) {
  const { t } = useTranslation();
  const { name } = person;
  const shared = { bare, ...(outer ? { outer } : {}) };
  return (
    <>
      <RoundButton
        {...shared}
        icon={Ban}
        label={t('nearby.block.action')}
        {...(who ? { accessibilityLabel: t('looks.blockWho', { name }) } : {})}
        onPress={() => onBlock(person)}
      />
      <RoundButton
        {...shared}
        icon={Flag}
        label={t('nearby.report.action')}
        {...(who ? { accessibilityLabel: t('looks.reportWho', { name }) } : {})}
        onPress={() => onReport(person)}
      />
    </>
  );
}
