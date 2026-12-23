import type { Person } from '@miradas/api-client';
import Ban from 'lucide-react-native/icons/ban';
import Flag from 'lucide-react-native/icons/flag';
import { useTranslation } from 'react-i18next';
import { RoundButton } from '@/ui/round-button';

/** What it takes to block or report someone. */
export type Someone = Pick<Person, 'id' | 'name' | 'ticket'>;

/** Blocking and reporting, one tap away wherever someone appears (principle II). `who` names them where there are more. */
export function SafetyButtons({
  person,
  who = false,
  bare = false,
  outer,
  onBlock,
  onReport,
}: {
  person: Someone;
  who?: boolean;
  bare?: boolean;
  outer?: string;
  onBlock: (person: Someone) => void;
  onReport: (person: Someone) => void;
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
