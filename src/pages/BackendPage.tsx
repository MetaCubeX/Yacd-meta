import { useAtomValue } from 'jotai';
import * as React from 'react';
import { useLocation } from 'react-router-dom';

import APIConfig from '~/components/backend/APIConfig';
import {
  addClashAPIConfig,
  clashAPIConfigsAtom,
  removeClashAPIConfig,
  selectClashAPIConfig,
  selectedClashAPIConfigIndexAtom,
  updateClashAPIConfig,
} from '~/store/app';
import type { ClashAPIConfig } from '~/types';

const { useCallback } = React;

export default function BackendPage() {
  const apiConfigs = useAtomValue(clashAPIConfigsAtom);
  const selectedClashAPIConfigIndex = useAtomValue(selectedClashAPIConfigIndexAtom);

  // /backend 是面板之外的独立路由，选好后端要回到面板，否则 reload 后还停在这页。
  // 同一组件也嵌在面板里的「连接到后端」弹窗中，那时留在原路由
  const isStandalone = useLocation().pathname === '/backend';
  const handleSelectConfig = useCallback(
    (config: ClashAPIConfig) => {
      selectClashAPIConfig(config, isStandalone ? '#/' : undefined);
    },
    [isStandalone],
  );

  return (
    <APIConfig
      apiConfigs={apiConfigs}
      selectedClashAPIConfigIndex={selectedClashAPIConfigIndex}
      onAddConfig={addClashAPIConfig}
      onRemoveConfig={removeClashAPIConfig}
      onSelectConfig={handleSelectConfig}
      onUpdateConfig={updateClashAPIConfig}
    />
  );
}
