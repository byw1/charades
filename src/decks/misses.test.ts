import { validateDeck } from './validate';
import { buildMissesDeck, missedCards } from './misses';
import type { Card } from './types';

const card = (id: string, text: string, extra: Partial<Card> = {}): Card => ({ id, text, note: null, ...extra });

function counter() {
  let n = 0;
  return () => (n++ % 97) / 97;
}

describe('misses deck', () => {
  it('copies each missed card once, keeping notes, banned words and photos', () => {
    const cards = missedCards(
      [
        card('a', 'Platypus', { note: 'egg-laying mammal', taboo: ['duck', 'beaver'] }),
        card('b', ' platypus '),
        card('c', 'Shrek', { image: 'data:image/jpeg;base64,AAAA' }),
      ],
      counter(),
    );

    expect(cards.map((c) => c.text)).toEqual(['Platypus', 'Shrek']);
    expect(cards[0]).toMatchObject({ note: 'egg-laying mammal', taboo: ['duck', 'beaver'] });
    expect(cards[1]!.image).toBe('data:image/jpeg;base64,AAAA');
    // New ids, so the copy never collides with the deck it came from.
    expect(cards.map((c) => c.id)).not.toContain('a');
  });

  it('builds a valid deck of your own', () => {
    const deck = buildMissesDeck({ cards: [card('a', 'Platypus'), card('b', 'Shrek')], now: '2026-12-23T03:00:00.000Z', random: counter() });
    expect(deck.name.length).toBeGreaterThan(0);
    expect(deck.tags).toContain('misses');
    expect(deck.cards).toHaveLength(2);
    expect(validateDeck(deck).ok).toBe(true);
  });
});
