import { Check, Copy, X } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '~/lib/utils';
import { getDateFnsLocale } from '~/misc/date-locale';
import prettyBytes from '~/misc/pretty-bytes';
import { formatElapsed } from '~/modules/connections/utils';
import { FormattedConn } from '~/store/connections';

type Props = {
  conn: FormattedConn | null;
  isClosed?: boolean;
  switchableGroups: ReadonlySet<string>;
  onSelectProxyGroup: (groupName: string) => void;
  onRequestClose: () => void;
};

type MetaRow = {
  key: string;
  label: string;
  value: string;
  mono?: boolean;
};

function formatSource(source: string, sourcePort: string) {
  if (!source) return '-';
  if (sourcePort && !source.endsWith(`:${sourcePort}`)) {
    return `${source}:${sourcePort}`;
  }
  return source;
}

function formatDestination(ip: string, port: string) {
  if (!ip) return port ? `:${port}` : '-';
  if (!port) return ip;
  const host = ip.includes(':') && !ip.startsWith('[') ? `[${ip}]` : ip;
  return `${host}:${port}`;
}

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

const jsonPunctClass = 'text-muted-foreground opacity-55';

function JsonNode({ value, depth }: { value: unknown; depth: number }) {
  if (value === null || typeof value === 'boolean') {
    return <span className="text-accent-soft-foreground">{String(value)}</span>;
  }
  if (typeof value === 'number') {
    return <span className="text-accent-soft-foreground">{String(value)}</span>;
  }
  if (typeof value === 'string') {
    return <span className="text-foreground-strong">{JSON.stringify(value)}</span>;
  }

  const indent = '  '.repeat(depth);
  const childIndent = '  '.repeat(depth + 1);

  if (Array.isArray(value)) {
    if (value.length === 0) return <span className={jsonPunctClass}>[]</span>;
    return (
      <>
        <span className={jsonPunctClass}>{'[\n'}</span>
        {value.map((item, idx) => (
          <React.Fragment key={idx}>
            {childIndent}
            <JsonNode value={item} depth={depth + 1} />
            <span className={jsonPunctClass}>{idx < value.length - 1 ? ',\n' : '\n'}</span>
          </React.Fragment>
        ))}
        {indent}
        <span className={jsonPunctClass}>{']'}</span>
      </>
    );
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(
      ([, v]) => v !== undefined,
    );
    if (entries.length === 0) return <span className={jsonPunctClass}>{'{}'}</span>;
    return (
      <>
        <span className={jsonPunctClass}>{'{\n'}</span>
        {entries.map(([k, v], idx) => (
          <React.Fragment key={k}>
            {childIndent}
            <span className="text-muted-foreground">{JSON.stringify(k)}</span>
            <span className={jsonPunctClass}>{': '}</span>
            <JsonNode value={v} depth={depth + 1} />
            <span className={jsonPunctClass}>{idx < entries.length - 1 ? ',\n' : '\n'}</span>
          </React.Fragment>
        ))}
        {indent}
        <span className={jsonPunctClass}>{'}'}</span>
      </>
    );
  }

  return <span>{String(value)}</span>;
}

