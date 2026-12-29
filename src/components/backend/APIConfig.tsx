import type { TFunction } from 'i18next';
import { CircleAlert, CircleCheckBig, Eye, EyeOff } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import Button from '~/components/shared/Button';
import { SegmentedControl } from '~/components/shared/SegmentedControl';
import SvgYacd from '~/components/shared/SvgYacd';
import { useToggle } from '~/hooks/basic';
import { cn } from '~/lib/utils';
import { useBackendConfigForm } from '~/modules/backend/hooks';
import type { ConnectionTestResult, Protocol } from '~/modules/backend/utils';
import type { ClashAPIConfigWithAddedAt } from '~/store/types';
import type { ClashAPIConfig } from '~/types';

import { BackendList } from './BackendList';

type Props = {
  apiConfigs: ClashAPIConfigWithAddedAt[];
  selectedClashAPIConfigIndex: number;
  onAddConfig: (config: ClashAPIConfig) => void;
  onRemoveConfig: (config: ClashAPIConfig) => void;
  onSelectConfig: (config: ClashAPIConfig) => void;
  onUpdateConfig: (prev: ClashAPIConfig, next: ClashAPIConfig) => void;
};

function describeTestFailure(result: Exclude<ConnectionTestResult, { ok: true }>, t: TFunction) {
  switch (result.reason) {
    case 'unreachable':
      return t('backend_test_unreachable');
    case 'not_clash':
      return t('backend_test_not_clash');
    case 'http':
      return t('backend_test_failed', { message: result.message });
  }
}

const protocolOptions: { value: Protocol; label: string }[] = [
  { value: 'http', label: 'HTTP' },
  { value: 'https', label: 'HTTPS' },
];

const fieldClass = 'min-w-0 flex flex-col gap-1.5';
const labelClass = 'flex items-center gap-1.5 text-xs font-medium text-muted-foreground';
// 16px on narrow viewports prevents iOS Safari auto-zoom on focus.
const inputClass =
  'appearance-none w-full min-w-0 h-[38px] box-border px-2.5 font-sans text-sm text-foreground bg-input-bg border border-input rounded-[10px] outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground placeholder:opacity-60 focus:border-ring focus:ring-3 focus:ring-accent-soft max-[30em]:text-base';

