import { Check, ChevronsUpDown, Settings2 } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { Popover } from '~/components/shared/Popover';
import { cn } from '~/lib/utils';
import { useBackendReachability } from '~/modules/backend/hooks';
import {
  displayHost,
  formatBackendName,
  formatBackendTooltip,
  type ConnectionTestResult,
} from '~/modules/backend/utils';
import type { ClashAPIConfig } from '~/types';

const { useCallback, useState } = React;

type Props = {
  apiConfigs: ClashAPIConfig[];
  selectedIndex: number;
  /** Result of GET /version against the backend in use. */
  status: 'checking' | 'connected' | 'unreachable';
  /** Called only for a backend other than the one in use. */
  onSelect: (config: ClashAPIConfig) => void;
};

const dotBaseClass = 'shrink-0 size-2 rounded-full';
const statusClass = {
  checking: 'bg-muted-foreground opacity-40',
  connected: 'bg-success',
  unreachable: 'bg-destructive',
};

const itemClass =
  'w-full flex items-center gap-2.5 py-2 px-2.5 appearance-none border-0 rounded-lg bg-transparent text-foreground font-sans text-sm text-left no-underline cursor-pointer hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2';

/** BackendSwitcher is the sidebar control that lists saved backends and switches between them. */
export function BackendSwitcher({ apiConfigs, selectedIndex, status, onSelect }: Props) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((v) => !v), []);
  const results = useBackendReachability(apiConfigs, isOpen);
  const current = apiConfigs[selectedIndex];

  return (
    <Popover
      isOpen={isOpen}
      onClose={close}
      align="left"
      placement="top"
      className="flex w-full"
      label={t('switch_backend')}
      trigger={
        <button
          type="button"
          className={cn(
            'flex-1 min-w-0 flex items-center gap-2 py-2 px-2.5 appearance-none border border-transparent rounded-[10px] bg-accent text-foreground font-sans text-sm cursor-pointer transition-[border-color] duration-150 hover:border-separator focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2',
            isOpen && 'border-separator',
          )}
          title={current ? formatBackendTooltip(current) : undefined}
          aria-label={t('switch_backend')}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={toggle}
        >
          <span className={cn(dotBaseClass, statusClass[status])} />
          <span className="flex-1 min-w-0 truncate text-left tabular-nums">
            {current ? formatBackendName(current, true) : ''}
          </span>
          <ChevronsUpDown className="shrink-0 size-4 text-muted-foreground" />
        </button>
      }
    >
      <div className="w-[260px] max-w-full">
        <div className="px-2.5 pb-1.5 text-xs text-muted-foreground">{t('switch_backend')}</div>
        <ul className="m-0 p-0 list-none flex flex-col gap-0.5">
          {apiConfigs.map((config, idx) => {
            const isSelected = idx === selectedIndex;
            const result = results[idx];
            const hasAlias = Boolean(config.alias?.trim());
            return (
              <li key={config.baseURL + config.secret}>
                <button
                  type="button"
                  className={cn(itemClass, isSelected && 'bg-node-active hover:bg-node-active')}
                  title={formatBackendTooltip(config)}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => (isSelected ? close() : onSelect(config))}
                >
                  <span className={cn(dotBaseClass, statusDotClass(result))} />
                  <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <span className="truncate tabular-nums">{formatBackendName(config, true)}</span>
                    {hasAlias ? (
                      <span className="truncate text-[0.7rem] text-muted-foreground tabular-nums">
                        {displayHost(config.baseURL)}
                      </span>
                    ) : null}
                    <span
                      className={cn(
                        'truncate text-xs text-muted-foreground',
                        result?.ok === false && 'text-destructive',
                      )}
                    >
                      {statusText(result, t)}
                    </span>
                  </span>
                  {isSelected ? <Check className="shrink-0 size-4 text-primary" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-1.5 pt-1.5 border-t border-separator">
          <Link to="/backend" className={itemClass} onClick={close}>
            <Settings2 className="shrink-0 size-4 text-muted-foreground" />
            {t('manage_backends')}
          </Link>
        </div>
      </div>
    </Popover>
  );
}

function statusDotClass(result: ConnectionTestResult | undefined) {
  if (!result) return statusClass.checking;
  return result.ok ? statusClass.connected : statusClass.unreachable;
}

function statusText(result: ConnectionTestResult | undefined, t: (key: string) => string) {
  if (!result) return t('backend_checking');
  if (result.ok) return result.version || t('backend_test_ok');
  switch (result.reason) {
    case 'unreachable':
      return t('backend_test_unreachable');
    case 'not_clash':
      return t('backend_test_not_clash');
    case 'http':
      return result.message;
  }
}
