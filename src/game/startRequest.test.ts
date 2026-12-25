import { startRequestRoute } from './startRequest';

describe('start links', () => {
  it('sends Siri and widget links home with a start request', () => {
    expect(startRequestRoute('charades://start/play')).toBe('/?start=play');
    expect(startRequestRoute('charades://start/daily')).toBe('/?start=daily');
    expect(startRequestRoute('/start/daily')).toBe('/?start=daily');
    expect(startRequestRoute('start/play?from=widget')).toBe('/?start=play');
  });

  it('leaves every other link alone', () => {
    expect(startRequestRoute('charades://deck/D1.abc')).toBeNull();
    expect(startRequestRoute('https://example.com/start/play')).toBeNull();
    expect(startRequestRoute('charades://start/delete')).toBeNull();
    expect(startRequestRoute('/daily')).toBeNull();
  });
});
