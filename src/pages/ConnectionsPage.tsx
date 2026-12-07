import { useAtomValue } from 'jotai';

import Connections from '~/components/connections/Connections';
import { clashAPIConfigAtom } from '~/store/app';

export default function ConnectionsPage() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  return <Connections apiConfig={apiConfig} />;
}
