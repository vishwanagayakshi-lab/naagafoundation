// src/i18n/seo.ts
import type { Locale } from './locales';

export const SITE_NAME: Record<Locale, string> = {
  en: "Naaga Foundation",
  ml: "Naaga Foundation",
  ta: "Naaga Foundation",
  te: "Naaga Foundation",
  kn: "Naaga Foundation",
  hi: "Naaga Foundation",
};

export const OG_LOCALE: Record<Locale, string> = {
  en: "en_US",
  ml: "ml_IN",
  ta: "ta_IN",
  te: "te_IN",
  kn: "kn_IN",
  hi: "hi_IN",
};

export function pageMeta(locale: Locale, t: any): { title: string; description: string } {
  const rawTitle: string = t?.hero?.title ?? '';
  const title = rawTitle.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const description: string = t?.hero?.subtitle ?? t?.hero?.tagline ?? '';
  return {
    title: title ? `${title} | ${SITE_NAME[locale]}` : SITE_NAME[locale],
    description,
  };
}
