import en from '../i18n/en.json';

export function t(path) {
  return path.split('.').reduce((acc, key) => acc?.[key], en) ?? path;
}
