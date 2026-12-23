import { clearLog, formatLog, MAX_ENTRIES, readLog, recordError, STORAGE_KEY, type LogStore } from './errorLog';

function memoryStore(): LogStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) };
}

const at = new Date('2026-12-23T10:00:00Z');

describe('error log', () => {
  it('records errors with their stack', () => {
    const store = memoryStore();
    recordError(store, new TypeError('x is undefined'), true, at);
    const [entry] = readLog(store);
    expect(entry).toMatchObject({ at: at.toISOString(), fatal: true, message: 'TypeError: x is undefined' });
    expect(entry?.stack).toContain('TypeError');
  });

  it('accepts things that are not errors', () => {
    const store = memoryStore();
    recordError(store, 'plain', false, at);
    recordError(store, { code: 3 }, false, at);
    expect(readLog(store).map((e) => e.message)).toEqual(['plain', '{"code":3}']);
  });

  it('keeps only the newest entries', () => {
    const store = memoryStore();
    for (let i = 0; i < MAX_ENTRIES + 5; i++) recordError(store, `e${i}`, false, at);
    const entries = readLog(store);
    expect(entries).toHaveLength(MAX_ENTRIES);
    expect(entries[0]?.message).toBe('e5');
  });

  it('survives corrupt or failing storage', () => {
    const store = memoryStore();
    store.data.set(STORAGE_KEY, '{not json');
    expect(readLog(store)).toEqual([]);
    const broken: LogStore = {
      getItemSync: () => {
        throw new Error('no db');
      },
      setItemSync: () => {
        throw new Error('no db');
      },
    };
    expect(() => recordError(broken, new Error('boom'))).not.toThrow();
    expect(() => clearLog(broken)).not.toThrow();
  });

  it('clears', () => {
    const store = memoryStore();
    recordError(store, 'a');
    clearLog(store);
    expect(readLog(store)).toEqual([]);
  });

  it('formats for sharing, newest first', () => {
    const store = memoryStore();
    recordError(store, 'first', false, new Date('2026-12-23T09:00:00Z'));
    recordError(store, 'second', true, at);
    const text = formatLog(readLog(store), { appVersion: '0.2.0', build: '7', os: 'ios 18.2', language: 'fr' });
    expect(text).toContain('App 0.2.0 (7)');
    expect(text).toContain('2 errors');
    expect(text.indexOf('second')).toBeLessThan(text.indexOf('first'));
    expect(text).toContain('(closed the app)');
    expect(formatLog([], { appVersion: '0.2.0', os: 'ios', language: 'en' })).toContain('0 errors');
  });
});
