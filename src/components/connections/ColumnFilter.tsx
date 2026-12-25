import { Filter } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import Input from '~/components/shared/Input';
import { Popover } from '~/components/shared/Popover';
import { cn } from '~/lib/utils';
import { ColumnFilterOption, ColumnFilters, ConnectionColumn } from '~/modules/connections/utils';

const { useEffect, useMemo, useRef, useState } = React;

type GetFilterOptions = (columnId: string) => ColumnFilterOption[];

type PanelProps = {
  columnId: string;
  // 传函数而不是算好的候选项：面板只在弹层打开时挂载，关着的列不用每秒重算
  getFilterOptions: GetFilterOptions;
  selected: string[];
  onChange: (values: string[]) => void;
  /** 窄屏上不自动聚焦，否则一打开就弹出软键盘，挡住列表 */
  autoFocus?: boolean;
};

function ColumnFilterPanel({
  columnId,
  getFilterOptions,
  selected,
  onChange,
  autoFocus = true,
}: PanelProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const inputRef = useRef<HTMLInputElement>(null);

  // 不能用 autoFocus 属性：Popover 首帧是 visibility: hidden（量尺寸用），那时元素不可聚焦
  useEffect(() => {
    if (!autoFocus) return;
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [autoFocus]);

  const options = getFilterOptions(columnId);
  const q = query.trim().toLowerCase();
  const visible = q
    ? options.filter((o) => (o.label ?? o.value).toLowerCase().includes(q))
    : options;

  const toggle = (value: string) =>
    onChange(selectedSet.has(value) ? selected.filter((v) => v !== value) : [...selected, value]);

  let prevSection: ColumnFilterOption['section'];

  return (
    <div className="flex flex-col gap-1.5 w-[240px] max-w-full">
      <div className="flex items-center gap-1.5">
        <Input
          ref={inputRef}
          className="flex-1 min-w-0 h-[30px] px-2.5 focus:ring-0 focus:shadow-none"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Search')}
          aria-label={t('Search')}
        />
        {selected.length > 0 ? (
          <button
            type="button"
            className="shrink-0 h-[30px] px-2 border-0 rounded-md bg-transparent text-[0.78rem] text-primary cursor-pointer hover:bg-accent-soft"
            onClick={() => onChange([])}
          >
            {t('Clear')}
          </button>
        ) : null}
      </div>
      <div className="flex flex-col max-h-[288px] -mx-2 px-0.5 overflow-y-auto overscroll-contain [scrollbar-width:thin] [scrollbar-color:var(--color-card-border)_transparent]">
        {visible.length === 0 ? (
          <div className="py-3 px-1.5 text-[0.8rem] text-muted-foreground">
            {t('filter_no_values')}
          </div>
        ) : (
          visible.map((option) => {
            const showSection = option.section !== undefined && option.section !== prevSection;
            prevSection = option.section;
            const label = option.label ?? option.value;
            const checked = selectedSet.has(option.value);
            return (
              <React.Fragment key={option.value}>
                {showSection ? (
                  <div className="pt-2 pb-1 px-1.5 first:pt-0.5 text-[0.7rem] font-semibold text-muted-foreground">
                    {t(option.section === 'group' ? 'proxy_groups' : 'c_node')}
                  </div>
                ) : null}
                <label
                  className={cn(
                    'flex items-center gap-2 shrink-0 h-[30px] px-1.5 rounded-md text-[0.8rem] text-foreground cursor-pointer hover:bg-secondary',
                    checked && 'text-foreground-strong font-medium',
                  )}
                >
                  <input
                    type="checkbox"
                    className='shrink-0 size-[14px] m-0 appearance-none border-[1.5px] border-muted-foreground rounded-[4px] bg-transparent bg-center bg-[length:10px] bg-no-repeat opacity-60 cursor-pointer transition-[background-color,border-color] duration-120 ease-in-out checked:opacity-100 checked:border-primary checked:bg-primary checked:[background-image:url("data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20viewBox=%270%200%2012%2012%27%3E%3Cpath%20d=%27M2.5%206.2%205%208.5l4.5-5%27%20fill=%27none%27%20stroke=%27%23fff%27%20stroke-width=%271.8%27%20stroke-linecap=%27round%27%20stroke-linejoin=%27round%27/%3E%3C/svg%3E")] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1'
                    checked={checked}
                    onChange={() => toggle(option.value)}
                  />
                  <span className="flex-1 min-w-0 truncate" title={label}>
                    {label || '-'}
                  </span>
                  <span className="shrink-0 text-[0.72rem] tabular-nums text-muted-foreground">
                    {option.count}
                  </span>
                </label>
              </React.Fragment>
            );
          })
        )}
      </div>
    </div>
  );
}

type ButtonProps = {
  column: ConnectionColumn;
  selected: string[];
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  getFilterOptions: GetFilterOptions;
  onChange: (values: string[]) => void;
};

/** 列头里的漏斗按钮和它的弹层 */
export function ColumnFilterButton({
  column,
  selected,
  isOpen,
  onToggle,
  onClose,
  getFilterOptions,
  onChange,
}: ButtonProps) {
  const { t } = useTranslation();
  const columnLabel = t(column.labelKey);
  const active = selected.length > 0;

  return (
    <Popover
      isOpen={isOpen}
      onClose={onClose}
      align="left"
      className="shrink-0"
      label={t('filter_column', { column: columnLabel })}
      trigger={
        <button
          type="button"
          className={cn(
            'inline-flex items-center justify-center size-5 p-0 border-0 rounded-[5px] bg-transparent text-muted-foreground opacity-50 cursor-pointer hover:opacity-100 hover:bg-secondary hover:text-foreground-strong focus-visible:opacity-100 focus-visible:bg-secondary focus-visible:text-foreground-strong focus-visible:outline-none',
            isOpen && 'opacity-100 bg-secondary',
            active && 'opacity-100 text-primary hover:text-primary',
          )}
          aria-label={t('filter_column', { column: columnLabel })}
          aria-expanded={isOpen}
          onClick={onToggle}
        >
          <Filter size={12} fill={active ? 'currentColor' : 'none'} />
        </button>
      }
    >
      <ColumnFilterPanel
        columnId={column.id}
        getFilterOptions={getFilterOptions}
        selected={selected}
        onChange={onChange}
      />
    </Popover>
  );
}

type MobileProps = {
  columns: ConnectionColumn[];
  columnFilters: ColumnFilters;
  setColumnFilter: (columnId: string, values: string[]) => void;
  getFilterOptions: GetFilterOptions;
};

/** 窄屏没有列头：工具条上一个按钮，弹层里先选列，再选取值 */
export function MobileColumnFilter({
  columns,
  columnFilters,
  setColumnFilter,
  getFilterOptions,
}: MobileProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [columnId, setColumnId] = useState<string | null>(null);

  if (columns.length === 0) return null;

  const activeCount = columns.filter((c) => (columnFilters[c.id]?.length ?? 0) > 0).length;
  const current =
    columns.find((c) => c.id === columnId) ??
    columns.find((c) => (columnFilters[c.id]?.length ?? 0) > 0) ??
    columns[0];

  return (
    <Popover
      isOpen={isOpen}
      onClose={() => setIsOpen(false)}
      label={t('filter')}
      trigger={
        <button
          type="button"
          className={cn(
            'relative flex items-center justify-center size-[34px] shrink-0 rounded-[10px] border border-border bg-card text-muted-foreground cursor-pointer',
            activeCount > 0 && 'opacity-100 text-primary hover:text-primary',
          )}
          aria-label={t('filter')}
          aria-expanded={isOpen}
          onClick={() => setIsOpen((v) => !v)}
        >
          <Filter size={15} fill={activeCount > 0 ? 'currentColor' : 'none'} />
          {activeCount > 0 ? (
            <span className="absolute -top-[5px] -right-[5px] min-w-[15px] h-[15px] px-[3px] rounded-lg bg-primary text-white text-[9px] font-bold leading-[15px] text-center">
              {activeCount}
            </span>
          ) : null}
        </button>
      }
    >
      <div className="flex flex-wrap gap-1.5 w-[240px] max-w-full mb-2.5">
        {columns.map((column) => {
          const count = columnFilters[column.id]?.length ?? 0;
          const isCurrent = column.id === current.id;
          return (
            <button
              key={column.id}
              type="button"
              className={cn(
                'inline-flex items-center gap-1 h-7 px-2.5 border border-border rounded-[7px] bg-transparent text-[0.78rem] text-foreground cursor-pointer',
                isCurrent && 'border-primary bg-accent-soft text-foreground-strong',
              )}
              aria-pressed={isCurrent}
              onClick={() => setColumnId(column.id)}
            >
              {t(column.labelKey)}
              {count > 0 ? (
                <span className="text-[0.7rem] font-semibold text-primary">{count}</span>
              ) : null}
            </button>
          );
        })}
      </div>
      <ColumnFilterPanel
        key={current.id}
        columnId={current.id}
        getFilterOptions={getFilterOptions}
        selected={columnFilters[current.id] ?? []}
        onChange={(values) => setColumnFilter(current.id, values)}
        autoFocus={false}
      />
    </Popover>
  );
}
