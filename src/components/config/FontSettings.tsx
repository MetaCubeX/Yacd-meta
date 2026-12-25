import { useTranslation } from 'react-i18next';

import Input from '~/components/shared/Input';
import Select from '~/components/shared/Select';
import { useFontSettings } from '~/modules/fonts/hooks';
import type { EmojiFont } from '~/store/fonts';

const labelClass = 'pt-2.5 pb-2 text-[0.85rem] tracking-[0.5px] uppercase text-muted-foreground';

/** 面板字体和 emoji 字体两项设置，渲染成配置页网格里的两格 */
export function FontSettings() {
  const { t } = useTranslation();
  const { uiFont, setUiFont, uiFontMissing, emojiFont, setEmojiFont } = useFontSettings();

  const emojiOptions: Array<[EmojiFont, string]> = [
    ['system', t('font_system_default')],
    ['twemoji', 'Twemoji'],
  ];

  return (
    <>
      <div>
        <div className={labelClass}>{t('panel_font')}</div>
        <Input
          name="ui-font"
          autoComplete="off"
          spellCheck={false}
          value={uiFont}
          placeholder={t('font_system_default')}
          onChange={(e) => setUiFont(e.target.value)}
        />
        {uiFontMissing ? (
          <p className="mt-1.5 mb-0 text-[0.8rem] text-warn">{t('font_not_found')}</p>
        ) : null}
      </div>

      <div>
        <div className={labelClass}>{t('emoji_font')}</div>
        <Select
          options={emojiOptions}
          selected={emojiFont}
          onChange={(e) => setEmojiFont(e.target.value as EmojiFont)}
        />
      </div>
    </>
  );
}
