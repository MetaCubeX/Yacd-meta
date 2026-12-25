import { Toast } from '@base-ui/react/toast';
import { CircleAlert, CircleCheckBig, Info, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '~/lib/utils';
import { toastManager, type ToastKind } from '~/store/toast';

const ICONS: Record<ToastKind, typeof Info> = {
  success: CircleCheckBig,
  error: CircleAlert,
  info: Info,
};

const ICON_COLORS: Record<ToastKind, string> = {
  success: 'text-success',
  error: 'text-destructive',
  info: 'text-primary',
};

export function ToastProvider({ children, ...props }: React.ComponentProps<typeof Toast.Provider>) {
  return (
    <Toast.Provider toastManager={toastManager} {...props}>
      {children}
    </Toast.Provider>
  );
}

export function Toaster() {
  const { toasts } = Toast.useToastManager();
  const { t } = useTranslation();

  return (
    <Toast.Portal>
      <Toast.Viewport className="fixed z-[1000] right-4 bottom-4 flex flex-col gap-2.5 items-end pointer-events-none max-[768px]:right-2.5 max-[768px]:left-2.5 max-[768px]:bottom-2.5 max-[768px]:items-stretch">
        {toasts.map((item) => {
          const kind: ToastKind =
            item.type === 'success' || item.type === 'error' || item.type === 'info'
              ? item.type
              : 'info';
          const Icon = ICONS[kind];
          return (
            <Toast.Root
              key={item.id}
              toast={item}
              className={cn(
                'pointer-events-auto flex items-start gap-2.5 max-w-[420px] max-[768px]:max-w-none px-3.5 py-3 rounded-[10px] bg-card border border-border shadow-popover text-foreground text-[0.9rem] leading-[1.45] transition-[opacity,transform] duration-[180ms] ease-out data-starting-style:opacity-0 data-starting-style:translate-y-2 data-ending-style:opacity-0 data-ending-style:translate-y-2 motion-reduce:transition-none',
              )}
            >
              <Toast.Content className="flex items-start gap-2.5 w-full">
                <span className={cn('shrink-0 flex pt-px', ICON_COLORS[kind])} aria-hidden>
                  <Icon size={18} />
                </span>
                <Toast.Description className="flex-1 break-words">
                  {item.description ?? item.title}
                </Toast.Description>
                <Toast.Action className="shrink-0 px-2 py-0.5 rounded-md border-0 bg-accent-soft text-accent-soft-foreground text-xs font-medium cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors" />
                <Toast.Close
                  className="shrink-0 flex p-0 border-0 bg-transparent cursor-pointer text-muted-foreground hover:text-foreground-strong transition-colors"
                  aria-label={t('close')}
                >
                  <X size={16} />
                </Toast.Close>
              </Toast.Content>
            </Toast.Root>
          );
        })}
      </Toast.Viewport>
    </Toast.Portal>
  );
}
