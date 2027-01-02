import type * as React from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '~/lib/utils';
import type { LogsOrder, LogsSettings, LogsViewMode } from '~/store/types';
import { SegmentedControl } from '~/ui/SegmentedControl';
import { SideSheet } from '~/ui/SideSheet';
import Switch from '~/ui/Switch';

import { LOG_BUFFER_SIZE_OPTIONS } from './utils';

export type LogsSettingsModalProps = {
  isOpen: boolean;
  onRequestClose: () => void;
  settings: LogsSettings;
  onUpdateSettings: (patch: Partial<LogsSettings>) => void;
  filterRegex: boolean;
  onToggleRegex: (v: boolean) => void;
  filterCaseSensitive: boolean;
  onToggleCaseSensitive: (v: boolean) => void;
  filterExclude: string;
  onChangeExclude: (v: string) => void;
  excludeRegexError: boolean;
};

const textInputClass =
  'w-full min-w-0 h-[34px] px-[11px] rounded-[9px] border border-input bg-input-bg text-foreground font-[inherit] text-[0.8rem] outline-none focus:border-ring';

export function LogsSettingsModal({
  isOpen,
  onRequestClose,
  settings,
  onUpdateSettings,
  filterRegex,
  onToggleRegex,
  filterCaseSensitive,
  onToggleCaseSensitive,
  filterExclude,
  onChangeExclude,
  excludeRegexError,
}: LogsSettingsModalProps) {
  const { t } = useTranslation();

  const orderOptions: Array<{ value: LogsOrder; label: string }> = [
    { value: 'newest-top', label: t('logs_order_newest_top') },
    { value: 'newest-bottom', label: t('logs_order_newest_bottom') },
  ];

  const viewModeOptions: Array<{ value: LogsViewMode; label: string }> = [
    { value: 'stream', label: t('logs_view_stream') },
    { value: 'grouped', label: t('logs_view_grouped') },
  ];

  const bufferOptions = LOG_BUFFER_SIZE_OPTIONS.map((size) => ({
    value: size,
    label: String(size),
  }));

  return (
    <SideSheet isOpen={isOpen} onRequestClose={onRequestClose} title={t('logs_settings')} size="sm">
      <div className="flex flex-1 flex-col gap-5 min-h-0 overflow-y-auto overscroll-contain py-5 px-[22px] max-[640px]:p-4">
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-[0.8rem] font-medium text-foreground">{t('logs_order')}</span>
            <SegmentedControl
              options={orderOptions}
              value={settings.order}
              onChange={(order) => onUpdateSettings({ order })}
              label={t('logs_order')}
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[0.8rem] font-medium text-foreground">{t('logs_view_mode')}</span>
            <SegmentedControl
              options={viewModeOptions}
              value={settings.viewMode}
              onChange={(viewMode) => onUpdateSettings({ viewMode })}
              label={t('logs_view_mode')}
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[0.8rem] font-medium text-foreground">
              {t('logs_buffer_size')}
            </span>
            <SegmentedControl
              options={bufferOptions}
              value={settings.maxBufferSize}
              onChange={(maxBufferSize) => onUpdateSettings({ maxBufferSize })}
              label={t('logs_buffer_size')}
            />
          </div>
        </section>

        <section className="flex flex-col border-t border-separator">
          <ToggleRow
            label={t('logs_animate_new')}
            hint={t('logs_animate_new_hint')}
            checked={settings.animateNewLogs}
            onChange={(animateNewLogs) => onUpdateSettings({ animateNewLogs })}
          />
          <ToggleRow
            label={t('logs_wrap_lines')}
            hint={t('logs_wrap_lines_hint')}
            checked={settings.wrapLines}
            onChange={(wrapLines) => onUpdateSettings({ wrapLines })}
          />
          <ToggleRow
            label={t('logs_gap_divider')}
            hint={t('logs_gap_divider_hint')}
            checked={settings.showGapDivider}
            onChange={(showGapDivider) => onUpdateSettings({ showGapDivider })}
          />
          <ToggleRow
            label={t('logs_keep_background')}
            hint={t('logs_keep_background_hint')}
            checked={settings.keepInBackground}
            onChange={(keepInBackground) => onUpdateSettings({ keepInBackground })}
          />
        </section>

        <section className="flex flex-col gap-3 pt-4 border-t border-separator">
          <h3 className="m-0 text-[0.88rem] font-semibold text-foreground-strong">
            {t('logs_filter_options')}
          </h3>

          <div className="flex flex-col">
            <ToggleRow
              label={t('logs_filter_regex')}
              checked={filterRegex}
              onChange={onToggleRegex}
              bordered={false}
            />
            <ToggleRow
              label={t('logs_filter_case')}
              checked={filterCaseSensitive}
              onChange={onToggleCaseSensitive}
              bordered={false}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="logs-filter-exclude-input"
              className="text-[0.8rem] font-medium text-foreground"
            >
              {t('logs_filter_exclude')}
            </label>
            <input
              id="logs-filter-exclude-input"
              type="text"
              className={cn(
                textInputClass,
                excludeRegexError && 'border-destructive focus:border-destructive',
              )}
              value={filterExclude}
              placeholder={t('logs_filter_exclude_placeholder')}
              aria-invalid={excludeRegexError || undefined}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChangeExclude(e.target.value)}
            />
            {excludeRegexError ? (
              <span className="text-[0.72rem] text-destructive">
                {t('logs_filter_regex_invalid')}
              </span>
            ) : null}
          </div>
        </section>
      </div>
    </SideSheet>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
  bordered = true,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  bordered?: boolean;
}) {
  return (
    <label
      className={cn(
        'flex items-center gap-4 py-3 cursor-pointer',
        bordered && 'border-b border-separator last:border-b-0',
      )}
    >
      <span className="flex flex-col gap-[3px] min-w-0">
        <span className="text-[0.84rem] text-foreground">{label}</span>
        {hint ? (
          <span className="text-[0.72rem] leading-[1.45] text-muted-foreground">{hint}</span>
        ) : null}
      </span>
      <span className="flex shrink-0 ml-auto">
        <Switch checked={checked} onChange={onChange} />
      </span>
    </label>
  );
}
