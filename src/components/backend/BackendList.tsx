import { Copy, Eye, EyeOff, PenLine, Trash2 } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { useToggle } from '~/hooks/basic';
import { cn } from '~/lib/utils';
import type { ClashAPIConfigWithAddedAt } from '~/store/types';
import type { ClashAPIConfig } from '~/types';

type Props = {
  apiConfigs: ClashAPIConfigWithAddedAt[];
  selectedClashAPIConfigIndex: number;
  editing: ClashAPIConfig | null;
  onRemove: (x: ClashAPIConfig) => void;
  onSelect: (x: ClashAPIConfig) => void;
  onEdit: (x: ClashAPIConfig) => void;
  onDuplicate: (x: ClashAPIConfig) => void;
};

const iconBtnClass =
  'inline-flex items-center justify-center size-[30px] p-0 appearance-none border-0 rounded-lg bg-transparent text-muted-foreground cursor-pointer transition-[color,background-color] duration-200 hover:enabled:text-foreground hover:enabled:bg-accent focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 disabled:opacity-35 disabled:cursor-default';

export function BackendList({
  apiConfigs,
  selectedClashAPIConfigIndex,
  editing,
  onRemove,
  onSelect,
  onEdit,
  onDuplicate,
}: Props) {
  return (
    <ul className="m-0 p-0 list-none flex flex-col gap-2">
      {apiConfigs.map((item, idx) => (
        <Item
          key={item.baseURL + item.secret}
          baseURL={item.baseURL}
          secret={item.secret}
          alias={item.alias}
          isSelected={idx === selectedClashAPIConfigIndex}
          isEditing={
            editing != null && editing.baseURL === item.baseURL && editing.secret === item.secret
          }
          onRemove={onRemove}
          onSelect={onSelect}
          onEdit={onEdit}
          onDuplicate={onDuplicate}
        />
      ))}
    </ul>
  );
}

function Item({
  baseURL,
  secret,
  alias,
  isSelected,
  isEditing,
  onRemove,
  onSelect,
  onEdit,
  onDuplicate,
}: {
  baseURL: string;
  secret?: string;
  alias?: string;
  isSelected: boolean;
  isEditing: boolean;
  onRemove: (x: ClashAPIConfig) => void;
  onSelect: (x: ClashAPIConfig) => void;
  onEdit: (x: ClashAPIConfig) => void;
  onDuplicate: (x: ClashAPIConfig) => void;
}) {
  const { t } = useTranslation();
  const [show, toggle] = useToggle();
  const SecretIcon = show ? EyeOff : Eye;
  const trimmedAlias = alias?.trim();
  const config: ClashAPIConfig = { baseURL, secret, alias };

  return (
    <li
      className={cn(
        'flex items-center gap-2 py-2 pr-2.5 pl-1 rounded-card bg-card border border-border transition-[border-color,background-color] duration-200 hover:border-primary',
        isSelected && 'border-primary bg-node-active',
        isEditing && 'border-primary ring-3 ring-accent-soft',
      )}
    >
      <button
        type="button"
        className="flex-1 min-w-0 flex items-center gap-2.5 py-1.5 px-2 appearance-none border-0 rounded-lg bg-transparent text-inherit font-sans text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2"
        title={isSelected ? undefined : t('use_this_backend')}
        onClick={() => onSelect(config)}
      >
        <span
          className={cn(
            'shrink-0 size-2 rounded-full',
            isSelected ? 'bg-success opacity-100' : 'bg-muted-foreground opacity-40',
          )}
        />
        <span className="min-w-0 flex flex-col gap-0.5">
          {trimmedAlias ? (
            <>
              <span className="text-sm font-medium text-foreground-strong truncate">
                {trimmedAlias}
              </span>
              <span className="text-xs text-muted-foreground font-mono truncate">{baseURL}</span>
            </>
          ) : (
            <span className="text-sm text-foreground-strong truncate">{baseURL}</span>
          )}
          <span className="text-[0.72rem] text-muted-foreground truncate">
            {secret ? (show ? secret : '••••••••') : t('backend_no_secret')}
          </span>
        </span>
      </button>

      <div className="shrink-0 flex items-center gap-1">
        {isSelected ? (
          <span className="py-0.5 px-2 rounded-full bg-accent-soft text-accent-soft-foreground text-[0.68rem] font-medium whitespace-nowrap">
            {t('backend_in_use')}
          </span>
        ) : null}
        {secret ? (
          <button
            type="button"
            className={iconBtnClass}
            onClick={toggle}
            title={show ? t('hide_secret') : t('show_secret')}
            aria-label={show ? t('hide_secret') : t('show_secret')}
          >
            <SecretIcon size={16} />
          </button>
        ) : null}
        <button
          type="button"
          className={iconBtnClass}
          onClick={() => onDuplicate(config)}
          title={t('duplicate_backend')}
          aria-label={t('duplicate_backend')}
        >
          <Copy size={16} />
        </button>
        <button
          type="button"
          className={cn(iconBtnClass, isEditing && 'text-accent-soft-foreground bg-accent-soft')}
          onClick={() => onEdit(config)}
          title={t('edit_backend')}
          aria-label={t('edit_backend')}
        >
          <PenLine size={16} />
        </button>
        <button
          type="button"
          className={cn(
            iconBtnClass,
            'hover:enabled:text-destructive hover:enabled:bg-destructive-soft',
          )}
          disabled={isSelected}
          onClick={() => onRemove(config)}
          title={t('remove_backend')}
          aria-label={t('remove_backend')}
        >
          <Trash2 size={16} />
        </button>
      </div>
    </li>
  );
}
