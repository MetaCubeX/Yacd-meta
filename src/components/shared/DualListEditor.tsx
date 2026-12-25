import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  type SortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Menu, Plus, X } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '~/lib/utils';

const ENABLED = 'list:enabled';
const AVAILABLE = 'list:available';
type ListId = typeof ENABLED | typeof AVAILABLE;

const isList = (id: UniqueIdentifier): id is ListId => id === ENABLED || id === AVAILABLE;

// The available list keeps the caller's fixed order, so its items never move aside for the
// dragged one: whatever is dropped there lands in its fixed place.
const keepInPlace: SortingStrategy = () => null;

export type DualListItemContext = { enabled: boolean; isOverlay: boolean };

type Props = {
  enabledIds: string[];
  /**
   * The available items for a given enabled list, in their fixed order. It is called with the
   * draft list while a drag is running, so it must derive from its argument only.
   */
  getAvailableIds: (enabledIds: string[]) => string[];
  /** Called on drop with the new enabled list, only when it changed. */
  onChange: (ids: string[]) => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  renderItem: (id: string, ctx: DualListItemContext) => React.ReactNode;
  enabledTitle: string;
  availableTitle: string;
  enabledEmptyText: string;
  availableEmptyText: string;
  addLabel: string;
  /** columns: two vertical lists side by side. wrap: two stacked lists of chips that wrap. */
  layout?: 'columns' | 'wrap';
  onDraggingChange?: (dragging: boolean) => void;
};

/**
 * DualListEditor shows the enabled items (sortable) next to the available ones. Dragging
 * within the enabled list reorders it; dragging between the lists enables or disables an item.
 */
