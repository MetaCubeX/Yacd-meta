import { formatDistanceToNow } from 'date-fns';
import { FileText, Globe, Hash, Link, Shield, Zap } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import type { RuleExtra } from '~/api/rules';
import { Skeleton, SkeletonText } from '~/components/shared/Skeleton';
import SwitchThemed from '~/components/shared/SwitchThemed';
import { cn } from '~/lib/utils';
import { getDateFnsLocale } from '~/misc/date-locale';
import { useToggleRuleDisabled } from '~/modules/rules/hooks';
import {
  isLogicPayload,
  ruleFunnel,
  tokenizeLogicPayload,
  type PayloadTokenKind,
  type RuleProviderIndex,
} from '~/modules/rules/utils';
import { ClashAPIConfig } from '~/types';

const proxyColor: Record<string, string> = {
  DIRECT: '#f5bc41',
  REJECT: '#cb3166',
};

// Shared grid layout for Rule, RuleListHeader, and RuleSkeleton.
// Row heights are fixed by RULE_ROW_HEIGHT / RULE_ROW_HEIGHT_NARROW; keep row count in sync.
const ruleGridClass =
  'grid grid-cols-[36px_32px_128px_minmax(0,1fr)_minmax(120px,200px)_240px] max-[1200px]:grid-cols-[36px_28px_110px_minmax(0,1fr)_130px_150px] max-[768px]:grid-cols-[24px_auto_minmax(0,1fr)_auto_auto] max-[768px]:content-center max-[768px]:gap-y-1.5 max-[768px]:gap-x-2.5 max-[768px]:px-3 items-center gap-x-3 h-full px-[18px] text-xs transition-colors duration-150';

const switchAreaClass =
  'col-start-1 row-start-1 max-[768px]:col-start-5 max-[768px]:row-start-1 max-[768px]:row-span-2 flex items-center';
const indexAreaClass =
  'col-start-2 row-start-1 max-[768px]:col-start-1 max-[768px]:row-start-1 max-[768px]:row-span-2 max-[768px]:self-start max-[768px]:pt-0.5 max-[768px]:text-left text-muted-foreground text-[0.68rem] font-mono opacity-60 text-right';
const typeAreaClass = 'col-start-3 row-start-1 max-[768px]:col-start-2 max-[768px]:row-start-2';
const payloadAreaClass =
  'col-start-4 row-start-1 max-[768px]:col-start-2 max-[768px]:col-span-3 max-[768px]:row-start-1 flex items-center gap-2.5 min-w-0';
const proxyAreaClass = 'col-start-5 row-start-1 max-[768px]:col-start-3 max-[768px]:row-start-2';
const hitsAreaClass =
  'col-start-6 row-start-1 max-[768px]:col-start-4 max-[768px]:row-start-2 flex items-center justify-end gap-2 text-muted-foreground cursor-default';

const tokenClass: Record<PayloadTokenKind, string | undefined> = {
  paren: 'text-muted-foreground opacity-60',
  sep: 'text-muted-foreground opacity-60',
  op: 'text-primary font-bold',
  type: 'text-muted-foreground',
  value: 'text-foreground-strong',
  space: undefined,
};

function getIconFor(type: string) {
  switch (type) {
    case 'Domain':
    case 'DomainSuffix':
    case 'DomainKeyword':
      return <Link size={12} />;
    case 'IPCIDR':
    case 'IPCIDR6':
      return <Hash size={12} />;
    case 'GeoSite':
    case 'GeoIP':
      return <Globe size={12} />;
    case 'REJECT':
      return <Shield size={12} />;
    case 'DIRECT':
      return <Zap size={12} />;
    default:
      return <FileText size={12} />;
  }
}

const compactFormatters = new Map<string, Intl.NumberFormat>();
function formatCompact(n: number, language: string): string {
  let f = compactFormatters.get(language);
  if (!f) {
    f = new Intl.NumberFormat(language, { notation: 'compact', maximumFractionDigits: 1 });
    compactFormatters.set(language, f);
  }
  return f.format(n);
}

