/**
 * Only the phone's language is evaluated: the other catalogs stay unread
 * until something asks for them.
 */
describe('catalog loading', () => {
  it('loads only the active language', () => {
    const loaded: string[] = [];
    jest.isolateModules(() => {
      for (const [file, name] of [
        ['es', 'es'],
        ['fr', 'fr'],
        ['de', 'de'],
      ] as const) {
        jest.doMock(`./locales/${file}`, () => {
          loaded.push(file);
          return { [name]: jest.requireActual(`./locales/${file}`)[name] };
        });
      }
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const i18n = require('./index') as typeof import('./index');
      expect(loaded).toEqual([]);

      i18n.initLocale([{ languageCode: 'fr' }]);
      expect(loaded).toEqual(['fr']);
      expect(i18n.t('common.cancel')).not.toBe('Cancel');

      i18n.setLocale('fr');
      expect(loaded).toEqual(['fr']);
    });
  });
});
