import { useMemo, useState, type ReactNode } from 'react';
import { RotateCcw, ScanSearch, Sparkles } from 'lucide-react';
import {
  Badge,
  Button,
  ErrorState,
  LoadingState,
  auditCitation,
  computeTextOverlap,
  tokens,
  type ParaphraseTone,
  type SavedCitation,
  type TextSpan,
} from '../../platform';
import { computeWordDiff } from './textDiff';

interface ParaphraseDraft {
  citationId: string;
  rewriteText: string;
  preservedClaims: string[];
  reply: string;
  verdict?: 'supported' | 'partial' | 'unsupported';
}

interface EntailmentState {
  citationId: string;
  verdict?: 'supported' | 'partial' | 'unsupported';
  reply: string;
}

export interface ParaphrasePanelProps {
  citation: SavedCitation | null;
  activeClaimText: string;
  activeSourceQuote: string;
  activeSectionLabel: string;
  onChangeClaimText: (nextText: string) => void;
  canUndo: boolean;
  onApplyRewrite: (rewriteText: string) => void;
  onUndoRewrite: () => void;
}

function renderHighlightedClaim(text: string, spans: TextSpan[], isRisk: boolean): ReactNode {
  if (!text) {
    return null;
  }
  if (spans.length === 0) {
    return text;
  }
  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (let i = 0; i < spans.length; i += 1) {
    const span = spans[i];
    if (!span) {
      continue;
    }
    if (span.start > cursor) {
      nodes.push(text.slice(cursor, span.start));
    }
    nodes.push(
      <mark
        key={`${String(span.start)}-${String(span.end)}`}
        style={{
          backgroundColor: isRisk ? tokens.colors.surface.risk : tokens.colors.surface.mint,
          color: isRisk ? tokens.colors.text.risk : tokens.colors.brand.inkOnMint,
          borderRadius: tokens.radius.highlight,
          padding: `0 ${tokens.spacing[1]}`,
        }}
      >
        {text.slice(span.start, span.end)}
      </mark>,
    );
    cursor = span.end;
  }
  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }
  return nodes;
}

