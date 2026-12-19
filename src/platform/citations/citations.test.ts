import { describe, expect, it } from 'vitest';
import type { SavedCitation } from '../store/context';
import {
  exportCitationsToBibtex,
  formatInTextCitation,
  formatReferenceEntry,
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
});
