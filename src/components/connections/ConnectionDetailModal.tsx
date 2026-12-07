import cx from 'clsx';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { Check, Copy, X } from '~/components/shared/FeatherIcons';
import { getDateFnsLocale } from '~/misc/date-locale';
import prettyBytes from '~/misc/pretty-bytes';
import { formatElapsed } from '~/modules/connections/utils';
import { FormattedConn } from '~/store/connections';

import s from './ConnectionDetailModal.module.scss';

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

function JsonNode({ value, depth }: { value: unknown; depth: number }) {
  if (value === null || typeof value === 'boolean') {
    return <span className={s.jsonLiteral}>{String(value)}</span>;
  }
  if (typeof value === 'number') {
    return <span className={s.jsonNumber}>{String(value)}</span>;
  }
  if (typeof value === 'string') {
    return <span className={s.jsonString}>{JSON.stringify(value)}</span>;
  }

  const indent = '  '.repeat(depth);
  const childIndent = '  '.repeat(depth + 1);

  if (Array.isArray(value)) {
    if (value.length === 0) return <span className={s.jsonPunct}>[]</span>;
    return (
      <>
        <span className={s.jsonPunct}>{'[\n'}</span>
        {value.map((item, idx) => (
          <React.Fragment key={idx}>
            {childIndent}
            <JsonNode value={item} depth={depth + 1} />
            <span className={s.jsonPunct}>{idx < value.length - 1 ? ',\n' : '\n'}</span>
          </React.Fragment>
        ))}
        {indent}
        <span className={s.jsonPunct}>{']'}</span>
      </>
    );
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(
      ([, v]) => v !== undefined,
    );
    if (entries.length === 0) return <span className={s.jsonPunct}>{'{}'}</span>;
    return (
      <>
        <span className={s.jsonPunct}>{'{\n'}</span>
        {entries.map(([k, v], idx) => (
          <React.Fragment key={k}>
            {childIndent}
            <span className={s.jsonKey}>{JSON.stringify(k)}</span>
            <span className={s.jsonPunct}>{': '}</span>
            <JsonNode value={v} depth={depth + 1} />
            <span className={s.jsonPunct}>{idx < entries.length - 1 ? ',\n' : '\n'}</span>
          </React.Fragment>
        ))}
        {indent}
        <span className={s.jsonPunct}>{'}'}</span>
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
      <div className={s.overlay} onClick={onRequestClose} aria-hidden />
      <div className={s.panel} role="dialog" aria-modal="true" aria-label={t('conn_details')}>
        <div className={s.header}>
          <div className={s.headerMain}>
            <div className={s.headerTitle} title={conn.host}>
              {conn.host || t('conn_details')}
            </div>
            <div className={s.headerMeta}>
              <span>{conn.type}</span>
              <span className={s.metaDot} aria-hidden>
                ·
              </span>
              <span>{elapsed}</span>
            </div>
          </div>
          <div className={s.headerActions}>
            <button
              type="button"
              className={cx(s.rawToggle, { [s.rawToggleActive]: showRaw })}
              aria-pressed={showRaw}
              onClick={() => setShowRaw((prev) => !prev)}
            >
              {t('conn_raw_data')}
            </button>
            <button
              type="button"
              className={s.headerClose}
              onClick={onRequestClose}
              aria-label={t('close')}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className={s.body}>
          {showRaw ? (
            <div className={s.rawWrap}>
              <div className={s.rawToolbar}>
                <span className={s.rawHint}>JSON</span>
                <button
                  type="button"
                  className={cx(s.copyBtn, { [s.copyBtnDone]: copied })}
                  onClick={handleCopyRaw}
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  <span>{t(copied ? 'copied' : 'copy')}</span>
                </button>
              </div>
              <pre className={s.rawPre}>
                <code>
                  <JsonNode value={conn.raw} depth={0} />
                </code>
              </pre>
            </div>
          ) : (
            <>
              <div className={s.traffic}>
                <div className={s.trafficCol}>
                  <span className={s.sectionLabel}>{t('c_dl')}</span>
                  <div className={s.trafficValues}>
                    <span className={s.trafficTotal}>{prettyBytes(conn.download)}</span>
                    {!isClosed ? (
                      <span
                        className={cx(s.trafficSpeed, {
                          [s.speedDl]: dlSpeed > 0,
                          [s.speedMuted]: dlSpeed <= 0,
                        })}
                      >
                        {`${prettyBytes(dlSpeed)}/s`}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className={s.trafficCol}>
                  <span className={s.sectionLabel}>{t('c_ul')}</span>
                  <div className={s.trafficValues}>
                    <span className={s.trafficTotal}>{prettyBytes(conn.upload)}</span>
                    {!isClosed ? (
                      <span
                        className={cx(s.trafficSpeed, {
                          [s.speedUl]: ulSpeed > 0,
                          [s.speedMuted]: ulSpeed <= 0,
                        })}
                      >
                        {`${prettyBytes(ulSpeed)}/s`}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              {hops.length > 0 ? (
                <div className={s.section}>
                  <span className={s.sectionLabel}>{t('c_full_chain')}</span>
                  <div className={s.chainList}>
                    {hops.map((hop, idx) => {
                      const isLeaf = idx === hops.length - 1;
                      const canSwitch = switchableGroups.has(hop);
                      return (
                        <React.Fragment key={`${hop}-${idx}`}>
                          {idx > 0 ? (
                            <span className={s.chainSep} aria-hidden>
                              ›
                            </span>
                          ) : null}
                          {canSwitch ? (
                            <button
                              type="button"
                              data-proxy-switcher-trigger
                              className={s.chainGroupBtn}
                              title={t('switcher_switch_group_tip', { group: hop })}
                              onClick={() => onSelectProxyGroup(hop)}
                            >
                              {hop}
                            </button>
                          ) : (
                            <span
                              className={cx(s.chainHopText, {
                                [s.chainLeaf]: isLeaf,
                                [s.chainDirect]: isLeaf && conn.outboundType === 'Direct',
                                [s.chainReject]: isLeaf && conn.outboundType === 'Reject',
                              })}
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

              <dl className={s.metaList}>
                {metaRows.map((row) => (
                  <React.Fragment key={row.key}>
                    <dt className={s.metaLabel}>{row.label}</dt>
                    <dd className={cx(s.metaValue, { [s.metaMono]: row.mono })} title={row.value}>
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