export function ParaphrasePanel({
  citation,
  activeClaimText,
  activeSourceQuote,
  activeSectionLabel,
  onChangeClaimText,
  canUndo,
  onApplyRewrite,
  onUndoRewrite,
}: ParaphrasePanelProps) {
  const [tone, setTone] = useState<ParaphraseTone>('concise');
  const [isParaphrasing, setIsParaphrasing] = useState(false);
  const [paraphraseError, setParaphraseError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ParaphraseDraft | null>(null);
  const [isEntailmentLoading, setIsEntailmentLoading] = useState(false);
  const [entailmentError, setEntailmentError] = useState<string | null>(null);
  const [entailmentState, setEntailmentState] = useState<EntailmentState | null>(null);

  const overlap = useMemo(
    () => computeTextOverlap(activeClaimText, activeSourceQuote),
    [activeClaimText, activeSourceQuote],
  );
  const isRisk = overlap.riskLevel === 'high';
  const riskLabel =
    overlap.riskLevel === 'high'
      ? 'High risk'
      : overlap.riskLevel === 'medium'
        ? 'Medium risk'
        : 'Low risk';

  const activeDraft = citation && draft && draft.citationId === citation.id ? draft : null;
  const activeEntailment =
    citation && entailmentState && entailmentState.citationId === citation.id ? entailmentState : null;

  const afterOverlap = useMemo(
    () => (activeDraft ? computeTextOverlap(activeDraft.rewriteText, activeSourceQuote) : null),
    [activeDraft, activeSourceQuote],
  );
  const diffSegments = useMemo(
    () => (activeDraft ? computeWordDiff(activeClaimText, activeDraft.rewriteText) : []),
    [activeDraft, activeClaimText],
  );

  const handleGenerateParaphrase = async () => {
    if (!citation) {
      return;
    }
    setIsParaphrasing(true);
    setParaphraseError(null);
    try {
      const result = await auditCitation({
        instruction: `Paraphrase the claim in ${tone} academic tone while preserving attribution.`,
        mode: 'paraphrase',
        tone,
        sectionTitle: activeSectionLabel,
        claimText: activeClaimText,
        sourceQuote: activeSourceQuote,
        citation: {
          title: citation.title,
          authors: citation.authors,
          year: citation.year,
          ...(activeSourceQuote ? { quote: activeSourceQuote } : {}),
        },
      });
      const rewriteText = (result.suggestedRewrite ?? result.reply).trim();
      setDraft({
        citationId: citation.id,
        rewriteText,
        preservedClaims: result.preservedClaims ?? [],
        reply: result.reply,
        ...(result.verdict !== undefined ? { verdict: result.verdict } : {}),
      });
    } catch (err) {
      setParaphraseError(err instanceof Error ? err.message : 'Paraphrase generation failed.');
    } finally {
      setIsParaphrasing(false);
    }
  };

  const handleVerifyEntailment = async () => {
    if (!citation) {
      return;
    }
    setIsEntailmentLoading(true);
    setEntailmentError(null);
    try {
      const result = await auditCitation({
        instruction: 'Verify whether the claim is entailed by the cited passage.',
        mode: 'entailment',
        sectionTitle: activeSectionLabel,
        claimText: activeClaimText,
        sourceQuote: activeSourceQuote,
        citation: {
          title: citation.title,
          authors: citation.authors,
          year: citation.year,
          ...(activeSourceQuote ? { quote: activeSourceQuote } : {}),
        },
      });
      setEntailmentState({
        citationId: citation.id,
        ...(result.verdict !== undefined ? { verdict: result.verdict } : {}),
        reply: result.reply,
      });
    } catch (err) {
      setEntailmentError(err instanceof Error ? err.message : 'Entailment check failed.');
    } finally {
      setIsEntailmentLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacing[2] }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
          <ScanSearch size={18} style={{ color: isRisk ? tokens.colors.text.risk : tokens.colors.brand.primary }} />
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
            Paraphrase check
          </h4>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
          <Badge variant={isRisk ? 'risk' : overlap.riskLevel === 'medium' ? 'neutral' : 'mint'}>
            {String(overlap.percentage)}% overlap
          </Badge>
          <span
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              color: isRisk ? tokens.colors.text.risk : tokens.colors.brand.primary,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {riskLabel}
          </span>
        </div>
      </div>

      <div
        style={{
          padding: tokens.spacing[3],
          borderRadius: tokens.radius.card,
          backgroundColor: tokens.colors.surface.subtle,
          border: `1px solid ${tokens.colors.border.default}`,
          display: 'flex',
          flexDirection: 'column',
          gap: tokens.spacing[2],
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacing[2] }}>
          <span
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              fontWeight: tokens.fontWeight.bold,
              color: tokens.colors.text.secondary,
            }}
          >
            Claim text ({activeSectionLabel})
          </span>
          <span
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              color: tokens.colors.text.secondary,
            }}
          >
            {overlap.matchedNgrams.length} matched n-gram{overlap.matchedNgrams.length === 1 ? '' : 's'}
          </span>
        </div>

        <p
          aria-label="Highlighted claim overlap"
          style={{
            margin: 0,
            fontFamily: tokens.fontFamily,
            fontSize: tokens.typeScale.smRelaxed.fontSize,
            lineHeight: tokens.typeScale.smRelaxed.lineHeight,
            color: tokens.colors.text.primary,
          }}
        >
          {activeClaimText
            ? renderHighlightedClaim(activeClaimText, overlap.claimSpans, isRisk)
            : 'Enter a manuscript claim below to measure verbatim overlap against the cited passage.'}
        </p>

        <textarea
          aria-label="Active claim text"
          rows={3}
          value={activeClaimText}
          onChange={(e) => {
            onChangeClaimText(e.target.value);
          }}
          placeholder="Write or paste the manuscript claim citing this source..."
          style={{
            width: '100%',
            padding: tokens.spacing[2],
            borderRadius: tokens.radius.control,
            border: `1px solid ${tokens.colors.border.default}`,
            backgroundColor: tokens.colors.surface.white,
            color: tokens.colors.text.primary,
            fontFamily: tokens.fontFamily,
            fontSize: tokens.typeScale.smRelaxed.fontSize,
            lineHeight: tokens.typeScale.smRelaxed.lineHeight,
            resize: 'vertical',
            boxSizing: 'border-box',
          }}
        />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacing[2] }}>
        <select
          aria-label="Paraphrase style"
          value={tone}
          onChange={(e) => {
            setTone(e.target.value as ParaphraseTone);
          }}
          style={{
            height: '32px',
            minWidth: 0,
            flex: '1 1 130px',
            padding: `0 ${tokens.spacing[2]}`,
            borderRadius: tokens.radius.card,
            border: `1px solid ${tokens.colors.border.default}`,
            backgroundColor: tokens.colors.surface.white,
            color: tokens.colors.text.primary,
            fontFamily: tokens.fontFamily,
            fontSize: tokens.typeScale.smRelaxed.fontSize,
          }}
        >
          <option value="concise">Academic concise</option>
          <option value="synthesis">Neutral synthesis</option>
          <option value="hedge">Cautious hedge</option>
          <option value="expand">Expanded detail</option>
          <option value="academic">Formal academic</option>
        </select>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacing[2] }}>
          <Button
            variant="secondary"
            size="sm"
            icon={<Sparkles size={14} />}
            disabled={!citation || isParaphrasing || !activeClaimText.trim()}
            onClick={() => {
              void handleGenerateParaphrase();
            }}
          >
            {isParaphrasing ? 'Generating...' : 'Generate paraphrase'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!citation || isEntailmentLoading}
            onClick={() => {
              void handleVerifyEntailment();
            }}
          >
            {isEntailmentLoading ? 'Checking...' : 'Verify entailment'}
          </Button>
        </div>
      </div>

      {isParaphrasing && <LoadingState label="Generating grounded paraphrase..." />}
      {paraphraseError && <ErrorState title="Paraphrase error" description={paraphraseError} />}

      {activeDraft && afterOverlap && (
        <div
          style={{
            padding: tokens.spacing[3],
            borderRadius: tokens.radius.card,
            backgroundColor: tokens.colors.surface.subtle,
            border: `1px solid ${tokens.colors.border.default}`,
            display: 'flex',
            flexDirection: 'column',
            gap: tokens.spacing[2],
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacing[2] }}>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.xs.fontSize,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.secondary,
              }}
            >
              Suggested paraphrase diff
            </span>
            <Badge variant={afterOverlap.riskLevel === 'high' ? 'risk' : 'mint'}>
              Overlap: {String(overlap.percentage)}% → {String(afterOverlap.percentage)}%
            </Badge>
          </div>

          <p
            aria-label="Paraphrase diff preview"
            style={{
              margin: 0,
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.smRelaxed.fontSize,
              lineHeight: tokens.typeScale.baseRelaxed.lineHeight,
              color: tokens.colors.text.primary,
            }}
          >
            {diffSegments.map((segment, index) => {
              if (segment.type === 'added') {
                return (
                  <ins
                    key={`${String(index)}-add`}
                    style={{
                      backgroundColor: tokens.colors.surface.mintStrong,
                      color: tokens.colors.brand.inkOnMint,
                      textDecoration: 'none',
                      borderRadius: tokens.radius.highlight,
                      padding: `0 ${tokens.spacing[1]}`,
                    }}
                  >
                    {segment.text}
                  </ins>
                );
              }
              if (segment.type === 'removed') {
                return (
                  <del
                    key={`${String(index)}-del`}
                    style={{
                      backgroundColor: tokens.colors.surface.risk,
                      color: tokens.colors.text.risk,
                      textDecoration: 'line-through',
                      borderRadius: tokens.radius.highlight,
                      padding: `0 ${tokens.spacing[1]}`,
                    }}
                  >
                    {segment.text}
                  </del>
                );
              }
              return <span key={`${String(index)}-same`}>{segment.text}</span>;
            })}
          </p>

          {activeDraft.preservedClaims.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: tokens.spacing[1] }}>
              {activeDraft.preservedClaims.map((claim) => (
                <Badge key={claim} variant="neutral">
                  {claim}
                </Badge>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacing[2] }}>
            <Button
              variant="primary"
              size="sm"
              disabled={!activeDraft.rewriteText.trim()}
              onClick={() => {
                onApplyRewrite(activeDraft.rewriteText);
              }}
            >
              Apply paraphrase
            </Button>
            {canUndo && (
              <Button
                variant="secondary"
                size="sm"
                icon={<RotateCcw size={14} />}
                onClick={onUndoRewrite}
              >
                Undo / Revert
              </Button>
            )}
          </div>
        </div>
      )}

      {!activeDraft && canUndo && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="secondary" size="sm" icon={<RotateCcw size={14} />} onClick={onUndoRewrite}>
            Undo / Revert
          </Button>
        </div>
      )}

      {isEntailmentLoading && <LoadingState label="Checking citation entailment..." />}
      {entailmentError && <ErrorState title="Entailment check error" description={entailmentError} />}
      {activeEntailment && (
        <div
          role="status"
          aria-label="Entailment verdict"
          style={{
            padding: tokens.spacing[3],
            borderRadius: tokens.radius.card,
            border: `1px solid ${tokens.colors.border.default}`,
            backgroundColor:
              activeEntailment.verdict === 'unsupported'
                ? tokens.colors.surface.risk
                : tokens.colors.surface.mint,
            display: 'flex',
            flexDirection: 'column',
            gap: tokens.spacing[1],
          }}
        >
          <Badge
            variant={
              activeEntailment.verdict === 'unsupported'
                ? 'risk'
                : activeEntailment.verdict === 'partial'
                  ? 'neutral'
                  : 'mint'
            }
          >
            {activeEntailment.verdict ? `Entailment: ${activeEntailment.verdict}` : 'Entailment checked'}
          </Badge>
          <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.primary }}>
            {activeEntailment.reply}
          </span>
        </div>
      )}
    </div>
  );
}
