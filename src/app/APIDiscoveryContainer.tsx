import { useAtomValue } from 'jotai';

import APIDiscovery from '~/components/backend/APIDiscovery';
import { useBackendDiscovery } from '~/modules/backend/hooks';
import BackendPage from '~/pages/BackendPage';
import { clashAPIConfigAtom } from '~/store/app';

export default function APIDiscoveryContainer() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const { isOpen, closeAPIConfigModal } = useBackendDiscovery(apiConfig);

  return (
    <APIDiscovery isOpen={isOpen} onRequestClose={closeAPIConfigModal}>
      <BackendPage />
    </APIDiscovery>
  );
}
