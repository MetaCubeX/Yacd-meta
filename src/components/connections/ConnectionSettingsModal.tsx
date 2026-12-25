import { Columns2, SlidersVertical, Tag, Trash2, X } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import Modal from '~/components/shared/Modal';
import Switch from '~/components/shared/SwitchThemed';
import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab } from '~/components/ui/tabs';
import { ConnectionColumn, ConnectionSettings, SourceMapItem } from '~/modules/connections/utils';

import { ColumnsEditor } from './ColumnsEditor';

type Props = {
  isOpen: boolean;
  onRequestClose: () => void;
  settings: ConnectionSettings;
  updateSettings: (patch: Partial<ConnectionSettings>) => void;
  visibleColumns: ConnectionColumn[];
  addColumn: (id: string) => void;
  removeColumn: (id: string) => void;
  setColumns: (ids: string[]) => void;
  resetColumns: () => void;
  sourceMap: SourceMapItem[];
  setSourceMap: (updater: React.SetStateAction<SourceMapItem[]>) => void;
};

type PaneId = 'general' | 'columns' | 'tags';

type NavItem = { id: PaneId; label: string; icon: React.ReactNode };

const paneClass =
  'flex flex-col gap-[18px] min-w-0 min-h-0 py-5 px-6 overflow-y-auto [&[hidden]]:hidden focus-visible:shadow-[inset_0_0_0_2px_var(--color-focus-blue)] max-[640px]:p-4';

const textInputClass =
  'w-full min-w-0 h-[34px] px-[11px] rounded-[9px] border border-input bg-input-bg text-foreground font-[inherit] text-[0.8rem] outline-none focus:border-ring';

const ghostBtnClass =
  'h-8 px-3.5 rounded-[9px] border border-border bg-card text-foreground font-[inherit] text-[0.78rem] font-medium whitespace-nowrap cursor-pointer hover:border-primary hover:text-primary';

