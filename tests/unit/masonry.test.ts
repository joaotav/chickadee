import { describe, expect, it } from 'vitest';
import { place } from '@/lib/masonry';

describe('place', () => {
  it('puts each card in the shortest column, the leftmost of equals, one gap under the card above', () => {
    expect(place([300, 100, 200, 50, 80], 3, 16)).toEqual({
      spots: [
        { column: 0, top: 0 },
        { column: 1, top: 0 },
        { column: 2, top: 0 },
        { column: 1, top: 116 },
        { column: 1, top: 182 },
      ],
      height: 300,
    });
  });

  it('gives a card not drawn yet no room and no gap', () => {
    expect(place([100, 0, 50], 1, 16)).toEqual({
      spots: [
        { column: 0, top: 0 },
        { column: 0, top: 116 },
        { column: 0, top: 116 },
      ],
      height: 166,
    });
  });

  it('is as tall as its tallest column, with no gap below it, and has no height without cards', () => {
    expect(place([40, 90], 2, 16).height).toBe(90);
    expect(place([], 3, 16).height).toBe(0);
  });
});
