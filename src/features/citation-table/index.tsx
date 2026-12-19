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
  downloadTextFile,
  editorPath,
  extractTypstCitations,
  tokens,
  useFolioStore,
  type IndexTier,
  type PublicationType,
} from '../../platform';

type PublisherDisplay = 'logo' | 'name';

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
  const [publisherDisplay, setPublisherDisplay] = useState<PublisherDisplay>('logo');
  const [selectedId, setSelectedId] = useState<string>(citations[0]?.id ?? '');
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

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredCitations = baseCitations.filter((c) => {
    const matchesQuery =
      c.title.toLowerCase().includes(normalizedQuery) ||
      c.authors.toLowerCase().includes(normalizedQuery) ||
      c.publisher.toLowerCase().includes(normalizedQuery) ||
      c.venue.toLowerCase().includes(normalizedQuery);
    const matchesType = typeFilter === 'ALL' || c.publicationType === typeFilter;
    const matchesIndex = indexFilter === 'ALL' || c.indexTier === indexFilter;
    return matchesQuery && matchesType && matchesIndex;
  });

  const selectedSource =
    filteredCitations.find((c) => c.id === selectedId) ??
    filteredCitations[0] ??
    baseCitations[0];

  const q1Count = baseCitations.filter((c) => c.indexTier === 'Q1').length;
  const conferenceCount = baseCitations.filter((c) => c.indexTier === 'Conference').length;
  const bookCount = baseCitations.filter((c) => c.indexTier === 'Book').length;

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
              ? `${String(files.length)} manuscripts · ${String(baseCitations.length)} citations`
              : `${(file?.wordCount ?? 2480).toLocaleString()} words · ${String(baseCitations.length)} citations`}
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
            <MetricCard label="TOTAL REFERENCES" value={baseCitations.length} />
            <MetricCard label="Q1 JOURNALS" value={q1Count} accent="brand" />
            <MetricCard label="CONFERENCES" value={conferenceCount} />
            <MetricCard label="BOOKS & CHAPTERS" value={bookCount} />
          </div>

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
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>Publisher</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>Publication Type</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>Reference Source</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular, textAlign: 'right' }}>Citations</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>Index</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCitations.map((citation, index) => {
                      const isSelected = selectedSource?.id === citation.id;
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
                        colSpan={3}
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
                      <td />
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
                        <Badge variant="mint">{snippet.sectionLabel}</Badge>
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
