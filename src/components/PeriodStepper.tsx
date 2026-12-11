import { View } from 'react-native';

import { periodLabel, type BudgetPeriod } from '@/domain/periods';

import { AppText } from './AppText';
import { Button } from './Button';

type Props = {
  period: BudgetPeriod;
  /** Periods back from the current one: 0 is the current period. */
  offset: number;
  onChange: (offset: number) => void;
};

/** Steps between budget periods (FR-082). Next stops at the current period. */
export function PeriodStepper({ period, offset, onChange }: Props) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Button title="‹ Previous" variant="text" onPress={() => onChange(offset - 1)} />
      <AppText bold accessibilityLiveRegion="polite">
        {periodLabel(period)}
      </AppText>
      <Button
        title="Next ›"
        variant="text"
        disabled={offset >= 0}
        onPress={() => onChange(offset + 1)}
      />
    </View>
  );
}
