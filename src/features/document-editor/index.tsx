import { useState, type SyntheticEvent } from 'react';
import {
  AlignLeft,
  ArrowLeft,
  Bold,
  BookOpen,
  Check,
  Copy,
  Download,
  Italic,
  Plus,
  Send,
  Sparkles,
  Table2,
  Underline,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Modal,
  PillToggle,
  ROUTES,
  citationTablePath,
  tokens,
  useFolioStore,
} from '../../platform';

type EditorMode = 'document' | 'typst';
type RibbonTab = 'Home' | 'Insert' | 'Format' | 'Citations' | 'Review';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestion?: string;
}

const OUTLINE_ITEMS = [
  'Abstract',
  '1. Introduction',
  '2. Related Work',
  '2.1 Retrieval-Augmented Generation',
  '2.2 Clinical Decision Support',
  '3. Methodology',
  'References',
];

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'm1',
    role: 'user',
    text: 'Compare Lewis et al. (2020) against our dual-index clinical retriever in Sec 2.1.',
  },
  {
    id: 'm2',
    role: 'assistant',
    text: 'Lewis et al. (2020) conditions generation on a static Wikipedia dense index, whereas your clinical triage pipeline requires temporal guideline versioning.',
    suggestion:
      'RAG models combine a pre-trained parametric seq2seq memory with a non-parametric dense vector index, though clinical triage requires versioned guideline indices (Lewis et al., 2020).',
  },
];

