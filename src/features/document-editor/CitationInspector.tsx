import { useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Badge,
  Button,
  computeTextOverlap,
  formatInTextCitation,
  formatReferenceEntry,
  getCitationBibtexKey,
  reconcileManuscriptCitations,
  tokens,
  type CitationFormatOptions,
  type SavedCitation,
  type TextSpan,
} from '../../platform';
import { ParaphrasePanel } from './ParaphrasePanel';
import {
  extractSnippetPage,
  styleKeyToCitationStyle,
  type CitationStyleKey,
  type CiteSubTab,
} from './editorConstants';

export interface CitationInspectorProps {
  citations: SavedCitation[];
  activeCiteId: string;
  onSelectCiteId: (id: string) => void;
  citeSubTab: CiteSubTab;
  onChangeCiteSubTab: (tab: CiteSubTab) => void;
  citationStyleKey: CitationStyleKey;
  onChangeCitationStyleKey: (key: CitationStyleKey) => void;
  citationOptions: CitationFormatOptions;
  onChangeCitationOptions: (patch: Partial<CitationFormatOptions>) => void;
  typstSource: string;
  activeSectionHeading: string;
  activeClaimText: string;
  onChangeClaimText: (nextText: string) => void;
  canUndoRewrite: boolean;
  onApplyRewrite: (rewriteText: string) => void;
  onUndoRewrite: () => void;
  onInsertCitationKey: (citation: SavedCitation) => void;
  allowDefaultFallback?: boolean;
}

function renderHighlightedQuote(quote: string, spans: TextSpan[]): ReactNode {
  if (!quote) {
    return null;
  }
  if (spans.length === 0) {
    return quote;
  }
  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (let i = 0; i < spans.length; i += 1) {
    const span = spans[i];
    if (!span) {
      continue;
    }
    if (span.start > cursor) {
      nodes.push(quote.slice(cursor, span.start));
    }
    nodes.push(
      <mark
        key={`${String(span.start)}-${String(span.end)}`}
        style={{
          backgroundColor: tokens.colors.surface.mint,
          color: tokens.colors.brand.inkOnMint,
          padding: `0 ${tokens.spacing[1]}`,
          borderRadius: tokens.radius.highlight,
        }}
      >
        {quote.slice(span.start, span.end)}
      </mark>,
    );
    cursor = span.end;
  }
  if (cursor < quote.length) {
    nodes.push(quote.slice(cursor));
  }
  return nodes;
}

