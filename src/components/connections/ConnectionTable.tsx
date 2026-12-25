import { ArrowDown, ArrowUp, ChevronDown, SlidersVertical, X } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { RowComponentProps, List as VirtualList } from 'react-window';

import { Skeleton, SkeletonText } from '~/components/shared/Skeleton';
import { useMediaQuery } from '~/hooks/useMediaQuery';
import { cn } from '~/lib/utils';
import { getDateFnsLocale } from '~/misc/date-locale';
import prettyBytes from '~/misc/pretty-bytes';
import { useElementWidth } from '~/modules/connections/hooks';
import {
  ColumnFilterOption,
  ColumnFilters,
  ConnectionColumn,
  formatElapsed,
  SortState,
  splitHostTail,
} from '~/modules/connections/utils';
import { FormattedConn } from '~/store/connections';

import { ColumnFilterButton, MobileColumnFilter } from './ColumnFilter';
import ConnectionCard from './ConnectionCard';
import ConnectionDetailModal from './ConnectionDetailModal';

const ROW_HEIGHT = 44;
const CARD_HEIGHT = 120;
/** 纵向滚动条宽度，见 main.scss */
const SCROLLBAR_SIZE = 8;
// 列间距和行内边距由 JS 施加而非写在样式里：computeWidths 必须把它们算进可用
// 宽度，两处一旦不同步表格就会横向溢出
const COLUMN_GAP = 10;
const ROW_PADDING_X = 12;

/**
 * 按 grow 把剩余宽度分给流式列，返回每列实际像素宽和整行宽度。
 *
 * 分配受 max 约束：吃满上限的列退出分配、把余量让给还有余地的列，循环到分完为止。
 * 全部吃满后剩下的空间就留白，不再无限撑宽那几列。
 */
function computeWidths(columns: ConnectionColumn[], containerWidth: number) {
  const chrome = Math.max(0, columns.length - 1) * COLUMN_GAP + ROW_PADDING_X * 2;
  const widths = columns.map((c) => c.width);
  const minTotal = widths.reduce((sum, w) => sum + w, 0);
  // 列宽之外还要放下 gap 和 padding，可用于列的空间要先把它们扣掉
  const contentSpace = Math.max(0, containerWidth - SCROLLBAR_SIZE - chrome);

  let extra = contentSpace - minTotal;
  const pool = new Set(columns.map((c, i) => i).filter((i) => (columns[i].grow ?? 0) > 0));

  while (extra > 0.5 && pool.size > 0) {
    const growTotal = [...pool].reduce((sum, i) => sum + (columns[i].grow ?? 0), 0);
    const saturated: number[] = [];
    let consumed = 0;

    for (const i of pool) {
      const share = (extra * (columns[i].grow ?? 0)) / growTotal;
      const room = (columns[i].max ?? Infinity) - widths[i];
      const add = Math.min(share, room);
      widths[i] += add;
      consumed += add;
      if (add < share) saturated.push(i);
    }

    extra -= consumed;
    if (consumed <= 0.5) break;
    for (const i of saturated) pool.delete(i);
  }

  const columnsTotal = widths.reduce((sum, w) => sum + w, 0);
  // 列没占满时行仍然铺满容器，这样 hover 背景和分隔线不会只画一半
  const tableWidth = Math.max(columnsTotal + chrome, containerWidth - SCROLLBAR_SIZE);
  return { widths, tableWidth };
}

const chainBtnBaseClass =
  'flex-[0_1_auto] min-w-0 py-0.5 px-1.5 -m-0.5 border border-transparent rounded-md bg-transparent text-muted-foreground font-[inherit] text-[0.76rem] font-medium leading-[1.3] truncate cursor-pointer transition-[background-color,border-color,color] duration-[140ms] ease-in-out hover:bg-accent-soft hover:text-accent-soft-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-1';

const chainBtnActiveClass = 'bg-accent-soft border-primary text-accent-soft-foreground';

const numClass = 'text-[0.75rem] text-muted-foreground tabular-nums truncate';

