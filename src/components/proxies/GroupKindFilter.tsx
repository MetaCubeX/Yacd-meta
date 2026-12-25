import { Grid3x3, Layers, Server } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '~/lib/utils';
import type { GroupKindFilter as Filter } from '~/modules/proxies/hooks';

const OPTIONS: { value: Filter; labelKey: string; Icon: typeof Grid3x3 }[] = [
  { value: 'all', labelKey: 'group_kind_all', Icon: Grid3x3 },
  { value: 'policy', labelKey: 'policy_groups', Icon: Layers },
  { value: 'node', labelKey: 'node_groups', Icon: Server },
];

type Props = {
  value: Filter;
  onChange: (value: Filter) => void;
  counts: Record<Filter, number>;
};

export function GroupKindFilter({ value, onChange, counts }: Props) {
  const { t } = useTranslation();
  return (
    <div
      className="flex flex-wrap items-center gap-1 px-8 pt-4 pb-0 max-[1024px]:px-4 max-[1024px]:pt-3 max-[768px]:px-3 max-[768px]:pt-2"
      role="radiogroup"
      aria-label={t('proxy_groups')}
    >
      {OPTIONS.map(({ value: v, labelKey, Icon }) => {
        const selected = v === value;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={selected}
            className={cn(
              'inline-flex items-center gap-1.5 appearance-none border-0 bg-transparent font-sans text-[0.85rem] font-medium px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap transition-[background-color,color] duration-150 ease-in-out motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-1 max-[768px]:px-2 max-[768px]:py-[5px] max-[768px]:text-[0.8rem]',
              selected
                ? 'text-foreground-strong bg-card shadow-segment'
                : 'text-muted-foreground hover:text-foreground hover:bg-accent',
            )}
            onClick={() => onChange(v)}
          >
            <Icon size={14} aria-hidden />
            {t(labelKey)}
            <span className="font-mono text-[0.72rem] text-muted-foreground">{counts[v]}</span>
          </button>
        );
      })}
    </div>
  );
}