export function CitationInspector({
  citations,
  activeCiteId,
  onSelectCiteId,
  citeSubTab,
  onChangeCiteSubTab,
  citationStyleKey,
  onChangeCitationStyleKey,
  citationOptions,
  onChangeCitationOptions,
  typstSource,
  activeSectionHeading,
  activeClaimText,
  onChangeClaimText,
  canUndoRewrite,
  onApplyRewrite,
  onUndoRewrite,
  onInsertCitationKey,
  allowDefaultFallback = true,
}: CitationInspectorProps) {
  const [showCitedPassage, setShowCitedPassage] = useState(true);
  const [showMoreSettings, setShowMoreSettings] = useState(true);

  const reconciliation = useMemo(
    () => reconcileManuscriptCitations(typstSource, citations),
    [typstSource, citations],
  );
  const uncitedCitations = citations.filter((c) => reconciliation.uncitedIds.includes(c.id));
  const citedCitations = citations.filter((c) => !reconciliation.uncitedIds.includes(c.id));

  const activeCitationStyle = styleKeyToCitationStyle(citationStyleKey);
  const resolvedIndex = citations.findIndex((c) => c.id === activeCiteId);
  const firstCitedIndex =
    citedCitations.length > 0 ? citations.findIndex((c) => c.id === citedCitations[0]?.id) : -1;
  const activeIndex =
    resolvedIndex >= 0
      ? resolvedIndex
      : allowDefaultFallback
        ? 0
        : firstCitedIndex;
  const activeCitation = activeIndex >= 0 ? (citations[activeIndex] ?? null) : null;

  const activeSnippet = activeCitation?.citedSnippets[0];
  const rawQuote = activeSnippet?.quote.replace(/^"|"$/g, '') ?? '';
  const snippetPage = extractSnippetPage(activeSnippet);
  const locationLabel = activeSnippet?.sectionLabel ?? activeCitation?.mendeleyFolder ?? 'Library empty';

  const overlap = useMemo(
    () => computeTextOverlap(activeClaimText, rawQuote),
    [activeClaimText, rawQuote],
  );
  const isRiskCitation = overlap.riskLevel === 'high';
  const overlapLabel = rawQuote ? `${String(overlap.percentage)}% overlap` : 'No excerpt';

  const liveInTextPreview = activeCitation
    ? formatInTextCitation(activeCitation, activeCitationStyle, activeIndex + 1, citationOptions)
    : '';
  const liveReferencePreview = activeCitation
    ? formatReferenceEntry(activeCitation, activeCitationStyle, activeIndex + 1, citationOptions)
    : '';

  return (
    <div
      role="tabpanel"
      aria-label="Citations inspector"
      style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        padding: tokens.spacing[4],
        display: 'flex',
        flexDirection: 'column',
        gap: tokens.spacing[4],
      }}
    >
      <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
        <span
          style={{
            fontFamily: tokens.fontFamily,
            fontSize: tokens.typeScale.sm.fontSize,
            lineHeight: tokens.typeScale.sm.lineHeight,
            color: tokens.colors.text.secondary,
          }}
        >
          Citation style
        </span>
        <select
          aria-label="Citation style"
          value={citationStyleKey}
          onChange={(e) => {
            onChangeCitationStyleKey(e.target.value as CitationStyleKey);
          }}
          style={{
            width: '100%',
            height: '38px',
            padding: `${tokens.spacing[2]} ${tokens.spacing[3]}`,
            borderRadius: tokens.radius.card,
            border: `1px solid ${tokens.colors.border.default}`,
            backgroundColor: tokens.colors.surface.white,
            color: tokens.colors.text.primary,
            fontFamily: tokens.fontFamily,
            fontSize: tokens.typeScale.base.fontSize,
          }}
        >
          <option value="apa7">APA 7th Edition</option>
          <option value="mla9">MLA 9th Edition</option>
          <option value="chicago17">Chicago 17th (Author-Date)</option>
          <option value="ieee">IEEE Reference</option>
        </select>
      </label>

      <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}>
        <div
          role="tablist"
          aria-label="Citation inspector tabs"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: tokens.spacing[4],
            borderBottom: `1px solid ${tokens.colors.border.default}`,
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={citeSubTab === 'selected'}
            onClick={() => {
              onChangeCiteSubTab('selected');
            }}
            style={{
              padding: `${tokens.spacing[2]} ${tokens.spacing[2]}`,
              border: 'none',
              borderBottom: `2px solid ${citeSubTab === 'selected' ? tokens.colors.brand.primary : tokens.colors.border.transparent}`,
              backgroundColor: tokens.colors.border.transparent,
              color: citeSubTab === 'selected' ? tokens.colors.brand.primary : tokens.colors.text.secondary,
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.sm.fontSize,
              lineHeight: tokens.typeScale.sm.lineHeight,
              cursor: 'pointer',
            }}
          >
            Selected quote
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={citeSubTab === 'library'}
            onClick={() => {
              onChangeCiteSubTab('library');
            }}
            style={{
              padding: `${tokens.spacing[2]} ${tokens.spacing[2]}`,
              border: 'none',
              borderBottom: `2px solid ${citeSubTab === 'library' ? tokens.colors.brand.primary : tokens.colors.border.transparent}`,
              backgroundColor: tokens.colors.border.transparent,
              color: citeSubTab === 'library' ? tokens.colors.brand.primary : tokens.colors.text.secondary,
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.sm.fontSize,
              lineHeight: tokens.typeScale.sm.lineHeight,
              cursor: 'pointer',
            }}
          >
            All papers ({citations.length})
          </button>
        </div>

        {citeSubTab === 'selected' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                style={{
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.xs.fontSize,
                  fontWeight: tokens.fontWeight.bold,
                  letterSpacing: '0.6px',
                  textTransform: 'uppercase',
                  color: tokens.colors.text.secondary,
                }}
              >
                Linked source paper
              </span>
              {activeCitation && (
                <Badge
                  variant={isRiskCitation ? 'risk' : 'mint'}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {isRiskCitation ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
                  <span>{overlapLabel}</span>
                </Badge>
              )}
            </div>

            {activeCitation ? (
              <article
                style={{
                  padding: tokens.spacing[4],
                  borderRadius: tokens.radius.panel,
                  border: `1px solid ${tokens.colors.brand.primary}`,
                  backgroundColor: tokens.colors.surface.white,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: tokens.spacing[3],
                }}
              >
                <header style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                  <h3
                    style={{
                      margin: 0,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.md.fontSize,
                      lineHeight: tokens.typeScale.md.lineHeight,
                      fontWeight: tokens.fontWeight.bold,
                      color: tokens.colors.text.primary,
                    }}
                  >
                    {activeCitation.title}
                  </h3>
                  <p
                    style={{
                      margin: 0,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.smRelaxed.fontSize,
                      lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    {activeCitation.authors} · {activeCitation.shortVenue} {String(activeCitation.year)}
                  </p>
                  <span
                    style={{
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.xs.fontSize,
                      lineHeight: tokens.typeScale.xs.lineHeight,
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    {activeCitation.issnOrIsbn && activeCitation.issnOrIsbn !== 'N/A'
                      ? `ID: ${activeCitation.issnOrIsbn}`
                      : 'ID: Not recorded'}
                  </span>
                </header>

                <div
                  aria-label="Formatted citation preview"
                  style={{
                    padding: tokens.spacing[3],
                    borderRadius: tokens.radius.card,
                    backgroundColor: tokens.colors.surface.mint,
                    border: `1px solid ${tokens.colors.border.default}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: tokens.spacing[1],
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacing[2] }}>
                    <span
                      style={{
                        fontFamily: tokens.fontFamily,
                        fontSize: tokens.typeScale.xs.fontSize,
                        fontWeight: tokens.fontWeight.bold,
                        color: tokens.colors.brand.inkOnMint,
                      }}
                    >
                      Live citation ({activeCitationStyle})
                    </span>
                    <Badge variant="neutral">@{getCitationBibtexKey(activeCitation)}</Badge>
                  </div>
                  <span
                    style={{
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.base.fontSize,
                      fontWeight: tokens.fontWeight.bold,
                      color: tokens.colors.brand.primary,
                    }}
                  >
                    {liveInTextPreview}
                  </span>
                  <span
                    style={{
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.xs.fontSize,
                      lineHeight: tokens.typeScale.sm.lineHeight,
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    {liveReferencePreview}
                  </span>
                </div>

                {showCitedPassage && (
                  <div
                    style={{
                      padding: tokens.spacing[3],
                      borderRadius: tokens.radius.card,
                      backgroundColor: tokens.colors.surface.subtle,
                      border: `1px solid ${tokens.colors.border.default}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: tokens.spacing[1],
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacing[2] }}>
                      <span
                        style={{
                          fontFamily: tokens.fontFamily,
                          fontSize: tokens.typeScale.xs.fontSize,
                          fontWeight: tokens.fontWeight.bold,
                          color: tokens.colors.brand.primary,
                        }}
                      >
                        Cited section · {locationLabel}
                        {snippetPage ? ` (p. ${snippetPage})` : ''}
                      </span>
                      <span
                        style={{
                          fontFamily: tokens.fontFamily,
                          fontSize: tokens.typeScale.xs.fontSize,
                          color: tokens.colors.text.secondary,
                        }}
                      >
                        PDF excerpt
                      </span>
                    </div>
                    <blockquote
                      aria-label="Cited passage quote"
                      style={{
                        margin: 0,
                        fontFamily: tokens.fontFamily,
                        fontSize: tokens.typeScale.base.fontSize,
                        lineHeight: tokens.typeScale.baseRelaxed.lineHeight,
                        color: tokens.colors.text.primary,
                      }}
                    >
                      {rawQuote ? (
                        <>
                          "{renderHighlightedQuote(rawQuote, overlap.quoteSpans)}"
                        </>
                      ) : (
                        `No excerpt synced yet for ${activeCitation.title}.`
                      )}
                    </blockquote>
                  </div>
                )}

                <footer
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: tokens.spacing[2],
                    paddingTop: tokens.spacing[2],
                    borderTop: `1px solid ${tokens.colors.border.default}`,
                  }}
                >
                  <button
                    type="button"
                    aria-expanded={showCitedPassage}
                    onClick={() => {
                      setShowCitedPassage((prev) => !prev);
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
                      fontSize: tokens.typeScale.sm.fontSize,
                      cursor: 'pointer',
                    }}
                  >
                    <BookOpen size={16} />
                    <span>{showCitedPassage ? 'Hide cited passage' : 'View cited passage'}</span>
                  </button>
                  <button
                    type="button"
                    aria-expanded={showMoreSettings}
                    onClick={() => {
                      setShowMoreSettings((prev) => !prev);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: tokens.spacing[1],
                      padding: `${tokens.spacing[1]} ${tokens.spacing[2]}`,
                      borderRadius: tokens.radius.control,
                      border: 'none',
                      backgroundColor: tokens.colors.surface.muted,
                      color: tokens.colors.text.primary,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.sm.fontSize,
                      cursor: 'pointer',
                    }}
                  >
                    <SlidersHorizontal size={16} />
                    <span>More settings</span>
                  </button>
                </footer>
              </article>
            ) : (
              <div
                style={{
                  padding: tokens.spacing[4],
                  borderRadius: tokens.radius.panel,
                  border: `1px solid ${tokens.colors.border.default}`,
                  backgroundColor: tokens.colors.surface.white,
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.sm.fontSize,
                  color: tokens.colors.text.secondary,
                }}
              >
                No citations in this document yet. Type a citation key like @lewis2020rag in any section, use Insert citation, or choose a paper from All papers.
              </div>
            )}

            {activeCitation && showMoreSettings && (
              <section
                aria-label="More citation settings"
                style={{
                  padding: tokens.spacing[4],
                  borderRadius: tokens.radius.panel,
                  border: `1px solid ${tokens.colors.border.default}`,
                  backgroundColor: tokens.colors.surface.white,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: tokens.spacing[3],
                }}
              >
                <ParaphrasePanel
                  citation={activeCitation}
                  activeClaimText={activeClaimText}
                  activeSourceQuote={rawQuote}
                  activeSectionLabel={activeSectionHeading}
                  onChangeClaimText={onChangeClaimText}
                  canUndo={canUndoRewrite}
                  onApplyRewrite={onApplyRewrite}
                  onUndoRewrite={onUndoRewrite}
                />

                <div
                  style={{
                    paddingTop: tokens.spacing[2],
                    borderTop: `1px solid ${tokens.colors.border.default}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: tokens.spacing[2],
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <span style={{ fontSize: tokens.typeScale.smRelaxed.fontSize, color: tokens.colors.text.primary }}>
                      Include page number in citation
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(citationOptions.includePageNumber)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const currentPage = citationOptions.page?.trim() ?? '';
                        onChangeCitationOptions({
                          includePageNumber: checked,
                          ...(checked && !currentPage && snippetPage ? { page: snippetPage } : {}),
                        });
                      }}
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                    <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                      Page or locator
                    </span>
                    <input
                      type="text"
                      aria-label="Citation page"
                      placeholder="e.g. 2 or 12-15"
                      value={citationOptions.page ?? ''}
                      onChange={(e) => {
                        onChangeCitationOptions({ page: e.target.value });
                      }}
                      style={{
                        height: '32px',
                        padding: `0 ${tokens.spacing[2]}`,
                        borderRadius: tokens.radius.control,
                        border: `1px solid ${tokens.colors.border.default}`,
                        backgroundColor: tokens.colors.surface.white,
                        color: tokens.colors.text.primary,
                        fontFamily: tokens.fontFamily,
                        fontSize: tokens.typeScale.smRelaxed.fontSize,
                      }}
                    />
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <span style={{ fontSize: tokens.typeScale.smRelaxed.fontSize, color: tokens.colors.text.primary }}>
                      Suppress author name (narrative)
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(citationOptions.suppressAuthor)}
                      onChange={(e) => {
                        onChangeCitationOptions({ suppressAuthor: e.target.checked });
                      }}
                    />
                  </label>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: tokens.spacing[2] }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                      <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                        Prefix
                      </span>
                      <input
                        type="text"
                        aria-label="Citation prefix"
                        placeholder="e.g. see"
                        value={citationOptions.prefix ?? ''}
                        onChange={(e) => {
                          onChangeCitationOptions({ prefix: e.target.value });
                        }}
                        style={{
                          height: '32px',
                          padding: `0 ${tokens.spacing[2]}`,
                          borderRadius: tokens.radius.control,
                          border: `1px solid ${tokens.colors.border.default}`,
                          backgroundColor: tokens.colors.surface.white,
                          color: tokens.colors.text.primary,
                          fontFamily: tokens.fontFamily,
                          fontSize: tokens.typeScale.smRelaxed.fontSize,
                        }}
                      />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                      <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                        Suffix
                      </span>
                      <input
                        type="text"
                        aria-label="Citation suffix"
                        placeholder="e.g. for review"
                        value={citationOptions.suffix ?? ''}
                        onChange={(e) => {
                          onChangeCitationOptions({ suffix: e.target.value });
                        }}
                        style={{
                          height: '32px',
                          padding: `0 ${tokens.spacing[2]}`,
                          borderRadius: tokens.radius.control,
                          border: `1px solid ${tokens.colors.border.default}`,
                          backgroundColor: tokens.colors.surface.white,
                          color: tokens.colors.text.primary,
                          fontFamily: tokens.fontFamily,
                          fontSize: tokens.typeScale.smRelaxed.fontSize,
                        }}
                      />
                    </label>
                  </div>
                </div>
              </section>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
            {citations.map((citation) => {
              const isActive = activeCitation?.id === citation.id;
              return (
                <button
                  key={citation.id}
                  type="button"
                  onClick={() => {
                    onSelectCiteId(citation.id);
                    onChangeCiteSubTab('selected');
                  }}
                  style={{
                    textAlign: 'left',
                    padding: tokens.spacing[3],
                    borderRadius: tokens.radius.panel,
                    border: `1px solid ${isActive ? tokens.colors.brand.primary : tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.white,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: tokens.spacing[1],
                    cursor: 'pointer',
                  }}
                >
                  <span
                    style={{
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.base.fontSize,
                      lineHeight: tokens.typeScale.base.lineHeight,
                      fontWeight: tokens.fontWeight.bold,
                      color: tokens.colors.text.primary,
                    }}
                  >
                    {citation.title}
                  </span>
                  <span
                    style={{
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.smRelaxed.fontSize,
                      lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    {citation.authors} · {String(citation.year)} · {String(citation.citedCount)} citation
                    {citation.citedCount === 1 ? '' : 's'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <section
          aria-label="Citation integrity panel"
          style={{
            padding: tokens.spacing[4],
            borderRadius: tokens.radius.panel,
            border: `1px solid ${tokens.colors.border.default}`,
            backgroundColor: tokens.colors.surface.white,
            display: 'flex',
            flexDirection: 'column',
            gap: tokens.spacing[3],
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacing[2] }}>
            <h4
              style={{
                margin: 0,
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.base.fontSize,
                lineHeight: tokens.typeScale.base.lineHeight,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.primary,
              }}
            >
              Citation integrity
            </h4>
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
              <Badge variant="mint">{reconciliation.usedKeys.length} cited</Badge>
              {reconciliation.orphanKeys.length > 0 && (
                <Badge variant="risk">{reconciliation.orphanKeys.length} orphan</Badge>
              )}
            </div>
          </div>

          {!allowDefaultFallback && citedCitations.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
              <span
                style={{
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.xs.fontSize,
                  fontWeight: tokens.fontWeight.bold,
                  color: tokens.colors.text.secondary,
                }}
              >
                Cited in this document ({citedCitations.length})
              </span>
              {citedCitations.map((citation) => {
                const bibKey = getCitationBibtexKey(citation);
                const isSelected = activeCitation?.id === citation.id;
                return (
                  <button
                    key={citation.id}
                    type="button"
                    onClick={() => {
                      onSelectCiteId(citation.id);
                      onChangeCiteSubTab('selected');
                    }}
                    style={{
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                      padding: tokens.spacing[2],
                      borderRadius: tokens.radius.control,
                      border: `1px solid ${isSelected ? tokens.colors.brand.primary : tokens.colors.border.brandSecondary}`,
                      backgroundColor: isSelected ? tokens.colors.surface.mintStrong : tokens.colors.surface.mint,
                      cursor: 'pointer',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: tokens.fontFamily,
                        fontSize: tokens.typeScale.xs.fontSize,
                        fontWeight: tokens.fontWeight.bold,
                        color: tokens.colors.text.primary,
                      }}
                    >
                      {citation.title}
                    </span>
                    <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                      {citation.authors} · {String(citation.year)} · @{bibKey}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {reconciliation.usedKeys.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
              <span
                style={{
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.xs.fontSize,
                  fontWeight: tokens.fontWeight.bold,
                  color: tokens.colors.text.secondary,
                }}
              >
                Keys in Typst source
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: tokens.spacing[1] }}>
                {reconciliation.usedKeys.map((key) => {
                  const isOrphan = reconciliation.orphanKeys.includes(key);
                  const count = reconciliation.duplicateCounts[key];
                  return (
                    <Badge key={key} variant={isOrphan ? 'risk' : 'neutral'}>
                      {isOrphan ? `Orphan: @${key}` : `@${key}`}
                      {count ? ` (×${String(count)})` : ''}
                    </Badge>
                  );
                })}
              </div>
            </div>
          )}

          {reconciliation.orphanKeys.length > 0 && (
            <div
              role="status"
              aria-label="Orphan citation keys"
              style={{
                padding: tokens.spacing[2],
                borderRadius: tokens.radius.control,
                backgroundColor: tokens.colors.surface.risk,
                color: tokens.colors.text.risk,
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.xs.fontSize,
                lineHeight: tokens.typeScale.sm.lineHeight,
              }}
            >
              Unmatched keys in Typst: {reconciliation.orphanKeys.map((k) => `@${k}`).join(', ')}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.xs.fontSize,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.secondary,
              }}
            >
              Uncited library papers ({uncitedCitations.length})
            </span>
            {uncitedCitations.length === 0 ? (
              <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                All library citations appear in the Typst manuscript.
              </span>
            ) : (
              uncitedCitations.map((citation) => {
                const bibKey = getCitationBibtexKey(citation);
                return (
                  <div
                    key={citation.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: tokens.spacing[2],
                      padding: tokens.spacing[2],
                      borderRadius: tokens.radius.control,
                      backgroundColor: tokens.colors.surface.subtle,
                      border: `1px solid ${tokens.colors.border.default}`,
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <span
                        style={{
                          fontFamily: tokens.fontFamily,
                          fontSize: tokens.typeScale.xs.fontSize,
                          fontWeight: tokens.fontWeight.bold,
                          color: tokens.colors.text.primary,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {citation.title}
                      </span>
                      <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                        @{bibKey}
                      </span>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Plus size={12} />}
                      onClick={() => {
                        onInsertCitationKey(citation);
                      }}
                    >
                      Insert @{bibKey}
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
