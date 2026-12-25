import '~/styles/tailwind.css';

import React from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { registerAppBootstrap } from './app/bootstrap';
import i18n from './misc/i18n';
import { dismissToast, toast } from './store/toast';
import * as swRegistration from './swRegistration';

const rootEl = document.getElementById('app');
if (!rootEl) {
  throw new Error('Cannot find #app root element');
}

const root = createRoot(rootEl);

root.render(<App />);

let updateToastId: string | null = null;
swRegistration.register({
  onUpdate(registration) {
    const notify = () => {
      if (updateToastId) dismissToast(updateToastId);
      updateToastId = toast('info', i18n.t('pwa_update_available'), {
        duration: 0,
        action: {
          label: i18n.t('pwa_reload'),
          onClick: () => swRegistration.applyServiceWorkerUpdate(registration),
        },
      });
    };
    if (i18n.isInitialized) {
      notify();
    } else {
      const onInit = () => {
        i18n.off('initialized', onInit);
        notify();
      };
      i18n.on('initialized', onInit);
    }
  },
});

registerAppBootstrap(rootEl);
