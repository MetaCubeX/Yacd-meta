export const proxiesPageClass = 'pb-8';
export const proxiesGroupsContainerClass =
  'px-8 py-4 flex flex-col gap-3 max-[1024px]:px-4 max-[1024px]:pt-3 max-[1024px]:pb-4 max-[768px]:gap-2 max-[768px]:px-3 max-[768px]:pt-2 max-[768px]:pb-3';
export const proxiesDoubleColumnClass = 'min-[1200px]:flex-row min-[1200px]:items-start';
// Single-column relies on column wrapper for gap and order; double-column uses display:contents below 1200px
// so the container takes over flex ordering across both columns.
export const proxiesColumnClass = 'flex flex-col gap-3 max-[768px]:gap-2';
export const proxiesDoubleColumnItemClass = 'flex-1 min-w-0 max-[1199px]:contents';
