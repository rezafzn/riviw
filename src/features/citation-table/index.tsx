import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  EmptyState,
  LoadingState,
  MetricCard,
  Modal,
  PillToggle,
  ROUTES,
  SearchInput,
  editorPath,
  tokens,
  useFolioStore,
  type IndexTier,
  type PublicationType,
} from '../../platform';

type PublisherDisplay = 'logo' | 'name';

export function CitationTablePage() {
  const { docId } = useParams<{ docId: string }>();
  const navigate = useNavigate();
  const { files, citations } = useFolioStore();
  const file = files.find((f) => f.id === docId) ?? files[0];
  const resolvedDocId = file?.id ?? 'clinical-triage-rag';

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | PublicationType>('ALL');
  const [indexFilter, setIndexFilter] = useState<'ALL' | IndexTier>('ALL');
  const [publisherDisplay, setPublisherDisplay] = useState<PublisherDisplay>('logo');
  const [selectedId, setSelectedId] = useState<string>(citations[0]?.id ?? '');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncDone, setSyncDone] = useState(false);
  const [copiedBibtex, setCopiedBibtex] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredCitations = citations.filter((c) => {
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
    citations[0];

  const q1Count = citations.filter((c) => c.indexTier === 'Q1').length;
  const conferenceCount = citations.filter((c) => c.indexTier === 'Conference').length;
  const bookCount = citations.filter((c) => c.indexTier === 'Book').length;

  const handleSyncMendeley = () => {
    setIsSyncing(true);
    setSyncDone(true);
    setIsSyncing(false);
  };

  const handleCopyBibtex = () => {
    setCopiedBibtex(true);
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
          height: '52px',
          padding: `0 ${tokens.spacing[4]}`,
          backgroundColor: tokens.colors.surface.white,
          borderBottom: `1px solid ${tokens.colors.border.default}`,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[3] }}>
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
            }}
          >
            <BookOpen size={16} />
          </Link>
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft size={14} />}
            onClick={() => {
              void navigate(editorPath(resolvedDocId));
            }}
          >
            Back
          </Button>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.sm.fontSize,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.primary,
              }}
            >
              {file?.title ?? 'Retrieval-Augmented Reasoning in Clinical Triage.docx'}
            </span>
            <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.muted }}>
              Saved {file?.updatedAt ?? '2m ago'}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[3] }}>
          <span
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              color: tokens.colors.text.secondary,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {(file?.wordCount ?? 2480).toLocaleString()} words · {citations.length} citations
          </span>
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={14} />}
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
          padding: `${tokens.spacing[3]} ${tokens.spacing[6]}`,
          backgroundColor: tokens.colors.surface.white,
          borderBottom: `1px solid ${tokens.colors.border.default}`,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[3] }}>
          <h1
            style={{
              margin: 0,
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xl.fontSize,
              lineHeight: tokens.typeScale.xl.lineHeight,
              fontWeight: tokens.fontWeight.bold,
              color: tokens.colors.text.primary,
            }}
          >
            Citation &amp; Source Table
          </h1>
          <Badge variant="mint">{file?.style ?? 'APA 7th Edition'} active</Badge>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
          <Button
            variant="secondary"
            size="sm"
            icon={syncDone ? <Check size={14} /> : <RefreshCw size={14} />}
            onClick={handleSyncMendeley}
          >
            {syncDone ? 'Synced Mendeley' : 'Sync Mendeley'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<Download size={14} />}
            onClick={() => {
              setIsExportOpen(true);
            }}
          >
            Export CSV
          </Button>
        </div>
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: tokens.spacing[6],
          display: 'flex',
          flexDirection: 'column',
          gap: tokens.spacing[5],
        }}
      >
        {isSyncing && <LoadingState label="Syncing references with Mendeley..." />}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: tokens.spacing[4],
          }}
        >
          <MetricCard label="TOTAL REFERENCES" value={citations.length} />
          <MetricCard label="Q1 JOURNALS" value={q1Count} />
          <MetricCard label="CONFERENCES" value={conferenceCount} />
          <MetricCard label="BOOKS & CHAPTERS" value={bookCount} />
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) 340px',
            gap: tokens.spacing[5],
            alignItems: 'start',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: tokens.spacing[3],
              }}
            >
              <SearchInput
                aria-label="Search sources"
                placeholder="Search author, title, publisher..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                }}
                width="240px"
              />

              <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
                <select
                  aria-label="Filter by publication type"
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value as 'ALL' | PublicationType);
                  }}
                  style={{
                    height: '32px',
                    padding: `0 ${tokens.spacing[2]}`,
                    borderRadius: tokens.radius.control,
                    border: `1px solid ${tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.white,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.xs.fontSize,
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
                    padding: `0 ${tokens.spacing[2]}`,
                    borderRadius: tokens.radius.control,
                    border: `1px solid ${tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.white,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.xs.fontSize,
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
                  borderRadius: tokens.radius.card,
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
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}` }}>Publisher</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}` }}>Publication Type</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}` }}>Reference Source</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}` }}>Citations</th>
                      <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}` }}>Index</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCitations.map((citation) => {
                      const isSelected = selectedSource?.id === citation.id;
                      return (
                        <tr
                          key={citation.id}
                          onClick={() => {
                            setSelectedId(citation.id);
                            setCopiedBibtex(false);
                          }}
                          style={{
                            borderBottom: `1px solid ${tokens.colors.border.default}`,
                            backgroundColor: isSelected
                              ? tokens.colors.surface.mint75
                              : tokens.colors.surface.white,
                            cursor: 'pointer',
                          }}
                        >
                          <td style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.bold }}>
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
                          <td style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, color: tokens.colors.text.secondary }}>
                            {citation.publicationType}
                          </td>
                          <td style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}` }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              <span style={{ fontWeight: tokens.fontWeight.bold, color: tokens.colors.text.primary }}>
                                {citation.venue}
                              </span>
                              <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                                {citation.title}
                              </span>
                            </div>
                          </td>
                          <td
                            style={{
                              padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`,
                              fontVariantNumeric: 'tabular-nums',
                              color: tokens.colors.text.primary,
                            }}
                          >
                            {citation.citedCount}
                          </td>
                          <td style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}` }}>
                            <Badge variant={citation.indexTier === 'Q1' ? 'mint' : 'neutral'}>
                              {citation.indexTier}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {selectedSource && (
            <aside
              aria-label="Selected source details"
              style={{
                padding: tokens.spacing[5],
                borderRadius: tokens.radius.card,
                backgroundColor: tokens.colors.surface.white,
                border: `1px solid ${tokens.colors.border.default}`,
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[4],
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                <span
                  style={{
                    fontSize: tokens.typeScale.xs.fontSize,
                    fontWeight: tokens.fontWeight.bold,
                    color: tokens.colors.text.muted,
                    letterSpacing: '0.04em',
                  }}
                >
                  SELECTED SOURCE
                </span>
                <h2
                  style={{
                    margin: 0,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.md.fontSize,
                    lineHeight: tokens.typeScale.md.lineHeight,
                    fontWeight: tokens.fontWeight.bold,
                    color: tokens.colors.text.primary,
                  }}
                >
                  {selectedSource.venue}
                </h2>
              </div>

              <dl
                style={{
                  margin: 0,
                  display: 'grid',
                  gridTemplateColumns: 'auto 1fr',
                  gap: `${tokens.spacing[2]} ${tokens.spacing[4]}`,
                  fontSize: tokens.typeScale.xs.fontSize,
                }}
              >
                <dt style={{ color: tokens.colors.text.muted }}>ISSN / ISBN</dt>
                <dd style={{ margin: 0, color: tokens.colors.text.primary, fontVariantNumeric: 'tabular-nums' }}>
                  {selectedSource.issnOrIsbn}
                </dd>
                <dt style={{ color: tokens.colors.text.muted }}>Publisher</dt>
                <dd style={{ margin: 0, color: tokens.colors.text.primary }}>{selectedSource.publisher}</dd>
                <dt style={{ color: tokens.colors.text.muted }}>Mendeley folder</dt>
                <dd style={{ margin: 0, color: tokens.colors.text.primary }}>{selectedSource.mendeleyFolder}</dd>
                <dt style={{ color: tokens.colors.text.muted }}>Last synced</dt>
                <dd style={{ margin: 0, color: tokens.colors.text.primary }}>{selectedSource.lastSynced}</dd>
              </dl>

              <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
                <span
                  style={{
                    fontSize: tokens.typeScale.xs.fontSize,
                    fontWeight: tokens.fontWeight.bold,
                    color: tokens.colors.text.muted,
                    letterSpacing: '0.04em',
                  }}
                >
                  CITED TEXT IN MANUSCRIPT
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
                        padding: tokens.spacing[3],
                        borderRadius: tokens.radius.control,
                        backgroundColor: tokens.colors.surface.subtle,
                        border: `1px solid ${tokens.colors.border.default}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: tokens.spacing[2],
                      }}
                    >
                      <span style={{ fontSize: tokens.typeScale.xs.fontSize, fontWeight: tokens.fontWeight.bold }}>
                        {snippet.sectionLabel}
                      </span>
                      <p style={{ margin: 0, fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                        {snippet.quote}
                      </p>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.brand.primary }}>
                          {snippet.similarityScore ?? 'Verified'}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            void navigate(editorPath(resolvedDocId));
                          }}
                        >
                          Jump to text →
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={copiedBibtex ? <Check size={14} /> : <Copy size={14} />}
                  onClick={handleCopyBibtex}
                >
                  {copiedBibtex ? 'Copied BibTeX' : 'Copy BibTeX'}
                </Button>
                <Button variant="primary" size="sm" icon={<ExternalLink size={14} />}>
                  Open in Mendeley
                </Button>
              </div>
            </aside>
          )}
        </div>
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
              onClick={() => {
                setIsExportOpen(false);
              }}
            >
              Download CSV
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
