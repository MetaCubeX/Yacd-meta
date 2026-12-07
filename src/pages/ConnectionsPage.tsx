import { useAtomValue } from 'jotai';

import Connections from '~/components/connections/Connections';
import { clashAPIConfigAtom, proxiesAppConfigAtom } from '~/store/app';

export default function ConnectionsPage() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const appConfig = useAtomValue(proxiesAppConfigAtom);
  return <Connections apiConfig={apiConfig} appConfig={appConfig} />;
}
