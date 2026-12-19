import { useState, type SyntheticEvent } from 'react';
import { ArrowUp, FileText, Plus, Sparkles, Table2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  SearchInput,
  TextInput,
  WorkspaceLayout,
  citationTablePath,
  editorPath,
  synthesizeWorkspace,
  tokens,
  useFolioStore,
  type CitationStyle,
} from '../../platform';

export function WorkspaceFilesPage() {
  const navigate = useNavigate();
  const { files, folders, citations, activeDocId, createDocument } = useFolioStore();
  const [filterQuery, setFilterQuery] = useState('');
  const [prompt, setPrompt] = useState('');
  const [isMentionOpen, setIsMentionOpen] = useState(false);
  const [promptError, setPromptError] = useState<string | null>(null);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthesisAnswer, setSynthesisAnswer] = useState<string | null>(null);
  const [isNewDocOpen, setIsNewDocOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newFolder, setNewFolder] = useState(folders[0]?.name ?? 'Clinical RAG');
  const [newStyle, setNewStyle] = useState<CitationStyle>('APA 7th Edition');

  const normalizedQuery = filterQuery.trim().toLowerCase();
  const filteredFiles = files.filter(
    (file) =>
      file.title.toLowerCase().includes(normalizedQuery) ||
      file.folder.toLowerCase().includes(normalizedQuery) ||
      file.style.toLowerCase().includes(normalizedQuery),
  );

  const handleAskSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) {
      setPromptError('Enter a question or @Paper mention before asking Folio AI.');
      return;
    }
    setPromptError(null);
    setSynthesisAnswer(null);
    setIsSynthesizing(true);
    try {
      const result = await synthesizeWorkspace({
        prompt: trimmed,
        manuscripts: files.map((f) => ({
          id: f.id,
          title: f.title,
          abstract: f.abstract,
          style: f.style,
        })),
        citations: citations.map((c) => ({
          id: c.id,
          title: c.title,
          authors: c.authors,
          year: c.year,
        })),
      });
      setSynthesisAnswer(result.answer);
    } catch (err) {
      setPromptError(err instanceof Error ? err.message : 'Folio AI synthesis request failed.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleCreateDocument = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const created = createDocument({
      title: newTitle || 'Untitled Manuscript.docx',
      folder: newFolder,
      style: newStyle,
    });
    setIsNewDocOpen(false);
    setNewTitle('');
    void navigate(editorPath(created.id));
  };

  return (
    <WorkspaceLayout>
      <div
        style={{
          maxWidth: '992px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: tokens.spacing[6],
        }}
      >
        <section
          aria-label="Folio AI assistant"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: tokens.spacing[3],
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: tokens.spacing[4],
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
              <h1
                style={{
                  margin: 0,
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.h2.fontSize,
                  lineHeight: tokens.typeScale.h2.lineHeight,
                  fontWeight: tokens.fontWeight.bold,
                  letterSpacing: '-0.2px',
                  color: tokens.colors.text.primary,
                }}
              >
                Good morning, Dr. Vance
              </h1>
              <p
                style={{
                  margin: 0,
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.smRelaxed.fontSize,
                  lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                  color: tokens.colors.text.secondary,
                }}
              >
                Ask Folio AI across your manuscripts and Mendeley library, or open a document below.
              </p>
            </div>

            <Button
              variant="primary"
              size="sm"
              icon={<Plus size={16} />}
              onClick={() => {
                setIsNewDocOpen(true);
              }}
            >
              New document
            </Button>
          </div>

          <div
            style={{
              borderRadius: tokens.radius.prompt,
              backgroundColor: tokens.colors.surface.subtle,
              padding: `${tokens.spacing[4]} ${tokens.spacing[5]}`,
              display: 'flex',
              flexDirection: 'column',
              gap: tokens.spacing[3],
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: tokens.spacing[4],
                padding: `0 ${tokens.spacing[1]}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
                <Sparkles size={20} style={{ color: tokens.colors.brand.primary }} />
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
                  What are we working on today?
                </h2>
              </div>
              <span
                style={{
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.smRelaxed.fontSize,
                  lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                  color: tokens.colors.text.secondary,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {files.length} documents &amp; {citations.length} saved citations indexed
              </span>
            </div>

            <div style={{ position: 'relative' }}>
              <form
                onSubmit={(e) => {
                  void handleAskSubmit(e);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  height: '48px',
                  padding: '8px 8px 8px 10px',
                  borderRadius: tokens.radius.pill,
                  backgroundColor: tokens.colors.surface.white,
                  boxShadow: tokens.shadow.card,
                  boxSizing: 'border-box',
                }}
              >
                <Button
                  variant="mint"
                  size="sm"
                  shape="pill"
                  onClick={() => {
                    setPrompt((prev) => (prev ? `${prev} @` : '@'));
                    setIsMentionOpen((prev) => !prev);
                    setPromptError(null);
                  }}
                >
                  @ Paper
                </Button>
                <input
                  type="text"
                  aria-label="Ask Folio AI"
                  value={prompt}
                  onChange={(e) => {
                    const next = e.target.value;
                    setPrompt(next);
                    setIsMentionOpen(next.endsWith('@'));
                    if (promptError) setPromptError(null);
                  }}
                  placeholder="Ask a question, pull a quote, or type @ to link a source..."
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: '32px',
                    border: 'none',
                    backgroundColor: tokens.colors.border.transparent,
                    color: tokens.colors.text.primary,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.base.fontSize,
                    outline: 'none',
                  }}
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  shape="pill"
                  disabled={isSynthesizing}
                  icon={<ArrowUp size={16} />}
                  iconPosition="right"
                  style={{
                    paddingLeft: tokens.spacing[4],
                    paddingRight: tokens.spacing[4],
                    fontSize: tokens.typeScale.base.fontSize,
                    lineHeight: tokens.typeScale.base.lineHeight,
                    fontWeight: tokens.fontWeight.bold,
                    gap: '6px',
                  }}
                >
                  {isSynthesizing ? 'Asking...' : 'Ask'}
                </Button>
              </form>

              {isMentionOpen && (
                <div
                  role="listbox"
                  aria-label="Paper mentions"
                  style={{
                    position: 'absolute',
                    top: '56px',
                    left: '0',
                    zIndex: 20,
                    width: '420px',
                    maxWidth: '100%',
                    borderRadius: tokens.radius.card,
                    backgroundColor: tokens.colors.surface.white,
                    border: `1px solid ${tokens.colors.border.default}`,
                    boxShadow: tokens.shadow.card,
                    padding: tokens.spacing[2],
                    display: 'flex',
                    flexDirection: 'column',
                    gap: tokens.spacing[1],
                  }}
                >
                  {citations.map((paper) => {
                    const firstAuthor = paper.authors.split(',')[0] ?? paper.authors;
                    const mentionLabel = `${firstAuthor} et al. (${String(paper.year)})`;
                    return (
                      <button
                        key={paper.id}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onClick={() => {
                          setPrompt((prev) => `${prev.replace(/@\s*$/, '')}@${mentionLabel} `);
                          setIsMentionOpen(false);
                        }}
                        style={{
                          textAlign: 'left',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '2px',
                          padding: `${tokens.spacing[2]} ${tokens.spacing[3]}`,
                          borderRadius: tokens.radius.control,
                          border: 'none',
                          backgroundColor: tokens.colors.border.transparent,
                          cursor: 'pointer',
                          fontFamily: tokens.fontFamily,
                        }}
                      >
                        <span style={{ fontSize: tokens.typeScale.xs.fontSize, fontWeight: tokens.fontWeight.bold, color: tokens.colors.text.primary }}>
                          {paper.title}
                        </span>
                        <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                          @{mentionLabel} · {paper.shortVenue}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {isSynthesizing && <LoadingState label="Synthesizing across workspace..." />}

            {promptError && (
              <ErrorState
                title="AI synthesis error"
                description={promptError}
              />
            )}

            {synthesisAnswer && (
              <div
                role="region"
                aria-label="AI synthesis"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: tokens.spacing[3],
                  padding: tokens.spacing[3],
                  borderRadius: tokens.radius.card,
                  backgroundColor: tokens.colors.surface.mint,
                  color: tokens.colors.brand.inkOnMint,
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.sm.fontSize,
                    lineHeight: tokens.typeScale.sm.lineHeight,
                  }}
                >
                  {synthesisAnswer}
                </p>
                <button
                  type="button"
                  aria-label="Dismiss synthesis"
                  onClick={() => {
                    setSynthesisAnswer(null);
                  }}
                  style={{
                    border: 'none',
                    backgroundColor: tokens.colors.border.transparent,
                    color: tokens.colors.brand.inkOnMint,
                    cursor: 'pointer',
                    padding: tokens.spacing[1],
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>
        </section>

        <section
          aria-label="Research files"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: tokens.spacing[3],
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: tokens.spacing[4],
            }}
          >
            <div style={{ display: 'flex', alignItems: 'baseline', gap: tokens.spacing[2] }}>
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
                Recent files
              </h2>
              <span
                style={{
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.xs.fontSize,
                  lineHeight: tokens.typeScale.xs.lineHeight,
                  color: tokens.colors.text.secondary,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {filteredFiles.length} documents
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
              <SearchInput
                aria-label="Filter files"
                placeholder="Filter files..."
                value={filterQuery}
                onChange={(e) => {
                  setFilterQuery(e.target.value);
                }}
              />
              <Button
                variant="secondary"
                size="sm"
                icon={<Table2 size={16} />}
                onClick={() => {
                  void navigate(citationTablePath(activeDocId));
                }}
              >
                Citation table
              </Button>
            </div>
          </div>

          {filteredFiles.length === 0 ? (
            <EmptyState
              title="No matching manuscripts"
              description="Try clearing your search filter or create a new manuscript."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setFilterQuery('');
                  }}
                >
                  Clear filter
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
                  lineHeight: tokens.typeScale.sm.lineHeight,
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
                    <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>
                      Document
                    </th>
                    <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>
                      Folder
                    </th>
                    <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>
                      Style
                    </th>
                    <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular, textAlign: 'right' }}>
                      Length
                    </th>
                    <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular, textAlign: 'right' }}>
                      Updated
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFiles.map((file, index) => {
                    const isActiveDoc = file.id === activeDocId;
                    return (
                      <tr
                        key={file.id}
                        onClick={() => {
                          void navigate(editorPath(file.id));
                        }}
                        style={{
                          borderTop: index === 0 ? 'none' : `1px solid ${tokens.colors.border.default}`,
                          cursor: 'pointer',
                        }}
                      >
                        <td
                          style={{
                            padding: `${tokens.spacing[4]} ${tokens.spacing[4]}`,
                            color: isActiveDoc ? tokens.colors.brand.primary : tokens.colors.text.primary,
                            fontSize: isActiveDoc ? tokens.typeScale.sm.fontSize : tokens.typeScale.base.fontSize,
                            lineHeight: isActiveDoc ? tokens.typeScale.sm.lineHeight : tokens.typeScale.baseRelaxed.lineHeight,
                            fontWeight: tokens.fontWeight.regular,
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: tokens.spacing[2] }}>
                            <FileText
                              size={18}
                              style={{
                                color: isActiveDoc ? tokens.colors.brand.primary : tokens.colors.text.secondary,
                                flexShrink: 0,
                              }}
                            />
                            <span>{file.title}</span>
                          </span>
                        </td>
                        <td style={{ padding: `${tokens.spacing[4]} ${tokens.spacing[4]}`, color: tokens.colors.text.secondary }}>
                          {file.folder}
                        </td>
                        <td style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}` }}>
                          <Badge variant={file.style === 'APA 7th Edition' ? 'mint' : 'neutral'}>
                            {file.style === 'APA 7th Edition' ? 'APA 7th' : file.style}
                          </Badge>
                        </td>
                        <td
                          style={{
                            padding: `${tokens.spacing[4]} ${tokens.spacing[4]}`,
                            color: tokens.colors.text.secondary,
                            fontSize: tokens.typeScale.xs.fontSize,
                            lineHeight: tokens.typeScale.xs.lineHeight,
                            textAlign: 'right',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {file.wordCount.toLocaleString()} words · {file.citationsCount} cites
                        </td>
                        <td
                          style={{
                            padding: `${tokens.spacing[4]} ${tokens.spacing[4]}`,
                            color: tokens.colors.text.secondary,
                            textAlign: 'right',
                          }}
                        >
                          {file.updatedAt}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <Modal
        open={isNewDocOpen}
        title="New manuscript"
        onClose={() => {
          setIsNewDocOpen(false);
        }}
      >
        <form
          onSubmit={handleCreateDocument}
          style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[4] }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontSize: tokens.typeScale.xs.fontSize, fontWeight: tokens.fontWeight.bold }}>
            Title
            <TextInput
              placeholder="e.g. Clinical Triage Study.docx"
              value={newTitle}
              onChange={(e) => {
                setNewTitle(e.target.value);
              }}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontSize: tokens.typeScale.xs.fontSize, fontWeight: tokens.fontWeight.bold }}>
            Folder
            <select
              value={newFolder}
              onChange={(e) => {
                setNewFolder(e.target.value);
              }}
              style={{
                height: '36px',
                padding: `0 ${tokens.spacing[3]}`,
                borderRadius: tokens.radius.control,
                border: `1px solid ${tokens.colors.border.default}`,
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.sm.fontSize,
              }}
            >
              {folders.map((folder) => (
                <option key={folder.id} value={folder.name}>
                  {folder.name}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontSize: tokens.typeScale.xs.fontSize, fontWeight: tokens.fontWeight.bold }}>
            Citation style
            <select
              value={newStyle}
              onChange={(e) => {
                setNewStyle(e.target.value as CitationStyle);
              }}
              style={{
                height: '36px',
                padding: `0 ${tokens.spacing[3]}`,
                borderRadius: tokens.radius.control,
                border: `1px solid ${tokens.colors.border.default}`,
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.sm.fontSize,
              }}
            >
              <option value="APA 7th Edition">APA 7th Edition</option>
              <option value="IEEE">IEEE</option>
              <option value="Chicago">Chicago</option>
              <option value="MLA 9th">MLA 9th</option>
            </select>
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: tokens.spacing[2] }}>
            <Button
              variant="secondary"
              onClick={() => {
                setIsNewDocOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create &amp; open
            </Button>
          </div>
        </form>
      </Modal>
    </WorkspaceLayout>
  );
}