/** GeoSite/GeoIP 的条目数后端直接给，RuleSet 的要去提供商表里查 */
function getEntryCount({
  type,
  payload,
  size,
  provider,
}: {
  type: string;
  payload: string;
  size: number;
  provider?: RuleProviderIndex;
}): number | undefined {
  if ((type === 'GeoSite' || type === 'GeoIP') && size >= 0) {
    return size;
  }
  if (type === 'RuleSet') {
    return provider?.byName?.[payload]?.ruleCount;
  }
  return undefined;
}

function formatShare(ratio: number): string {
  if (ratio <= 0) return '0%';
  const pct = ratio * 100;
  if (pct < 0.1) return '<0.1%';
  return `${pct < 10 ? pct.toFixed(1) : Math.round(pct)}%`;
}

/**
 * 漏斗的一级：浅色段是轮到本条检查的次数，深色段是其中命中的部分，贴在浅色段右端。
 * 各行左对齐、同一刻度，下一行的浅色段因此正好收到本行深色段的起点，逐行连成台阶。
 */
function FunnelBar({ reachedRatio, hitRatio }: { reachedRatio: number; hitRatio: number }) {
  const hitInReached = reachedRatio > 0 ? hitRatio / reachedRatio : 0;
  return (
    <span className="flex flex-1 min-w-0 h-1.5 max-[768px]:w-12 max-[768px]:flex-none">
      <span
        className="flex justify-end h-full rounded-[2px] bg-accent-soft overflow-hidden"
        style={{ width: `${reachedRatio * 100}%` }}
      >
        {hitRatio > 0 ? (
          <span
            className="min-w-[2px] h-full bg-primary"
            style={{ width: `${hitInReached * 100}%` }}
          />
        ) : null}
      </span>
    </span>
  );
}

function Payload({ payload }: { payload: string }) {
  if (!isLogicPayload(payload)) return <>{payload}</>;
  return (
    <>
      {tokenizeLogicPayload(payload).map((tok, i) => (
        <span key={i} className={tokenClass[tok.kind]}>
          {tok.text}
        </span>
      ))}
    </>
  );
}

type Props = {
  id: number;
  type: string;
  payload: string;
  proxy: string;
  size: number;
  extra?: RuleExtra;
  apiConfig: ClashAPIConfig;
  provider?: RuleProviderIndex;
  totalEvals: number;
};

