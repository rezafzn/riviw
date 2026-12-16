import { useRef, useState, type ChangeEvent, type DragEvent, type SyntheticEvent } from 'react';
import { Cloud, FileCode2, FileText, Plus, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  ErrorState,
  LoadingState,
  Modal,
  TextInput,
  WorkspaceLayout,
  editorPath,
  tokens,
  useFolioStore,
  type CitationStyle,
} from '../../platform';

const SUPPORTED_EXTENSIONS = ['.docx', '.typ', '.tex', '.md'];

function isSupportedFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return SUPPORTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function OpenManuscriptPage() {
  const navigate = useNavigate();
  const { folders, createDocument } = useFolioStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [isBlankOpen, setIsBlankOpen] = useState(false);
  const [blankTitle, setBlankTitle] = useState('');

  const handleFileImport = (file: File | undefined) => {
    if (!file) return;
    if (!isSupportedFile(file.name)) {
      setImportError(`Unsupported file "${file.name}". Drop a .docx, .typ, .tex, or .md file.`);
      return;
    }
    setImportError(null);
    setIsImporting(true);
    const created = createDocument({
      title: file.name,
      folder: folders[0]?.name ?? 'Clinical RAG',
      style: file.name.endsWith('.typ') ? 'IEEE' : 'APA 7th Edition',
    });
    setIsImporting(false);
    void navigate(editorPath(created.id));
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileImport(e.dataTransfer.files[0]);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFileImport(e.target.files?.[0]);
  };

  const handleTemplateLaunch = (title: string, style: CitationStyle) => {
    const created = createDocument({
      title,
      folder: folders[0]?.name ?? 'Clinical RAG',
      style,
    });
    void navigate(editorPath(created.id));
  };

  const handleCreateBlank = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const created = createDocument({
      title: blankTitle.trim() || 'Untitled Manuscript.docx',
      folder: folders[0]?.name ?? 'Clinical RAG',
      style: 'APA 7th Edition',
    });
    setIsBlankOpen(false);
    setBlankTitle('');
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
        <header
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
              Open a manuscript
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
              Import local files, start from a Typst template, or pull a draft from your connected research libraries.
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            icon={<Plus size={16} />}
            onClick={() => {
              setIsBlankOpen(true);
            }}
          >
            Blank document
          </Button>
        </header>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => {
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: tokens.spacing[4],
            padding: tokens.spacing[8],
            borderRadius: tokens.radius.panel,
            border: `2px dashed ${isDragging ? tokens.colors.brand.primary : tokens.colors.border.default}`,
            backgroundColor: isDragging ? tokens.colors.surface.mint75 : tokens.colors.surface.subtle,
            transition: `background-color ${tokens.motion.fast}, border-color ${tokens.motion.fast}`,
          }}
        >
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: tokens.radius.card,
              backgroundColor: tokens.colors.surface.mint,
              color: tokens.colors.brand.primary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Upload size={20} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
            <h2
              style={{
                margin: 0,
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.lg.fontSize,
                lineHeight: tokens.typeScale.lg.lineHeight,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.primary,
              }}
            >
              Drop .docx, .typ, .tex, or Markdown files here
            </h2>
            <p
              style={{
                margin: 0,
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.sm.fontSize,
                lineHeight: tokens.typeScale.sm.lineHeight,
                color: tokens.colors.text.secondary,
              }}
            >
              Folio automatically extracts inline citations and matches them against your Mendeley library.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            aria-label="Upload manuscript file"
            accept=".docx,.typ,.tex,.md"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />

          <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[3] }}>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                fileInputRef.current?.click();
              }}
            >
              Browse local files
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                handleTemplateLaunch('Mendeley Imported Draft.docx', 'APA 7th Edition');
              }}
            >
              Import from Mendeley
            </Button>
          </div>
        </div>

        {isImporting && <LoadingState label="Importing manuscript and extracting citations..." />}

        {importError && (
          <ErrorState
            title="Import failed"
            description={importError}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setImportError(null);
                }}
              >
                Dismiss
              </Button>
            }
          />
        )}

        <section style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}>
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
            Quick-start templates &amp; connected sources
          </h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: tokens.spacing[4],
            }}
          >
            <button
              type="button"
              onClick={() => {
                handleTemplateLaunch('IEEE Two-Column Paper.typ', 'IEEE');
              }}
              style={{
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[3],
                padding: tokens.spacing[5],
                borderRadius: tokens.radius.panel,
                backgroundColor: tokens.colors.surface.white,
                border: `1px solid ${tokens.colors.border.default}`,
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <FileCode2 size={20} style={{ color: tokens.colors.brand.primary }} />
                <Badge variant="neutral">Typst</Badge>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                <strong
                  style={{
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.base.fontSize,
                    lineHeight: tokens.typeScale.base.lineHeight,
                    color: tokens.colors.text.primary,
                  }}
                >
                  IEEE Two-Column Paper
                </strong>
                <span
                  style={{
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.xs.fontSize,
                    lineHeight: tokens.typeScale.xs.lineHeight,
                    color: tokens.colors.text.secondary,
                  }}
                >
                  Preconfigured margins, abstract block, and live BibTeX compile.
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                handleTemplateLaunch('Clinical Study Manuscript.docx', 'APA 7th Edition');
              }}
              style={{
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[3],
                padding: tokens.spacing[5],
                borderRadius: tokens.radius.panel,
                backgroundColor: tokens.colors.surface.white,
                border: `1px solid ${tokens.colors.border.default}`,
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <FileText size={20} style={{ color: tokens.colors.brand.primary }} />
                <Badge variant="neutral">APA 7th</Badge>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                <strong
                  style={{
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.base.fontSize,
                    lineHeight: tokens.typeScale.base.lineHeight,
                    color: tokens.colors.text.primary,
                  }}
                >
                  Clinical Study Manuscript
                </strong>
                <span
                  style={{
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.xs.fontSize,
                    lineHeight: tokens.typeScale.xs.lineHeight,
                    color: tokens.colors.text.secondary,
                  }}
                >
                  Standard 1-inch margins with structured Methods &amp; Ethics sections.
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                handleTemplateLaunch('Mendeley Cloud Draft.docx', 'APA 7th Edition');
              }}
              style={{
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[3],
                padding: tokens.spacing[5],
                borderRadius: tokens.radius.panel,
                backgroundColor: tokens.colors.surface.white,
                border: `1px solid ${tokens.colors.border.default}`,
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <Cloud size={20} style={{ color: tokens.colors.brand.primary }} />
                <Badge variant="mint">Connected</Badge>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                <strong
                  style={{
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.base.fontSize,
                    lineHeight: tokens.typeScale.base.lineHeight,
                    color: tokens.colors.text.primary,
                  }}
                >
                  Mendeley Cloud Drafts
                </strong>
                <span
                  style={{
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.xs.fontSize,
                    lineHeight: tokens.typeScale.xs.lineHeight,
                    color: tokens.colors.text.secondary,
                  }}
                >
                  Sync 4 annotated PDFs and linked bibliography groups.
                </span>
              </div>
            </button>
          </div>
        </section>
      </div>

      <Modal
        open={isBlankOpen}
        title="Blank document"
        onClose={() => {
          setIsBlankOpen(false);
        }}
      >
        <form
          onSubmit={handleCreateBlank}
          style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[4] }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontSize: tokens.typeScale.xs.fontSize, fontWeight: tokens.fontWeight.bold }}>
            Document title
            <TextInput
              placeholder="e.g. Untitled Manuscript.docx"
              value={blankTitle}
              onChange={(e) => {
                setBlankTitle(e.target.value);
              }}
            />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: tokens.spacing[2] }}>
            <Button
              variant="secondary"
              onClick={() => {
                setIsBlankOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create
            </Button>
          </div>
        </form>
      </Modal>
    </WorkspaceLayout>
  );
}
