import { useAtomValue } from 'jotai';

import Rules from '~/components/rules/Rules';
import { clashAPIConfigAtom } from '~/store/app';

export default function RulesPage() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  return <Rules apiConfig={apiConfig} />;
}
