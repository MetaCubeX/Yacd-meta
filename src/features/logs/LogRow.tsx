import { Check, Copy } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '~/lib/utils';
import type { LogsOrder } from '~/store/types';
import type { Log, LogLevel } from '~/types';

import {
  formatLogLineForCopy,
  getTagBadgeClass,
  LOG_TYPES,
  LOGS_NEW_ANIMATION_WINDOW_MS,
  parseLogPayload,
  type ParsedLogPayload,
  splitHighlightParts,
} from './utils';

export type LogRowProps = {
  log: Log;
  order: LogsOrder;
  wrapLines: boolean;
  animateNew: boolean;
  mountTime: number;
  highlightMatcher: RegExp | null;
  hideTagBadge?: boolean;
  onTagClick?: (tagKey: string) => void;
  onSelectLog: (log: Log) => void;
};

function HighlightedText({ text, matcher }: { text: string; matcher: RegExp | null }) {
  if (!matcher || !text) return <>{text}</>;
  const parts = splitHighlightParts(text, matcher);
  if (parts.length === 1 && !parts[0].matched) return <>{text}</>;
  return (
    <>
      {parts.map((part, idx) =>
        part.matched ? (
          <mark key={idx} className="rounded-xs bg-warn-soft px-0.5 text-foreground-strong">
            {part.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part.text}</React.Fragment>
        ),
      )}
    </>
  );
}

function PayloadContent({ parsed, matcher }: { parsed: ParsedLogPayload; matcher: RegExp | null }) {
  if (parsed.kind === 'connection') {
    return (
      <>
        {parsed.source ? (
          <span className="font-mono text-muted-foreground">
            <HighlightedText text={parsed.source} matcher={matcher} />
          </span>
        ) : null}
        {parsed.source && parsed.target ? (
          <span className="mx-1 text-muted-foreground/70 select-none" aria-hidden>
            →
          </span>
        ) : null}
        {parsed.target ? (
          <span className="font-mono font-medium text-foreground-strong">
            <HighlightedText text={parsed.target} matcher={matcher} />
          </span>
        ) : null}
        {parsed.rule ? (
          <>
            <span className="mx-1.5 font-mono text-[0.68rem] text-muted-foreground">match</span>
            <span className="rounded bg-badge px-1 py-[0.5px] font-mono text-[0.7rem] text-foreground/85">
              <HighlightedText text={parsed.rule} matcher={matcher} />
            </span>
          </>
        ) : null}
        {parsed.proxy ? (
          <>
            <span className="mx-1.5 font-mono text-[0.68rem] text-muted-foreground">using</span>
            <span className="font-mono font-semibold text-accent-soft-foreground">
              <HighlightedText text={parsed.proxy} matcher={matcher} />
            </span>
          </>
        ) : null}
      </>
    );
  }

  if (parsed.kind === 'dns' && (parsed.dnsAction || parsed.dnsDomain || parsed.dnsResult)) {
    return (
      <>
        {parsed.dnsAction ? (
          <span className="mr-1.5 font-mono italic text-muted-foreground">
            <HighlightedText text={parsed.dnsAction} matcher={matcher} />
          </span>
        ) : null}
        {parsed.dnsDomain ? (
          <span className="font-mono font-medium text-foreground-strong">
            <HighlightedText text={parsed.dnsDomain} matcher={matcher} />
          </span>
        ) : null}
        {parsed.dnsResult ? (
          <>
            <span className="mx-1 text-muted-foreground/70 select-none" aria-hidden>
              →
            </span>
            <span className="font-mono text-muted-foreground">
              <HighlightedText text={parsed.dnsResult} matcher={matcher} />
            </span>
          </>
        ) : null}
      </>
    );
  }

  if (parsed.kind === 'health' && (parsed.healthStatus || parsed.healthDetail)) {
    return (
      <>
        {parsed.healthStatus ? (
          <span className="mr-1.5 font-mono font-medium text-foreground-strong">
            <HighlightedText text={parsed.healthStatus} matcher={matcher} />
          </span>
        ) : null}
        {parsed.healthDetail ? (
          <span className="font-mono text-foreground">
            <HighlightedText text={parsed.healthDetail} matcher={matcher} />
          </span>
        ) : null}
      </>
    );
  }

  return (
    <span className="font-mono">
      <HighlightedText text={parsed.raw} matcher={matcher} />
    </span>
  );
}

function getSeverityRowClass(type: string): string {
  if (type === 'error') {
    return 'border-l-2 border-l-destructive bg-destructive-soft/35 hover:bg-destructive-soft/55';
  }
  if (type === 'warning') {
    return 'border-l-2 border-l-warn bg-warn-soft/30 hover:bg-warn-soft/50';
  }
  return 'border-l-2 border-l-transparent hover:bg-accent';
}

