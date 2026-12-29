import { useAtomValue } from 'jotai';

import { useTabTitle } from '~/features/config/title-hooks';
import { clashAPIConfigAtom, tabTitleAtom } from '~/store/app';

/** Head writes the document title from the tab title settings. */
export function Head() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const tabTitle = useAtomValue(tabTitleAtom);
  useTabTitle(apiConfig, tabTitle);
  return null;
}
