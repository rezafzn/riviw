import { describe, expect, it } from 'vitest';
import type { SavedCitation } from '../store/context';
import {
  buildBibtexEntry,
  computeTextOverlap,
  exportCitationsToBibtex,
  formatInTextCitation,
  formatReferenceEntry,
  getCitationBibtexKey,
  parseBibtex,
  parseCitationFile,
  parseRis,
} from './index';

const sampleCitation: SavedCitation = {
  id: 'lewis-2020',
  title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
  authors: 'Lewis, P., Perez, E., et al.',
  year: 2020,
  venue: 'NeurIPS',
  shortVenue: 'NeurIPS',
  publisher: 'NEURIPS',
  publicationType: 'Conference',
  indexTier: 'Conference',
  listName: 'Core',
  issnOrIsbn: '1049-5258',
  mendeleyFolder: 'Core',
  citedCount: 1,
  lastSynced: 'Today',
  citedSnippets: [],
  bibtex: '',
};

describe('platform citations', () => {
  it('formats in-text citations across APA, IEEE, Chicago, and MLA', () => {
    expect(formatInTextCitation(sampleCitation, 'APA 7th Edition', 2)).toBe('(Lewis et al., 2020)');
    expect(formatInTextCitation(sampleCitation, 'IEEE', 2)).toBe('[2]');
    expect(formatInTextCitation(sampleCitation, 'Chicago', 2)).toBe('(Lewis et al. 2020)');
    expect(formatInTextCitation(sampleCitation, 'MLA 9th', 2)).toBe('(Lewis et al.)');

    const pairCitation: SavedCitation = { ...sampleCitation, authors: 'Smith, A. and Jones, B.', year: 2022 };
    expect(formatInTextCitation(pairCitation, 'APA 7th Edition')).toBe('(Smith & Jones, 2022)');
  });

  it('formats reference entries across styles', () => {
    expect(formatReferenceEntry(sampleCitation, 'APA 7th Edition', 1)).toContain('(2020). Retrieval-Augmented Generation');
    expect(formatReferenceEntry(sampleCitation, 'IEEE', 3)).toMatch(/^\[3\] /);
  });

  it('parses BibTeX entries and exports clean .bib output', () => {
    const raw = `
@article{smith2024clinical,
  title = {Clinical {RAG} Evaluation},
  author = {Smith, Jane and Doe, John},
  journal = {Nature Medicine},
  year = {2024},
  doi = {10.1000/test},
  abstract = {Strong clinical grounding.}
}
@inproceedings{chen2023triage,
  title="Fast Triage Transformers",
  author="Chen, Wei",
  booktitle="NeurIPS",
  year=2023
}`;
    const parsed = parseBibtex(raw, 'My Imports');
    expect(parsed).toHaveLength(2);
    expect(parsed[0]?.id).toBe('smith2024clinical');
    expect(parsed[0]?.title).toBe('Clinical RAG Evaluation');
    expect(parsed[0]?.publicationType).toBe('Journal');
    expect(parsed[0]?.citedSnippets[0]?.quote).toBe('Strong clinical grounding.');
    expect(parsed[1]?.publicationType).toBe('Conference');
    expect(parsed[1]?.year).toBe(2023);

    const exported = exportCitationsToBibtex([sampleCitation]);
    expect(exported).toContain('@inproceedings{lewis2020,');
    expect(exported).toContain('year={2020}');
  });

  it('parses RIS records via parseRis and parseCitationFile', () => {
    const ris = [
      'TY  - JOUR',
      'TI  - Multimodal Triage Review',
      'AU  - Vance, Elena',
      'AU  - Nair, Priya',
      'PY  - 2025/04',
      'JO  - Journal of Clinical AI',
      'DO  - 10.1234/jcai.2025',
      'AB  - Comprehensive review of triage models.',
      'ER  - ',
    ].join('\n');
    const parsed = parseCitationFile('refs.ris', ris, 'RIS Imports');
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.title).toBe('Multimodal Triage Review');
    expect(parsed[0]?.year).toBe(2025);
    expect(parsed[0]?.authors).toBe('Vance, Elena and Nair, Priya');
    expect(parsed[0]?.bibtex).toContain('@article{');
    expect(parseRis('TY  - CONF\nER  - ')).toEqual([]);
  });

  it('resolves BibTeX keys via getCitationBibtexKey and emits DOI in buildBibtexEntry', () => {
    const withBibtex: SavedCitation = {
      ...sampleCitation,
      id: 'lewis-2020',
      bibtex: '@inproceedings{lewis2020retrieval,\n  title={Retrieval}\n}',
    };
    expect(getCitationBibtexKey(withBibtex)).toBe('lewis2020retrieval');
    expect(getCitationBibtexKey(sampleCitation)).toBe('lewis2020');

    const withDoi: SavedCitation = {
      ...sampleCitation,
      id: 'singhal-2023',
      issnOrIsbn: '10.1038/s41586-023-06291-2',
      bibtex: '',
    };
    const built = buildBibtexEntry(withDoi, 'singhal2023nature');
    expect(built).toContain('@inproceedings{singhal2023nature,');
    expect(built).toContain('doi={10.1038/s41586-023-06291-2},');

    const overriddenExisting = buildBibtexEntry(withBibtex, 'customKey');
    expect(overriddenExisting).toMatch(/^@inproceedings\{customKey,/);
  });

  it('formats in-text citations with page, locator, suppressAuthor, prefix, and suffix across all styles', () => {
    expect(formatInTextCitation(sampleCitation, 'APA 7th Edition', 2, {})).toBe('(Lewis et al., 2020)');
    expect(
      formatInTextCitation(sampleCitation, 'APA 7th Edition', 2, {
        includePageNumber: false,
        page: '12',
      }),
    ).toBe('(Lewis et al., 2020)');

    expect(
      formatInTextCitation(sampleCitation, 'APA 7th Edition', 2, {
        includePageNumber: true,
        page: '12',
      }),
    ).toBe('(Lewis et al., 2020, p. 12)');
    expect(
      formatInTextCitation(sampleCitation, 'APA 7th Edition', 2, {
        includePageNumber: true,
        page: '12-15',
      }),
    ).toBe('(Lewis et al., 2020, pp. 12-15)');
    expect(
      formatInTextCitation(sampleCitation, 'IEEE', 2, {
        includePageNumber: true,
        page: '12',
      }),
    ).toBe('[2, p. 12]');
    expect(
      formatInTextCitation(sampleCitation, 'Chicago', 2, {
        includePageNumber: true,
        page: '12',
      }),
    ).toBe('(Lewis et al. 2020, 12)');
    expect(
      formatInTextCitation(sampleCitation, 'MLA 9th', 2, {
        includePageNumber: true,
        page: '12',
      }),
    ).toBe('(Lewis et al. 12)');

    expect(
      formatInTextCitation(sampleCitation, 'APA 7th Edition', 2, {
        includePageNumber: false,
        page: '12',
        locator: 'ch. 3',
      }),
    ).toBe('(Lewis et al., 2020, ch. 3)');

    expect(
      formatInTextCitation(sampleCitation, 'APA 7th Edition', 2, {
        suppressAuthor: true,
        includePageNumber: true,
        page: '12',
        prefix: 'see',
        suffix: 'emphasis added',
      }),
    ).toBe('(see 2020, p. 12, emphasis added)');
    expect(
      formatInTextCitation(sampleCitation, 'Chicago', 2, {
        suppressAuthor: true,
        includePageNumber: true,
        page: '12',
      }),
    ).toBe('(2020, 12)');
    expect(
      formatInTextCitation(sampleCitation, 'MLA 9th', 2, {
        suppressAuthor: true,
        includePageNumber: true,
        page: '12',
      }),
    ).toBe('(12)');
    expect(
      formatInTextCitation(sampleCitation, 'MLA 9th', 2, {
        suppressAuthor: true,
      }),
    ).toBe('(2020)');
    expect(
      formatInTextCitation(sampleCitation, 'IEEE', 2, {
        suppressAuthor: true,
        includePageNumber: true,
        page: '12-15',
        prefix: 'see',
        suffix: '; cf. Table 1',
      }),
    ).toBe('[see 2, pp. 12-15; cf. Table 1]');
  });

  it('formats reference entries with suppressAuthor, locator, prefix, and suffix across all styles', () => {
    const baseApa = formatReferenceEntry(sampleCitation, 'APA 7th Edition', 1);
    expect(formatReferenceEntry(sampleCitation, 'APA 7th Edition', 1, {})).toBe(baseApa);

    expect(
      formatReferenceEntry(sampleCitation, 'APA 7th Edition', 1, {
        suppressAuthor: true,
        includePageNumber: true,
        page: '12-15',
        prefix: 'Primary:',
        suffix: '[Verified]',
      }),
    ).toBe(
      'Primary: Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks (2020). NeurIPS, pp. 12-15. [Verified]',
    );

    expect(
      formatReferenceEntry(sampleCitation, 'IEEE', 3, {
        suppressAuthor: true,
        locator: 'sec. 4',
      }),
    ).toBe('[3] "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks," NeurIPS, 2020, sec. 4.');

    expect(
      formatReferenceEntry(sampleCitation, 'MLA 9th', 1, {
        suppressAuthor: true,
        includePageNumber: true,
        page: '8',
      }),
    ).toBe('"Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks." NeurIPS, 2020, p. 8.');

    expect(
      formatReferenceEntry(sampleCitation, 'Chicago', 1, {
        suppressAuthor: true,
        includePageNumber: true,
        page: '8',
      }),
    ).toBe('"Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks." 2020. NeurIPS, p. 8.');
  });

  it('computes exact text overlap percentages, risk levels, and aligned character spans', () => {
    expect(computeTextOverlap('', 'Some source quote')).toEqual({
      percentage: 0,
      riskLevel: 'low',
      matchedNgrams: [],
      claimSpans: [],
      quoteSpans: [],
    });

    const single = computeTextOverlap('Retrieval!', '  retrieval  ');
    expect(single.percentage).toBe(100);
    expect(single.riskLevel).toBe('high');
    expect(single.claimSpans).toEqual([{ start: 0, end: 9, text: 'Retrieval' }]);
    expect(single.quoteSpans).toEqual([{ start: 2, end: 11, text: 'retrieval' }]);

    const highOverlap = computeTextOverlap(
      'Clinical triage models improve diagnostic accuracy across emergency wards.',
      'In our trials, clinical triage models improve diagnostic accuracy in busy hospitals.',
    );
    expect(highOverlap.riskLevel).toBe('high');
    expect(highOverlap.percentage).toBeGreaterThanOrEqual(50);
    expect(highOverlap.matchedNgrams).toContain('clinical triage models improve diagnostic accuracy');
    for (const span of highOverlap.claimSpans) {
      expect('Clinical triage models improve diagnostic accuracy across emergency wards.'.slice(span.start, span.end)).toBe(
        span.text,
      );
    }
    for (const span of highOverlap.quoteSpans) {
      expect('In our trials, clinical triage models improve diagnostic accuracy in busy hospitals.'.slice(span.start, span.end)).toBe(
        span.text,
      );
    }

    const mediumOverlap = computeTextOverlap(
      'Dense passage retrieval outperforms sparse BM25 baselines on open-domain benchmarks today.',
      'While many architectures exist, dense passage retrieval remains effective in specialized settings overall.',
    );
    expect(mediumOverlap.riskLevel).toBe('medium');
    expect(mediumOverlap.percentage).toBeGreaterThanOrEqual(25);
    expect(mediumOverlap.percentage).toBeLessThan(50);

    const lowOverlap = computeTextOverlap(
      'The cats sat on the mat.',
      'The dogs ran in the park.',
    );
    expect(lowOverlap.percentage).toBe(0);
    expect(lowOverlap.riskLevel).toBe('low');
    expect(lowOverlap.matchedNgrams).toEqual([]);
  });
});
