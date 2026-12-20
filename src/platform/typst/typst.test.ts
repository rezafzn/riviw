import { describe, expect, it } from 'vitest';
import type { SavedCitation } from '../store/context';
import {
  countManuscriptWords,
  extractTypstCitations,
  getTypstSectionBody,
  insertCitationAtKey,
  parseTypstSections,
  reconcileManuscriptCitations,
  removeTypstSection,
  syncTypstPreamble,
  upsertTypstSection,
} from './index';

const sampleTypst = [
  '#set page(paper: "us-letter")',
  '#set text(font: "Lato")',
  '',
  '= Clinical Triage Study',
  'Author line',
  '',
  '== Abstract',
  'Initial abstract text citing @lewis2020rag.',
  '',
  '== Methods',
  'Dual-index retrieval pipeline @singhal2023clinical and @lewis2020rag.',
].join('\n');

describe('Typst document helpers', () => {
  it('parses preamble and ordered sections', () => {
    const parsed = parseTypstSections(sampleTypst);
    expect(parsed.preamble).toContain('#set page');
    expect(parsed.sections).toHaveLength(3);
    expect(parsed.sections[0]?.heading).toBe('Clinical Triage Study');
    expect(parsed.sections[1]?.heading).toBe('Abstract');
    expect(parsed.sections[2]?.heading).toBe('Methods');
  });

  it('retrieves section body case-insensitively', () => {
    expect(getTypstSectionBody(sampleTypst, 'abstract')).toBe('Initial abstract text citing @lewis2020rag.');
    expect(getTypstSectionBody(sampleTypst, 'Missing Section')).toBeNull();
  });

  it('updates an existing section without dropping sibling sections or preamble', () => {
    const updated = upsertTypstSection(sampleTypst, 'Abstract', 'Updated abstract body.');
    expect(updated).toContain('#set page(paper: "us-letter")');
    expect(getTypstSectionBody(updated, 'Abstract')).toBe('Updated abstract body.');
    expect(getTypstSectionBody(updated, 'Methods')).toContain('Dual-index retrieval pipeline');
  });

  it('appends a new section when heading does not exist', () => {
    const updated = upsertTypstSection(sampleTypst, 'Discussion', 'Key clinical findings.', 2);
    expect(getTypstSectionBody(updated, 'Discussion')).toBe('Key clinical findings.');
    expect(parseTypstSections(updated).sections).toHaveLength(4);
  });

  it('counts words ignoring Typst directives and extracts unique citation keys', () => {
    expect(countManuscriptWords(sampleTypst)).toBe(18);
    expect(extractTypstCitations(sampleTypst)).toEqual(['lewis2020rag', 'singhal2023clinical']);
  });

  it('preserves trailing spaces when updating a section body during live typing', () => {
    const updated = upsertTypstSection(sampleTypst, 'Results', 'Revised ', 2);
    expect(getTypstSectionBody(updated, 'Results')).toBe('Revised ');
  });

  it('removes a section by heading without dropping preamble or siblings', () => {
    const updated = removeTypstSection(sampleTypst, 'abstract');
    expect(updated).toContain('#set page(paper: "us-letter")');
    expect(getTypstSectionBody(updated, 'Abstract')).toBeNull();
    expect(getTypstSectionBody(updated, 'Methods')).toContain('Dual-index retrieval pipeline');
  });

  it('syncs Typst #set page and #set text preamble directives', () => {
    const replaced = syncTypstPreamble(sampleTypst, {
      page: '#set page(paper: "a4", margin: 0.5in, columns: 2)',
      text: '#set text(font: "Lato", size: 11pt)',
    });
    expect(replaced).toContain('#set page(paper: "a4", margin: 0.5in, columns: 2)');
    expect(replaced).toContain('#set text(font: "Lato", size: 11pt)');
    expect(replaced).toContain('== Abstract');

    const inserted = syncTypstPreamble('= Title Only', {
      page: '#set page(paper: "us-letter", margin: 1in, columns: 1)',
    });
    expect(inserted).toBe('#set page(paper: "us-letter", margin: 1in, columns: 1)\n= Title Only');
  });

  it('extracts both shorthand @key and explicit #cite(<key>) citations in document order', () => {
    const mixed = [
      '== Introduction',
      'First @alpha2020 then #cite(<beta2021>, supplement: [p. 4]) and @gamma2022.',
      'Repeated #cite(<alpha2020>, form: "year").',
    ].join('\n');
    expect(extractTypstCitations(mixed)).toEqual(['alpha2020', 'beta2021', 'gamma2022']);
  });

  it('reconciles manuscript citations with id, compact id, bibtex key aliases, orphans, uncited, and duplicates', () => {
    const library: SavedCitation[] = [
      {
        id: 'lewis-2020',
        title: 'RAG',
        authors: 'Lewis, P.',
        year: 2020,
        venue: 'NeurIPS',
        shortVenue: 'NeurIPS',
        publisher: 'NEURIPS',
        publicationType: 'Conference',
        indexTier: 'Conference',
        listName: 'Core',
        issnOrIsbn: 'N/A',
        mendeleyFolder: 'Core',
        citedCount: 1,
        lastSynced: 'Today',
        citedSnippets: [],
        bibtex: '',
      },
      {
        id: 'paper-2',
        title: 'Clinical Pathways',
        authors: 'Singhal, K.',
        year: 2023,
        venue: 'Nature',
        shortVenue: 'Nature',
        publisher: 'NATURE',
        publicationType: 'Journal',
        indexTier: 'Q1',
        listName: 'Core',
        issnOrIsbn: '10.1038/test',
        mendeleyFolder: 'Core',
        citedCount: 0,
        lastSynced: 'Today',
        citedSnippets: [],
        bibtex: '@article{singhal2023nature,\n  title={Clinical Pathways}\n}',
      },
      {
        id: 'vaswani-2017',
        title: 'Attention Is All You Need',
        authors: 'Vaswani, A.',
        year: 2017,
        venue: 'NeurIPS',
        shortVenue: 'NeurIPS',
        publisher: 'NEURIPS',
        publicationType: 'Conference',
        indexTier: 'Conference',
        listName: 'Core',
        issnOrIsbn: 'N/A',
        mendeleyFolder: 'Core',
        citedCount: 0,
        lastSynced: 'Today',
        citedSnippets: [],
        bibtex: '',
      },
    ];

    const doc = [
      '== Intro',
      'We build on @lewis2020 and #cite(<singhal2023nature>, supplement: [pp. 2-3]).',
      '== Discussion',
      'Again @lewis2020 is central, while @unknown2026 is not in the library.',
    ].join('\n');

    const reconciliation = reconcileManuscriptCitations(doc, library);
    expect(reconciliation.usedKeys).toEqual(['lewis2020', 'singhal2023nature', 'unknown2026']);
    expect(reconciliation.orphanKeys).toEqual(['unknown2026']);
    expect(reconciliation.uncitedIds).toEqual(['vaswani-2017']);
    expect(reconciliation.duplicateCounts).toEqual({ lewis2020: 2 });
  });

  it('inserts shorthand and explicit #cite markers at start/end and creates missing sections', () => {
    expect(insertCitationAtKey(sampleTypst, 'Methods', '   ')).toBe(sampleTypst);

    const appended = insertCitationAtKey(sampleTypst, 'methods', '@vaswani2017');
    expect(getTypstSectionBody(appended, 'Methods')).toBe(
      'Dual-index retrieval pipeline @singhal2023clinical and @lewis2020rag. @vaswani2017',
    );

    const prepended = insertCitationAtKey(sampleTypst, 'Abstract', 'brown2020', {
      position: 'start',
      suppressAuthor: true,
      page: '12',
      prefix: 'see',
      suffix: '; also',
    });
    expect(getTypstSectionBody(prepended, 'Abstract')).toBe(
      'see #cite(<brown2020>, form: "year", supplement: [12]); also Initial abstract text citing @lewis2020rag.',
    );

    const withLocatorAndCommaSuffix = insertCitationAtKey(sampleTypst, 'Abstract', 'chen2023', {
      locator: 'sec. 2',
      suffix: 'emphasis added',
    });
    expect(getTypstSectionBody(withLocatorAndCommaSuffix, 'Abstract')).toBe(
      'Initial abstract text citing @lewis2020rag. #cite(<chen2023>, supplement: [sec. 2]) emphasis added',
    );

    const createdSection = insertCitationAtKey(sampleTypst, 'Conclusion', 'vaswani2017');
    expect(getTypstSectionBody(createdSection, 'Conclusion')).toBe('@vaswani2017');
    expect(createdSection).toContain('== Conclusion\n@vaswani2017');
  });
});
