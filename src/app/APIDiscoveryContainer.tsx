import { useAtomValue } from 'jotai';

import APIDiscovery from '~/features/backend/APIDiscovery';
import Backend from '~/features/backend/Backend';
import { useBackendDiscovery } from '~/features/backend/hooks';
import { clashAPIConfigAtom } from '~/store/app';

export default function APIDiscoveryContainer() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const { isOpen, closeAPIConfigModal } = useBackendDiscovery(apiConfig);

  return (
    <APIDiscovery isOpen={isOpen} onRequestClose={closeAPIConfigModal}>
      <Backend />
    </APIDiscovery>
  );
}
