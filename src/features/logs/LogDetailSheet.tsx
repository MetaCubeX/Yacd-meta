import { Check, Copy, Filter } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '~/lib/utils';
import { OTHER_TAG_KEY } from '~/store/logs';
import { toast } from '~/store/toast';
import type { Log, LogLevel } from '~/types';
import { SideSheet } from '~/ui/SideSheet';

import { formatLogLineForCopy, getTagBadgeClass, LOG_TYPES, parseLogPayload } from './utils';

export type LogDetailSheetProps = {
  log: Log | null;
  onClose: () => void;
  onFilterByTag: (tagKey: string) => void;
};

type CopyKind = 'line' | 'payload' | 'json';

const actionBtnClass =
  'inline-flex flex-1 items-center justify-center gap-1.5 h-8 px-2.5 rounded-[9px] border border-border bg-card text-foreground font-[inherit] text-[0.76rem] font-medium whitespace-nowrap cursor-pointer transition-[border-color,color,background-color] duration-150 hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1';

// Fallback to execCommand so copy still works on LAN HTTP origins where navigator.clipboard is absent.
async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback.
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  return ok;
}

export function LogDetailSheet({ log, onClose, onFilterByTag }: LogDetailSheetProps) {
  const { t } = useTranslation();
  const [copiedKind, setCopiedKind] = React.useState<CopyKind | null>(null);
  const copyTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  React.useEffect(() => {
    setCopiedKind(null);
  }, [log?.id]);

  const parsed = React.useMemo(() => (log ? parseLogPayload(log) : null), [log]);

  const handleCopy = React.useCallback(
    async (kind: CopyKind) => {
      if (!log) return;
      const text =
        kind === 'line'
          ? formatLogLineForCopy(log)
          : kind === 'payload'
            ? log.payload
            : JSON.stringify(log, null, 2);
      const ok = await copyText(text);
      if (!ok) return;
      setCopiedKind(kind);
      toast('info', t('logs_copied'));
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedKind(null);
        copyTimerRef.current = null;
      }, 1600);
    },
    [log, t],
  );

  const handleFilterGroup = React.useCallback(() => {
    if (!log) return;
    onFilterByTag(log.tag || OTHER_TAG_KEY);
    onClose();
  }, [log, onClose, onFilterByTag]);

  const parsedRows = React.useMemo(() => {
    if (!parsed) return [];
    const rows: Array<{ key: string; label: string; value: string; mono?: boolean }> = [];
    if (parsed.kind === 'connection') {
      if (parsed.source) {
        rows.push({
          key: 'source',
          label: t('logs_detail_source'),
          value: parsed.source,
          mono: true,
        });
      }
      if (parsed.target) {
        rows.push({
          key: 'target',
          label: t('logs_detail_target'),
          value: parsed.target,
          mono: true,
        });
      }
      if (parsed.rule) {
        rows.push({ key: 'rule', label: t('logs_detail_rule'), value: parsed.rule, mono: true });
      }
      if (parsed.proxy) {
        rows.push({ key: 'proxy', label: t('logs_detail_proxy'), value: parsed.proxy });
      }
    } else if (parsed.kind === 'dns') {
      if (parsed.dnsAction) {
        rows.push({ key: 'dnsAction', label: t('c_type'), value: parsed.dnsAction });
      }
      if (parsed.dnsDomain) {
        rows.push({ key: 'dnsDomain', label: t('c_host'), value: parsed.dnsDomain, mono: true });
      }
      if (parsed.dnsResult) {
        rows.push({
          key: 'dnsResult',
          label: t('logs_detail_target'),
          value: parsed.dnsResult,
          mono: true,
        });
      }
    } else if (parsed.kind === 'health') {
      if (parsed.healthStatus) {
        rows.push({ key: 'healthStatus', label: t('c_type'), value: parsed.healthStatus });
      }
      if (parsed.healthDetail) {
        rows.push({
          key: 'healthDetail',
          label: t('rule_col_payload'),
          value: parsed.healthDetail,
          mono: true,
        });
      }
    }
    return rows;
  }, [parsed, t]);

  const levelLabel = log ? (LOG_TYPES[log.type as LogLevel] ?? log.type) : '';
  const tagKey = log ? log.tag || OTHER_TAG_KEY : OTHER_TAG_KEY;
  const tagLabel = log ? log.tag || t('logs_other_group') : '';

  return (
    <SideSheet
      isOpen={log !== null}
      onRequestClose={onClose}
      title={t('logs_detail_title')}
      size="sm"
    >
      {log ? (
        <div className="flex flex-1 flex-col gap-5 min-h-0 overflow-y-auto overscroll-contain py-5 px-[22px] max-[640px]:p-4">
          <dl className="grid grid-cols-[minmax(72px,max-content)_minmax(0,1fr)] items-baseline gap-x-4 gap-y-3 m-0">
            <dt className="text-[0.76rem] text-muted-foreground">{t('logs_detail_time')}</dt>
            <dd className="m-0 min-w-0 font-mono text-[0.8rem] text-foreground tabular-nums [overflow-wrap:anywhere]">
              {log.time}
            </dd>

            <dt className="text-[0.76rem] text-muted-foreground">{t('logs_detail_level')}</dt>
            <dd className="m-0 min-w-0">
              <span
                className="inline-flex items-center rounded px-2 py-[2px] text-[0.66rem] font-bold uppercase data-[type=debug]:bg-badge data-[type=debug]:text-muted-foreground data-[type=error]:bg-destructive-soft data-[type=error]:text-destructive data-[type=info]:bg-accent-soft data-[type=info]:text-accent-soft-foreground data-[type=warning]:bg-warn-soft data-[type=warning]:text-warn"
                data-type={log.type}
              >
                {levelLabel}
              </span>
            </dd>

            <dt className="text-[0.76rem] text-muted-foreground">{t('logs_detail_group')}</dt>
            <dd className="m-0 flex flex-wrap items-center gap-2 min-w-0">
              <span
                className={cn(
                  'inline-flex items-center rounded px-2 py-[2px] text-[0.7rem] font-semibold',
                  getTagBadgeClass(tagKey),
                )}
              >
                {tagLabel}
              </span>
              <button
                type="button"
                className="inline-flex items-center gap-1 h-6 px-2 rounded-md border border-border bg-secondary text-foreground font-[inherit] text-[0.72rem] font-medium cursor-pointer transition-[border-color,color] duration-150 hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1"
                onClick={handleFilterGroup}
              >
                <Filter size={11} />
                <span>{t('logs_filter_by_group')}</span>
              </button>
            </dd>

            {parsedRows.map((row) => (
              <React.Fragment key={row.key}>
                <dt className="text-[0.76rem] text-muted-foreground">{row.label}</dt>
                <dd
                  className={cn(
                    'm-0 min-w-0 text-[0.8rem] leading-[1.45] text-foreground [overflow-wrap:anywhere]',
                    row.mono && 'font-mono text-[0.76rem]',
                  )}
                >
                  {row.value}
                </dd>
              </React.Fragment>
            ))}
          </dl>

          <section className="flex flex-col gap-2 pt-4 border-t border-separator">
            <span className="text-[0.76rem] font-medium text-muted-foreground">
              {t('logs_detail_raw')}
            </span>
            <pre className="m-0 max-h-[260px] overflow-y-auto overscroll-contain rounded-[10px] border border-border bg-secondary px-3.5 py-3 font-mono text-[0.75rem] leading-[1.55] whitespace-pre-wrap [overflow-wrap:anywhere] text-foreground select-text">
              {log.payload}
            </pre>
          </section>

          <section className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              className={cn(
                actionBtnClass,
                copiedKind === 'line' && 'border-success text-success hover:text-success',
              )}
              onClick={() => handleCopy('line')}
            >
              {copiedKind === 'line' ? <Check size={13} /> : <Copy size={13} />}
              <span>{t('logs_copy_line')}</span>
            </button>
            <button
              type="button"
              className={cn(
                actionBtnClass,
                copiedKind === 'payload' && 'border-success text-success hover:text-success',
              )}
              onClick={() => handleCopy('payload')}
            >
              {copiedKind === 'payload' ? <Check size={13} /> : <Copy size={13} />}
              <span>{t('logs_copy_payload')}</span>
            </button>
            <button
              type="button"
              className={cn(
                actionBtnClass,
                copiedKind === 'json' && 'border-success text-success hover:text-success',
              )}
              onClick={() => handleCopy('json')}
            >
              {copiedKind === 'json' ? <Check size={13} /> : <Copy size={13} />}
              <span>{t('logs_copy_json')}</span>
            </button>
          </section>
        </div>
      ) : null}
    </SideSheet>
  );
}
