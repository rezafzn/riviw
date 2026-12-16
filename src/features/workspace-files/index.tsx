import { useState, type SyntheticEvent } from 'react';
import { ArrowRight, FileText, Plus, Sparkles, Table2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  EmptyState,
  ErrorState,
  Modal,
  SearchInput,
  TextInput,
  WorkspaceLayout,
  citationTablePath,
  editorPath,
  tokens,
  useFolioStore,
  type CitationStyle,
} from '../../platform';

export function WorkspaceFilesPage() {
  const navigate = useNavigate();
  const { files, folders, citations, activeDocId, createDocument } = useFolioStore();
  const [filterQuery, setFilterQuery] = useState('');
  const [prompt, setPrompt] = useState('');
  const [promptError, setPromptError] = useState<string | null>(null);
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

  const handleAskSubmit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) {
      setPromptError('Enter a question or @Paper mention before asking Folio AI.');
      return;
    }
    setPromptError(null);
    setSynthesisAnswer(
      `Across ${String(files.length)} manuscripts and ${String(citations.length)} saved citations: "${trimmed}" aligns with your Clinical RAG findings (Lewis et al., 2020; Singhal et al., 2023).`,
    );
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
              backgroundColor: tokens.colors.surface.white,
              border: `1px solid ${tokens.colors.border.default}`,
              boxShadow: tokens.shadow.card,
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
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
                <Sparkles size={18} style={{ color: tokens.colors.brand.primary }} />
                <h2
                  style={{
                    margin: 0,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.xl.fontSize,
                    lineHeight: tokens.typeScale.xl.lineHeight,
                    fontWeight: tokens.fontWeight.bold,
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
                  color: tokens.colors.text.muted,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {files.length} documents &amp; {citations.length} saved citations indexed
              </span>
            </div>

            <form
              onSubmit={handleAskSubmit}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: tokens.spacing[2],
                height: '48px',
                padding: `0 ${tokens.spacing[2]}`,
                borderRadius: tokens.radius.panel,
                backgroundColor: tokens.colors.surface.subtle,
                border: `1px solid ${tokens.colors.border.default}`,
              }}
            >
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setPrompt((prev) => (prev ? `${prev} @Paper ` : '@Paper '));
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
                  setPrompt(e.target.value);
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
                  fontSize: tokens.typeScale.sm.fontSize,
                  outline: 'none',
                }}
              />
              <Button type="submit" variant="primary" size="sm" icon={<ArrowRight size={14} />}>
                Ask
              </Button>
            </form>

            {promptError && (
              <ErrorState
                title="Empty prompt"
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
                  color: tokens.colors.text.muted,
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
                    <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.bold }}>
                      Document
                    </th>
                    <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.bold }}>
                      Folder
                    </th>
                    <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.bold }}>
                      Style
                    </th>
                    <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.bold }}>
                      Length
                    </th>
                    <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.bold }}>
                      Updated
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFiles.map((file) => (
                    <tr
                      key={file.id}
                      onClick={() => {
                        void navigate(editorPath(file.id));
                      }}
                      style={{
                        borderBottom: `1px solid ${tokens.colors.border.default}`,
                        cursor: 'pointer',
                      }}
                    >
                      <td style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, color: tokens.colors.text.primary, fontWeight: tokens.fontWeight.bold }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: tokens.spacing[2] }}>
                          <FileText size={16} style={{ color: tokens.colors.brand.primary, flexShrink: 0 }} />
                          <span>{file.title}</span>
                        </span>
                      </td>
                      <td style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, color: tokens.colors.text.secondary }}>
                        {file.folder}
                      </td>
                      <td style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, color: tokens.colors.text.secondary }}>
                        {file.style === 'APA 7th Edition' ? 'APA 7th' : file.style}
                      </td>
                      <td
                        style={{
                          padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`,
                          color: tokens.colors.text.secondary,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {file.wordCount.toLocaleString()} words · {file.citationsCount} cites
                      </td>
                      <td style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, color: tokens.colors.text.muted }}>
                        {file.updatedAt}
                      </td>
                    </tr>
                  ))}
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
