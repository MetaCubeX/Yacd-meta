import debounce from 'lodash-es/debounce';
import {
  ArrowDownNarrowWide,
  ArrowUpNarrowWide,
  Download,
  FileJson,
  FileText,
  Layers,
  List,
  Pause,
  Play,
  Regex,
  SlidersVertical,
  Trash2,
  X,
} from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { LOG_LEVEL_OPTIONS } from '~/features/config/utils';
import { cn } from '~/lib/utils';
import type { LogsOrder, LogsViewMode } from '~/store/types';
import {
  HeaderActions,
  HeaderButton,
  HeaderIconButton,
  HeaderRowBreak,
  HeaderSearch,
  headerSearchInlineClass,
  headerSelectClass,
  HeaderTitle,
  PageHeader,
} from '~/ui/PageHeader';
import { Popover } from '~/ui/Popover';
import Select from '~/ui/Select';

type Props = {
  logLevel: string;
  setLogLevel: (level: string) => void;
  searchText: string;
  onChangeSearchText: (value: string) => void;
  filterRegex: boolean;
  onToggleRegex: () => void;
  searchRegexError: boolean;
  order: LogsOrder;
  onToggleOrder: () => void;
  viewMode: LogsViewMode;
  onToggleViewMode: () => void;
  isPaused: boolean;
  toggleIsPaused: () => void;
  onExport: (format: 'txt' | 'json') => void;
  onClear: () => void;
  isSettingsOpen: boolean;
  onOpenSettings: () => void;
};

export function LogsHeader({
  logLevel,
  setLogLevel,
  searchText,
  onChangeSearchText,
  filterRegex,
  onToggleRegex,
  searchRegexError,
  order,
  onToggleOrder,
  viewMode,
  onToggleViewMode,
  isPaused,
  toggleIsPaused,
  onExport,
  onClear,
  isSettingsOpen,
  onOpenSettings,
}: Props) {
  const { t } = useTranslation();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [localQuery, setLocalQuery] = React.useState(searchText);
  const lastEmittedRef = React.useRef(searchText);
  const [isExportOpen, setIsExportOpen] = React.useState(false);

  const emitDebounced = React.useMemo(
    () =>
      debounce((next: string) => {
        lastEmittedRef.current = next;
        onChangeSearchText(next);
      }, 150),
    [onChangeSearchText],
  );

  React.useEffect(() => () => emitDebounced.flush(), [emitDebounced]);

  React.useEffect(() => {
    if (searchText !== lastEmittedRef.current) {
      emitDebounced.cancel();
      lastEmittedRef.current = searchText;
      setLocalQuery(searchText);
    }
  }, [searchText, emitDebounced]);

  const handleInputChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setLocalQuery(value);
      emitDebounced(value);
    },
    [emitDebounced],
  );

  const handleClearSearch = React.useCallback(() => {
    emitDebounced.cancel();
    lastEmittedRef.current = '';
    setLocalQuery('');
    onChangeSearchText('');
    inputRef.current?.focus();
  }, [emitDebounced, onChangeSearchText]);

  const handleExport = React.useCallback(
    (format: 'txt' | 'json') => {
      setIsExportOpen(false);
      onExport(format);
    },
    [onExport],
  );

  const regexTip = searchRegexError ? t('logs_filter_regex_invalid') : t('logs_filter_regex');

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
        title={t('logs_backend_level')}
        aria-label={t('logs_backend_level')}
        onChange={(e) => setLogLevel(e.target.value)}
      />

      <HeaderSearch
        className={cn(
          headerSearchInlineClass,
          'max-[1024px]:order-3',
          localQuery ? '[&_input]:pr-[64px]' : '[&_input]:pr-[38px]',
          searchRegexError && '[&_input]:border-destructive [&_input]:focus:border-destructive',
        )}
      >
        <input
          ref={inputRef}
          type="text"
          name="filter"
          autoComplete="off"
          value={localQuery}
          placeholder={t('search_logs_placeholder')}
          aria-invalid={searchRegexError || undefined}
          onChange={handleInputChange}
        />
        <div className="absolute right-1.5 flex items-center gap-0.5">
          {localQuery ? (
            <button
              type="button"
              className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              onClick={handleClearSearch}
              aria-label={t('Clear')}
              title={t('Clear')}
            >
              <X size={13} />
            </button>
          ) : null}
          <button
            type="button"
            className={cn(
              'inline-flex size-6 cursor-pointer items-center justify-center rounded-md border transition-[background-color,border-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-ring',
              searchRegexError
                ? 'border-destructive bg-destructive-soft text-destructive'
                : filterRegex
                  ? 'border-primary/40 bg-accent-soft text-accent-soft-foreground'
                  : 'border-transparent bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
            onClick={onToggleRegex}
            aria-pressed={filterRegex}
            aria-label={regexTip}
            title={regexTip}
          >
            <Regex size={14} />
          </button>
        </div>
      </HeaderSearch>

      <HeaderActions className="max-[1024px]:order-1">
        <HeaderIconButton
          icon={
            order === 'newest-top' ? (
              <ArrowUpNarrowWide size={16} />
            ) : (
              <ArrowDownNarrowWide size={16} />
            )
          }
          label={t('logs_order_toggle_tip')}
          onClick={onToggleOrder}
        />

        <HeaderIconButton
          icon={viewMode === 'grouped' ? <Layers size={16} /> : <List size={16} />}
          label={t('logs_view_toggle_tip')}
          active={viewMode === 'grouped'}
          onClick={onToggleViewMode}
        />

        <span className="hidden h-5 w-px mx-0.5 shrink-0 bg-border min-[769px]:block" aria-hidden />

        <HeaderButton
          variant={isPaused ? 'paused' : 'ghost'}
          icon={isPaused ? <Play size={14} /> : <Pause size={14} />}
          label={isPaused ? t('Resume Refresh') : t('Pause Refresh')}
          onClick={toggleIsPaused}
        />

        <Popover
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
          align="right"
          placement="bottom"
          label={t('logs_export')}
          trigger={
            <HeaderIconButton
              icon={<Download size={16} />}
              label={t('logs_export')}
              active={isExportOpen}
              expanded={isExportOpen}
              onClick={() => setIsExportOpen((open) => !open)}
            />
          }
        >
          <div className="-mx-2 -my-1.5 flex min-w-[164px] flex-col gap-0.5" role="menu">
            <button
              type="button"
              role="menuitem"
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left font-sans text-[0.8rem] text-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-ring"
              onClick={() => handleExport('txt')}
            >
              <FileText size={14} className="shrink-0 text-muted-foreground" />
              <span>{t('logs_export_txt')}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left font-sans text-[0.8rem] text-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-ring"
              onClick={() => handleExport('json')}
            >
              <FileJson size={14} className="shrink-0 text-muted-foreground" />
              <span>{t('logs_export_json')}</span>
            </button>
          </div>
        </Popover>

        <HeaderButton
          variant="ghost-danger"
          icon={<Trash2 size={15} />}
          label={t('Clear')}
          onClick={onClear}
        />

        <HeaderIconButton
          icon={<SlidersVertical size={17} />}
          label={t('logs_settings')}
          active={isSettingsOpen}
          expanded={isSettingsOpen}
          onClick={onOpenSettings}
        />
      </HeaderActions>

      {/* Force line break on narrow viewports so search and backend level occupy row 2 */}
      <HeaderRowBreak className="max-[768px]:order-2" />
    </PageHeader>
  );
}