export function DualListEditor({
  enabledIds: savedIds,
  getAvailableIds,
  onChange,
  onAdd,
  onRemove,
  renderItem,
  enabledTitle,
  availableTitle,
  enabledEmptyText,
  availableEmptyText,
  addLabel,
  layout = 'columns',
  onDraggingChange,
}: Props) {
  const [draft, setDraft] = React.useState<string[] | null>(null);
  const [activeId, setActiveId] = React.useState<string | null>(null);

  const enabledIds = draft ?? savedIds;
  const availableIds = React.useMemo(
    () => getAvailableIds(enabledIds),
    [getAvailableIds, enabledIds],
  );
  const isWrap = layout === 'wrap';

  const listOf = (id: UniqueIdentifier): ListId | null => {
    if (isList(id)) return id;
    if (enabledIds.includes(String(id))) return ENABLED;
    if (availableIds.includes(String(id))) return AVAILABLE;
    return null;
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const collisionDetection: CollisionDetection = (args) => {
    if (!args.pointerCoordinates) return closestCenter(args);
    const hits = pointerWithin(args);
    const row = hits.find((hit) => !isList(hit.id));
    if (row) return [row];
    const list = hits.find((hit) => isList(hit.id));
    if (!list) return [];
    const ids = list.id === ENABLED ? enabledIds : availableIds;
    const rows = args.droppableContainers.filter((c) => ids.includes(String(c.id)));
    return rows.length > 0 ? closestCenter({ ...args, droppableContainers: rows }) : [list];
  };

  const finish = () => {
    setDraft(null);
    setActiveId(null);
    onDraggingChange?.(false);
  };

  const handleDragStart = ({ active }: DragStartEvent) => {
    setDraft(savedIds);
    setActiveId(String(active.id));
    onDraggingChange?.(true);
  };

  const handleDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const from = listOf(active.id);
    const to = listOf(over.id);
    if (!from || !to || from === to) return;
    const id = String(active.id);
    setDraft((prev) => {
      const current = prev ?? savedIds;
      if (to === AVAILABLE) return current.filter((each) => each !== id);
      if (current.includes(id)) return current;
      const overIndex = current.indexOf(String(over.id));
      if (overIndex < 0) return [...current, id];
      const dragged = active.rect.current.translated;
      const after =
        dragged != null &&
        (isWrap
          ? dragged.left + dragged.width / 2 > over.rect.left + over.rect.width / 2
          : dragged.top + dragged.height / 2 > over.rect.top + over.rect.height / 2);
      const index = overIndex + (after ? 1 : 0);
      return [...current.slice(0, index), id, ...current.slice(index)];
    });
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    let next = draft ?? savedIds;
    const id = String(active.id);
    const from = next.indexOf(id);
    const to = over ? next.indexOf(String(over.id)) : -1;
    if (from >= 0 && to >= 0 && from !== to) next = arrayMove(next, from, to);
    finish();
    if (next.join() !== savedIds.join()) onChange(next);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={finish}
    >
      <div
        className={
          isWrap
            ? 'flex flex-col gap-3'
            : 'grid grid-cols-2 gap-3.5 flex-1 min-h-0 max-[640px]:grid-cols-1 max-[640px]:flex-none'
        }
      >
        <ItemList
          id={ENABLED}
          title={enabledTitle}
          ids={enabledIds}
          strategy={isWrap ? rectSortingStrategy : verticalListSortingStrategy}
          emptyText={enabledEmptyText}
          isWrap={isWrap}
        >
          {enabledIds.map((id) => (
            <SortableRow
              key={id}
              id={id}
              enabled
              isWrap={isWrap}
              label={renderItem(id, { enabled: true, isOverlay: false })}
              actionLabel={addLabel}
              onAction={() => onRemove(id)}
            />
          ))}
        </ItemList>
        <ItemList
          id={AVAILABLE}
          title={availableTitle}
          ids={availableIds}
          strategy={keepInPlace}
          emptyText={availableEmptyText}
          isWrap={isWrap}
        >
          {availableIds.map((id) => (
            <SortableRow
              key={id}
              id={id}
              enabled={false}
              isWrap={isWrap}
              label={renderItem(id, { enabled: false, isOverlay: false })}
              actionLabel={addLabel}
              onAction={() => onAdd(id)}
            />
          ))}
        </ItemList>
      </div>
      <DragOverlay>
        {activeId ? (
          <Row
            enabled={listOf(activeId) === ENABLED}
            isWrap={isWrap}
            label={renderItem(activeId, {
              enabled: listOf(activeId) === ENABLED,
              isOverlay: true,
            })}
            actionLabel={addLabel}
            isOverlay
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function ItemList({
  id,
  title,
  ids,
  strategy,
  emptyText,
  isWrap,
  children,
}: {
  id: ListId;
  title: string;
  ids: string[];
  strategy: SortingStrategy;
  emptyText: string;
  isWrap: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <section className="flex flex-col gap-2 min-w-0 min-h-0" aria-label={title}>
      <div className="flex items-center gap-2 text-[0.72rem] text-muted-foreground">
        <span>{title}</span>
        <span className="ml-auto px-2 py-px rounded-md bg-badge text-badge-foreground tabular-nums">
          {ids.length}
        </span>
      </div>
      <SortableContext id={id} items={ids} strategy={strategy}>
        <div
          ref={setNodeRef}
          className={cn(
            'flex gap-1.5 p-2 rounded-xl',
            id === ENABLED ? 'bg-secondary' : 'border border-border',
            isWrap
              ? 'flex-none flex-row flex-wrap items-center min-h-[52px] max-h-none overflow-visible'
              : 'flex-col flex-1 min-h-[120px] overflow-y-auto max-[640px]:flex-none max-[640px]:max-h-[260px]',
          )}
        >
          {children}
          {ids.length === 0 ? (
            <span
              className={cn(
                'text-center text-[0.75rem] text-muted-foreground',
                isWrap ? 'm-0 px-2 py-1.5' : 'my-auto px-2 py-6',
              )}
            >
              {emptyText}
            </span>
          ) : null}
        </div>
      </SortableContext>
    </section>
  );
}

function SortableRow({
  id,
  enabled,
  isWrap,
  label,
  actionLabel,
  onAction,
}: {
  id: string;
  enabled: boolean;
  isWrap: boolean;
  label: React.ReactNode;
  actionLabel: string;
  onAction: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  return (
    <Row
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      enabled={enabled}
      isWrap={isWrap}
      label={label}
      actionLabel={actionLabel}
      onAction={onAction}
      isPlaceholder={isDragging}
      onPointerDown={listeners?.onPointerDown as React.PointerEventHandler | undefined}
      handleRef={setActivatorNodeRef}
      handleProps={{ ...attributes, ...listeners }}
    />
  );
}

function Row({
  ref,
  style,
  enabled,
  isWrap,
  label,
  actionLabel,
  onAction,
  isPlaceholder,
  isOverlay,
  onPointerDown,
  handleRef,
  handleProps,
}: {
  ref?: React.Ref<HTMLDivElement>;
  style?: React.CSSProperties;
  enabled: boolean;
  isWrap: boolean;
  label: React.ReactNode;
  actionLabel: string;
  onAction?: () => void;
  isPlaceholder?: boolean;
  isOverlay?: boolean;
  onPointerDown?: React.PointerEventHandler;
  handleRef?: React.Ref<HTMLSpanElement>;
  handleProps?: React.HTMLAttributes<HTMLSpanElement>;
}) {
  const { t } = useTranslation();
  return (
    <div
      ref={ref}
      style={style}
      onPointerDown={onPointerDown}
      className={cn(
        'flex items-center gap-2 shrink-0 py-1.5 pr-2 pl-1.5 rounded-[9px] border border-transparent text-foreground select-none',
        isWrap && 'max-w-full',
        enabled ? 'bg-card border-border' : 'hover:bg-accent',
        isPlaceholder && 'opacity-35',
        isOverlay && 'bg-card border-primary shadow-popover cursor-grabbing',
      )}
    >
      <span
        ref={handleRef}
        {...handleProps}
        className={cn(
          'flex items-center justify-center shrink-0 size-[22px] rounded-md text-muted-foreground touch-none hover:bg-accent hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1',
          isOverlay ? 'cursor-grabbing' : 'cursor-grab',
        )}
        title={t('drag_to_reorder')}
      >
        <Menu size={13} />
      </span>
      <span
        className={cn(
          'min-w-0 text-[0.78rem] overflow-hidden text-ellipsis whitespace-nowrap',
          isWrap ? 'flex-initial' : 'flex-1',
        )}
      >
        {label}
      </span>
      <button
        type="button"
        className={cn(
          'flex items-center justify-center shrink-0 size-[22px] p-0 border-0 rounded-md bg-transparent text-muted-foreground cursor-pointer hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1',
          enabled ? 'hover:text-destructive' : 'hover:text-foreground-strong',
        )}
        onClick={onAction}
        title={enabled ? t('remove') : actionLabel}
        tabIndex={isOverlay ? -1 : undefined}
      >
        {enabled ? <X size={13} /> : <Plus size={14} />}
      </button>
    </div>
  );
}
