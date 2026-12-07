import { useAtomValue } from 'jotai';

import Config from '~/components/config/Config';
import { useConfigsQuery } from '~/modules/config/hooks';
import { clashAPIConfigAtom, selectedChartStyleIndexAtom, tabTitleAtom } from '~/store/app';

export default function ConfigPage() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const selectedChartStyleIndex = useAtomValue(selectedChartStyleIndexAtom);
  const tabTitle = useAtomValue(tabTitleAtom);
  const { data: configs } = useConfigsQuery(apiConfig);

  return (
    <Config
      configs={configs}
      selectedChartStyleIndex={selectedChartStyleIndex}
      apiConfig={apiConfig}
      tabTitle={tabTitle}
    />
  );
}
