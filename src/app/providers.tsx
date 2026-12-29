import { Toast } from '@base-ui/react/toast';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as React from 'react';

import { toastManager } from '~/store/toast';
import { TooltipProvider } from '~/ui/Tooltip';

import ErrorBoundary from './ErrorBoundary';
import { Toaster } from './Toaster';

// NOTE: the global `suspense: true` default was removed in @tanstack/react-query v5.
// Components that rely on suspense now use `useSuspenseQuery` directly.
const queryClient = new QueryClient({
  queryCache: new QueryCache(),
});

type Props = {
  children: React.ReactNode;
};

export function AppProviders({ children }: Props) {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delay={0}>
          <Toast.Provider toastManager={toastManager}>
            {children}
            <Toaster />
          </Toast.Provider>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
