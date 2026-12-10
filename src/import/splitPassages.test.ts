import { describe, expect, it } from 'vitest';
import { buildReports, sectionOf, splitIntoPassages, splitSentences } from './splitPassages';

describe('splitSentences', () => {
  it('splits at full stops, question marks and exclamation marks', () => {
    expect(splitSentences('The tank overflowed. Why? Nobody saw it!')).toEqual([
      'The tank overflowed.',
      'Why?',
      'Nobody saw it!',
    ]);
  });

  it('does not split after abbreviations, initials or in decimals', () => {
    expect(
      splitSentences(
        'Readings stopped (see Fig. 3), e.g. at 62.5 %. Mr. J. Smith checked No. 2 valve. It was open.',
      ),
    ).toEqual([
      'Readings stopped (see Fig. 3), e.g. at 62.5 %.',
      'Mr. J. Smith checked No. 2 valve.',
      'It was open.',
    ]);
  });

  it('splits after a footnote number and keeps the number with its sentence', () => {
    expect(
      splitSentences(
        'The road was lit by street lighting.1 The SUV was in (NHTSA 2018).78 It took 5.6 seconds. Version 2.0 (NHTSA) applied.',
      ),
    ).toEqual([
      'The road was lit by street lighting.1',
      'The SUV was in (NHTSA 2018).78',
      'It took 5.6 seconds.',
      'Version 2.0 (NHTSA) applied.',
    ]);
  });

  it('splits before bullets and dashes that start a list item', () => {
    expect(
      splitSentences(
        'The response was timely.\n• The emergency response to the crash was adequate. • None was a factor.\nThe findings:\n- Action suppression begins\n- The ADS brakes',
      ),
    ).toEqual([
      'The response was timely.',
      '• The emergency response to the crash was adequate.',
      '• None was a factor.',
      'The findings:',
      '- Action suppression begins',
      '- The ADS brakes',
    ]);
  });

  it('keeps a dash inside a sentence that runs over a line', () => {
    expect(splitSentences('The operator looked away\n– as she often did – for 5 seconds.')).toEqual(
      ['The operator looked away – as she often did – for 5 seconds.'],
    );
  });

  it('splits before lettered list items', () => {
    expect(
      splitSentences('(a) An expert is trained in drug use. (b) Arizona does not. (iv) the last.'),
    ).toEqual(['(a) An expert is trained in drug use.', '(b) Arizona does not.', '(iv) the last.']);
  });

  it('treats only capital letters as initials, not units after numbers', () => {
    expect(
      splitSentences(
        'Its capacity was 1 g. The TPD measured 0.92 G. The speed was 40 km/h. The road was dry. J. Smith agreed.',
      ),
    ).toEqual([
      'Its capacity was 1 g.',
      'The TPD measured 0.92 G.',
      'The speed was 40 km/h.',
      'The road was dry.',
      'J. Smith agreed.',
    ]);
  });

  it('reads "No.", "Fig." and "p." as abbreviations only before a number', () => {
    expect(
      splitSentences(
        'She said no. The board saw Fig. 3 and p. 12 of No. 2. See the fig. It shows it.',
      ),
    ).toEqual([
      'She said no.',
      'The board saw Fig. 3 and p. 12 of No. 2.',
      'See the fig.',
      'It shows it.',
    ]);
  });

  it('joins lines of the same sentence', () => {
    expect(splitSentences('The controller kept\nshowing 62 %.')).toEqual([
      'The controller kept showing 62 %.',
    ]);
  });
});

describe('splitIntoPassages', () => {
  const report = [
    'Incident report',
    '',
    '1 Summary',
    'The tank overflowed at 09:18. Water reached the switchgear.',
    '',
    '2.1 Sequence of events',
    'At 09:10 the last reading arrived. The display kept show-',
    'ing 62 %.',
  ].join('\n');

  it('numbers sentences by the report’s own headings', () => {
    const { passages, sectionTitles } = splitIntoPassages(report);
    expect(passages.map((p) => p.id)).toEqual(['0.1', '1.1', '1.2', '2.1.1', '2.1.2']);
    expect(sectionTitles).toMatchObject({ '1': 'Summary', '2.1': 'Sequence of events' });
    expect(passages[4]?.text).toBe('The display kept showing 62 %.');
  });

  it('numbers by paragraph when there are no headings', () => {
    const { passages } = splitIntoPassages('First paragraph. Second sentence.\n\nNext paragraph.');
    expect(passages.map((p) => p.id)).toEqual(['1.1', '1.2', '2.1']);
  });

  it('does not treat a normal sentence that starts with a number as a heading', () => {
    const { passages } = splitIntoPassages('3 operators were on shift. They saw nothing.');
    expect(passages).toHaveLength(2);
  });
});

describe('buildReports', () => {
  it('keeps ids unique across several files with A, B prefixes', () => {
    const reports = buildReports([
      { name: 'a.txt', text: '1 Summary\nOne. Two.' },
      { name: 'b.txt', text: '1 Summary\nThree.' },
    ]);
    expect(reports.map((r) => r.passages.map((p) => p.id))).toEqual([['A1.1', 'A1.2'], ['B1.1']]);
    expect(reports[1]?.sectionTitles).toEqual({ B1: 'Summary' });
  });

  it('uses no prefix for a single file', () => {
    expect(buildReports([{ name: 'a.txt', text: '1 Summary\nOne.' }])[0]?.passages[0]?.id).toBe(
      '1.1',
    );
  });
});

describe('sectionOf', () => {
  it('drops the sentence number', () => {
    expect(sectionOf('2.3.4')).toBe('2.3');
    expect(sectionOf('A1.2')).toBe('A1');
  });
});

describe('reports with labels, numbered lists and references', () => {
  it('keeps short labels apart from the next sentence', () => {
    const { passages } = splitIntoPassages(
      '1 Summary\nThe pedestrian died.\n\n\nProbable Cause\n\n\nThe board determines the cause.',
    );
    expect(passages.map((p) => p.text)).toEqual([
      'The pedestrian died.',
      'Probable Cause',
      'The board determines the cause.',
    ]);
  });

  it('does not treat a numbered list inside a section as headings', () => {
    const { passages, sectionTitles } = splitIntoPassages(
      [
        '3.1 Findings',
        '6. Because the system was designed this way the operator had to act',
        'within one second.',
        '3.2 Probable Cause',
        'Many factors.',
      ].join('\n'),
    );
    expect(Object.keys(sectionTitles)).toEqual(['3.1', '3.2']);
    expect(passages[0]?.id).toBe('3.1.1');
  });

  it('keeps a reference like (H-19-47) with its sentence', () => {
    expect(
      splitSentences('Submit a report to your agency. (H-19-47) Establish a process.'),
    ).toEqual(['Submit a report to your agency. (H-19-47)', 'Establish a process.']);
  });
});

describe('assignPages', () => {
  it('gives each sentence the page it starts on', () => {
    const pages = [
      '1 Intro\nFirst page text. It goes on',
      'to the next page. Second page.',
      'Third.',
    ];
    const [report] = buildReports([{ name: 'r.pdf', text: pages.join('\n\n'), pages }]);
    expect(report?.passages.map((p) => p.page)).toEqual([1, 1, 2, 3]);
  });
});
