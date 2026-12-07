import { useAtomValue } from 'jotai';

import Proxies from '~/components/proxies/Proxies';
import { clashAPIConfigAtom, collapsibleIsOpenAtom, proxiesAppConfigAtom } from '~/store/app';

export default function ProxiesPage() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const collapsibleIsOpen = useAtomValue(collapsibleIsOpenAtom);
  const appConfig = useAtomValue(proxiesAppConfigAtom);

  return (
    <Proxies apiConfig={apiConfig} collapsibleIsOpen={collapsibleIsOpen} appConfig={appConfig} />
  );
}
