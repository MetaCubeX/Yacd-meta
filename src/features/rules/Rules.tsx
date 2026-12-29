import { useAtomValue } from 'jotai';
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { RowComponentProps, List as VirtualList } from 'react-window';

import { useMediaQuery } from '~/lib/hooks';
import { clashAPIConfigAtom } from '~/store/app';
import { ClashAPIConfig } from '~/types';
import { PageHeaderSkeleton } from '~/ui/PageHeader';

import { useRulesPage, useUpdateAllRuleProviderItems } from './hooks';
import Rule, { RuleListHeader, RuleSkeleton } from './Rule';
import { RuleProviderItem } from './RuleProviderItem';
import { RulesHeader, rulesHeaderActionsClass, rulesHeaderSearchClass } from './RulesHeader';
import { RULE_ROW_HEIGHT, RULE_ROW_HEIGHT_NARROW, type RulesRowProps } from './utils';

const NO_USAGE: string[] = [];

const pageClass = 'flex flex-col h-full min-h-0';
const listAreaClass =
  'flex flex-col flex-1 min-h-0 mt-3 mx-8 mb-6 max-[1024px]:mt-3 max-[1024px]:mx-4 max-[1024px]:mb-4 max-[768px]:mt-2 max-[768px]:mx-3 max-[768px]:mb-2.5';
// Same card shell as Connections table; strips card frame on narrow screens to sit flush on page background.
const cardClass =
  'flex flex-col flex-1 min-h-0 rounded-2xl bg-card border border-border shadow-card overflow-hidden max-[768px]:bg-transparent max-[768px]:border-0 max-[768px]:shadow-none max-[768px]:rounded-none';
const rowClass = 'border-b border-border';
const footerClass =
  'flex items-center gap-3.5 h-9 shrink-0 px-[18px] border-t border-border bg-secondary text-[0.72rem] text-muted-foreground whitespace-nowrap overflow-hidden';

function Row({
  index,
  style,
  rules,
  provider,
  apiConfig,
  totalEvals,
}: RowComponentProps<RulesRowProps>) {
  return (
    <div style={style} className={rowClass}>
      <Rule {...rules[index]} apiConfig={apiConfig} provider={provider} totalEvals={totalEvals} />
    </div>
  );
}

type RulesProps = {
  apiConfig: ClashAPIConfig;
};

export default function Rules() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  return (
    <React.Suspense fallback={<RulesSkeleton />}>
      <RulesContent apiConfig={apiConfig} />
    </React.Suspense>
  );
}

const SKELETON_PAYLOAD_WIDTHS = ['46%', '31%', '58%', '24%', '39%', '52%', '28%', '44%'];
const SKELETON_ROW_COUNT = 16;

function RulesSkeleton() {
  const { t } = useTranslation();
  const isNarrow = useMediaQuery('(max-width: 768px)');
  const rowHeight = isNarrow ? RULE_ROW_HEIGHT_NARROW : RULE_ROW_HEIGHT;

  return (
    <div className={pageClass} aria-busy>
      <PageHeaderSkeleton
        title={t('Rules')}
        actionCount={0}
        searchClassName={rulesHeaderSearchClass}
        actionsClassName={rulesHeaderActionsClass}
      />
      <div className={listAreaClass}>
        <div className={cardClass}>
          <RuleListHeader />
          <div className="flex-1 min-h-0 min-w-0 overflow-hidden">
            {Array.from({ length: SKELETON_ROW_COUNT }, (_, i) => (
              <div key={i} className={rowClass} style={{ height: rowHeight }}>
                <RuleSkeleton
                  payloadWidth={SKELETON_PAYLOAD_WIDTHS[i % SKELETON_PAYLOAD_WIDTHS.length]}
                />
              </div>
            ))}
          </div>
          <div className={footerClass} />
        </div>
      </div>
    </div>
  );
}

function RulesContent({ apiConfig }: RulesProps) {
  const { t, i18n } = useTranslation();
  const {
    rules,
    provider,
    providerCount,
    totalEvals,
    providerUsage,
    activeTab,
    setActiveTab,
    isRulesTab,
  } = useRulesPage(apiConfig);
  const [updateAllProviders, isUpdatingProviders] = useUpdateAllRuleProviderItems(apiConfig);
  const isNarrow = useMediaQuery('(max-width: 768px)');

  const rowCount = isRulesTab ? rules.length : provider.names.length;

  // rowProps 每次渲染新建对象会让所有行跟着重渲染，虚拟列表就白做了
  const rowProps = React.useMemo<RulesRowProps>(
    () => ({ rules, provider, apiConfig, totalEvals }),
    [rules, provider, apiConfig, totalEvals],
  );

  const rowHeight = isNarrow ? RULE_ROW_HEIGHT_NARROW : RULE_ROW_HEIGHT;

  const rowKey = React.useCallback(
    (index: number, { rules }: RulesRowProps) => rules[index].id,
    [],
  );

  let body: React.ReactNode;
  if (rowCount === 0) {
    body = (
      <div className="flex flex-col items-center justify-center gap-1.5 flex-1 min-h-0">
        <span className="text-[0.88rem] text-foreground">
          {t(isRulesTab ? 'rules_empty_title' : 'rule_providers_empty_title')}
        </span>
      </div>
    );
  } else if (isRulesTab) {
    body = (
      <>
        <RuleListHeader />
        <div className="flex-1 min-h-0 min-w-0">
          <VirtualList
            style={{ height: '100%', width: '100%' }}
            rowCount={rowCount}
            rowHeight={rowHeight}
            rowComponent={Row}
            rowKey={rowKey}
            rowProps={rowProps}
          />
        </div>
      </>
    );
  } else {
    // 提供商通常只有几十个，直接铺网格，不走虚拟列表
    body = (
      <div className="flex-1 min-h-0 overflow-y-auto">
        {/* Dividers drawn via outer box-shadow so empty trailing cells stay unpainted and rightmost borders clip to the card */}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] [&>*]:shadow-[1px_0_0_var(--color-card-border),0_1px_0_var(--color-card-border)]">
          {provider.names.map((name) => (
            <RuleProviderItem
              key={name}
              apiConfig={apiConfig}
              usedBy={providerUsage[name] ?? NO_USAGE}
              {...provider.byName[name]}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={pageClass}>
      <RulesHeader
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        ruleCount={rules.length}
        providerCount={providerCount}
        visibleProviderCount={provider.names.length}
        onUpdateAllProviders={updateAllProviders}
        isUpdatingProviders={isUpdatingProviders}
      />

      <div className={listAreaClass}>
        <div className={cardClass}>
          {body}

          <div className={footerClass}>
            <span>{t('rules_shown', { count: rowCount })}</span>
            {isRulesTab && totalEvals > 0 ? (
              <span title={t('rule_funnel_legend')}>
                {t('rules_total_evals', { total: totalEvals.toLocaleString(i18n.language) })}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