export function DocumentEditorPage() {
  const { docId } = useParams<{ docId: string }>();
  const navigate = useNavigate();
  const { files, updateDocumentContent } = useFolioStore();
  const file = files.find((f) => f.id === docId) ?? files[0];

  const [mode, setMode] = useState<EditorMode>('document');
  const [activeTab, setActiveTab] = useState<RibbonTab>('Home');
  const [activeOutline, setActiveOutline] = useState<string>('2.1 Retrieval-Augmented Generation');
  const [isAiOpen, setIsAiOpen] = useState(true);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [selectedCitation, setSelectedCitation] = useState<string>('Lewis et al. (2020)');
  const [ragParagraph, setRagParagraph] = useState(
    'RAG models combine a pre-trained parametric seq2seq memory with a non-parametric dense vector index of Wikipedia, accessed through a neural retriever to condition every generated token (Lewis et al., 2020).',
  );
  const [appliedSuggestion, setAppliedSuggestion] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [chatInput, setChatInput] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);

  if (!file) {
    return (
      <div style={{ padding: tokens.spacing[8] }}>
        <EmptyState
          title="Manuscript not found"
          description="The requested manuscript could not be located in your workspace."
          action={
            <Button
              variant="primary"
              onClick={() => {
                void navigate(ROUTES.workspace);
              }}
            >
              Back to workspace
            </Button>
          }
        />
      </div>
    );
  }

  const handleSendChat = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) {
      setChatError('Enter an instruction for the AI Assistant.');
      return;
    }
    setChatError(null);
    setMessages((prev) => [
      ...prev,
      { id: `u-${String(Date.now())}`, role: 'user', text: trimmed },
      {
        id: `a-${String(Date.now())}`,
        role: 'assistant',
        text: `Reviewed "${trimmed}" in ${activeOutline} (${selectedCitation}). Citation support and ${file.style} formatting checks are up to date.`,
      },
    ]);
    setChatInput('');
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
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.sm.fontSize,
                lineHeight: tokens.typeScale.sm.lineHeight,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.primary,
              }}
            >
              {file.title}
            </span>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.xs.fontSize,
                lineHeight: tokens.typeScale.xs.lineHeight,
                color: tokens.colors.text.muted,
              }}
            >
              Saved {file.updatedAt}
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
            {file.wordCount.toLocaleString()} words · {file.citationsCount} citations
          </span>

          <PillToggle
            ariaLabel="Editor view mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'document', label: 'Document' },
              { value: 'typst', label: 'Typst' },
            ]}
          />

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
          height: '40px',
          padding: `0 ${tokens.spacing[4]}`,
          backgroundColor: tokens.colors.surface.white,
          borderBottom: `1px solid ${tokens.colors.border.default}`,
          flexShrink: 0,
        }}
      >
        <div role="tablist" aria-label="Editor ribbon" style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
          {(['Home', 'Insert', 'Format', 'Citations', 'Review'] as const).map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab);
                }}
                style={{
                  height: '32px',
                  padding: `0 ${tokens.spacing[3]}`,
                  borderRadius: tokens.radius.control,
                  border: 'none',
                  backgroundColor: active ? tokens.colors.surface.mint : tokens.colors.border.transparent,
                  color: active ? tokens.colors.brand.inkOnMint : tokens.colors.text.secondary,
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.xs.fontSize,
                  fontWeight: active ? tokens.fontWeight.bold : tokens.fontWeight.regular,
                  cursor: 'pointer',
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
          <Badge variant="mint">{file.style} active</Badge>
          <Button
            variant="secondary"
            size="sm"
            icon={<Table2 size={14} />}
            onClick={() => {
              void navigate(citationTablePath(file.id));
            }}
          >
            Citation table
          </Button>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: '40px',
          padding: `0 ${tokens.spacing[4]}`,
          backgroundColor: tokens.colors.surface.subtle,
          borderBottom: `1px solid ${tokens.colors.border.default}`,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
          <Badge variant="neutral">Normal text</Badge>
          <Badge variant="neutral">Lato</Badge>
          <Badge variant="neutral">13.5 pt</Badge>
          <span style={{ width: '1px', height: '16px', backgroundColor: tokens.colors.border.default }} />
          <Button variant="ghost" size="sm" aria-label="Bold">
            <Bold size={14} />
          </Button>
          <Button variant="ghost" size="sm" aria-label="Italic">
            <Italic size={14} />
          </Button>
          <Button variant="ghost" size="sm" aria-label="Underline">
            <Underline size={14} />
          </Button>
          <Button variant="ghost" size="sm" aria-label="Align left">
            <AlignLeft size={14} />
          </Button>
          <span style={{ width: '1px', height: '16px', backgroundColor: tokens.colors.border.default }} />
          <Button
            variant="mint"
            size="sm"
            onClick={() => {
              void navigate(citationTablePath(file.id));
            }}
          >
            Cite paper
          </Button>
        </div>

        <Button
          variant={isAiOpen ? 'primary' : 'secondary'}
          size="sm"
          icon={<Sparkles size={14} />}
          onClick={() => {
            setIsAiOpen((prev) => !prev);
          }}
        >
          AI Assistant
        </Button>
      </div>

      <div
        style={{
          display: 'flex',
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        <aside
          aria-label="Document outline"
          style={{
            width: '216px',
            flexShrink: 0,
            overflowY: 'auto',
            padding: tokens.spacing[4],
            backgroundColor: tokens.colors.surface.white,
            borderRight: `1px solid ${tokens.colors.border.default}`,
            display: 'flex',
            flexDirection: 'column',
            gap: tokens.spacing[3],
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.xs.fontSize,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.muted,
                letterSpacing: '0.04em',
              }}
            >
              OUTLINE
            </span>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.xs.fontSize,
                color: tokens.colors.text.muted,
              }}
            >
              6 sections
            </span>
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
            {OUTLINE_ITEMS.map((item) => {
              const active = activeOutline === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setActiveOutline(item);
                  }}
                  style={{
                    textAlign: 'left',
                    padding: `${tokens.spacing[2]} ${tokens.spacing[2]}`,
                    borderRadius: tokens.radius.control,
                    border: 'none',
                    backgroundColor: active ? tokens.colors.surface.mint : tokens.colors.border.transparent,
                    color: active ? tokens.colors.brand.inkOnMint : tokens.colors.text.secondary,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.xs.fontSize,
                    lineHeight: tokens.typeScale.xs.lineHeight,
                    fontWeight: active ? tokens.fontWeight.bold : tokens.fontWeight.regular,
                    cursor: 'pointer',
                  }}
                >
                  {item}
                </button>
              );
            })}
          </nav>
        </aside>

        <main
          aria-label="Manuscript canvas"
          style={{
            flex: 1,
            minWidth: 0,
            overflowY: 'auto',
            padding: tokens.spacing[6],
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          {mode === 'typst' ? (
            <div
              style={{
                width: '100%',
                maxWidth: '680px',
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[3],
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: tokens.typeScale.xs.fontSize, fontWeight: tokens.fontWeight.bold, color: tokens.colors.text.secondary }}>
                  Typst Source
                </span>
                <Badge variant="mint">Live syntax ready</Badge>
              </div>
              <textarea
                aria-label="Typst source editor"
                value={file.typstSource}
                onChange={(e) => {
                  updateDocumentContent(file.id, { typstSource: e.target.value });
                }}
                style={{
                  width: '100%',
                  minHeight: '560px',
                  padding: tokens.spacing[6],
                  borderRadius: tokens.radius.none,
                  border: `1px solid ${tokens.colors.border.default}`,
                  backgroundColor: tokens.colors.surface.white,
                  color: tokens.colors.text.primary,
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.smRelaxed.fontSize,
                  lineHeight: tokens.typeScale.baseRelaxed.lineHeight,
                  resize: 'vertical',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          ) : (
            <article
              aria-label="Document sheet"
              style={{
                width: '100%',
                maxWidth: '680px',
                minHeight: '780px',
                padding: '48px 56px',
                borderRadius: tokens.radius.none,
                backgroundColor: tokens.colors.surface.white,
                border: `1px solid ${tokens.colors.border.default}`,
                boxShadow: tokens.shadow.control,
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[4],
                boxSizing: 'border-box',
              }}
            >
              <h1
                style={{
                  margin: 0,
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.h1.fontSize,
                  lineHeight: tokens.typeScale.h1.lineHeight,
                  fontWeight: tokens.fontWeight.bold,
                  color: tokens.colors.text.primary,
                }}
              >
                {file.title.replace(/\.(docx|typ|tex|md)$/i, '')}: A Comparative Study
              </h1>
              <p
                style={{
                  margin: 0,
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.xs.fontSize,
                  color: tokens.colors.text.secondary,
                }}
              >
                {file.authors} · {file.affiliation}
              </p>

              <section style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
                <h2 style={{ margin: 0, fontSize: tokens.typeScale.lg.fontSize, fontWeight: tokens.fontWeight.bold }}>
                  Abstract
                </h2>
                <p style={{ margin: 0, fontSize: tokens.typeScale.baseRelaxed.fontSize, lineHeight: tokens.typeScale.baseRelaxed.lineHeight, color: tokens.colors.text.primary }}>
                  {file.abstract}
                </p>
              </section>

              <section style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
                <h2 style={{ margin: 0, fontSize: tokens.typeScale.lg.fontSize, fontWeight: tokens.fontWeight.bold }}>
                  1. Introduction
                </h2>
                <p style={{ margin: 0, fontSize: tokens.typeScale.baseRelaxed.fontSize, lineHeight: tokens.typeScale.baseRelaxed.lineHeight, color: tokens.colors.text.primary }}>
                  Emergency department triage requires rapid synthesis of evolving clinical guidelines alongside patient-specific vitals.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCitation('Vaswani et al. (2017)');
                    }}
                    style={{
                      display: 'inline',
                      border: 'none',
                      padding: '1px 4px',
                      borderRadius: tokens.radius.highlight,
                      backgroundColor: tokens.colors.surface.mint,
                      color: tokens.colors.brand.inkOnMint,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.baseRelaxed.fontSize,
                      cursor: 'pointer',
                    }}
                  >
                    Self-attention mechanisms allow transformer architectures to model long-range dependencies across heterogeneous clinical notes without recurrent bottlenecks (Vaswani et al., 2017)
                  </button>
                  .
                </p>
              </section>

              <section style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h2 style={{ margin: 0, fontSize: tokens.typeScale.md.fontSize, fontWeight: tokens.fontWeight.bold }}>
                    2.1 Retrieval-Augmented Generation
                  </h2>
                  <Badge variant="mint">Scoped to AI Assistant</Badge>
                </div>
                <p style={{ margin: 0, fontSize: tokens.typeScale.baseRelaxed.fontSize, lineHeight: tokens.typeScale.baseRelaxed.lineHeight, color: tokens.colors.text.primary }}>
                  Grounding generation in external corpora mitigates factual drift.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCitation('Lewis et al. (2020)');
                    }}
                    style={{
                      display: 'inline',
                      border: 'none',
                      padding: '1px 4px',
                      borderRadius: tokens.radius.highlight,
                      backgroundColor: tokens.colors.surface.risk,
                      color: tokens.colors.text.risk,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.baseRelaxed.fontSize,
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    {ragParagraph}
                  </button>
                </p>
              </section>

              <section style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
                <h2 style={{ margin: 0, fontSize: tokens.typeScale.md.fontSize, fontWeight: tokens.fontWeight.bold }}>
                  2.2 Clinical Decision Support
                </h2>
                <p style={{ margin: 0, fontSize: tokens.typeScale.baseRelaxed.fontSize, lineHeight: tokens.typeScale.baseRelaxed.lineHeight, color: tokens.colors.text.primary }}>
                  Prior clinical NLP systems prioritized structured ontology mapping over open-ended synthesis.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCitation('Singhal et al. (2023)');
                    }}
                    style={{
                      display: 'inline',
                      border: 'none',
                      padding: '1px 4px',
                      borderRadius: tokens.radius.highlight,
                      backgroundColor: tokens.colors.surface.mint,
                      color: tokens.colors.brand.inkOnMint,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.baseRelaxed.fontSize,
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    Instruction-tuned medical models achieve expert-level accuracy on standardized licensing exams when paired with chain-of-thought prompting (Singhal et al., 2023)
                  </button>
                  , yet prospective bedside trials remain limited by auditability requirements.
                </p>
              </section>
            </article>
          )}
        </main>

        {isAiOpen && (
          <aside
            aria-label="AI Assistant sidebar"
            style={{
              width: '320px',
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: tokens.colors.surface.white,
              borderLeft: `1px solid ${tokens.colors.border.default}`,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`,
                borderBottom: `1px solid ${tokens.colors.border.default}`,
              }}
            >
              <Badge variant="mint">Sec 2.1 · {selectedCitation}</Badge>
              <Button
                variant="ghost"
                size="sm"
                icon={<Plus size={14} />}
                onClick={() => {
                  setMessages(INITIAL_MESSAGES);
                }}
              >
                New
              </Button>
            </div>

            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: tokens.spacing[4],
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[3],
              }}
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: tokens.spacing[2],
                    padding: tokens.spacing[3],
                    borderRadius: tokens.radius.card,
                    backgroundColor:
                      msg.role === 'user' ? tokens.colors.brand.primary : tokens.colors.surface.subtle,
                    color:
                      msg.role === 'user' ? tokens.colors.text.inverse : tokens.colors.text.primary,
                    border:
                      msg.role === 'user' ? 'none' : `1px solid ${tokens.colors.border.default}`,
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.xs.fontSize,
                      lineHeight: tokens.typeScale.sm.lineHeight,
                    }}
                  >
                    {msg.text}
                  </p>
                  {msg.suggestion && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: tokens.spacing[2],
                        padding: tokens.spacing[3],
                        borderRadius: tokens.radius.control,
                        backgroundColor: tokens.colors.surface.white,
                        border: `1px solid ${tokens.colors.border.default}`,
                      }}
                    >
                      <span
                        style={{
                          fontSize: tokens.typeScale.xs.fontSize,
                          fontWeight: tokens.fontWeight.bold,
                          color: tokens.colors.brand.primary,
                        }}
                      >
                        Suggested revision (62% similarity)
                      </span>
                      <p
                        style={{
                          margin: 0,
                          fontSize: tokens.typeScale.xs.fontSize,
                          lineHeight: tokens.typeScale.xs.lineHeight,
                          color: tokens.colors.text.secondary,
                        }}
                      >
                        {msg.suggestion}
                      </p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
                        <Button
                          variant="primary"
                          size="sm"
                          icon={appliedSuggestion ? <Check size={12} /> : undefined}
                          onClick={() => {
                            if (msg.suggestion) {
                              setRagParagraph(msg.suggestion);
                              setAppliedSuggestion(true);
                            }
                          }}
                        >
                          {appliedSuggestion ? 'Applied' : 'Apply to selection'}
                        </Button>
                        <Button variant="secondary" size="sm" icon={<Copy size={12} />}>
                          Copy
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleSendChat}
              style={{
                padding: tokens.spacing[3],
                borderTop: `1px solid ${tokens.colors.border.default}`,
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[2],
              }}
            >
              <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.muted }}>
                {activeOutline} · Paragraph 1
              </span>
              {chatError && <ErrorState title="Empty prompt" description={chatError} />}
              <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
                <input
                  type="text"
                  aria-label="Ask AI Assistant"
                  placeholder="Ask about citations or revise..."
                  value={chatInput}
                  onChange={(e) => {
                    setChatInput(e.target.value);
                    if (chatError) setChatError(null);
                  }}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: '32px',
                    padding: `0 ${tokens.spacing[3]}`,
                    borderRadius: tokens.radius.control,
                    border: `1px solid ${tokens.colors.border.default}`,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.xs.fontSize,
                    outline: 'none',
                  }}
                />
                <Button type="submit" variant="primary" size="sm" icon={<Send size={12} />}>
                  Send
                </Button>
              </div>
            </form>
          </aside>
        )}
      </div>

      <Modal
        open={isExportOpen}
        title="Export manuscript"
        onClose={() => {
          setIsExportOpen(false);
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}>
          <p style={{ margin: 0, fontSize: tokens.typeScale.sm.fontSize, color: tokens.colors.text.secondary }}>
            Choose an export format for {file.title}:
          </p>
          <div style={{ display: 'flex', gap: tokens.spacing[2] }}>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setIsExportOpen(false);
              }}
            >
              Word (.docx)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsExportOpen(false);
              }}
            >
              Typst (.typ)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsExportOpen(false);
              }}
            >
              PDF
            </Button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="ghost"
              size="sm"
              icon={<ArrowLeft size={14} />}
              onClick={() => {
                setIsExportOpen(false);
              }}
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
