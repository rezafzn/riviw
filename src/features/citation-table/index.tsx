import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  MetricCard,
  Modal,
  PillToggle,
  ROUTES,
  SearchInput,
  auditCitation,
  computeTextOverlap,
  downloadTextFile,
  editorPath,
  exportCitationsToBibtex,
  extractTypstCitations,
  reconcileManuscriptCitations,
  tokens,
  useFolioStore,
  type AuditCitationResult,
  type IndexTier,
  type PublicationType,
  type SavedCitation,
} from '../../platform';

type PublisherDisplay = 'logo' | 'name';
type QualityFlagFilter =
  | 'ALL'
  | 'Missing DOI'
  | 'Missing excerpt'
  | 'Unused in manuscript'
  | 'High overlap';

export function CitationTablePage() {
  const { docId } = useParams<{ docId: string }>();
  const isUniversal = !docId;
  const navigate = useNavigate();
  const { files, citations, settings, mendeleySyncStatus, mendeleyError, syncMendeleyLibrary } = useFolioStore();
  const file = isUniversal ? undefined : (files.find((f) => f.id === docId) ?? files[0]);
  const resolvedDocId = file?.id ?? files[0]?.id ?? 'clinical-triage-rag';

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | PublicationType>('ALL');
  const [indexFilter, setIndexFilter] = useState<'ALL' | IndexTier>('ALL');
  const [qualityFilter, setQualityFilter] = useState<QualityFlagFilter>('ALL');
  const [isBatchAudit, setIsBatchAudit] = useState(false);
  const [publisherDisplay, setPublisherDisplay] = useState<PublisherDisplay>('logo');
  const [selectedId, setSelectedId] = useState<string>(citations[0]?.id ?? '');
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(() => new Set());
  const [entailmentResults, setEntailmentResults] = useState<Record<string, AuditCitationResult>>({});
  const [verifyingIds, setVerifyingIds] = useState<Set<string>>(() => new Set());
  const [isBatchVerifying, setIsBatchVerifying] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const isSyncing = mendeleySyncStatus === 'syncing';
  const syncDone = mendeleySyncStatus === 'synced';
  const [copiedBibtex, setCopiedBibtex] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);

  const referencedKeys =
    !isUniversal && file
      ? new Set(extractTypstCitations(file.typstSource).map((key) => key.toLowerCase()))
      : new Set<string>();
  const baseCitations =
    !isUniversal && referencedKeys.size > 0
      ? citations.filter((citation) => {
          const compactId = citation.id.toLowerCase().replace(/[^a-z0-9]/g, '');
          const bibKeyMatch = /\{([^,\s]+)/.exec(citation.bibtex)?.[1]?.toLowerCase();
          return (
            referencedKeys.has(citation.id.toLowerCase()) ||
            referencedKeys.has(compactId) ||
            (bibKeyMatch !== undefined && referencedKeys.has(bibKeyMatch))
          );
        })
      : citations;

  const auditScopeActive = isBatchAudit || qualityFilter === 'Unused in manuscript';
  const scopedCitations = auditScopeActive ? citations : baseCitations;

  const auditTypstSource =
    !isUniversal && file
      ? file.typstSource
      : files.map((f) => f.typstSource).join('\n');
  const reconciliation = reconcileManuscriptCitations(auditTypstSource, citations);
  const uncitedIdSet = new Set(reconciliation.uncitedIds);

  const resolveRowClaimText = (citation: SavedCitation): string => {
    const manuscriptText = !isUniversal
      ? `${file?.abstract ?? ''}\n${file?.typstSource ?? ''}`.trim()
      : files
          .map((f) => `${f.abstract}\n${f.typstSource}`)
          .join('\n')
          .trim();
    return manuscriptText || citation.title;
  };

  const hasDoi = (citation: SavedCitation): boolean =>
    /\b10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i.test(citation.issnOrIsbn) ||
    /\bdoi\s*=\s*[{"']\s*[^}"'\s][^}"']*/i.test(citation.bibtex);

  const isMissingExcerpt = (citation: SavedCitation): boolean =>
    citation.citedSnippets.length === 0 || citation.citedSnippets.every((s) => !s.quote.trim());

  const isUnusedInManuscript = (citation: SavedCitation): boolean =>
    uncitedIdSet.has(citation.id);

  const isHighOverlap = (citation: SavedCitation): boolean =>
    !isMissingExcerpt(citation) &&
    citation.citedSnippets.some(
      (s) => computeTextOverlap(resolveRowClaimText(citation), s.quote).riskLevel === 'high',
    );

  const getSourceQuote = (citation: SavedCitation): string =>
    citation.citedSnippets
      .map((s) => s.quote)
      .join(' ')
      .trim();

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredCitations = scopedCitations.filter((c) => {
    const matchesQuery =
      c.title.toLowerCase().includes(normalizedQuery) ||
      c.authors.toLowerCase().includes(normalizedQuery) ||
      c.publisher.toLowerCase().includes(normalizedQuery) ||
      c.venue.toLowerCase().includes(normalizedQuery);
    const matchesType = typeFilter === 'ALL' || c.publicationType === typeFilter;
    const matchesIndex = indexFilter === 'ALL' || c.indexTier === indexFilter;
    const matchesQuality =
      qualityFilter === 'ALL' ||
      (qualityFilter === 'Missing DOI' && !hasDoi(c)) ||
      (qualityFilter === 'Missing excerpt' && isMissingExcerpt(c)) ||
      (qualityFilter === 'Unused in manuscript' && isUnusedInManuscript(c)) ||
      (qualityFilter === 'High overlap' && isHighOverlap(c));
    return matchesQuery && matchesType && matchesIndex && matchesQuality;
  });

  const selectedSource =
    filteredCitations.find((c) => c.id === selectedId) ??
    filteredCitations[0] ??
    scopedCitations[0];

  const q1Count = scopedCitations.filter((c) => c.indexTier === 'Q1').length;
  const conferenceCount = scopedCitations.filter((c) => c.indexTier === 'Conference').length;
  const bookCount = scopedCitations.filter((c) => c.indexTier === 'Book').length;

  const allFilteredSelected =
    filteredCitations.length > 0 && filteredCitations.every((c) => selectedRowIds.has(c.id));
  const selectedFilteredCitations = filteredCitations.filter((c) => selectedRowIds.has(c.id));
  const verifiableTargets =
    selectedFilteredCitations.some((c) => getSourceQuote(c).length > 0)
      ? selectedFilteredCitations.filter((c) => getSourceQuote(c).length > 0)
      : filteredCitations.filter((c) => getSourceQuote(c).length > 0);

  const handleToggleSelectAll = () => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const c of filteredCitations) {
          next.delete(c.id);
        }
      } else {
        for (const c of filteredCitations) {
          next.add(c.id);
        }
      }
      return next;
    });
  };

  const handleToggleRowSelect = (citationId: string) => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(citationId)) {
        next.delete(citationId);
      } else {
        next.add(citationId);
      }
      return next;
    });
  };

  const handleExportSelectedBib = () => {
    if (selectedFilteredCitations.length === 0) return;
    const bibtex = exportCitationsToBibtex(selectedFilteredCitations);
    downloadTextFile('selected-citations.bib', bibtex, 'application/x-bibtex');
  };

  const verifySingleCitation = async (citation: SavedCitation) => {
    const sourceQuote = getSourceQuote(citation);
    if (!sourceQuote) return;
    setAuditError(null);
    setVerifyingIds((prev) => {
      const next = new Set(prev);
      next.add(citation.id);
      return next;
    });
    try {
      const result = await auditCitation({
        mode: 'entailment',
        instruction: 'Verify whether the manuscript claim is entailed by the cited excerpt.',
        claimText: resolveRowClaimText(citation),
        sourceQuote,
        citation: {
          title: citation.title,
          authors: citation.authors,
          year: citation.year,
          quote: sourceQuote,
        },
      });
      setEntailmentResults((prev) => ({ ...prev, [citation.id]: result }));
    } catch (error) {
      setAuditError(error instanceof Error ? error.message : 'Failed to verify entailment.');
    } finally {
      setVerifyingIds((prev) => {
        const next = new Set(prev);
        next.delete(citation.id);
        return next;
      });
    }
  };

  const handleBatchVerifyEntailment = async () => {
    if (verifiableTargets.length === 0) return;
    setIsBatchVerifying(true);
    setAuditError(null);
    try {
      for (const citation of verifiableTargets) {
        await verifySingleCitation(citation);
      }
    } finally {
      setIsBatchVerifying(false);
    }
  };

  const handleSyncMendeley = () => {
    void syncMendeleyLibrary();
  };

  const handleCopyBibtex = () => {
    if (selectedSource && 'clipboard' in navigator && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(selectedSource.bibtex);
    }
    setCopiedBibtex(true);
  };

  const handleDownloadCsv = () => {
    const header = ['Publisher', 'Publication Type', 'Venue', 'Title', 'Authors', 'Year', 'Citations', 'Index'];
    const rows = filteredCitations.map((c) => [
      c.publisher,
      c.publicationType,
      c.venue,
      c.title,
      c.authors,
      String(c.year),
      String(c.citedCount),
      c.indexTier,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(','))
      .join('\n');
    downloadTextFile('citations.csv', csv, 'text/csv;charset=utf-8');
    setIsExportOpen(false);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        width: '100%',
        overflow: 'hidden',
        backgroundColor: tokens.colors.surface.subtle,
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `8px ${tokens.spacing[4]} 9px`,
          backgroundColor: tokens.colors.surface.subtle,
          borderBottom: `1px solid ${tokens.colors.border.default}`,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
          <Link
            to={ROUTES.workspace}
            aria-label="Back to Folio workspace"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              borderRadius: tokens.radius.control,
              backgroundColor: tokens.colors.brand.primary,
              color: tokens.colors.text.inverse,
              textDecoration: 'none',
              flexShrink: 0,
            }}
          >
            <BookOpen size={18} />
          </Link>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: tokens.spacing[3] }}>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.md.fontSize,
                lineHeight: tokens.typeScale.md.lineHeight,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.primary,
              }}
            >
              {isUniversal
                ? 'All Workspace Citations'
                : (file?.title ?? 'Retrieval-Augmented Reasoning in Clinical Triage.docx')}
            </span>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.smRelaxed.fontSize,
                lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                color: tokens.colors.text.secondary,
              }}
            >
              {isUniversal ? `Across ${String(files.length)} manuscripts` : `Saved ${file?.updatedAt ?? '2m ago'}`}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[3] }}>
          <span
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              lineHeight: tokens.typeScale.xs.lineHeight,
              color: tokens.colors.text.secondary,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {isUniversal
              ? `${String(files.length)} manuscripts · ${String(scopedCitations.length)} citations`
              : `${(file?.wordCount ?? 2480).toLocaleString()} words · ${String(scopedCitations.length)} citations`}
          </span>
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={16} />}
            onClick={() => {
              setIsExportOpen(true);
            }}
          >
            Export
          </Button>
        </div>
      </header>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `${tokens.spacing[1]} ${tokens.spacing[4]}`,
          backgroundColor: tokens.colors.surface.subtle,
          borderBottom: `1px solid ${tokens.colors.border.default}`,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[3] }}>
          <Button
            variant="secondary"
            size="sm"
            shape="control"
            icon={<ArrowLeft size={16} />}
            onClick={() => {
              void navigate(isUniversal ? ROUTES.workspace : editorPath(resolvedDocId));
            }}
            style={{ paddingLeft: '9px', paddingRight: '9px' }}
          >
            Back
          </Button>
          <h1
            style={{
              margin: 0,
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xl.fontSize,
              lineHeight: tokens.typeScale.xl.lineHeight,
              fontWeight: tokens.fontWeight.bold,
              letterSpacing: '-0.1px',
              color: tokens.colors.text.primary,
            }}
          >
            Citation &amp; Source Table
          </h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
          <span
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.smRelaxed.fontSize,
              lineHeight: tokens.typeScale.smRelaxed.lineHeight,
              color: tokens.colors.text.secondary,
              paddingRight: tokens.spacing[1],
            }}
          >
            {isUniversal ? `${settings.defaultStyle} default` : `${file?.style ?? 'APA 7th Edition'} active`}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={isSyncing}
            icon={syncDone ? <Check size={16} /> : <RefreshCw size={16} />}
            onClick={handleSyncMendeley}
          >
            {isSyncing ? 'Syncing...' : syncDone ? 'Synced Mendeley' : 'Sync Mendeley'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<Download size={16} />}
            onClick={() => {
              setIsExportOpen(true);
            }}
          >
            Export CSV
          </Button>
        </div>
      </div>

      {mendeleyError && (
        <div style={{ padding: `0 ${tokens.spacing[6]} ${tokens.spacing[3]}` }}>
          <ErrorState title="Mendeley sync error" description={mendeleyError} />
        </div>
      )}

      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          backgroundColor: tokens.colors.surface.white,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            flex: 1,
            minWidth: 0,
            overflowY: 'auto',
            padding: `${tokens.spacing[6]} ${tokens.spacing[4]}`,
            display: 'flex',
            flexDirection: 'column',
            gap: tokens.spacing[6],
          }}
        >
          {isSyncing && <LoadingState label="Syncing references with Mendeley..." />}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: tokens.spacing[3],
            }}
          >
            <MetricCard label="TOTAL REFERENCES" value={scopedCitations.length} />
            <MetricCard label="Q1 JOURNALS" value={q1Count} accent="brand" />
            <MetricCard label="CONFERENCES" value={conferenceCount} />
            <MetricCard label="BOOKS & CHAPTERS" value={bookCount} />
          </div>

          {auditError && <ErrorState title="Entailment check error" description={auditError} />}

          <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[4] }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[3],
                borderBottom: `1px solid ${tokens.colors.border.default}`,
                paddingBottom: tokens.spacing[1],
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[4] }}>
                <span
                  style={{
                    height: '36px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    borderBottom: `2px solid ${tokens.colors.brand.primary}`,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.base.fontSize,
                    lineHeight: tokens.typeScale.base.lineHeight,
                    fontWeight: tokens.fontWeight.bold,
                    color: tokens.colors.brand.primary,
                  }}
                >
                  By Source &amp; Index
                </span>
                <span
                  style={{
                    height: '36px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    borderBottom: `2px solid ${tokens.colors.border.transparent}`,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.base.fontSize,
                    lineHeight: tokens.typeScale.base.lineHeight,
                    fontWeight: tokens.fontWeight.bold,
                    color: tokens.colors.text.secondary,
                  }}
                >
                  All References (Mendeley)
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: tokens.spacing[2],
                }}
              >
                <SearchInput
                  aria-label="Search sources"
                  placeholder="Search author, title, publisher..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                  }}
                  width="224px"
                />

                <select
                  aria-label="Filter by publication type"
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value as 'ALL' | PublicationType);
                  }}
                  style={{
                    height: '32px',
                    padding: '0 9px',
                    borderRadius: tokens.radius.card,
                    border: `1px solid ${tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.white,
                    color: tokens.colors.text.primary,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.sm.fontSize,
                  }}
                >
                  <option value="ALL">All types</option>
                  <option value="Journal">Journal</option>
                  <option value="Conference">Conference</option>
                  <option value="Book">Book</option>
                </select>

                <select
                  aria-label="Filter by index tier"
                  value={indexFilter}
                  onChange={(e) => {
                    setIndexFilter(e.target.value as 'ALL' | IndexTier);
                  }}
                  style={{
                    height: '32px',
                    padding: '0 9px',
                    borderRadius: tokens.radius.card,
                    border: `1px solid ${tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.white,
                    color: tokens.colors.text.primary,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.sm.fontSize,
                  }}
                >
                  <option value="ALL">All indices</option>
                  <option value="Q1">Q1</option>
                  <option value="Conference">Conference</option>
                  <option value="Book">Book</option>
                </select>

                <PillToggle
                  ariaLabel="Publisher display"
                  value={publisherDisplay}
                  onChange={setPublisherDisplay}
                  options={[
                    { value: 'logo', label: 'Logo' },
                    { value: 'name', label: 'Name' },
                  ]}
                />

                <Button
                  type="button"
                  variant={isBatchAudit ? 'mint' : 'secondary'}
                  size="sm"
                  aria-pressed={isBatchAudit}
                  onClick={() => {
                    setIsBatchAudit((prev) => !prev);
                  }}
                >
                  Batch Audit
                </Button>

                <select
                  aria-label="Filter by quality flag"
                  value={qualityFilter}
                  onChange={(e) => {
                    setQualityFilter(e.target.value as QualityFlagFilter);
                  }}
                  style={{
                    height: tokens.spacing[8],
                    padding: `0 ${tokens.spacing[2]}`,
                    borderRadius: tokens.radius.card,
                    border: `1px solid ${tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.white,
                    color: tokens.colors.text.primary,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.sm.fontSize,
                  }}
                >
                  <option value="ALL">All quality checks</option>
                  <option value="Missing DOI">Missing DOI</option>
                  <option value="Missing excerpt">Missing excerpt</option>
                  <option value="Unused in manuscript">Unused in manuscript</option>
                  <option value="High overlap">High overlap</option>
                </select>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<Download size={14} />}
                  disabled={selectedFilteredCitations.length === 0}
                  onClick={handleExportSelectedBib}
                >
                  Export selected .bib
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<ShieldCheck size={14} />}
                  disabled={isBatchVerifying || verifiableTargets.length === 0}
                  onClick={() => {
                    void handleBatchVerifyEntailment();
                  }}
                >
                  {isBatchVerifying ? 'Verifying...' : 'Batch verify entailment'}
                </Button>
              </div>
            </div>

            {filteredCitations.length === 0 ? (
              <EmptyState
                title="No matching sources"
                description="Adjust your search query or tier filters to inspect cited sources."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      setTypeFilter('ALL');
                      setIndexFilter('ALL');
                      setQualityFilter('ALL');
                    }}
                  >
                    Reset filters
                  </Button>
                }
              />
            ) : (
              <div
                style={{
                  borderRadius: tokens.radius.panel,
                  border: `1px solid ${tokens.colors.border.default}`,
                  backgroundColor: tokens.colors.surface.white,
                  overflow: 'hidden',
                }}
              >
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.sm.fontSize,
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        backgroundColor: tokens.colors.surface.subtle,
                        borderBottom: `1px solid ${tokens.colors.border.default}`,
                        color: tokens.colors.text.secondary,
                        textAlign: 'left',
                      }}
                    >
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[3]}`, fontWeight: tokens.fontWeight.regular, width: tokens.spacing[8] }}>
                        <input
                          type="checkbox"
                          aria-label="Select all filtered citations"
                          checked={allFilteredSelected}
                          onChange={handleToggleSelectAll}
                        />
                      </th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>Publisher</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>Publication Type</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>Reference Source</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular, textAlign: 'right' }}>Citations</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>Index</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>Audit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCitations.map((citation, index) => {
                      const isSelected = selectedSource?.id === citation.id;
                      const isChecked = selectedRowIds.has(citation.id);
                      const sourceQuote = getSourceQuote(citation);
                      const hasExcerpt = sourceQuote.length > 0;
                      const entailmentResult = entailmentResults[citation.id];
                      const isRowVerifying = verifyingIds.has(citation.id);
                      const flags: string[] = [];
                      if (auditScopeActive) {
                        if (!hasDoi(citation)) flags.push('Missing DOI');
                        if (isMissingExcerpt(citation)) flags.push('Missing excerpt');
                        if (isUnusedInManuscript(citation)) flags.push('Unused in manuscript');
                        if (isHighOverlap(citation)) flags.push('High overlap');
                      }
                      return (
                        <tr
                          key={citation.id}
                          onClick={() => {
                            setSelectedId(citation.id);
                            setCopiedBibtex(false);
                          }}
                          style={{
                            borderTop: index === 0 ? 'none' : `1px solid ${tokens.colors.border.default}`,
                            backgroundColor: isSelected
                              ? tokens.colors.surface.mint75
                              : tokens.colors.surface.white,
                            cursor: 'pointer',
                          }}
                        >
                          <td
                            style={{ padding: `${tokens.spacing[4]} ${tokens.spacing[3]}` }}
                            onClick={(e) => {
                              e.stopPropagation();
                            }}
                          >
                            <input
                              type="checkbox"
                              aria-label={`Select ${citation.title}`}
                              checked={isChecked}
                              onChange={() => {
                                handleToggleRowSelect(citation.id);
                              }}
                            />
                          </td>
                          <td style={{ padding: `${tokens.spacing[4]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.bold }}>
                            {publisherDisplay === 'logo' ? (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  padding: '2px 8px',
                                  borderRadius: tokens.radius.control,
                                  backgroundColor: tokens.colors.surface.muted,
                                  color: tokens.colors.brand.primary,
                                  fontSize: tokens.typeScale.xs.fontSize,
                                }}
                              >
                                {citation.publisher.slice(0, 4)}
                              </span>
                            ) : (
                              citation.publisher
                            )}
                          </td>
                          <td style={{ padding: `${tokens.spacing[4]} ${tokens.spacing[4]}`, color: tokens.colors.text.secondary, fontSize: tokens.typeScale.base.fontSize }}>
                            {citation.publicationType}
                          </td>
                          <td style={{ padding: `${tokens.spacing[4]} ${tokens.spacing[4]}` }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              <span
                                style={{
                                  fontWeight: tokens.fontWeight.regular,
                                  fontSize: isSelected ? tokens.typeScale.sm.fontSize : tokens.typeScale.base.fontSize,
                                  color: isSelected ? tokens.colors.brand.primary : tokens.colors.text.primary,
                                }}
                              >
                                {citation.venue}
                              </span>
                              <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                                {citation.title}
                              </span>
                              {flags.length > 0 && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: tokens.spacing[1], paddingTop: tokens.spacing[1] }}>
                                  {flags.map((flag) => (
                                    <Badge key={flag} variant={flag === 'High overlap' ? 'risk' : 'neutral'}>
                                      {flag}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </div>
                          </td>
                          <td
                            style={{
                              padding: `${tokens.spacing[4]} ${tokens.spacing[4]}`,
                              fontVariantNumeric: 'tabular-nums',
                              textAlign: 'right',
                              fontSize: tokens.typeScale.xs.fontSize,
                              color: tokens.colors.text.primary,
                            }}
                          >
                            {citation.citedCount}
                          </td>
                          <td style={{ padding: `${tokens.spacing[4]} ${tokens.spacing[4]}` }}>
                            <Badge variant={citation.indexTier === 'Q1' ? 'mint' : 'neutral'}>
                              {citation.indexTier}
                            </Badge>
                          </td>
                          <td
                            style={{ padding: `${tokens.spacing[4]} ${tokens.spacing[4]}` }}
                            onClick={(e) => {
                              e.stopPropagation();
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2], flexWrap: 'wrap' }}>
                              {!hasExcerpt ? (
                                <Badge variant="neutral">No excerpt</Badge>
                              ) : entailmentResult?.verdict ? (
                                <Badge
                                  variant={
                                    entailmentResult.verdict === 'supported'
                                      ? 'mint'
                                      : entailmentResult.verdict === 'unsupported'
                                        ? 'risk'
                                        : 'neutral'
                                  }
                                >
                                  {entailmentResult.verdict}
                                </Badge>
                              ) : null}
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                aria-label={`Verify ${citation.title}`}
                                disabled={!hasExcerpt || isRowVerifying || isBatchVerifying}
                                onClick={() => {
                                  void verifySingleCitation(citation);
                                }}
                              >
                                {isRowVerifying ? 'Verifying...' : 'Verify'}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr
                      style={{
                        backgroundColor: tokens.colors.surface.subtle,
                        borderTop: `1px solid ${tokens.colors.border.default}`,
                      }}
                    >
                      <td
                        colSpan={4}
                        style={{
                          padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`,
                          fontSize: tokens.typeScale.sm.fontSize,
                          color: tokens.colors.text.primary,
                        }}
                      >
                        {isUniversal
                          ? 'Total cited references across workspace'
                          : 'Total cited references across manuscript'}
                      </td>
                      <td
                        style={{
                          padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`,
                          textAlign: 'right',
                          fontSize: tokens.typeScale.xs.fontSize,
                          color: tokens.colors.brand.primary,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {filteredCitations.reduce((sum, item) => sum + item.citedCount, 0)}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>

        {selectedSource && (
          <aside
            aria-label="Selected source details"
            style={{
              width: '390px',
              flexShrink: 0,
              height: '100%',
              backgroundColor: tokens.colors.surface.white,
              borderLeft: `1px solid ${tokens.colors.border.default}`,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                backgroundColor: tokens.colors.surface.subtle,
                borderBottom: `1px solid ${tokens.colors.border.default}`,
                padding: `12px ${tokens.spacing[4]} 13px`,
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: tokens.spacing[2],
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
                  <Badge variant="neutral">{selectedSource.publicationType}</Badge>
                  <span
                    style={{
                      fontSize: tokens.typeScale.xs.fontSize,
                      fontWeight: tokens.fontWeight.bold,
                      letterSpacing: '0.2px',
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    {selectedSource.publisher}
                  </span>
                </div>
                <h2
                  style={{
                    margin: 0,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.xl.fontSize,
                    lineHeight: tokens.typeScale.xl.lineHeight,
                    fontWeight: tokens.fontWeight.bold,
                    letterSpacing: '-0.1px',
                    color: tokens.colors.text.primary,
                  }}
                >
                  {selectedSource.venue}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close reference details"
                style={{
                  width: '32px',
                  height: '32px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: tokens.radius.control,
                  border: 'none',
                  backgroundColor: tokens.colors.border.transparent,
                  color: tokens.colors.text.secondary,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: tokens.spacing[4],
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[4],
              }}
            >
              <dl
                style={{
                  margin: 0,
                  padding: '13px',
                  borderRadius: tokens.radius.panel,
                  backgroundColor: tokens.colors.surface.subtle,
                  border: `1px solid ${tokens.colors.border.default}`,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: tokens.spacing[3],
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                  <dt style={{ fontSize: tokens.typeScale.xs.fontSize, fontWeight: tokens.fontWeight.bold, letterSpacing: '0.2px', color: tokens.colors.text.secondary }}>
                    ISSN / ISBN
                  </dt>
                  <dd style={{ margin: 0, fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.primary, fontVariantNumeric: 'tabular-nums' }}>
                    {selectedSource.issnOrIsbn}
                  </dd>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                  <dt style={{ fontSize: tokens.typeScale.xs.fontSize, fontWeight: tokens.fontWeight.bold, letterSpacing: '0.2px', color: tokens.colors.text.secondary }}>
                    Cited in paper
                  </dt>
                  <dd style={{ margin: 0, fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.brand.primary }}>
                    {selectedSource.citedCount} references
                  </dd>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                  <dt style={{ fontSize: tokens.typeScale.xs.fontSize, fontWeight: tokens.fontWeight.bold, letterSpacing: '0.2px', color: tokens.colors.text.secondary }}>
                    Mendeley folder
                  </dt>
                  <dd style={{ margin: 0, fontSize: tokens.typeScale.smRelaxed.fontSize, color: tokens.colors.text.primary }}>
                    {selectedSource.mendeleyFolder}
                  </dd>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                  <dt style={{ fontSize: tokens.typeScale.xs.fontSize, fontWeight: tokens.fontWeight.bold, letterSpacing: '0.2px', color: tokens.colors.text.secondary }}>
                    Last synced
                  </dt>
                  <dd style={{ margin: 0, fontSize: tokens.typeScale.smRelaxed.fontSize, color: tokens.colors.text.primary }}>
                    {selectedSource.lastSynced}
                  </dd>
                </div>
              </dl>

              <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}>
                <span
                  style={{
                    fontSize: tokens.typeScale.sm.fontSize,
                    lineHeight: tokens.typeScale.sm.lineHeight,
                    fontWeight: tokens.fontWeight.regular,
                    color: tokens.colors.text.secondary,
                    letterSpacing: '0.65px',
                  }}
                >
                  CITED TEXTS IN MANUSCRIPT
                </span>
                {selectedSource.citedSnippets.length === 0 ? (
                  <p style={{ margin: 0, fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.muted }}>
                    No inline snippets extracted for this reference yet.
                  </p>
                ) : (
                  selectedSource.citedSnippets.map((snippet) => (
                    <div
                      key={snippet.id}
                      style={{
                        padding: '13px',
                        borderRadius: tokens.radius.panel,
                        backgroundColor: tokens.colors.surface.white,
                        border: `1px solid ${tokens.colors.border.default}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: tokens.spacing[2],
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: tokens.spacing[2] }}>
                        <span style={{ fontSize: tokens.typeScale.base.fontSize, lineHeight: tokens.typeScale.base.lineHeight, fontWeight: tokens.fontWeight.bold, color: tokens.colors.text.primary }}>
                          {snippet.sectionLabel}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
                          {snippet.page && <Badge variant="neutral">p. {snippet.page}</Badge>}
                          <Badge variant="mint">{snippet.sectionLabel}</Badge>
                        </div>
                      </div>
                      <div
                        style={{
                          padding: '9px',
                          borderRadius: tokens.radius.control,
                          backgroundColor: tokens.colors.surface.subtle,
                          border: `1px solid ${tokens.colors.border.default}`,
                        }}
                      >
                        <p style={{ margin: 0, fontSize: tokens.typeScale.base.fontSize, lineHeight: tokens.typeScale.baseRelaxed.lineHeight, color: tokens.colors.text.primary }}>
                          {snippet.quote}
                        </p>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span
                          style={{
                            fontSize: tokens.typeScale.xs.fontSize,
                            color: snippet.similarityScore?.includes('72%')
                              ? tokens.colors.text.risk
                              : tokens.colors.brand.primary,
                          }}
                        >
                          {snippet.similarityScore ?? 'Verified'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            void navigate(editorPath(resolvedDocId));
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: tokens.spacing[1],
                            border: 'none',
                            padding: 0,
                            backgroundColor: tokens.colors.border.transparent,
                            color: tokens.colors.brand.primary,
                            fontFamily: tokens.fontFamily,
                            fontSize: tokens.typeScale.xs.fontSize,
                            fontWeight: tokens.fontWeight.bold,
                            letterSpacing: '0.2px',
                            cursor: 'pointer',
                          }}
                        >
                          <span>Jump to text</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div
              style={{
                backgroundColor: tokens.colors.surface.subtle,
                borderTop: `1px solid ${tokens.colors.border.default}`,
                padding: `13px ${tokens.spacing[4]} 12px`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: tokens.spacing[2],
              }}
            >
              <Button
                variant="secondary"
                size="sm"
                icon={copiedBibtex ? <Check size={16} /> : <Copy size={16} />}
                onClick={handleCopyBibtex}
              >
                {copiedBibtex ? 'Copied BibTeX' : 'Copy BibTeX'}
              </Button>
              <Button variant="primary" size="sm" icon={<ExternalLink size={16} />}>
                Open in Mendeley
              </Button>
            </div>
          </aside>
        )}
      </div>

      <Modal
        open={isExportOpen}
        title="Export bibliography"
        onClose={() => {
          setIsExportOpen(false);
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}>
          <p style={{ margin: 0, fontSize: tokens.typeScale.sm.fontSize, color: tokens.colors.text.secondary }}>
            Export {filteredCitations.length} references as CSV or BibTeX.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: tokens.spacing[2] }}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsExportOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleDownloadCsv}
            >
              Download CSV
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
