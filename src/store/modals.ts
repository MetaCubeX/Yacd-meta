import { atom, getDefaultStore } from 'jotai';

export const apiConfigModalOpenAtom = atom(false);

// Use the default store so non-component code (such as queryFn failure handlers) can open the modal.
const store = getDefaultStore();

export function openAPIConfigModal() {
  store.set(apiConfigModalOpenAtom, true);
}

export function closeAPIConfigModal() {
  store.set(apiConfigModalOpenAtom, false);
}
