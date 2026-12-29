import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  type AppLanguage,
  loadSavedLanguage,
  saveLanguage,
  TRANSLATIONS,
  type Translations,
} from './translations';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: TRANSLATIONS.en,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => loadSavedLanguage());

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    saveLanguage(next);
  }, []);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.metaTitle;
  }, [lang, t.metaTitle]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useI18n(): LanguageContextValue {
  return useContext(LanguageContext);
}
