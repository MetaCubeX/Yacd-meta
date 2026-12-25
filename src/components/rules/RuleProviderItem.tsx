import { formatDistance } from 'date-fns';
import { Activity, Database, FileText } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import type { RuleProvider } from '~/api/rule-provider';
import { RotateIcon } from '~/components/shared/RotateIcon';
import { getDateFnsLocale } from '~/misc/date-locale';
import { useUpdateRuleProviderItem } from '~/modules/rules/hooks';
import { ClashAPIConfig } from '~/types';

/** 引用策略最多直接列出几个，其余折成 +N */
const MAX_USAGE_SHOWN = 3;

const badgeClass =
  'inline-flex items-center gap-1 text-[0.62rem] text-badge-foreground bg-badge py-0.5 px-[7px] rounded-[5px] uppercase tracking-[0.02em]';

type Props = RuleProvider & {
  apiConfig: ClashAPIConfig;
  /** 引用了该提供商的规则所指向的策略 */
  usedBy: string[];
};

function RuleProviderItemInner({
  name,
  vehicleType,
  behavior,
  format,
  updatedAt,
  ruleCount,
  apiConfig,
  usedBy,
}: Props) {
  const { t, i18n } = useTranslation();
  const [refresh, isRefreshing] = useUpdateRuleProviderItem(name, apiConfig);
  const timeAgo = formatDistance(new Date(updatedAt), new Date(), {
    locale: getDateFnsLocale(i18n.language),
  });
  const shown = usedBy.slice(0, MAX_USAGE_SHOWN);
  const rest = usedBy.length - shown.length;

  return (
    <div className="flex flex-col gap-2 min-w-0 py-3.5 px-4 transition-colors duration-150 hover:bg-accent">
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="flex-1 min-w-0 text-[0.88rem] font-semibold text-foreground-strong truncate"
          title={name}
        >
          {name}
        </span>
        <button
          type="button"
          className="inline-flex items-center justify-center appearance-none shrink-0 size-7 border-0 rounded-[7px] bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color] duration-150 hover:not-disabled:text-primary hover:not-disabled:bg-accent focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 disabled:cursor-default"
          onClick={refresh}
          disabled={isRefreshing}
          aria-label={t('update_rule_provider')}
          title={t('update_rule_provider')}
        >
          <RotateIcon isRotating={isRefreshing} />
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <span className={badgeClass}>
          <Database size={11} />
          {vehicleType}
        </span>
        <span className={badgeClass}>
          <Activity size={11} />
          {behavior}
        </span>
        {format ? (
          <span className={badgeClass}>
            <FileText size={11} />
            {format.replace(/Rule$/, '')}
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5 text-[0.72rem] text-muted-foreground whitespace-nowrap">
        <span className="text-foreground tabular-nums">
          {t('rule_entry_count', { count: ruleCount })}
        </span>
        <span className="opacity-50">·</span>
        <span>{t('updated_ago', { time: timeAgo })}</span>
      </div>

      <div
        className="flex items-center gap-1.5 min-w-0 overflow-hidden text-[0.72rem] whitespace-nowrap"
        title={usedBy.join('\n')}
      >
        {usedBy.length > 0 ? (
          <>
            <span className="shrink-0 text-muted-foreground">{t('rule_provider_used_by')}</span>
            {shown.map((p) => (
              <span
                key={p}
                className="min-w-0 overflow-hidden text-ellipsis text-accent-soft-foreground bg-accent-soft py-[1px] px-[7px] rounded-[5px] font-medium"
              >
                {p}
              </span>
            ))}
            {rest > 0 ? <span className="shrink-0 text-muted-foreground">+{rest}</span> : null}
          </>
        ) : (
          // /rules only lists top-level rules; providers referenced by SUB-RULE also land here, so avoid warning color.
          <span className="text-muted-foreground opacity-70">{t('rule_provider_unused')}</span>
        )}
      </div>
    </div>
  );
}

export const RuleProviderItem = React.memo(RuleProviderItemInner);
