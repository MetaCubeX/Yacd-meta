import { Pause, Play, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import {
  HeaderActions,
  HeaderButton,
  HeaderRowBreak,
  HeaderSearch,
  headerSearchInlineClass,
  headerSelectClass,
  HeaderTitle,
  PageHeader,
} from '~/components/shared/PageHeader';
import Select from '~/components/shared/Select';
import { TextFilter } from '~/components/shared/TextFilter';
import { cn } from '~/lib/utils';
import { LOG_LEVEL_OPTIONS } from '~/modules/config/utils';
import { logFilterText } from '~/store/logs';

type Props = {
  logLevel: string;
  setLogLevel: (level: string) => void;
  isPaused: boolean;
  toggleIsPaused: () => void;
  onClear: () => void;
};

export function LogsHeader({ logLevel, setLogLevel, isPaused, toggleIsPaused, onClear }: Props) {
  const { t } = useTranslation();

  return (
    <PageHeader>
      <HeaderTitle>{t('Logs')}</HeaderTitle>

      <Select
        options={LOG_LEVEL_OPTIONS}
        selected={logLevel ? logLevel.toLowerCase() : 'info'}
        className={cn(
          headerSelectClass,
          'min-w-[104px] max-[768px]:order-4 max-[768px]:min-w-[88px] max-[768px]:max-w-[110px]',
        )}
        aria-label={t('log_level')}
        onChange={(e) => setLogLevel(e.target.value)}
      />

      <HeaderSearch className={cn(headerSearchInlineClass, 'max-[768px]:order-3')}>
        <TextFilter textAtom={logFilterText} placeholder={t('search_logs_placeholder')} />
      </HeaderSearch>

      <HeaderActions className="max-[768px]:order-1">
        <HeaderButton
          variant={isPaused ? 'paused' : 'ghost'}
          icon={isPaused ? <Play size={14} /> : <Pause size={14} />}
          label={isPaused ? t('Resume Refresh') : t('Pause Refresh')}
          onClick={toggleIsPaused}
        />
        <HeaderButton
          variant="danger"
          icon={<Trash2 size={14} />}
          label={t('Clear')}
          onClick={onClear}
        />
      </HeaderActions>

      {/* 窄屏下强制换行，让级别筛选和搜索独占第二行 */}
      <HeaderRowBreak className="max-[768px]:order-2" />
    </PageHeader>
  );
}
