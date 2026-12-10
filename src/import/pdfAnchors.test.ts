import { describe, expect, it } from 'vitest';
import { anchorPassages } from './pdfAnchors';

describe('anchorPassages', () => {
  const pages = [
    ['The tank over-', 'flowed at 09:18. Water reached', 'the switchgear.'],
    ['Header line', 'The sensor failed.'],
  ];
  const passages = [
    { id: '1.1', text: 'The tank overflowed at 09:18.', page: 1 },
    { id: '1.2', text: 'Water reached the switchgear.', page: 1 },
    { id: '1.3', text: 'The sensor failed.', page: 2 },
  ];

  it('finds each sentence in the text items, across line breaks and hyphens', () => {
    const anchors = anchorPassages(pages, passages);
    expect(anchors.get(1)?.get(0)).toEqual([{ from: 0, to: 13, passageId: '1.1' }]);
    expect(anchors.get(1)?.get(1)).toEqual([
      { from: 0, to: 16, passageId: '1.1' },
      { from: 17, to: 30, passageId: '1.2' },
    ]);
    expect(anchors.get(1)?.get(2)).toEqual([{ from: 0, to: 15, passageId: '1.2' }]);
    expect(anchors.get(2)?.get(0)).toBeUndefined();
    expect(anchors.get(2)?.get(1)).toEqual([{ from: 0, to: 18, passageId: '1.3' }]);
  });

  it('places a sentence that crosses something else (a footnote) by its first words', () => {
    const anchors = anchorPassages(
      [['The road was dry and well lit by street', '12 Footnote text.', 'lighting.']],
      [{ id: '1.1', text: 'The road was dry and well lit by street lighting.' }],
    );
    expect(anchors.get(1)?.get(0)).toEqual([{ from: 0, to: 39, passageId: '1.1' }]);
    expect(anchors.get(1)?.get(1)).toBeUndefined();
    expect(anchors.get(1)?.get(2)).toEqual([{ from: 0, to: 9, passageId: '1.1' }]);
  });

  it('skips a page break with its footer, header and page number inside a sentence', () => {
    const anchors = anchorPassages(
      [
        ['The operator was looking down toward the', 'NTSB Highway Accident Report', '29'],
        ['NTSB Highway Accident Report', 'center console for most of the trip.', 'Next one.'],
      ],
      [
        {
          id: '1.1',
          text: 'The operator was looking down toward the center console for most of the trip.',
        },
        { id: '1.2', text: 'Next one.' },
      ],
    );
    expect(anchors.get(1)?.get(0)).toEqual([{ from: 0, to: 40, passageId: '1.1' }]);
    expect(anchors.get(1)?.get(1)).toBeUndefined();
    expect(anchors.get(1)?.get(2)).toBeUndefined();
    expect(anchors.get(2)?.get(0)).toBeUndefined();
    expect(anchors.get(2)?.get(1)).toEqual([{ from: 0, to: 36, passageId: '1.1' }]);
    expect(anchors.get(2)?.get(2)).toEqual([{ from: 0, to: 9, passageId: '1.2' }]);
  });

  it('finds a footnote on its page although it comes after the report text', () => {
    const anchors = anchorPassages(
      [['Body one.', '1 A note on page one.'], ['Body two.']],
      [
        { id: '1.1', text: 'Body one.', page: 1 },
        { id: '1.2', text: 'Body two.', page: 2 },
        { id: 'F.1', text: '1 A note on page one.', page: 1 },
      ],
    );
    expect(anchors.get(1)?.get(1)).toEqual([{ from: 0, to: 21, passageId: 'F.1' }]);
  });

  it('skips sentences it cannot find', () => {
    const anchors = anchorPassages(pages, [{ id: '9.1', text: 'Nothing like this.' }]);
    expect(anchors.size).toBe(0);
  });
});