function Cell({
  column,
  conn,
  isClosed,
  fullChain,
  locale,
  switchableGroups,
  activeSwitcherGroup,
  onSelectProxyGroup,
  onClose,
  formatSwitchGroupTip,
}: {
  column: ConnectionColumn;
  conn: FormattedConn;
  isClosed: boolean;
  fullChain: boolean;
  locale: ReturnType<typeof getDateFnsLocale>;
  switchableGroups: ReadonlySet<string>;
  activeSwitcherGroup: string | null;
  onSelectProxyGroup: (groupName: string, conn: FormattedConn) => void;
  onClose: (id: string, e: React.MouseEvent) => void;
  formatSwitchGroupTip: (group: string) => string;
}) {
  switch (column.kind) {
    case 'ctrl':
      return (
        <button
          type="button"
          className="inline-flex items-center justify-center appearance-none size-[22px] p-0 border-0 rounded-full bg-badge text-muted-foreground cursor-pointer transition-[background-color,color] duration-150 ease-in-out hover:bg-destructive-soft hover:text-destructive"
          onClick={(e) => onClose(conn.id, e)}
          title="close"
        >
          <X size={13} />
        </button>
      );

    case 'host': {
      const busy = !isClosed && (conn.downloadSpeedCurr ?? 0) + (conn.uploadSpeedCurr ?? 0) > 0;
      const { head, tail } = splitHostTail(conn.host);
      return (
        <>
          <span
            className={cn(
              'flex-[0_0_7px] size-[7px] rounded-full',
              busy
                ? 'bg-success shadow-[0_0_0_3px_var(--color-success-soft-bg)] animate-pulse'
                : 'bg-muted-foreground opacity-40',
            )}
            aria-hidden
          />
          <span
            className="flex min-w-0 overflow-hidden text-[0.82rem] font-medium text-foreground-strong"
            title={conn.host}
          >
            {/* 头部让位、TLD 和端口不让位，列再窄也留着 .com:443；头部保留 2em 下限 */}
            <span className="flex-[0_1000_auto] min-w-[2em] truncate">{head}</span>
            {tail ? <span className="flex-none whitespace-nowrap">{tail}</span> : null}
          </span>
        </>
      );
    }

    case 'chip': {
      if (column.id === 'type') {
        const udp = conn.network === 'udp';
        return (
          <span
            className={cn(
              'inline-block max-w-full py-[3px] px-2 rounded-[7px] text-[0.7rem] leading-[1.4] truncate',
              udp ? 'bg-udp-soft text-udp' : 'bg-accent-soft text-accent-soft-foreground',
            )}
            title={conn.type}
          >
            {conn.type}
          </span>
        );
      }
      const value = String((conn as any)[column.id] ?? '');
      return (
        <span
          className="inline-block max-w-full py-[3px] px-2 rounded-[7px] text-[0.7rem] leading-[1.4] truncate bg-badge text-badge-foreground"
          title={value}
        >
          {value}
        </span>
      );
    }

    case 'chain': {
      if (fullChain) {
        const hops = [...conn.chains].reverse();
        return (
          <div className="flex items-center gap-1 min-w-0 max-w-full overflow-hidden">
            {hops.map((hop, idx) => {
              const isLeaf = idx === hops.length - 1;
              const canSwitch = switchableGroups.has(hop);
              return (
                <React.Fragment key={`${hop}-${idx}`}>
                  {idx > 0 ? (
                    <span
                      className="flex-none text-[0.7rem] text-muted-foreground opacity-60"
                      aria-hidden
                    >
                      ›
                    </span>
                  ) : null}
                  {canSwitch ? (
                    <button
                      type="button"
                      data-proxy-switcher-trigger
                      className={cn(
                        chainBtnBaseClass,
                        activeSwitcherGroup === hop && chainBtnActiveClass,
                      )}
                      title={formatSwitchGroupTip(hop)}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectProxyGroup(hop, conn);
                      }}
                      onKeyDown={(e) => e.stopPropagation()}
                    >
                      {hop}
                    </button>
                  ) : (
                    <span
                      className={cn(
                        isLeaf
                          ? 'text-[0.76rem] font-medium text-primary truncate'
                          : 'text-[0.76rem] text-muted-foreground truncate',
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
        );
      }
      const canSwitchOuter = Boolean(conn.chainGroup && switchableGroups.has(conn.chainGroup));
      return (
        <div className="flex items-center gap-1 min-w-0 max-w-full overflow-hidden">
          {conn.chainGroup ? (
            <>
              {canSwitchOuter ? (
                <button
                  type="button"
                  data-proxy-switcher-trigger
                  className={cn(
                    chainBtnBaseClass,
                    activeSwitcherGroup === conn.chainGroup && chainBtnActiveClass,
                  )}
                  title={formatSwitchGroupTip(conn.chainGroup)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectProxyGroup(conn.chainGroup, conn);
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  {conn.chainGroup}
                </button>
              ) : (
                <span
                  className="text-[0.76rem] text-muted-foreground truncate"
                  title={conn.chainGroup}
                >
                  {conn.chainGroup}
                </span>
              )}
              <span
                className="flex-none text-[0.7rem] text-muted-foreground opacity-60"
                aria-hidden
              >
                ›
              </span>
            </>
          ) : null}
          <span
            className={cn(
              'text-[0.76rem] font-medium text-primary truncate',
              conn.outboundType === 'Direct' && 'text-success',
              conn.outboundType === 'Reject' && 'text-destructive',
            )}
            title={conn.chainNode}
          >
            {conn.chainNode}
          </span>
        </div>
      );
    }

    default: {
      switch (column.id) {
        case 'start':
          return (
            <span className={numClass}>{isClosed ? '—' : formatElapsed(conn.start, locale)}</span>
          );
        case 'download':
        case 'upload':
          return <span className={numClass}>{prettyBytes((conn as any)[column.id])}</span>;
        case 'downloadSpeedCurr':
        case 'uploadSpeedCurr': {
          const speed = (conn as any)[column.id] as number;
          const dim = isClosed || speed < 1;
          return (
            <span
              className={cn(
                'text-[0.76rem] font-medium tabular-nums whitespace-nowrap',
                dim && 'text-muted-foreground opacity-55',
                !dim && column.id === 'downloadSpeedCurr' && 'text-success',
                !dim && column.id === 'uploadSpeedCurr' && 'text-primary',
              )}
            >
              {isClosed ? '—' : `${prettyBytes(speed)}/s`}
            </span>
          );
        }
        case 'network':
          return <span className={numClass}>{conn.network.toUpperCase()}</span>;
        default: {
          const value = String((conn as any)[column.id] ?? '');
          return (
            <span className={numClass} title={value}>
              {value}
            </span>
          );
        }
      }
    }
  }
}

type RowProps = {
  rows: FormattedConn[];
  columns: ConnectionColumn[];
  widths: number[];
  tableWidth: number;
  gridTemplate: string;
  isClosed: boolean;
  fullChain: boolean;
  locale: ReturnType<typeof getDateFnsLocale>;
  switchableGroups: ReadonlySet<string>;
  activeSwitcherGroup: string | null;
  onSelectProxyGroup: (groupName: string, conn: FormattedConn) => void;
  onClose: (id: string, e: React.MouseEvent) => void;
  onOpenDetails: (conn: FormattedConn) => void;
  formatSwitchGroupTip: (group: string) => string;
};

function DesktopRow({
  index,
  style,
  rows,
  columns,
  tableWidth,
  gridTemplate,
  isClosed,
  fullChain,
  locale,
  switchableGroups,
  activeSwitcherGroup,
  onSelectProxyGroup,
  onClose,
  onOpenDetails,
  formatSwitchGroupTip,
}: RowComponentProps<RowProps>) {
  const conn = rows[index];

  return (
    <div style={{ ...style, width: tableWidth }} className="border-b border-separator">
      <div
        className="grid items-center h-[44px] cursor-pointer select-none hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
        style={{
          gridTemplateColumns: gridTemplate,
          columnGap: COLUMN_GAP,
          paddingLeft: ROW_PADDING_X,
          paddingRight: ROW_PADDING_X,
        }}
        onClick={() => onOpenDetails(conn)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenDetails(conn);
          }
        }}
      >
        {columns.map((column) => (
          <div
            key={column.id}
            className={cn(
              'flex items-center gap-2 min-w-0',
              column.align === 'right' && 'justify-end',
            )}
          >
            <Cell
              column={column}
              conn={conn}
              isClosed={isClosed}
              fullChain={fullChain}
              locale={locale}
              switchableGroups={switchableGroups}
              activeSwitcherGroup={activeSwitcherGroup}
              onSelectProxyGroup={onSelectProxyGroup}
              onClose={onClose}
              formatSwitchGroupTip={formatSwitchGroupTip}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function MobileRow({ index, style, rows, onClose, onOpenDetails }: RowComponentProps<RowProps>) {
  const conn = rows[index];
  return (
    <div style={style}>
      <ConnectionCard conn={conn} onDisconnect={onClose} onClick={() => onOpenDetails(conn)} />
    </div>
  );
}

const SKELETON_ROW_COUNT = 14;

type Props = {
  /** 还没收到首条消息：列表区画骨架行，不显示空态 */
  isLoading: boolean;
  data: FormattedConn[];
  totalCount: number;
  columns: ConnectionColumn[];
  sort: SortState;
  setSort: (key: string) => void;
  isClosed: boolean;
  fullChain: boolean;
  onCloseConn: (id: string) => void;
  columnFilters: ColumnFilters;
  setColumnFilter: (columnId: string, values: string[]) => void;
  /** columns 里能筛选的那些，窄屏的筛选按钮用 */
  filterableColumns: ConnectionColumn[];
  getFilterOptions: (columnId: string) => ColumnFilterOption[];
  switchableGroups: ReadonlySet<string>;
  activeSwitcherGroup: string | null;
  onSelectProxyGroup: (groupName: string, conn: FormattedConn) => void;
};

export default function ConnectionTable({
  isLoading,
  data,
  totalCount,
  columns,
  sort,
  setSort,
  isClosed,
  fullChain,
  onCloseConn,
  columnFilters,
  setColumnFilter,
  filterableColumns,
  getFilterOptions,
  switchableGroups,
  activeSwitcherGroup,
  onSelectProxyGroup,
}: Props) {
  const { t, i18n } = useTranslation();
  // 同一时间只开一列的筛选弹层
  const [openFilterId, setOpenFilterId] = React.useState<string | null>(null);
  const closeFilter = React.useCallback(() => setOpenFilterId(null), []);
  // 只存 id，每次渲染从实时 data 里取最新对象，弹窗里的流量/时长才能实时更新
  const [detailId, setDetailId] = React.useState<string | null>(null);
  const isMobile = useMediaQuery('(max-width: 768px)');
  const [containerRef, containerWidth] = useElementWidth<HTMLDivElement>();
  const headRef = React.useRef<HTMLDivElement>(null);

  const locale = getDateFnsLocale(i18n.language);

  const { widths, tableWidth } = React.useMemo(
    () => computeWidths(columns, containerWidth),
    [columns, containerWidth],
  );
  const gridTemplate = React.useMemo(() => widths.map((w) => `${w}px`).join(' '), [widths]);

  const handleClose = React.useCallback(
    (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      onCloseConn(id);
    },
    [onCloseConn],
  );

  const handleOpenDetails = React.useCallback((conn: FormattedConn) => {
    setDetailId(conn.id);
  }, []);

  const handleCloseDetails = React.useCallback(() => {
    setDetailId(null);
  }, []);

  // 详情里的连接被关闭/移出列表（如切换标签、筛选变化）时自动关闭弹窗
  const detailConn = detailId ? (data.find((c) => c.id === detailId) ?? null) : null;
  React.useEffect(() => {
    if (detailId && !detailConn) setDetailId(null);
  }, [detailId, detailConn]);

  // Esc 关闭详情
  React.useEffect(() => {
    if (!detailConn) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detailConn]);

  const formatSwitchGroupTip = React.useCallback(
    (group: string) => t('switcher_switch_group_tip', { group }),
    [t],
  );

  const rowProps = React.useMemo<RowProps>(
    () => ({
      rows: data,
      columns,
      widths,
      tableWidth,
      gridTemplate,
      isClosed,
      fullChain,
      locale,
      switchableGroups,
      activeSwitcherGroup,
      onSelectProxyGroup,
      onClose: handleClose,
      onOpenDetails: handleOpenDetails,
      formatSwitchGroupTip,
    }),
    [
      data,
      columns,
      widths,
      tableWidth,
      gridTemplate,
      isClosed,
      fullChain,
      locale,
      switchableGroups,
      activeSwitcherGroup,
      onSelectProxyGroup,
      handleClose,
      handleOpenDetails,
      formatSwitchGroupTip,
    ],
  );

  const rowHeight = React.useCallback(() => {
    return isMobile ? CARD_HEIGHT : ROW_HEIGHT;
  }, [isMobile]);

  const rowKey = React.useCallback((index: number, props: RowProps) => props.rows[index].id, []);

  const syncHeadScroll = React.useCallback((e: React.UIEvent<HTMLDivElement>) => {
    if (headRef.current) headRef.current.scrollLeft = e.currentTarget.scrollLeft;
  }, []);

  const sortableColumns = React.useMemo(
    () => columns.filter((c) => c.sortable !== false),
    [columns],
  );
  const sortLabel = sortableColumns.find((c) => c.id === sort.key)?.labelKey;

  const empty = data.length === 0;

  return (
    <div className="flex flex-col flex-1 min-h-0 relative rounded-2xl bg-card border border-border shadow-card overflow-hidden max-[768px]:bg-transparent max-[768px]:border-0 max-[768px]:shadow-none max-[768px]:rounded-none">
      <div className="flex-1 min-h-0 min-w-0 flex flex-col" ref={containerRef}>
        {isMobile ? (
          <div className="flex items-center gap-2 h-[42px] shrink-0">
            <div className="relative flex items-center gap-2 flex-1 min-w-0 h-[34px] px-2.5 rounded-[10px] bg-card border border-border text-foreground text-[0.82rem]">
              <SlidersVertical size={14} />
              <span className="flex-1 min-w-0 truncate">
                {t('Sort')}: {sortLabel ? t(sortLabel) : ''}
              </span>
              <select
                className="absolute inset-0 size-full opacity-0 cursor-pointer"
                value={sort.key}
                onChange={(e) => setSort(e.target.value)}
              >
                {sortableColumns.map((column) => (
                  <option key={column.id} value={column.id}>
                    {t(column.labelKey)}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="shrink-0 text-muted-foreground" />
            </div>
            <button
              type="button"
              className="flex items-center justify-center size-[34px] shrink-0 rounded-[10px] border border-border bg-card text-primary cursor-pointer"
              onClick={() => setSort(sort.key)}
              aria-label={t(sort.dir === 'desc' ? 'sort_desc' : 'sort_asc')}
            >
              {sort.dir === 'desc' ? <ArrowDown size={16} /> : <ArrowUp size={16} />}
            </button>
            <MobileColumnFilter
              columns={filterableColumns}
              columnFilters={columnFilters}
              setColumnFilter={setColumnFilter}
              getFilterOptions={getFilterOptions}
            />
          </div>
        ) : (
          <div
            className="overflow-hidden shrink-0 bg-secondary border-b border-border"
            ref={headRef}
          >
            <div
              className="grid items-center h-[42px]"
              style={{
                width: tableWidth,
                gridTemplateColumns: gridTemplate,
                columnGap: COLUMN_GAP,
                paddingLeft: ROW_PADDING_X,
                paddingRight: ROW_PADDING_X,
              }}
              role="row"
            >
              {columns.map((column) => {
                const sortable = column.sortable !== false;
                const active = sortable && sort.key === column.id;
                return (
                  <div
                    key={column.id}
                    className={cn(
                      'flex items-center gap-[3px] min-w-0 text-[0.72rem] font-semibold tracking-[0.02em] text-muted-foreground whitespace-nowrap select-none',
                      column.align === 'right' && 'justify-end',
                      active && 'text-primary',
                    )}
                  >
                    {/* 排序和筛选是两个并列的按钮，不能把漏斗嵌进可点击的列头里 */}
                    <span
                      className={cn(
                        'flex flex-[0_1_auto] items-center self-stretch gap-[3px] min-w-0 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 focus-visible:rounded-[4px]',
                        column.align === 'right' && 'justify-end',
                        sortable &&
                          (active
                            ? 'cursor-pointer hover:text-primary'
                            : 'cursor-pointer hover:text-foreground-strong'),
                      )}
                      onClick={sortable ? () => setSort(column.id) : undefined}
                      onKeyDown={
                        sortable
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSort(column.id);
                              }
                            }
                          : undefined
                      }
                      role={sortable ? 'button' : undefined}
                      tabIndex={sortable ? 0 : undefined}
                    >
                      <span className="overflow-hidden text-ellipsis">
                        {column.kind === 'ctrl' ? '' : t(column.labelKey)}
                      </span>
                      {active ? (
                        <span className="text-[0.62rem] shrink-0">
                          {sort.dir === 'desc' ? '↓' : '↑'}
                        </span>
                      ) : null}
                    </span>
                    {column.filterValues ? (
                      <ColumnFilterButton
                        column={column}
                        selected={columnFilters[column.id] ?? []}
                        isOpen={openFilterId === column.id}
                        onToggle={() =>
                          setOpenFilterId((id) => (id === column.id ? null : column.id))
                        }
                        onClose={closeFilter}
                        getFilterOptions={getFilterOptions}
                        onChange={(values) => setColumnFilter(column.id, values)}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex-1 min-h-0 min-w-0">
          {isLoading ? (
            <div className="h-full overflow-hidden" aria-busy>
              {Array.from({ length: SKELETON_ROW_COUNT }, (_, i) =>
                isMobile ? (
                  <Skeleton key={i} className="h-[112px] mb-2 rounded-[14px]" />
                ) : (
                  <div key={i} className="border-b border-separator" style={{ width: tableWidth }}>
                    <div
                      className="grid items-center h-[44px]"
                      style={{
                        gridTemplateColumns: gridTemplate,
                        columnGap: COLUMN_GAP,
                        paddingLeft: ROW_PADDING_X,
                        paddingRight: ROW_PADDING_X,
                      }}
                    >
                      {columns.map((column, j) => (
                        <div
                          key={column.id}
                          className={cn(
                            'flex items-center gap-2 min-w-0',
                            column.align === 'right' && 'justify-end',
                          )}
                        >
                          {column.kind === 'ctrl' ? null : (
                            // 宽度按行列错开，接近真实数据的长短不一
                            <SkeletonText width={`${45 + ((i * 7 + j * 13) % 40)}%`} />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ),
              )}
            </div>
          ) : empty ? (
            <div className="flex flex-col items-center justify-center gap-1.5 h-full">
              <span className="text-[0.88rem] text-foreground">{t('conn_empty_title')}</span>
              <span className="text-[0.78rem] text-muted-foreground">{t('conn_empty_hint')}</span>
            </div>
          ) : (
            <VirtualList
              className={isMobile ? 'overflow-x-hidden' : 'overflow-x-auto'}
              style={{ height: '100%', width: '100%' }}
              onScroll={isMobile ? undefined : syncHeadScroll}
              rowCount={data.length}
              rowHeight={rowHeight}
              rowComponent={isMobile ? MobileRow : DesktopRow}
              rowKey={rowKey}
              rowProps={rowProps}
            />
          )}
        </div>
      </div>

      {detailConn ? (
        <ConnectionDetailModal
          conn={detailConn}
          isClosed={isClosed}
          switchableGroups={switchableGroups}
          onSelectProxyGroup={(groupName) => {
            setDetailId(null);
            onSelectProxyGroup(groupName, detailConn);
          }}
          onRequestClose={handleCloseDetails}
        />
      ) : null}

      <div className="flex items-center gap-3.5 h-9 shrink-0 px-[18px] border-t border-border bg-secondary text-[0.72rem] text-muted-foreground whitespace-nowrap overflow-hidden">
        {isLoading ? null : (
          <span>{t('conn_shown', { shown: data.length, total: totalCount })}</span>
        )}
        {sortLabel ? (
          <span>
            {t('conn_sorted_by', {
              column: t(sortLabel),
              dir: t(sort.dir === 'desc' ? 'sort_desc' : 'sort_asc'),
            })}
          </span>
        ) : null}
        {isClosed ? (
          <span className="ml-auto truncate max-[768px]:hidden">{t('conn_note_closed')}</span>
        ) : null}
      </div>
    </div>
  );
}