export default function ConnectionDetailModal({
  conn,
  isClosed = false,
  switchableGroups,
  onSelectProxyGroup,
  onRequestClose,
}: Props) {
  const { t, i18n } = useTranslation();
  const [showRaw, setShowRaw] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const copyTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyRaw = React.useCallback(async () => {
    if (!conn) return;
    const ok = await copyText(JSON.stringify(conn.raw, null, 2));
    if (!ok) return;
    setCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 1600);
  }, [conn]);

  const hops = React.useMemo(() => (conn ? [...conn.chains].reverse() : []), [conn]);

  const elapsed = React.useMemo(() => {
    if (!conn) return '';
    if (isClosed) return t('Closed');
    return formatElapsed(conn.start, getDateFnsLocale(i18n.language));
  }, [conn, isClosed, t, i18n.language]);

  const metaRows = React.useMemo<MetaRow[]>(() => {
    if (!conn) return [];
    const rows: MetaRow[] = [
      { key: 'rule', label: t('c_rule'), value: conn.rule || '-' },
      { key: 'source', label: t('c_source'), value: formatSource(conn.source, conn.sourcePort) },
      {
        key: 'destination',
        label: t('c_destination'),
        value: formatDestination(conn.destinationIP, conn.destinationPort),
      },
    ];

    if (conn.sniffHost && conn.sniffHost !== '-') {
      rows.push({ key: 'sni', label: t('c_sni'), value: conn.sniffHost });
    }
    if (conn.process && conn.process !== '-') {
      rows.push({ key: 'process', label: t('c_process'), value: conn.process });
    }
    rows.push({ key: 'id', label: t('c_conn_id'), value: conn.id, mono: true });
    return rows;
  }, [conn, t]);

  if (!conn) return null;

  const dlSpeed = conn.downloadSpeedCurr ?? 0;
  const ulSpeed = conn.uploadSpeedCurr ?? 0;

  return (
    <>
      <div
        className="absolute inset-0 z-20 bg-[rgba(15,23,42,0.24)] transition-opacity duration-160 ease-[cubic-bezier(0.22,1,0.36,1)] starting:opacity-0 motion-reduce:transition-none max-[768px]:fixed max-[768px]:z-[149] max-[768px]:bg-[rgba(15,23,42,0.38)]"
        onClick={onRequestClose}
        aria-hidden
      />
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[21] flex flex-col w-[min(468px,calc(100%-32px))] max-h-[calc(100%-32px)] rounded-2xl bg-popover border border-border shadow-popover overflow-hidden transition-[opacity,transform] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] starting:opacity-0 starting:[transform:translateY(4px)_scale(0.98)] motion-reduce:transition-none max-[768px]:fixed max-[768px]:top-auto max-[768px]:left-2.5 max-[768px]:right-2.5 max-[768px]:bottom-[max(10px,env(safe-area-inset-bottom))] max-[768px]:translate-none max-[768px]:z-[150] max-[768px]:w-auto max-[768px]:max-h-[min(82dvh,600px)] max-[768px]:duration-200 max-[768px]:starting:[transform:translateY(16px)]"
        role="dialog"
        aria-modal="true"
        aria-label={t('conn_details')}
      >
        <div className="flex items-start shrink-0 gap-3 pt-[18px] px-5 pb-3.5 border-b border-separator">
          <div className="flex flex-col gap-1 min-w-0 flex-1">
            <div
              className="text-[0.98rem] font-semibold leading-[1.35] tracking-[-0.01em] text-foreground-strong [overflow-wrap:anywhere]"
              title={conn.host}
            >
              {conn.host || t('conn_details')}
            </div>
            <div className="flex items-center flex-wrap gap-1.5 text-[0.76rem] leading-[1.35] text-muted-foreground tabular-nums">
              <span>{conn.type}</span>
              <span className="opacity-50" aria-hidden>
                ·
              </span>
              <span>{elapsed}</span>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0 -mt-[3px] -mr-1">
            <button
              type="button"
              className={cn(
                'h-7 px-[9px] border-0 rounded-[7px] bg-transparent text-muted-foreground font-[inherit] text-[0.74rem] font-medium whitespace-nowrap cursor-pointer transition-[background-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none hover:bg-accent hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1',
                showRaw &&
                  'bg-accent-soft text-accent-soft-foreground hover:bg-accent-soft hover:text-accent-soft-foreground',
              )}
              aria-pressed={showRaw}
              onClick={() => setShowRaw((prev) => !prev)}
            >
              {t('conn_raw_data')}
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center shrink-0 size-7 p-0 border-0 rounded-full bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none hover:bg-accent hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1"
              onClick={onRequestClose}
              aria-label={t('close')}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pt-4 px-5 pb-5 flex flex-col gap-4 [scrollbar-width:thin] [scrollbar-color:var(--color-card-border)_transparent]">
          {showRaw ? (
            <div className="flex flex-col flex-[0_1_auto] min-h-0 rounded-[10px] bg-secondary overflow-hidden">
              <div className="flex items-center justify-between shrink-0 gap-2 py-2 pr-2.5 pl-3.5 border-b border-separator">
                <span className="font-mono text-[0.7rem] font-medium text-muted-foreground select-none">
                  JSON
                </span>
                <button
                  type="button"
                  className={cn(
                    'inline-flex items-center gap-[5px] h-6 px-2 border-0 rounded-md bg-transparent text-muted-foreground font-[inherit] text-[0.72rem] font-medium cursor-pointer transition-[background-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none hover:bg-accent hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1',
                    copied && 'text-success hover:text-success',
                  )}
                  onClick={handleCopyRaw}
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  <span>{t(copied ? 'copied' : 'copy')}</span>
                </button>
              </div>
              <pre className="flex-auto min-h-0 overflow-y-auto overscroll-contain m-0 py-3 px-3.5 font-mono text-[0.74rem] leading-[1.55] whitespace-pre-wrap [overflow-wrap:anywhere] [tab-size:2] text-foreground select-text [scrollbar-width:thin] [scrollbar-color:var(--color-card-border)_transparent]">
                <code>
                  <JsonNode value={conn.raw} depth={0} />
                </code>
              </pre>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-[0.74rem] font-medium leading-[1.3] text-muted-foreground">
                    {t('c_dl')}
                  </span>
                  <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
                    <span className="text-[0.96rem] font-semibold leading-[1.3] tracking-[-0.01em] text-foreground-strong tabular-nums">
                      {prettyBytes(conn.download)}
                    </span>
                    {!isClosed ? (
                      <span
                        className={cn(
                          'text-[0.78rem] font-medium leading-[1.3] tabular-nums',
                          dlSpeed > 0 ? 'text-success' : 'text-muted-foreground opacity-65',
                        )}
                      >
                        {`${prettyBytes(dlSpeed)}/s`}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-[0.74rem] font-medium leading-[1.3] text-muted-foreground">
                    {t('c_ul')}
                  </span>
                  <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
                    <span className="text-[0.96rem] font-semibold leading-[1.3] tracking-[-0.01em] text-foreground-strong tabular-nums">
                      {prettyBytes(conn.upload)}
                    </span>
                    {!isClosed ? (
                      <span
                        className={cn(
                          'text-[0.78rem] font-medium leading-[1.3] tabular-nums',
                          ulSpeed > 0 ? 'text-primary' : 'text-muted-foreground opacity-65',
                        )}
                      >
                        {`${prettyBytes(ulSpeed)}/s`}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              {hops.length > 0 ? (
                <div className="flex flex-col gap-2 pt-[15px] border-t border-separator">
                  <span className="text-[0.74rem] font-medium leading-[1.3] text-muted-foreground">
                    {t('c_full_chain')}
                  </span>
                  <div className="flex flex-wrap items-center gap-x-[5px] gap-y-1.5">
                    {hops.map((hop, idx) => {
                      const isLeaf = idx === hops.length - 1;
                      const canSwitch = switchableGroups.has(hop);
                      return (
                        <React.Fragment key={`${hop}-${idx}`}>
                          {idx > 0 ? (
                            <span
                              className="text-[0.78rem] leading-none text-muted-foreground opacity-45 select-none"
                              aria-hidden
                            >
                              ›
                            </span>
                          ) : null}
                          {canSwitch ? (
                            <button
                              type="button"
                              data-proxy-switcher-trigger
                              className="max-w-full py-0.5 px-2 rounded-md border border-border bg-secondary text-foreground-strong font-[inherit] text-[0.8rem] font-medium leading-[1.45] truncate cursor-pointer transition-[border-color,background-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none hover:border-primary hover:bg-accent-soft hover:text-accent-soft-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1"
                              title={t('switcher_switch_group_tip', { group: hop })}
                              onClick={() => onSelectProxyGroup(hop)}
                            >
                              {hop}
                            </button>
                          ) : (
                            <span
                              className={cn(
                                'max-w-full text-muted-foreground text-[0.82rem] leading-[1.45] truncate',
                                isLeaf && 'text-primary font-medium',
                                isLeaf && conn.outboundType === 'Direct' && 'text-success',
                                isLeaf && conn.outboundType === 'Reject' && 'text-destructive',
                              )}
                              title={hop}
                            >
                              {hop}
                            </span>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <dl className="grid grid-cols-[minmax(72px,max-content)_minmax(0,1fr)] gap-x-5 gap-y-2.5 items-baseline m-0 pt-[15px] border-t border-separator max-[768px]:gap-x-4">
                {metaRows.map((row) => (
                  <React.Fragment key={row.key}>
                    <dt className="max-w-[132px] text-[0.76rem] leading-[1.45] text-muted-foreground max-[768px]:max-w-[108px]">
                      {row.label}
                    </dt>
                    <dd
                      className={cn(
                        'm-0 min-w-0 text-[0.82rem] leading-[1.45] text-foreground [overflow-wrap:anywhere] tabular-nums',
                        row.mono && 'font-mono text-[0.74rem] text-muted-foreground',
                      )}
                      title={row.value}
                    >
                      {row.value}
                    </dd>
                  </React.Fragment>
                ))}
              </dl>
            </>
          )}
        </div>
      </div>
    </>
  );
}
