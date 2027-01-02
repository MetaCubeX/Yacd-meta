import { useAtomValue } from 'jotai';
import { Contrast, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { selectChartStyleIndex, switchTheme, themeAtom } from '~/store/app';
import { SegmentedControl } from '~/ui/SegmentedControl';
import Select from '~/ui/Select';

import { ConfigGroup, ConfigPaneHeader, ConfigRow } from './ConfigPrimitives';
import { FontSettings } from './FontSettings';
import type { ConfigSearchMatches } from './search';
import { Selection2 } from './Selection';
import TrafficChartSample from './TrafficChartSample';
import { CONFIG_CHART_STYLE_PROPS, LANGUAGE_OPTIONS } from './utils';

type Props = {
  selectedChartStyleIndex: number;
  matches: ConfigSearchMatches['appearance'];
};

export function AppearanceSection({ selectedChartStyleIndex, matches }: Props) {
  const { t, i18n } = useTranslation();
  const theme = useAtomValue(themeAtom);

  const themeOptions = [
    {
      value: 'auto',
      label: (
        <span className="inline-flex items-center justify-center gap-1.5">
          <Contrast size={13} aria-hidden />
          {t('theme_auto')}
        </span>
      ),
    },
    {
      value: 'light',
      label: (
        <span className="inline-flex items-center justify-center gap-1.5">
          <Sun size={13} aria-hidden />
          {t('theme_light')}
        </span>
      ),
    },
    {
      value: 'dark',
      label: (
        <span className="inline-flex items-center justify-center gap-1.5">
          <Moon size={13} aria-hidden />
          {t('theme_dark')}
        </span>
      ),
    },
  ];

  const showInterfaceGroup = matches.theme || matches.lang || matches.chartStyle;
  const showFontsGroup = matches.panelFont || matches.emojiFont;

  return (
    <>
      <ConfigPaneHeader
        title={t('config_nav_appearance')}
        description={t('config_nav_appearance_desc')}
      />

      {showInterfaceGroup ? (
        <ConfigGroup title={t('config_sub_interface')}>
          {matches.theme ? (
            <ConfigRow label={t('theme')}>
              <SegmentedControl
                className="w-[300px] max-[560px]:w-full"
                label={t('theme')}
                value={theme}
                options={themeOptions}
                onChange={(next) => switchTheme(next)}
              />
            </ConfigRow>
          ) : null}

          {matches.lang ? (
            <ConfigRow label={t('lang')}>
              <Select
                className="w-[200px] max-[560px]:w-full"
                aria-label={t('lang')}
                options={LANGUAGE_OPTIONS}
                selected={i18n.language}
                onChange={(e) => i18n.changeLanguage(e.target.value)}
              />
            </ConfigRow>
          ) : null}

          {matches.chartStyle ? (
            <ConfigRow label={t('chart_style')} align="start">
              <Selection2
                OptionComponent={TrafficChartSample}
                optionPropsList={CONFIG_CHART_STYLE_PROPS}
                selectedIndex={selectedChartStyleIndex}
                onChange={selectChartStyleIndex}
              />
            </ConfigRow>
          ) : null}
        </ConfigGroup>
      ) : null}

      {showFontsGroup ? (
        <ConfigGroup title={t('config_sub_fonts')}>
          <FontSettings showPanelFont={matches.panelFont} showEmojiFont={matches.emojiFont} />
        </ConfigGroup>
      ) : null}
    </>
  );
}
