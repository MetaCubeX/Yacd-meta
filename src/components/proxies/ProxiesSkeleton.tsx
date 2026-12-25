import { useTranslation } from 'react-i18next';

import { PageHeaderSkeleton } from '~/components/shared/PageHeader';
import { Skeleton, SkeletonText } from '~/components/shared/Skeleton';
import { cn } from '~/lib/utils';
import { splitItemsByLayout } from '~/modules/proxies/utils';

import {
  proxiesColumnClass,
  proxiesDoubleColumnClass,
  proxiesDoubleColumnItemClass,
  proxiesGroupsContainerClass,
  proxiesPageClass,
} from './Proxies';
import { proxiesHeaderActionsClass, proxiesHeaderSearchClass } from './ProxiesHeader';
import { ProxyCard } from './ProxyCard';

// 名称宽度各不相同，接近真实代理组名的长短分布
const NAME_WIDTHS = ['34%', '22%', '41%', '27%', '30%', '19%'];

export function ProxiesSkeleton({ proxiesLayout }: { proxiesLayout: string }) {
  const { t } = useTranslation();
  const columns = splitItemsByLayout(NAME_WIDTHS, proxiesLayout);
  const isDouble = proxiesLayout === 'double';

  return (
    <div className={proxiesPageClass} aria-busy>
      <PageHeaderSkeleton
        title={t('Proxies')}
        actionCount={3}
        searchClassName={proxiesHeaderSearchClass}
        actionsClassName={proxiesHeaderActionsClass}
      />
      <div className={cn(proxiesGroupsContainerClass, isDouble && proxiesDoubleColumnClass)}>
        {columns.map((column, i) => (
          <div key={i} className={cn(proxiesColumnClass, isDouble && proxiesDoubleColumnItemClass)}>
            {column.map((nameWidth, j) => (
              <ProxyCard key={j}>
                <div className="flex items-center gap-2 min-h-[28px]">
                  <SkeletonText width={nameWidth} className="text-[0.98rem]" />
                  <Skeleton width={46} height={20} />
                  <SkeletonText width={40} className="ml-auto text-[0.8rem]" />
                </div>
                <div className="flex items-center gap-3 mt-2 min-h-[22px] text-[0.8rem]">
                  <SkeletonText width="28%" />
                  <Skeleton height={8} radius={4} className="flex-[1_1_0] max-w-[220px] ml-auto" />
                </div>
              </ProxyCard>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