function Rule({ type, payload, proxy, id, size, extra, apiConfig, provider, totalEvals }: Props) {
  const { t, i18n } = useTranslation();
  const { toggleRule, isPending } = useToggleRuleDisabled(apiConfig);
  const disabled = extra?.disabled ?? false;
  const entryCount = getEntryCount({ type, payload, size, provider });
  const funnel = extra ? ruleFunnel(extra, totalEvals) : null;

  let funnelTitle: string | undefined;
  if (extra && funnel) {
    const lines = [
      t('rule_funnel_tip', {
        reached: funnel.reached.toLocaleString(i18n.language),
        hits: funnel.hits.toLocaleString(i18n.language),
        share: formatShare(funnel.hitRatio),
      }),
      funnel.hits > 0
        ? t('rule_last_hit', {
            time: formatDistanceToNow(new Date(extra.hitAt), {
              addSuffix: true,
              locale: getDateFnsLocale(i18n.language),
            }),
          })
        : t('rule_never_hit'),
    ];
    if (disabled) lines.push(t('rule_counts_frozen'));
    funnelTitle = lines.join('\n');
  }

  return (
    <div className={cn(ruleGridClass, 'hover:bg-accent', disabled && 'opacity-45')}>
      {extra ? (
        <div
          className={cn(switchAreaClass, isPending && 'opacity-60 pointer-events-none')}
          title={disabled ? t('rule_enable') : t('rule_disable')}
        >
          <SwitchThemed
            size="mini"
            name={`rule-${id}`}
            checked={!disabled}
            onChange={(checked: boolean) => toggleRule(id, !checked)}
          />
        </div>
      ) : null}

      <div className={indexAreaClass}>{id}</div>

      <span
        className={cn(
          typeAreaClass,
          'justify-self-start inline-flex items-center gap-1 max-w-full min-w-0 text-badge-foreground bg-badge py-0.5 px-[7px] rounded-[5px] [&_svg]:shrink-0',
        )}
      >
        {getIconFor(type)}
        <span className="truncate font-medium uppercase text-[0.62rem] tracking-[0.02em]">
          {type}
        </span>
      </span>

      <div className={payloadAreaClass}>
        <div
          className="min-w-0 font-mono text-[0.8rem] text-foreground leading-[1.4] break-all line-clamp-2 max-[768px]:line-clamp-1"
          title={payload}
        >
          <Payload payload={payload} />
        </div>
        {typeof entryCount === 'number' ? (
          <div className="shrink-0 text-[0.65rem] text-badge-foreground bg-badge py-[1px] px-1.5 rounded-[5px] whitespace-nowrap">
            {t('rule_entry_count', { count: entryCount })}
          </div>
        ) : null}
      </div>

      <span
        className={cn(proxyAreaClass, 'min-w-0 font-semibold tracking-[0.01em] truncate')}
        title={proxy}
        style={{ color: proxyColor[proxy] ?? 'var(--color-focus-blue)' }}
      >
        {proxy}
      </span>

      {funnel ? (
        <span className={hitsAreaClass} title={funnelTitle}>
          <FunnelBar reachedRatio={funnel.reachedRatio} hitRatio={funnel.hitRatio} />
          <span
            className={cn(
              'min-w-[3.2em] text-right font-mono text-[0.72rem] tabular-nums',
              funnel.hits === 0 && 'opacity-50',
            )}
          >
            {formatCompact(funnel.hits, i18n.language)}
          </span>
          <span
            className={cn(
              'min-w-[3.4em] text-right text-[0.68rem] tabular-nums max-[1200px]:hidden',
              funnel.hits === 0 && 'opacity-50',
            )}
          >
            {formatShare(funnel.hitRatio)}
          </span>
        </span>
      ) : null}
    </div>
  );
}

// 上千行的虚拟列表，滚动时不该因为父组件重渲染而整屏重算
export default React.memo(Rule);

/** RuleSkeleton 是规则列表加载前的一行占位，沿用 ruleGridClass 的网格，窄屏两行布局也一致 */
export function RuleSkeleton({ payloadWidth }: { payloadWidth: string }) {
  return (
    <div className={cn(ruleGridClass, 'hover:bg-accent')}>
      <span className={indexAreaClass}>
        <SkeletonText width={14} className="ml-auto max-[768px]:ml-0" />
      </span>
      <span className={typeAreaClass}>
        <Skeleton width={64} height={18} radius={5} />
      </span>
      <span className={payloadAreaClass}>
        <SkeletonText width={payloadWidth} />
      </span>
      <span className={proxyAreaClass}>
        <SkeletonText width={72} />
      </span>
    </div>
  );
}

/** 宽屏下规则列表的表头，列宽和规则行共用同一套网格 */
export function RuleListHeader() {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        ruleGridClass,
        'h-9 shrink-0 border-b border-border text-muted-foreground text-[0.7rem] max-[768px]:hidden',
      )}
    >
      <span className={switchAreaClass} />
      <span className={indexAreaClass}>#</span>
      <span className={typeAreaClass}>{t('rule_col_type')}</span>
      <span className={payloadAreaClass}>{t('rule_col_payload')}</span>
      <span className={proxyAreaClass}>{t('rule_col_policy')}</span>
      <span
        className={cn(hitsAreaClass, 'justify-start cursor-help')}
        title={t('rule_funnel_legend')}
      >
        {t('rule_col_hits')}
      </span>
    </div>
  );
}