export const LogRow: React.NamedExoticComponent<LogRowProps> = React.memo(function LogRow({
  log,
  order,
  wrapLines,
  animateNew,
  mountTime,
  highlightMatcher,
  hideTagBadge = false,
  onTagClick,
  onSelectLog,
}: LogRowProps) {
  const { t } = useTranslation();

  // Latch animation eligibility once on initial mount so old rows never replay on re-render.
  const [shouldAnimate] = React.useState(
    () =>
      animateNew &&
      log.timestamp > mountTime &&
      Date.now() - log.timestamp < LOGS_NEW_ANIMATION_WINDOW_MS,
  );

  const [copied, setCopied] = React.useState(false);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const parsed = React.useMemo(() => parseLogPayload(log), [log]);

  const handleRowClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const selectedText = window.getSelection()?.toString();
    if (selectedText && selectedText.length > 0) return;
    onSelectLog(log);
  };

  const handleTagClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onTagClick?.(log.tag);
  };

  const handleCopyClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const text = formatLogLineForCopy(log);
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1200);
    });
  };

  const levelLabel = LOG_TYPES[log.type as LogLevel] ?? log.type;

  return (
    <div
      onClick={handleRowClick}
      className={cn(
        'group relative flex cursor-pointer items-baseline gap-2 border-b border-border/70 py-[5px] pr-8 pl-3.5 text-xs transition-colors duration-100 max-[768px]:flex-wrap max-[768px]:gap-x-1.5 max-[768px]:gap-y-1 max-[768px]:py-1.5 max-[768px]:pr-8 max-[768px]:pl-2.5',
        getSeverityRowClass(log.type),
        shouldAnimate
          ? order === 'newest-top'
            ? 'yacd-log-enter-top'
            : 'yacd-log-enter-bottom'
          : undefined,
      )}
    >
      <span
        title={log.time}
        className="w-[88px] shrink-0 font-mono text-[0.7rem] tabular-nums text-muted-foreground opacity-85 max-[768px]:w-auto"
      >
        {log.shortTime}
      </span>

      <span
        className="w-[42px] shrink-0 rounded py-[1px] text-center text-[0.6rem] font-bold uppercase data-[type=debug]:bg-badge data-[type=debug]:text-muted-foreground data-[type=error]:bg-destructive-soft data-[type=error]:text-destructive data-[type=info]:bg-accent-soft data-[type=info]:text-accent-soft-foreground data-[type=warning]:bg-warn-soft data-[type=warning]:text-warn"
        data-type={log.type}
      >
        {levelLabel}
      </span>

      {!hideTagBadge && log.tag ? (
        <button
          type="button"
          onClick={handleTagClick}
          title={t('logs_filter_by_group')}
          className={cn(
            'max-w-[120px] shrink-0 cursor-pointer truncate rounded px-1.5 py-[1px] font-mono text-[0.65rem] leading-tight font-medium transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
            getTagBadgeClass(log.tag),
          )}
        >
          <HighlightedText text={log.tag} matcher={highlightMatcher} />
        </button>
      ) : null}

      <span
        className={cn(
          'min-w-0 flex-1 leading-normal text-foreground max-[768px]:basis-full',
          wrapLines ? 'wrap-anywhere whitespace-pre-wrap' : 'truncate whitespace-nowrap',
        )}
      >
        <PayloadContent parsed={parsed} matcher={highlightMatcher} />
      </span>

      <button
        type="button"
        onClick={handleCopyClick}
        title={copied ? t('logs_copied') : t('logs_copy_line')}
        aria-label={copied ? t('logs_copied') : t('logs_copy_line')}
        className={cn(
          'absolute right-2 inline-flex size-6 cursor-pointer items-center justify-center rounded border border-border bg-card/95 text-muted-foreground transition-opacity duration-100 hover:border-primary/40 hover:text-foreground-strong focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
          wrapLines ? 'top-1' : 'top-1/2 -translate-y-1/2',
          copied ? 'opacity-100 text-success' : 'opacity-0 group-hover:opacity-100',
        )}
      >
        {copied ? <Check size={12} strokeWidth={2.4} /> : <Copy size={12} />}
      </button>
    </div>
  );
});

export function LogGapDivider({ gapSeconds }: { gapSeconds: number }): React.ReactElement {
  const { t } = useTranslation();

  return (
    <div
      role="separator"
      aria-label={t('logs_gap_label', { seconds: gapSeconds })}
      className="flex items-center gap-2.5 px-4 py-1 select-none"
    >
      <span className="h-px flex-1 bg-separator/75" aria-hidden />
      <span className="rounded-full bg-badge px-2 py-[1px] font-mono text-[0.65rem] tabular-nums text-muted-foreground">
        {t('logs_gap_label', { seconds: gapSeconds })}
      </span>
      <span className="h-px flex-1 bg-separator/75" aria-hidden />
    </div>
  );
}
