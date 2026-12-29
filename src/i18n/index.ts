import i18next from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import HttpBackend from 'i18next-http-backend';
import { initReactI18next } from 'react-i18next';

const allLocales = {
  zh_cn: import('./zh-cn'),
  zh_tw: import('./zh-tw'),
  en: import('./en'),
  vi: import('./vi'),
  ru: import('./ru'),
};

type BackendRequestCallback = (err: null, result: { status: number; data: any }) => void;

i18next
  .use(HttpBackend)
  .use(initReactI18next)
  .use(LanguageDetector)
  .init({
    debug: import.meta.env.DEV,
    // resources,
    backend: {
      loadPath: '/__{{lng}}/{{ns}}.json',
      request: function (
        _options: any,
        url: string,
        _payload: any,
        callback: BackendRequestCallback,
      ) {
        let p: PromiseLike<{ data: any }>;

        switch (url) {
          case '/__zh/translation.json':
          case '/__zh-CN/translation.json':
            p = allLocales.zh_cn;
            break;
          case '/__zh-TW/translation.json':
            p = allLocales.zh_tw;
            break;
          case '/__en/translation.json':
            p = allLocales.en;
            break;
          case '/__vi/translation.json':
            p = allLocales.vi;
            break;
          case '/__ru/translation.json':
            p = allLocales.ru;
            break;
          default:
            p = allLocales.zh_cn;
            break;
        }

        if (p) {
          p.then((mod) => {
            callback(null, { status: 200, data: mod.data });
          });
        }
      },
    },
    supportedLngs: ['zh-CN', 'zh-TW', 'en', 'vi', 'ru'],
    load: 'currentOnly',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });

if (import.meta.env.DEV) {
  window.i18n = i18next;
}

export default i18next;
