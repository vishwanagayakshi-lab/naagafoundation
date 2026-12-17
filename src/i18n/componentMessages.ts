// src/i18n/componentMessages.ts
import type { Locale } from './locales';

export interface NavMessages {
  darsanam: string;
  nagaSarpa: string;
  satsang: string;
  about: string;
  team: string;
  contact: string;
  more: string;
}

const nav: Record<Locale, NavMessages> = {
  en: {
    darsanam: 'Athmeeya Darsanam',
    nagaSarpa: 'Naga & Sarpa Vidya',
    satsang: 'Satsang',
    about: 'About',
    team: 'Our Team',
    contact: 'Contact',
    more: 'More',
  },
  ml: { darsanam: 'Athmeeya Darsanam', nagaSarpa: 'Naga & Sarpa Vidya', satsang: 'Satsang', about: 'About', team: 'Our Team', contact: 'Contact', more: 'More' },
  ta: { darsanam: 'Athmeeya Darsanam', nagaSarpa: 'Naga & Sarpa Vidya', satsang: 'Satsang', about: 'About', team: 'Our Team', contact: 'Contact', more: 'More' },
  te: { darsanam: 'Athmeeya Darsanam', nagaSarpa: 'Naga & Sarpa Vidya', satsang: 'Satsang', about: 'About', team: 'Our Team', contact: 'Contact', more: 'More' },
  kn: { darsanam: 'Athmeeya Darsanam', nagaSarpa: 'Naga & Sarpa Vidya', satsang: 'Satsang', about: 'About', team: 'Our Team', contact: 'Contact', more: 'More' },
  hi: { darsanam: 'Athmeeya Darsanam', nagaSarpa: 'Naga & Sarpa Vidya', satsang: 'Satsang', about: 'About', team: 'Our Team', contact: 'Contact', more: 'More' },
};

export function tNav(locale: string): NavMessages {
  return nav[(locale as Locale)] ?? nav.en;
}

export interface FooterMessages {
  tagline: string;
  quickLinks: {
    darsanam: string;
    nagaSarpa: string;
    satsang: string;
    about: string;
    team: string;
    contact: string;
  };
  rights: string;
}

const footer: Record<Locale, FooterMessages> = {
  en: {
    tagline: 'Reviving the forgotten knowledge of Naga and Sarpa traditions.',
    quickLinks: {
      darsanam: 'Athmeeya Darsanam',
      nagaSarpa: 'Naga & Sarpa Vidya',
      satsang: 'Satsang',
      about: 'About',
      team: 'Our Team',
      contact: 'Contact',
    },
    rights: 'All rights reserved.',
  },
  ml: { tagline: 'Reviving the forgotten knowledge of Naga and Sarpa traditions.', quickLinks: { darsanam: 'Athmeeya Darsanam', nagaSarpa: 'Naga & Sarpa Vidya', satsang: 'Satsang', about: 'About', team: 'Our Team', contact: 'Contact' }, rights: 'All rights reserved.' },
  ta: { tagline: 'Reviving the forgotten knowledge of Naga and Sarpa traditions.', quickLinks: { darsanam: 'Athmeeya Darsanam', nagaSarpa: 'Naga & Sarpa Vidya', satsang: 'Satsang', about: 'About', team: 'Our Team', contact: 'Contact' }, rights: 'All rights reserved.' },
  te: { tagline: 'Reviving the forgotten knowledge of Naga and Sarpa traditions.', quickLinks: { darsanam: 'Athmeeya Darsanam', nagaSarpa: 'Naga & Sarpa Vidya', satsang: 'Satsang', about: 'About', team: 'Our Team', contact: 'Contact' }, rights: 'All rights reserved.' },
  kn: { tagline: 'Reviving the forgotten knowledge of Naga and Sarpa traditions.', quickLinks: { darsanam: 'Athmeeya Darsanam', nagaSarpa: 'Naga & Sarpa Vidya', satsang: 'Satsang', about: 'About', team: 'Our Team', contact: 'Contact' }, rights: 'All rights reserved.' },
  hi: { tagline: 'Reviving the forgotten knowledge of Naga and Sarpa traditions.', quickLinks: { darsanam: 'Athmeeya Darsanam', nagaSarpa: 'Naga & Sarpa Vidya', satsang: 'Satsang', about: 'About', team: 'Our Team', contact: 'Contact' }, rights: 'All rights reserved.' },
};

export function tFooter(locale: string): FooterMessages {
  return footer[(locale as Locale)] ?? footer.en;
}
