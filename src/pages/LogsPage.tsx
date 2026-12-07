import { useAtomValue } from 'jotai';

import Logs from '~/components/logs/Logs';
import { useConfigsQuery } from '~/modules/config/hooks';
import { clashAPIConfigAtom, logStreamingPausedAtom } from '~/store/app';

export default function LogsPage() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const logStreamingPaused = useAtomValue(logStreamingPausedAtom);
  const { data: configs } = useConfigsQuery(apiConfig);

  return (
    <Logs
      logLevel={configs?.['log-level'] ?? 'uninit'}
      apiConfig={apiConfig}
      logStreamingPaused={logStreamingPaused}
    />
  );
}