export default function ConnectionSettingsModal({
  isOpen,
  onRequestClose,
  settings,
  updateSettings,
  visibleColumns,
  addColumn,
  removeColumn,
  setColumns,
  resetColumns,
  sourceMap,
  setSourceMap,
}: Props) {
  const { t } = useTranslation();
  const [pane, setPane] = React.useState<PaneId>('general');
  // Escape cancels a column drag; it must not also close the dialog.
  const [isDragging, setIsDragging] = React.useState(false);

  const enabledIds = React.useMemo(() => visibleColumns.map((c) => c.id), [visibleColumns]);

  const setSource = (key: keyof SourceMapItem, index: number, value: string) => {
    setSourceMap((prev) => prev.map((item, i) => (i === index ? { ...item, [key]: value } : item)));
  };

  const navItems: NavItem[] = [
    { id: 'general', label: t('conn_settings_general'), icon: <SlidersVertical size={15} /> },
    { id: 'columns', label: t('custom_columns'), icon: <Columns2 size={15} /> },
    { id: 'tags', label: t('client_tag'), icon: <Tag size={15} /> },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={onRequestClose}
      shouldCloseOnEsc={!isDragging}
      title={t('conn_settings')}
      // Docked to the right edge so the connection table stays visible.
      // No transform/translate at rest so dnd-kit's position: fixed DragOverlay is not offset.
      className="flex flex-col top-3 right-3 bottom-3 left-auto translate-none w-[min(600px,calc(100vw-24px))] max-h-none p-0 rounded-2xl overflow-hidden border border-border shadow-popover transition-[opacity,translate] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-starting-style:scale-100 data-ending-style:scale-100 data-starting-style:translate-x-6 data-ending-style:translate-x-6 motion-reduce:transition-none max-[640px]:inset-0 max-[640px]:w-screen max-[640px]:border-0 max-[640px]:rounded-none"
      overlayClassName="bg-transparent"
    >
      <div className="flex items-center shrink-0 py-4 px-[22px] border-b border-separator">
        <span className="text-base font-semibold text-foreground-strong">{t('conn_settings')}</span>
        <button
          type="button"
          className="flex items-center justify-center ml-auto size-[26px] border-0 rounded-full bg-badge text-muted-foreground cursor-pointer hover:bg-accent hover:text-foreground-strong"
          onClick={onRequestClose}
          aria-label={t('close')}
        >
          <X size={15} />
        </button>
      </div>

      <Tabs
        className="grid grid-cols-[164px_minmax(0,1fr)] flex-1 min-h-0 max-[640px]:grid-cols-1 max-[640px]:grid-rows-[auto_minmax(0,1fr)]"
        value={pane}
        onValueChange={(value) => setPane(value as PaneId)}
        orientation="vertical"
      >
        <TabsList
          className="flex flex-col items-stretch gap-0.5 py-3 px-2.5 rounded-none border-r border-separator bg-secondary max-[640px]:flex-row max-[640px]:items-center max-[640px]:py-2 max-[640px]:px-3 max-[640px]:overflow-x-auto max-[640px]:border-r-0 max-[640px]:border-b"
          aria-label={t('conn_settings')}
        >
          <TabsIndicator className="rounded-[10px]" />
          {navItems.map((item) => (
            <TabsTab
              key={item.id}
              value={item.id}
              className="flex justify-start gap-2.5 shrink-0 h-[38px] px-3 py-0 rounded-[10px] font-normal text-[0.82rem] text-left data-active:font-medium focus-visible:-outline-offset-2 motion-reduce:transition-none"
            >
              <span className="flex shrink-0">{item.icon}</span>
              <span className="min-w-0 overflow-hidden text-ellipsis">{item.label}</span>
            </TabsTab>
          ))}
        </TabsList>

        <TabsPanel value="general" className={paneClass}>
          <PaneHead title={t('conn_settings_general')} />
          <div className="flex flex-col">
            <div className="flex flex-col gap-3 py-4 border-t border-separator">
              <SettingHead
                label={t('hide_conn')}
                hint={t('hide_conn_hint')}
                checked={settings.hideEnabled}
                onChange={(value) => updateSettings({ hideEnabled: value })}
              />
              <input
                type="text"
                className={textInputClass}
                value={settings.hideRegex}
                placeholder="direct|dns-out"
                aria-label={t('hide_conn_regex')}
                onChange={(e) => updateSettings({ hideRegex: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-3 py-4 border-t border-separator">
              <SettingHead
                label={t('full_chain')}
                checked={settings.fullChain}
                onChange={(value) => updateSettings({ fullChain: value })}
              />
            </div>
          </div>
        </TabsPanel>

        <TabsPanel value="columns" className={paneClass}>
          <PaneHead
            title={t('custom_columns')}
            action={
              <button type="button" className={ghostBtnClass} onClick={resetColumns}>
                {t('reset_default_columns')}
              </button>
            }
          />
          <ColumnsEditor
            enabledIds={enabledIds}
            setColumns={setColumns}
            addColumn={addColumn}
            removeColumn={removeColumn}
            onDraggingChange={setIsDragging}
          />
        </TabsPanel>

        <TabsPanel value="tags" className={paneClass}>
          <PaneHead
            title={t('client_tag')}
            desc={t('sourceip_tip')}
            action={
              <button
                type="button"
                className={ghostBtnClass}
                onClick={() => setSourceMap((prev) => [...prev, { reg: '', name: '' }])}
              >
                {t('add_tag')}
              </button>
            }
          />
          {sourceMap.length === 0 ? (
            <div className="py-9 px-4 border border-dashed border-border rounded-xl text-center text-[0.78rem] text-muted-foreground">
              {t('client_tag_empty')}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_30px] items-center gap-2 px-0.5 text-[0.72rem] text-muted-foreground">
                <span>{t('c_source')}</span>
                <span>{t('device_name')}</span>
              </div>
              {sourceMap.map((item, index) => (
                <div
                  key={index}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_30px] items-center gap-2"
                >
                  <input
                    type="text"
                    className={textInputClass}
                    value={item.reg}
                    placeholder="192.168.1.10"
                    aria-label={t('c_source')}
                    onChange={(e) => setSource('reg', index, e.target.value)}
                  />
                  <input
                    type="text"
                    className={textInputClass}
                    value={item.name}
                    placeholder={t('device_name')}
                    aria-label={t('device_name')}
                    onChange={(e) => setSource('name', index, e.target.value)}
                  />
                  <button
                    type="button"
                    className="flex items-center justify-center size-[30px] p-0 border-0 rounded-lg bg-transparent text-muted-foreground cursor-pointer hover:bg-accent hover:text-destructive"
                    onClick={() => setSourceMap((prev) => prev.filter((_, i) => i !== index))}
                    title={t('delete')}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </TabsPanel>
      </Tabs>

      <div className="flex items-center justify-end shrink-0 py-3 px-[22px] border-t border-separator">
        <button
          type="button"
          className="h-9 px-5 rounded-[10px] border-0 bg-primary text-primary-foreground font-[inherit] text-[0.8rem] font-medium cursor-pointer hover:brightness-108"
          onClick={onRequestClose}
        >
          {t('done')}
        </button>
      </div>
    </Modal>
  );
}

function PaneHead({
  title,
  desc,
  action,
}: {
  title: string;
  desc?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-4 shrink-0">
      <div className="min-w-0">
        <h3 className="m-0 text-[0.95rem] font-semibold text-foreground-strong">{title}</h3>
        {desc ? (
          <p className="mt-1 mb-0 text-[0.75rem] leading-[1.55] text-muted-foreground">{desc}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0 ml-auto">{action}</div> : null}
    </div>
  );
}

function SettingHead({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-4 cursor-pointer">
      <span className="flex flex-col gap-[3px] min-w-0">
        <span className="text-[0.85rem] text-foreground">{label}</span>
        {hint ? <span className="text-[0.72rem] text-muted-foreground">{hint}</span> : null}
      </span>
      <span className="flex shrink-0 ml-auto">
        <Switch checked={checked} onChange={onChange} />
      </span>
    </label>
  );
}
