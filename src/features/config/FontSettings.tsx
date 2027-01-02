import { useTranslation } from 'react-i18next';

import type { EmojiFont } from '~/store/fonts';
import Input from '~/ui/Input';
import Select from '~/ui/Select';

import { ConfigRow } from './ConfigPrimitives';
import { useFontSettings } from './fonts-hooks';

const controlWidthClass = 'w-[220px] max-[560px]:w-full';

type Props = {
  showPanelFont?: boolean;
  showEmojiFont?: boolean;
};

/** 面板字体和 emoji 字体两项设置 */
export function FontSettings({ showPanelFont = true, showEmojiFont = true }: Props) {
  const { t } = useTranslation();
  const { uiFont, setUiFont, uiFontMissing, emojiFont, setEmojiFont } = useFontSettings();

  const emojiOptions: Array<[EmojiFont, string]> = [
    ['system', t('font_system_default')],
    ['twemoji', 'Twemoji'],
  ];

  return (
    <>
      {showPanelFont ? (
        <ConfigRow
          label={t('panel_font')}
          description={
            uiFontMissing ? <span className="text-warn">{t('font_not_found')}</span> : undefined
          }
        >
          <Input
            className={controlWidthClass}
            name="ui-font"
            aria-label={t('panel_font')}
            autoComplete="off"
            spellCheck={false}
            value={uiFont}
            placeholder={t('font_system_default')}
            onChange={(e) => setUiFont(e.target.value)}
          />
        </ConfigRow>
      ) : null}

      {showEmojiFont ? (
        <ConfigRow label={t('emoji_font')}>
          <Select
            className={controlWidthClass}
            aria-label={t('emoji_font')}
            options={emojiOptions}
            selected={emojiFont}
            onChange={(e) => setEmojiFont(e.target.value as EmojiFont)}
          />
        </ConfigRow>
      ) : null}
    </>
  );
}
