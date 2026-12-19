import { describe, expect, it } from 'vitest';
import {
  countManuscriptWords,
  extractTypstCitations,
  getTypstSectionBody,
  parseTypstSections,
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
});