export default function APIConfig({
  apiConfigs,
  selectedClashAPIConfigIndex,
  onAddConfig,
  onRemoveConfig,
  onSelectConfig,
  onUpdateConfig,
}: Props) {
  const { t } = useTranslation();
  const [showSecret, toggleSecret] = useToggle();
  const hostInputRef = React.useRef<HTMLInputElement>(null);
  const {
    protocol,
    host,
    port,
    secret,
    alias,
    errMsg,
    baseURLPreview,
    isTesting,
    testResult,
    editing,
    startEdit,
    startDuplicate,
    cancelEdit,
    handleProtocolOnChange,
    handleInputOnChange,
    handleContentOnKeyDown,
    onTest,
    onConfirm,
  } = useBackendConfigForm({ onAddConfig, onUpdateConfig });

  const handleDuplicate = React.useCallback(
    (config: ClashAPIConfig) => {
      startDuplicate(config);
      hostInputRef.current?.focus();
    },
    [startDuplicate],
  );

  const SecretIcon = showSecret ? EyeOff : Eye;

  return (
    <div
      className="w-[520px] max-w-full mx-auto pt-10 pb-12 flex flex-col gap-6 focus:outline-none max-[30em]:gap-5 max-[30em]:pt-6 max-[30em]:pb-20"
      onKeyDown={handleContentOnKeyDown}
    >
      <header className="flex flex-col items-center text-center gap-2">
        <div className="[--stroke:var(--color-background)] text-[#20497e] opacity-85 transition-opacity duration-400 hover:opacity-100">
          <SvgYacd width={96} height={96} stroke="var(--stroke)" />
        </div>
        <h1 className="mt-1 mb-0 text-xl font-semibold text-foreground-strong">
          {editing ? t('backend_form_title_edit') : t('backend_form_title')}
        </h1>
        <p className="m-0 text-[0.85rem] leading-[1.5] text-muted-foreground">
          {editing
            ? editing.alias?.trim()
              ? `${editing.alias.trim()} · ${editing.baseURL}`
              : editing.baseURL
            : t('backend_form_desc')}
        </p>
      </header>

      <section className="p-5 rounded-card bg-card border border-border shadow-card flex flex-col gap-4 max-[30em]:p-4">
        <div className="grid gap-y-3.5 gap-x-3 grid-cols-[minmax(140px,auto)_minmax(0,1fr)_88px] max-[30em]:grid-cols-[minmax(0,1fr)_88px]">
          <div className={cn(fieldClass, 'max-[30em]:col-span-full')}>
            <span className={labelClass} id="backend-protocol-label">
              {t('protocol')}
            </span>
            <SegmentedControl
              options={protocolOptions}
              value={protocol}
              onChange={handleProtocolOnChange}
              label={t('protocol')}
              className="h-[38px]"
            />
          </div>

          <div className={fieldClass}>
            <label className={labelClass} htmlFor="backend-host">
              {t('host')}
            </label>
            <input
              ref={hostInputRef}
              className={inputClass}
              id="backend-host"
              name="host"
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="127.0.0.1"
              value={host}
              onChange={handleInputOnChange}
            />
          </div>

          <div className={fieldClass}>
            <label className={labelClass} htmlFor="backend-port">
              {t('port')}
            </label>
            <input
              className={inputClass}
              id="backend-port"
              name="port"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="9090"
              value={port}
              onChange={handleInputOnChange}
            />
          </div>

          <div className={cn(fieldClass, 'col-span-full')}>
            <label className={labelClass} htmlFor="backend-secret">
              {t('secret')}
              <span className="px-1.5 py-[1px] rounded-full bg-badge text-badge-foreground text-[0.65rem] font-normal lowercase">
                {t('optional')}
              </span>
            </label>
            <div className="relative flex items-center">
              <input
                className={cn(inputClass, 'pr-10')}
                id="backend-secret"
                name="secret"
                type={showSecret ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                value={secret}
                onChange={handleInputOnChange}
              />
              <button
                type="button"
                className="absolute right-1 inline-flex items-center justify-center size-[30px] p-0 appearance-none border-0 rounded-lg bg-transparent text-muted-foreground cursor-pointer hover:text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
                onClick={toggleSecret}
                title={showSecret ? t('hide_secret') : t('show_secret')}
                aria-label={showSecret ? t('hide_secret') : t('show_secret')}
              >
                <SecretIcon size={16} />
              </button>
            </div>
          </div>

          <div className={cn(fieldClass, 'col-span-full')}>
            <label className={labelClass} htmlFor="backend-alias">
              {t('backend_alias')}
              <span className="px-1.5 py-[1px] rounded-full bg-badge text-badge-foreground text-[0.65rem] font-normal lowercase">
                {t('optional')}
              </span>
            </label>
            <input
              className={inputClass}
              id="backend-alias"
              name="alias"
              type="text"
              autoComplete="off"
              placeholder={t('backend_alias_placeholder')}
              value={alias}
              onChange={handleInputOnChange}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 max-[30em]:flex-col max-[30em]:items-stretch">
          <div className="min-w-0 text-xs leading-[1.4]">
            {errMsg ? (
              <span className="inline-flex items-center gap-1.5 text-destructive [&_svg]:shrink-0">
                <CircleAlert size={14} />
                {errMsg}
              </span>
            ) : testResult?.ok ? (
              <span className="inline-flex items-center gap-1.5 text-success [&_svg]:shrink-0">
                <CircleCheckBig size={14} />
                {testResult.version
                  ? t('backend_test_ok_version', { version: testResult.version })
                  : t('backend_test_ok')}
              </span>
            ) : testResult ? (
              <span className="inline-flex items-center gap-1.5 text-destructive [&_svg]:shrink-0">
                <CircleAlert size={14} />
                {describeTestFailure(testResult, t)}
              </span>
            ) : baseURLPreview ? (
              <span className="block text-muted-foreground font-mono truncate">
                {baseURLPreview}
              </span>
            ) : null}
          </div>
          <div className="shrink-0 flex items-center gap-2 max-[30em]:justify-end">
            <Button
              kind="minimal"
              label={t('test_connection')}
              onClick={onTest}
              isLoading={isTesting}
            />
            {editing ? (
              <Button kind="minimal" label={t('cancel_edit')} onClick={cancelEdit} />
            ) : null}
            <Button label={editing ? t('save_backend') : t('add_backend')} onClick={onConfirm} />
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2 px-1">
          <h2 className="m-0 text-[0.8rem] font-semibold tracking-[0.02em] uppercase text-muted-foreground">
            {t('saved_backends')}
          </h2>
          {apiConfigs.length > 0 ? (
            <span className="px-2 py-[1px] rounded-full bg-badge text-badge-foreground text-[0.7rem] tabular-nums">
              {apiConfigs.length}
            </span>
          ) : null}
        </div>
        {apiConfigs.length > 0 ? (
          <BackendList
            apiConfigs={apiConfigs}
            selectedClashAPIConfigIndex={selectedClashAPIConfigIndex}
            editing={editing}
            onRemove={onRemoveConfig}
            onSelect={onSelectConfig}
            onEdit={startEdit}
            onDuplicate={handleDuplicate}
          />
        ) : (
          <p className="m-0 p-5 text-center text-[0.8rem] text-muted-foreground border border-dashed border-border rounded-card">
            {t('no_saved_backends')}
          </p>
        )}
      </section>
    </div>
  );
}
