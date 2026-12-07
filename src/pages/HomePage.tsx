import { useAtomValue } from 'jotai';

import Home from '~/components/home/Home';
import { clashAPIConfigAtom, selectedChartStyleIndexAtom } from '~/store/app';

export default function HomePage() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const selectedChartStyleIndex = useAtomValue(selectedChartStyleIndexAtom);
  return <Home apiConfig={apiConfig} selectedChartStyleIndex={selectedChartStyleIndex} />;
}
