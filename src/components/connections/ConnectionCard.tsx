import { ArrowDown, ArrowUp, X } from 'lucide-react';
import React from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '~/lib/utils';
import { getDateFnsLocale } from '~/misc/date-locale';
import prettyBytes from '~/misc/pretty-bytes';
import { formatElapsed, splitHostTail } from '~/modules/connections/utils';
import { FormattedConn } from '~/store/connections';

interface Props {
  conn: FormattedConn;
  onDisconnect: (id: string, e: React.MouseEvent) => void;
  onClick: () => void;
}

const ConnectionCard = React.memo(function ConnectionCard({ conn, onDisconnect, onClick }: Props) {
  const { i18n } = useTranslation();

  const timeAgo = formatElapsed(conn.start, getDateFnsLocale(i18n.language));
  const busy = (conn.downloadSpeedCurr ?? 0) + (conn.uploadSpeedCurr ?? 0) > 0;
  const { head: hostHead, tail: hostTail } = splitHostTail(conn.host);

  return (
    <div
      className="flex flex-col gap-1 h-[112px] mb-2 py-2.5 px-3.5 rounded-[14px] bg-card border border-border shadow-card cursor-pointer overflow-hidden transition-[border-color,background-color] duration-150 ease-in-out hover:border-primary active:scale-[0.99]"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <div className="flex items-center gap-2 h-7 min-w-0">
        <span
          className={cn(
            'flex-[0_0_7px] size-[7px] rounded-full',
            busy ? 'bg-success opacity-100' : 'bg-muted-foreground opacity-40',
          )}
          aria-hidden
        />
        <div
          className="flex flex-1 min-w-0 text-[0.9rem] font-semibold text-foreground-strong overflow-hidden"
          title={conn.host}
        >
          <span className="flex-[0_1000_auto] min-w-[2em] truncate">{hostHead}</span>
          {hostTail ? <span className="flex-none whitespace-nowrap">{hostTail}</span> : null}
        </div>
        <div className="shrink-0 text-[0.72rem] text-muted-foreground">{timeAgo}</div>
      </div>

      <div className="flex items-center gap-2 h-7 min-w-0">
        <span
          className={cn(
            'py-[3px] px-2 rounded-[7px] text-[0.68rem] whitespace-nowrap',
            conn.network === 'udp'
              ? 'bg-udp-soft text-udp'
              : 'bg-accent-soft text-accent-soft-foreground',
          )}
        >
          {conn.type}
        </span>
        <div className="flex gap-3 ml-auto text-[0.72rem] tabular-nums text-muted-foreground">
          <span className="flex items-center gap-[3px]">
            <ArrowDown size={11} />
            {prettyBytes(conn.download)}
          </span>
          <span className="flex items-center gap-[3px]">
            <ArrowUp size={11} />
            {prettyBytes(conn.upload)}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 h-7 min-w-0">
        <div className="flex items-center gap-1.5 flex-1 min-w-0 text-[0.74rem] text-muted-foreground">
          <span className="truncate">{conn.rule}</span>
          <span className="shrink-0 opacity-55" aria-hidden>
            ›
          </span>
          <span className="font-medium text-primary truncate">{conn.chainNode}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[0.74rem] tabular-nums text-success">
            {prettyBytes(conn.downloadSpeedCurr)}/s
          </span>
          <button
            type="button"
            className="flex items-center justify-center size-[26px] border-0 rounded-full bg-badge text-muted-foreground cursor-pointer hover:bg-destructive-soft hover:text-destructive"
            onClick={(e) => {
              e.stopPropagation();
              onDisconnect(conn.id, e);
            }}
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  );
});

export default ConnectionCard;
