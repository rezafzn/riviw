import { useEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react';
import {
  AlignJustify,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bold,
  Check,
  ChevronDown,
  Code2,
  Columns2,
  Copy,
  Download,
  FilePenLine,
  FilePlus2,
  FileText,
  FolderOpen,
  History,
  Image,
  Italic,
  Library,
  Link2,
  ListOrdered,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Minus,
  PanelLeft,
  PanelRight,
  Plus,
  Quote,
  Redo2,
  RefreshCw,
  Ruler,
  Save,
  ScanSearch,
  SeparatorHorizontal,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  SpellCheck,
  Table2,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  PillToggle,
  ROUTES,
  ResizeHandle,
  SearchInput,
  auditCitation,
  buildBibtexEntry,
  citationTablePath,
  computeTextOverlap,
  countManuscriptWords,
  downloadTextFile,
  editorPath,
  exportCitationsToBibtex,
  extractTypstCitations,
  formatInTextCitation,
  formatReferenceEntry,
  getCitationBibtexKey,
  getTypstSectionBody,
  insertCitationAtKey,
  parseTypstSections,
  removeTypstSection,
  syncTypstPreamble,
  tokens,
  upsertTypstSection,
  useFolioStore,
  usePersistedBoolean,
  usePersistedNumber,
  type CitationFormatOptions,
  type PublicationType,
  type SavedCitation,
} from '../../platform';
import { CitationInspector } from './CitationInspector';
import { compileTypstToPdf, compileTypstToSvg } from './typstCompiler';

import {
  EMPTY_INSPECTOR_ENTRY,
  INITIAL_CLAIMS_BY_CITATION_ID,
  INITIAL_MESSAGES,
  INSPECTOR_DEFAULT_WIDTH,
  INSPECTOR_MAX_WIDTH,
  INSPECTOR_MIN_WIDTH,
  OUTLINE_DEFAULT_WIDTH,
  OUTLINE_ITEMS,
  OUTLINE_MAX_WIDTH,
  OUTLINE_MIN_WIDTH,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
  outlineSectionId,
  resolveInitialClaimForCitation,
  styleKeyToCitationStyle,
  toInspectorEntry,
  type ChatMessage,
  type CitationStyleKey,
  type CiteSubTab,
  type EditorMode,
  type RibbonTab,
  type RightSidebarTab,
  type TypstLayoutMode,
  type UndoParaphraseSnapshot,
} from './editorConstants';

export function DocumentEditorPage() {
  const { docId } = useParams<{ docId: string }>();
  const navigate = useNavigate();
  const {
    files,
    citations,
    createDocument,
    importCitations,
    updateDocumentContent,
    mendeleySyncStatus,
    syncMendeleyLibrary,
    saveWorkspaceToServer,
    workspaceSyncStatus,
    workspaceSyncError,
  } = useFolioStore();
  const file = files.find((f) => f.id === docId) ?? files[0];
  const isSeededDemoDoc = file?.id === 'clinical-triage-rag';

  const [mode, setMode] = useState<EditorMode>('document');
  const [typstLayout, setTypstLayout] = useState<TypstLayoutMode>('split');
  const [typstSplitPercent, setTypstSplitPercent] = usePersistedNumber('folio:ui:typstSplitPercent', 50, 30, 70);
  const [activeTab, setActiveTab] = useState<RibbonTab>('Home');
  const [activeOutline, setActiveOutline] = useState<string>(() =>
    file?.id === 'clinical-triage-rag' ? '2.1 Retrieval-Augmented Generation' : 'Abstract',
  );
  const [isOutlineOpen, setIsOutlineOpen] = usePersistedBoolean('folio:ui:outlineOpen', true);
  const [outlineWidth, setOutlineWidth] = usePersistedNumber(
    'folio:ui:outlineWidth',
    OUTLINE_DEFAULT_WIDTH,
    OUTLINE_MIN_WIDTH,
    OUTLINE_MAX_WIDTH,
  );
  const [isAiOpen, setIsAiOpen] = usePersistedBoolean('folio:ui:inspectorOpen', true);
  const [inspectorWidth, setInspectorWidth] = usePersistedNumber(
    'folio:ui:inspectorWidth',
    INSPECTOR_DEFAULT_WIDTH,
    INSPECTOR_MIN_WIDTH,
    INSPECTOR_MAX_WIDTH,
  );
  const [docZoom, setDocZoom] = usePersistedNumber('folio:ui:docZoom', 100, ZOOM_MIN, ZOOM_MAX);
  const [hasTaggedPassage, setHasTaggedPassage] = useState(true);
  const [rightTab, setRightTab] = useState<RightSidebarTab>('citations');
  const [citeSubTab, setCiteSubTab] = useState<CiteSubTab>('selected');
  const [citationStyleKey, setCitationStyleKey] = useState<CitationStyleKey>('apa7');
  const [activeCiteId, setActiveCiteId] = useState<string>(() =>
    file?.id === 'clinical-triage-rag' ? 'lewis-2020' : '',
  );
  const [citationOptions, setCitationOptions] = useState<CitationFormatOptions>({
    includePageNumber: false,
    page: '',
    suppressAuthor: false,
    prefix: '',
    suffix: '',
  });
  const [claimsByCitationId, setClaimsByCitationId] = useState<Record<string, string>>(
    INITIAL_CLAIMS_BY_CITATION_ID,
  );
  const [paraphrasedIds, setParaphrasedIds] = useState<Partial<Record<string, boolean>>>({});
  const [undoSnapshot, setUndoSnapshot] = useState<UndoParaphraseSnapshot | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isSaveAsOpen, setIsSaveAsOpen] = useState(false);
  const [saveAsTitle, setSaveAsTitle] = useState('');
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [renameTitle, setRenameTitle] = useState('');
  const [fileActionNotice, setFileActionNotice] = useState<string | null>(null);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [isAddingSection, setIsAddingSection] = useState(false);
  const [typstZoom, setTypstZoom] = useState<'fit' | '100%'>('fit');
  const [isCiteModalOpen, setIsCiteModalOpen] = useState(false);
  const [citeModalTab, setCiteModalTab] = useState<'library' | 'new'>('library');
  const [citeModalSearch, setCiteModalSearch] = useState('');
  const [newCiteTitle, setNewCiteTitle] = useState('');
  const [newCiteAuthors, setNewCiteAuthors] = useState('');
  const [newCiteYear, setNewCiteYear] = useState(String(new Date().getFullYear()));
  const [newCiteVenue, setNewCiteVenue] = useState('');
  const [newCiteType, setNewCiteType] = useState<PublicationType>('Journal');
  const [newCiteDoi, setNewCiteDoi] = useState('');
  const [newCiteQuote, setNewCiteQuote] = useState('');
  const [newCitePage, setNewCitePage] = useState('');
  const [newCiteError, setNewCiteError] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState<'us-letter' | 'a4' | 'ieee'>('us-letter');
  const [pageMargin, setPageMargin] = useState<'1in' | '0.5in' | '1.25in'>('1in');
  const [pageColumns, setPageColumns] = useState<'1' | '2'>('1');
  const [lineSpacing, setLineSpacing] = useState<'1.5' | '1.15' | '2.0'>('1.5');
  const [textStyle, setTextStyle] = useState('Normal text');
  const [fontFamily, setFontFamily] = useState('Lato');
  const [fontSize, setFontSize] = useState('13.5 pt');
  const [selectedCitation, setSelectedCitation] = useState<string>('Lewis et al. (2020)');
  const [appliedSuggestionIds, setAppliedSuggestionIds] = useState<Partial<Record<string, boolean>>>({});
  const [copiedSuggestionId, setCopiedSuggestionId] = useState<string | null>(null);
  const typstGridRef = useRef<HTMLDivElement | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [chatInput, setChatInput] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [typstSvg, setTypstSvg] = useState<string>('');
  const [typstStatus, setTypstStatus] = useState<'idle' | 'compiling' | 'ready' | 'error'>('idle');
  const [typstError, setTypstError] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const compileIdRef = useRef(0);

  const activeCitationStyle = styleKeyToCitationStyle(citationStyleKey);
  const inspectorPapers = citations.map(toInspectorEntry);
  const activePaper = inspectorPapers.find((paper) => paper.id === activeCiteId) ?? inspectorPapers[0] ?? EMPTY_INSPECTOR_ENTRY;
  const typstSource = file?.typstSource ?? '';
  const citedKeys = useMemo(() => extractTypstCitations(typstSource), [typstSource]);
  const citedKeySet = useMemo(() => new Set(citedKeys), [citedKeys]);
  const citedLibraryEntries = useMemo(
    () => citations.filter((citation) => citedKeySet.has(getCitationBibtexKey(citation))),
    [citations, citedKeySet],
  );
  const activeCitation = isSeededDemoDoc
    ? (citations.find((citation) => citation.id === activeCiteId) ?? citations[0] ?? null)
    : (citations.find((citation) => citation.id === activeCiteId) ?? citedLibraryEntries[0] ?? null);
  const activeClaimText = activeCitation
    ? (claimsByCitationId[activeCitation.id] ??
      resolveInitialClaimForCitation(activeCitation, typstSource, activeOutline, isSeededDemoDoc))
    : '';
  const ragParagraph =
    claimsByCitationId['lewis-2020'] ?? INITIAL_CLAIMS_BY_CITATION_ID['lewis-2020'] ?? '';
  const vaswaniClaim =
    claimsByCitationId['vaswani-2017'] ?? INITIAL_CLAIMS_BY_CITATION_ID['vaswani-2017'] ?? '';
  const brownClaim =
    claimsByCitationId['brown-2020'] ?? INITIAL_CLAIMS_BY_CITATION_ID['brown-2020'] ?? '';
  const singhalClaim =
    claimsByCitationId['singhal-2023'] ?? INITIAL_CLAIMS_BY_CITATION_ID['singhal-2023'] ?? '';
  const lewisQuote =
    citations
      .find((citation) => citation.id === 'lewis-2020')
      ?.citedSnippets[0]?.quote.replace(/^"|"$/g, '') ?? '';

  const formatCite = (id: string): string => {
    const idx = citations.findIndex((citation) => citation.id === id);
    const citation = idx >= 0 ? citations[idx] : undefined;
    if (!citation) {
      return '';
    }
    return formatInTextCitation(
      citation,
      activeCitationStyle,
      idx + 1,
      id === activeCitation?.id ? citationOptions : undefined,
    );
  };

  const parsedTypst = useMemo(() => parseTypstSections(typstSource), [typstSource]);
  const dynamicTypstSections = parsedTypst.sections.filter((section) => {
    const normalized = section.heading.trim().toLowerCase();
    if (section.level < 2 || normalized === 'abstract') {
      return false;
    }
    if (!isSeededDemoDoc) {
      return true;
    }
    return !OUTLINE_ITEMS.some((item) => item.trim().toLowerCase() === normalized);
  });
  const outlineEntries = isSeededDemoDoc
    ? [
        ...OUTLINE_ITEMS.map((item) => ({
          label: item,
          isSub: item.startsWith('2.1') || item.startsWith('2.2'),
        })),
        ...dynamicTypstSections.map((section) => ({
          label: section.heading,
          isSub: section.level >= 3,
        })),
      ]
    : [
        { label: 'Abstract', isSub: false },
        ...dynamicTypstSections.map((section) => ({
          label: section.heading,
          isSub: section.level >= 3,
        })),
        ...(citedLibraryEntries.length > 0 ? [{ label: 'References', isSub: false }] : []),
      ];
  const effectiveOutline = isSeededDemoDoc
    ? activeOutline
    : outlineEntries.some((entry) => entry.label === activeOutline)
      ? activeOutline
      : 'Abstract';
  const isFocusMode = !isOutlineOpen && !isAiOpen;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        if (e.shiftKey) {
          setIsAiOpen((prev) => !prev);
        } else {
          setIsOutlineOpen((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [setIsAiOpen, setIsOutlineOpen]);

  const bibtexBundle = useMemo(() => exportCitationsToBibtex(citations), [citations]);

  useEffect(() => {
    if (mode !== 'typst' || !typstSource.trim()) {
      return;
    }
    const requestId = compileIdRef.current + 1;
    compileIdRef.current = requestId;
    setTypstStatus('compiling');
    setTypstError(null);
    void compileTypstToSvg(typstSource, bibtexBundle)
      .then((svg) => {
        if (compileIdRef.current !== requestId) return;
        setTypstSvg(svg);
        setTypstStatus('ready');
      })
      .catch((err: unknown) => {
        if (compileIdRef.current !== requestId) return;
        setTypstStatus('error');
        setTypstError(err instanceof Error ? err.message : 'Typst compilation failed.');
      });
  }, [mode, typstSource, bibtexBundle]);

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

  const handleSendChat = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) {
      setChatError('Enter an instruction for the AI Assistant.');
      return;
    }
    setChatError(null);
    setChatInput('');
    const userMessage: ChatMessage = {
      id: `u-${String(Date.now())}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMessage]);
    setIsChatLoading(true);
    try {
      const result = await auditCitation({
        instruction: trimmed,
        mode: 'chat',
        sectionTitle: activeOutline,
        claimText: ragParagraph,
        citation: activeCitation
          ? {
              title: activeCitation.title,
              authors: activeCitation.authors,
              year: activeCitation.year,
              ...(activeCitation.citedSnippets[0]?.quote
                ? { quote: activeCitation.citedSnippets[0].quote.replace(/^"|"$/g, '') }
                : {}),
            }
          : {
              title: activePaper.title,
              authors: activePaper.shortMeta,
              year: 2020,
              quote: activePaper.excerptHighlight,
            },
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${String(Date.now())}`,
          role: 'assistant',
          text: result.reply,
        },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'AI Assistant request failed.');
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleApplyParaphrase = (rewriteText: string) => {
    if (!activeCitation) {
      return;
    }
    const cleanRewrite = rewriteText.trim();
    if (!cleanRewrite) {
      return;
    }
    setUndoSnapshot({
      citationId: activeCitation.id,
      claimText: activeClaimText,
      typstSource: file.typstSource,
      wordCount: file.wordCount,
      citationsCount: file.citationsCount,
    });
    setClaimsByCitationId((prev) => ({
      ...prev,
      [activeCitation.id]: cleanRewrite,
    }));
    setParaphrasedIds((prev) => ({
      ...prev,
      [activeCitation.id]: true,
    }));
    const targetHeading = isSeededDemoDoc
      ? activeOutline && activeOutline !== 'References'
        ? activeOutline
        : '2.1 Retrieval-Augmented Generation'
      : effectiveOutline && effectiveOutline !== 'References' && effectiveOutline !== 'Abstract'
        ? effectiveOutline
        : (dynamicTypstSections[0]?.heading ?? 'Abstract');
    const bibKey = getCitationBibtexKey(activeCitation);
    const marker = `@${bibKey}`;
    const currentBody = getTypstSectionBody(file.typstSource, targetHeading) ?? '';
    const formattedRewrite = cleanRewrite.includes(marker)
      ? cleanRewrite
      : `${cleanRewrite} ${marker}`;
    const nextBody =
      activeClaimText && currentBody.includes(activeClaimText)
        ? currentBody.replace(activeClaimText, cleanRewrite)
        : currentBody.trim()
          ? `${currentBody.trim()}\n\n${formattedRewrite}`
          : formattedRewrite;
    const nextTypst = upsertTypstSection(file.typstSource, targetHeading, nextBody, 2);
    updateDocumentContent(file.id, {
      typstSource: nextTypst,
      wordCount: countManuscriptWords(nextTypst),
      citationsCount: extractTypstCitations(nextTypst).length,
    });
  };

  const handleUndoParaphrase = () => {
    if (!undoSnapshot) {
      return;
    }
    setClaimsByCitationId((prev) => ({
      ...prev,
      [undoSnapshot.citationId]: undoSnapshot.claimText,
    }));
    setParaphrasedIds((prev) => ({
      ...prev,
      [undoSnapshot.citationId]: false,
    }));
    updateDocumentContent(file.id, {
      typstSource: undoSnapshot.typstSource,
      wordCount: undoSnapshot.wordCount,
      citationsCount: undoSnapshot.citationsCount,
    });
    setUndoSnapshot(null);
  };

  const handleInsertCitationKey = (citation: SavedCitation) => {
    const key = getCitationBibtexKey(citation);
    const targetHeading = isSeededDemoDoc
      ? activeOutline && activeOutline !== 'References'
        ? activeOutline
        : '2.1 Retrieval-Augmented Generation'
      : effectiveOutline && effectiveOutline !== 'References' && effectiveOutline !== 'Abstract'
        ? effectiveOutline
        : (dynamicTypstSections[0]?.heading ?? 'Abstract');
    const nextTypst = insertCitationAtKey(file.typstSource, targetHeading, key, {
      ...(citationOptions.suppressAuthor !== undefined
        ? { suppressAuthor: citationOptions.suppressAuthor }
        : {}),
      ...(citationOptions.includePageNumber && citationOptions.page?.trim()
        ? { page: citationOptions.page.trim() }
        : {}),
      ...(citationOptions.prefix?.trim() ? { prefix: citationOptions.prefix.trim() } : {}),
      ...(citationOptions.suffix?.trim() ? { suffix: citationOptions.suffix.trim() } : {}),
    });
    updateDocumentContent(file.id, {
      typstSource: nextTypst,
      wordCount: countManuscriptWords(nextTypst),
      citationsCount: extractTypstCitations(nextTypst).length,
    });
  };

  const handleExportTypstPdf = async () => {
    setIsExportingPdf(true);
    setTypstError(null);
    try {
      const pdfBytes = await compileTypstToPdf(file.typstSource, bibtexBundle);
      if (!pdfBytes) {
        throw new Error('Typst compiler did not return PDF output.');
      }
      if (typeof URL.createObjectURL === 'function') {
        const buffer = new Uint8Array(pdfBytes);
        const blob = new Blob([buffer], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${file.title.replace(/\.(docx|typ|tex|md)$/i, '')}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      setTypstStatus('error');
      setTypstError(err instanceof Error ? err.message : 'Failed to export Typst PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const selectPaperInSidebar = (citationId: string, sectionHeading?: string) => {
    const matched = citations.find((citation) => citation.id === citationId);
    setActiveCiteId(citationId);
    if (matched) {
      const firstAuthor = matched.authors.split(',')[0]?.trim() || matched.authors;
      setSelectedCitation(`${firstAuthor} (${String(matched.year)})`);
    }
    if (sectionHeading) {
      setActiveOutline(sectionHeading);
    }
    setRightTab('citations');
    setCiteSubTab('selected');
    setIsAiOpen(true);
    setHasTaggedPassage(true);
  };

  const resetNewCitationForm = () => {
    setNewCiteTitle('');
    setNewCiteAuthors('');
    setNewCiteYear(String(new Date().getFullYear()));
    setNewCiteVenue('');
    setNewCiteType('Journal');
    setNewCiteDoi('');
    setNewCiteQuote('');
    setNewCitePage('');
    setNewCiteError(null);
  };

  const handleCreateAndInsertCitation = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const title = newCiteTitle.trim();
    const authors = newCiteAuthors.trim();
    if (!title || !authors) {
      setNewCiteError('Title and authors are required.');
      return;
    }
    const parsedYear = Number.parseInt(newCiteYear.trim(), 10);
    const year = Number.isFinite(parsedYear) && parsedYear > 0 ? parsedYear : new Date().getFullYear();
    const venue = newCiteVenue.trim() || 'Manuscript Reference';
    const shortVenue = venue.slice(0, 24);
    const doi = newCiteDoi.trim() || 'N/A';
    const quote = newCiteQuote.trim();
    const page = newCitePage.trim();
    const slug = `${authors.split(',')[0] ?? 'ref'}-${String(year)}-${title}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    const id = `${slug || 'citation'}-${String(Date.now()).slice(-4)}`;
    const bibKey = `${(authors.split(',')[0] ?? 'ref').toLowerCase().replace(/[^a-z0-9]/g, '') || 'ref'}${String(year)}${title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) || 'cite'}`;
    const snippetId = `snip-${id}`;
    const draftCitation: SavedCitation = {
      id,
      title,
      authors,
      year,
      venue,
      shortVenue,
      publisher: venue,
      publicationType: newCiteType,
      indexTier: newCiteType === 'Conference' ? 'Conference' : newCiteType === 'Book' ? 'Book' : 'Q1',
      listName: 'To Read Later',
      issnOrIsbn: doi,
      mendeleyFolder: file.folder,
      citedCount: 1,
      lastSynced: 'Just now',
      citedSnippets: quote
        ? [
            {
              id: snippetId,
              sectionLabel: effectiveOutline || 'Manuscript',
              quote,
              ...(page ? { page } : {}),
            },
          ]
        : [],
      bibtex: '',
    };
    const newCitation: SavedCitation = {
      ...draftCitation,
      bibtex: buildBibtexEntry(draftCitation, bibKey),
    };
    importCitations([newCitation]);
    handleInsertCitationKey(newCitation);
    setActiveCiteId(newCitation.id);
    setSelectedCitation(`${authors.split(',')[0]?.trim() || authors} (${String(year)})`);
    setRightTab('citations');
    setCiteSubTab('selected');
    setIsAiOpen(true);
    setHasTaggedPassage(true);
    setIsCiteModalOpen(false);
    resetNewCitationForm();
  };

  const handleSaveDocument = async () => {
    setFileActionNotice(null);
    const saved = await saveWorkspaceToServer();
    if (saved) {
      setFileActionNotice('Saved to server');
    } else {
      setFileActionNotice(workspaceSyncError ?? 'Failed to save to server');
    }
  };

  const handleSaveAsSubmit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = saveAsTitle.trim();
    if (!trimmed) return;
    const created = createDocument({
      title: trimmed,
      folder: file.folder,
      style: file.style,
      abstract: file.abstract,
      typstSource: file.typstSource,
      wordCount: file.wordCount,
    });
    setIsSaveAsOpen(false);
    setSaveAsTitle('');
    setFileActionNotice(`Saved copy as ${created.title}`);
    void saveWorkspaceToServer();
    void navigate(editorPath(created.id));
  };

  const handleRenameSubmit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = renameTitle.trim();
    if (!trimmed) return;
    updateDocumentContent(file.id, { title: trimmed });
    setIsRenameOpen(false);
    setRenameTitle('');
    setFileActionNotice(`Renamed to ${trimmed}`);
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
          <button
            type="button"
            aria-label={isOutlineOpen ? 'Hide outline sidebar' : 'Show outline sidebar'}
            aria-pressed={isOutlineOpen}
            title={isOutlineOpen ? 'Hide outline (Ctrl+\\)' : 'Show outline (Ctrl+\\)'}
            className="folio-icon-btn"
            onClick={() => {
              setIsOutlineOpen((prev) => !prev);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '30px',
              height: '30px',
              borderRadius: tokens.radius.control,
              border: `1px solid ${isOutlineOpen ? tokens.colors.border.default : tokens.colors.border.transparent}`,
              backgroundColor: isOutlineOpen ? tokens.colors.surface.white : tokens.colors.border.transparent,
              color: isOutlineOpen ? tokens.colors.brand.primary : tokens.colors.text.secondary,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <PanelLeft size={16} />
          </button>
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
              {file.title}
            </span>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.smRelaxed.fontSize,
                lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                color: tokens.colors.text.secondary,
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
              lineHeight: tokens.typeScale.xs.lineHeight,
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
              { value: 'document', label: 'Document', icon: <FileText size={15} /> },
              { value: 'typst', label: 'Typst', icon: <Code2 size={15} /> },
            ]}
          />

          <div
            role="group"
            aria-label="Workspace panel controls"
            style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}
          >
            <button
              type="button"
              aria-label={isFocusMode ? 'Exit focus mode' : 'Enter focus mode'}
              aria-pressed={isFocusMode}
              title={isFocusMode ? 'Show sidebars' : 'Focus mode (hide sidebars)'}
              className="folio-icon-btn"
              onClick={() => {
                if (isFocusMode) {
                  setIsOutlineOpen(true);
                  setIsAiOpen(true);
                } else {
                  setIsOutlineOpen(false);
                  setIsAiOpen(false);
                }
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '30px',
                height: '30px',
                borderRadius: tokens.radius.control,
                border: `1px solid ${isFocusMode ? tokens.colors.brand.primary : tokens.colors.border.default}`,
                backgroundColor: isFocusMode ? tokens.colors.surface.mint : tokens.colors.surface.white,
                color: isFocusMode ? tokens.colors.brand.primary : tokens.colors.text.secondary,
                cursor: 'pointer',
              }}
            >
              {isFocusMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
            <button
              type="button"
              aria-label={isAiOpen ? 'Hide right sidebar' : 'Show right sidebar'}
              aria-pressed={isAiOpen}
              title={isAiOpen ? 'Hide inspector (Ctrl+Shift+\\)' : 'Show inspector (Ctrl+Shift+\\)'}
              className="folio-icon-btn"
              onClick={() => {
                setIsAiOpen((prev) => !prev);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '30px',
                height: '30px',
                borderRadius: tokens.radius.control,
                border: `1px solid ${isAiOpen ? tokens.colors.border.default : tokens.colors.border.transparent}`,
                backgroundColor: isAiOpen ? tokens.colors.surface.white : tokens.colors.border.transparent,
                color: isAiOpen ? tokens.colors.brand.primary : tokens.colors.text.secondary,
                cursor: 'pointer',
              }}
            >
              <PanelRight size={16} />
            </button>
          </div>
        </div>
      </header>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `0 ${tokens.spacing[4]}`,
          backgroundColor: tokens.colors.surface.subtle,
          borderBottom: `1px solid ${tokens.colors.border.default}`,
          flexShrink: 0,
        }}
      >
        <div role="tablist" aria-label="Editor ribbon" style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[3] }}>
          {(['File', 'Home', 'Insert', 'Format', 'Citations', 'Review'] as const).map((tab) => {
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
                  height: '36px',
                  padding: `0 ${tokens.spacing[1]}`,
                  border: 'none',
                  borderBottom: `2px solid ${active ? tokens.colors.brand.primary : tokens.colors.border.transparent}`,
                  backgroundColor: tokens.colors.border.transparent,
                  color: active ? tokens.colors.brand.primary : tokens.colors.text.secondary,
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.sm.fontSize,
                  lineHeight: tokens.typeScale.sm.lineHeight,
                  fontWeight: tokens.fontWeight.regular,
                  cursor: 'pointer',
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[3] }}>
          <span
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.smRelaxed.fontSize,
              lineHeight: tokens.typeScale.smRelaxed.lineHeight,
              color: tokens.colors.text.secondary,
            }}
          >
            {file.style} active
          </span>
          <Button
            variant="secondary"
            size="sm"
            shape="control"
            icon={<Table2 size={15} />}
            onClick={() => {
              void navigate(citationTablePath(file.id));
            }}
            style={{
              height: '28px',
              paddingLeft: '9px',
              paddingRight: '9px',
              fontSize: tokens.typeScale.xs.fontSize,
              fontWeight: tokens.fontWeight.bold,
              color: tokens.colors.brand.primary,
              letterSpacing: '0.2px',
            }}
          >
            Citation table →
          </Button>
        </div>
      </div>

      <div
        role="tabpanel"
        aria-label={`${activeTab} toolbar`}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `${tokens.spacing[2]} ${tokens.spacing[4]}`,
          backgroundColor: tokens.colors.surface.white,
          borderBottom: `1px solid ${tokens.colors.border.default}`,
          flexShrink: 0,
        }}
      >
        {activeTab === 'File' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacing[3] }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
              <Button
                variant="secondary"
                size="sm"
                icon={<Save size={16} style={{ color: tokens.colors.brand.primary }} />}
                disabled={workspaceSyncStatus === 'saving'}
                onClick={() => {
                  void handleSaveDocument();
                }}
              >
                {workspaceSyncStatus === 'saving' ? 'Saving...' : 'Save'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                shape="control"
                icon={<Copy size={16} />}
                onClick={() => {
                  const extMatch = /\.(docx|typ|tex|md)$/i.exec(file.title);
                  const ext = extMatch ? extMatch[0] : '.docx';
                  const base = file.title.replace(/\.(docx|typ|tex|md)$/i, '');
                  setSaveAsTitle(`${base} (Copy)${ext}`);
                  setIsSaveAsOpen(true);
                }}
              >
                Save as
              </Button>
              <Button
                variant="ghost"
                size="sm"
                shape="control"
                icon={<FilePenLine size={16} />}
                onClick={() => {
                  setRenameTitle(file.title);
                  setIsRenameOpen(true);
                }}
              >
                Rename
              </Button>
            </div>
            <span style={{ width: '1px', height: '16px', backgroundColor: tokens.colors.border.default }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
              <Button
                variant="ghost"
                size="sm"
                shape="control"
                icon={<FilePlus2 size={16} />}
                onClick={() => {
                  void navigate(ROUTES.open);
                }}
              >
                New
              </Button>
              <Button
                variant="ghost"
                size="sm"
                shape="control"
                icon={<FolderOpen size={16} />}
                onClick={() => {
                  void navigate(ROUTES.workspace);
                }}
              >
                Open workspace
              </Button>
            </div>
            <span style={{ width: '1px', height: '16px', backgroundColor: tokens.colors.border.default }} />
            <Button
              variant="secondary"
              size="sm"
              icon={<Download size={16} style={{ color: tokens.colors.brand.primary }} />}
              onClick={() => {
                setIsExportOpen(true);
              }}
            >
              Export
            </Button>
            {fileActionNotice && (
              <span
                role="status"
                style={{
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.xs.fontSize,
                  lineHeight: tokens.typeScale.xs.lineHeight,
                  color:
                    workspaceSyncStatus === 'error'
                      ? tokens.colors.text.risk
                      : tokens.colors.brand.primary,
                }}
              >
                {fileActionNotice}
              </span>
            )}
          </div>
        )}

        {activeTab === 'Home' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacing[3] }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
              <Button variant="ghost" size="sm" shape="control" aria-label="Undo" style={{ width: '32px', padding: 0 }}>
                <Undo2 size={18} />
              </Button>
              <Button variant="ghost" size="sm" shape="control" aria-label="Redo" style={{ width: '32px', padding: 0 }}>
                <Redo2 size={18} />
              </Button>
            </div>
            <span style={{ width: '1px', height: '16px', backgroundColor: tokens.colors.border.default }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
              <select
                aria-label="Text style"
                className="folio-select"
                value={textStyle}
                onChange={(e) => {
                  setTextStyle(e.target.value);
                }}
              >
                <option value="Normal text">Normal text</option>
                <option value="Heading 1">Heading 1</option>
                <option value="Heading 2">Heading 2</option>
              </select>
              <select
                aria-label="Font family"
                className="folio-select"
                value={fontFamily}
                onChange={(e) => {
                  const next = e.target.value;
                  setFontFamily(next);
                  const sizeVal = fontSize.replace(/\s+/g, '');
                  updateDocumentContent(file.id, {
                    typstSource: syncTypstPreamble(file.typstSource, {
                      text: `#set text(font: "${next}", size: ${sizeVal})`,
                    }),
                  });
                }}
              >
                <option value="Lato">Lato</option>
                <option value="Georgia">Georgia</option>
                <option value="Times New Roman">Times New Roman</option>
                <option value="Inter">Inter</option>
              </select>
              <select
                aria-label="Font size"
                className="folio-select"
                value={fontSize}
                onChange={(e) => {
                  const next = e.target.value;
                  setFontSize(next);
                  const sizeVal = next.replace(/\s+/g, '');
                  updateDocumentContent(file.id, {
                    typstSource: syncTypstPreamble(file.typstSource, {
                      text: `#set text(font: "${fontFamily}", size: ${sizeVal})`,
                    }),
                  });
                }}
                style={{
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <option value="10 pt">10 pt</option>
                <option value="11 pt">11 pt</option>
                <option value="12 pt">12 pt</option>
                <option value="13.5 pt">13.5 pt</option>
              </select>
            </div>
            <span style={{ width: '1px', height: '16px', backgroundColor: tokens.colors.border.default }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
              <Button variant="ghost" size="sm" shape="control" aria-label="Bold" style={{ width: '32px', padding: 0 }}>
                <Bold size={18} />
              </Button>
              <Button variant="ghost" size="sm" shape="control" aria-label="Italic" style={{ width: '32px', padding: 0 }}>
                <Italic size={18} />
              </Button>
              <Button variant="ghost" size="sm" shape="control" aria-label="Underline" style={{ width: '32px', padding: 0 }}>
                <Underline size={18} />
              </Button>
            </div>
            <span style={{ width: '1px', height: '16px', backgroundColor: tokens.colors.border.default }} />
            <Button
              variant="secondary"
              size="sm"
              icon={<Quote size={16} style={{ color: tokens.colors.brand.primary }} />}
              onClick={() => {
                setCiteModalTab('library');
                setIsCiteModalOpen(true);
              }}
            >
              Cite paper
            </Button>
          </div>
        )}

        {activeTab === 'Insert' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacing[3] }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
              <Button variant="ghost" size="sm" shape="control" icon={<Table2 size={16} style={{ color: tokens.colors.brand.primary }} />}>
                Table
              </Button>
              <Button variant="ghost" size="sm" shape="control" icon={<Image size={16} style={{ color: tokens.colors.brand.primary }} />}>
                Figure
              </Button>
              <Button variant="ghost" size="sm" shape="control" icon={<Sigma size={16} style={{ color: tokens.colors.brand.primary }} />}>
                Equation
              </Button>
            </div>
            <span style={{ width: '1px', height: '16px', backgroundColor: tokens.colors.border.default }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
              <Button variant="ghost" size="sm" shape="control" icon={<ListOrdered size={16} />}>
                Footnote
              </Button>
              <Button variant="ghost" size="sm" shape="control" icon={<Link2 size={16} />}>
                Cross-reference
              </Button>
              <Button variant="ghost" size="sm" shape="control" icon={<SeparatorHorizontal size={16} />}>
                Page break
              </Button>
            </div>
          </div>
        )}

        {activeTab === 'Format' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacing[3] }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: tokens.spacing[1], fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                <Ruler size={16} style={{ color: tokens.colors.brand.primary }} />
                <span>Size</span>
                <select
                  aria-label="Page dimensions"
                  className="folio-select"
                  value={pageSize}
                  onChange={(e) => {
                    const next = e.target.value as 'us-letter' | 'a4' | 'ieee';
                    setPageSize(next);
                    const paperVal = next === 'a4' ? 'a4' : 'us-letter';
                    updateDocumentContent(file.id, {
                      typstSource: syncTypstPreamble(file.typstSource, {
                        page: `#set page(paper: "${paperVal}", margin: ${pageMargin}, columns: ${pageColumns})`,
                      }),
                    });
                  }}
                >
                  <option value="us-letter">US Letter (8.5 × 11 in)</option>
                  <option value="a4">A4 (210 × 297 mm)</option>
                  <option value="ieee">IEEE Conference (8.5 × 11 in)</option>
                </select>
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: tokens.spacing[1], fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                <SlidersHorizontal size={16} style={{ color: tokens.colors.brand.primary }} />
                <span>Margins</span>
                <select
                  aria-label="Page margins"
                  className="folio-select"
                  value={pageMargin}
                  onChange={(e) => {
                    const next = e.target.value as '1in' | '0.5in' | '1.25in';
                    setPageMargin(next);
                    const paperVal = pageSize === 'a4' ? 'a4' : 'us-letter';
                    updateDocumentContent(file.id, {
                      typstSource: syncTypstPreamble(file.typstSource, {
                        page: `#set page(paper: "${paperVal}", margin: ${next}, columns: ${pageColumns})`,
                      }),
                    });
                  }}
                >
                  <option value="1in">Normal (1 in)</option>
                  <option value="0.5in">Narrow (0.5 in)</option>
                  <option value="1.25in">Wide (1.25 in)</option>
                </select>
              </label>
            </div>

            <span style={{ width: '1px', height: '16px', backgroundColor: tokens.colors.border.default }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: tokens.spacing[1], fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                <Columns2 size={16} />
                <span>Columns</span>
                <select
                  aria-label="Page columns"
                  className="folio-select"
                  value={pageColumns}
                  onChange={(e) => {
                    const next = e.target.value as '1' | '2';
                    setPageColumns(next);
                    const paperVal = pageSize === 'a4' ? 'a4' : 'us-letter';
                    updateDocumentContent(file.id, {
                      typstSource: syncTypstPreamble(file.typstSource, {
                        page: `#set page(paper: "${paperVal}", margin: ${pageMargin}, columns: ${next})`,
                      }),
                    });
                  }}
                >
                  <option value="1">1 Column</option>
                  <option value="2">2 Columns</option>
                </select>
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: tokens.spacing[1], fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                <AlignJustify size={16} />
                <span>Spacing</span>
                <select
                  aria-label="Line spacing"
                  className="folio-select"
                  value={lineSpacing}
                  onChange={(e) => {
                    setLineSpacing(e.target.value as '1.5' | '1.15' | '2.0');
                  }}
                  style={{
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  <option value="1.5">1.5×</option>
                  <option value="1.15">1.15×</option>
                  <option value="2.0">2.0×</option>
                </select>
              </label>
            </div>
          </div>
        )}

        {activeTab === 'Citations' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacing[3] }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
              <Button
                variant="secondary"
                size="sm"
                icon={<Quote size={16} style={{ color: tokens.colors.brand.primary }} />}
                onClick={() => {
                  setCiteModalTab('new');
                  setIsCiteModalOpen(true);
                }}
              >
                Insert citation
              </Button>
              <Button
                variant="ghost"
                size="sm"
                shape="control"
                disabled={mendeleySyncStatus === 'syncing'}
                icon={mendeleySyncStatus === 'synced' ? <Check size={16} style={{ color: tokens.colors.brand.primary }} /> : <RefreshCw size={16} style={{ color: tokens.colors.brand.primary }} />}
                onClick={() => {
                  void syncMendeleyLibrary();
                }}
              >
                {mendeleySyncStatus === 'syncing' ? 'Syncing...' : mendeleySyncStatus === 'synced' ? 'Synced Mendeley' : 'Sync Mendeley'}
              </Button>
            </div>
            <span style={{ width: '1px', height: '16px', backgroundColor: tokens.colors.border.default }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
              <Button variant="ghost" size="sm" shape="control" icon={<Library size={16} />}>
                Insert bibliography
              </Button>
              <Button
                variant="ghost"
                size="sm"
                shape="control"
                icon={<Table2 size={16} />}
                onClick={() => {
                  void navigate(citationTablePath(file.id));
                }}
              >
                Manage sources
              </Button>
            </div>
          </div>
        )}

        {activeTab === 'Review' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacing[3] }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
              <Button variant="ghost" size="sm" shape="control" icon={<SpellCheck size={16} style={{ color: tokens.colors.brand.primary }} />}>
                Spelling &amp; grammar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                shape="control"
                icon={<ScanSearch size={16} style={{ color: tokens.colors.text.risk }} />}
                onClick={() => {
                  setIsAiOpen(true);
                  setRightTab('citations');
                  setCiteSubTab('selected');
                }}
              >
                Similarity check
              </Button>
            </div>
            <span style={{ width: '1px', height: '16px', backgroundColor: tokens.colors.border.default }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
              <Button variant="ghost" size="sm" shape="control" icon={<FilePenLine size={16} />}>
                Track changes
              </Button>
              <Button variant="ghost" size="sm" shape="control" icon={<MessageSquarePlus size={16} />}>
                New comment
              </Button>
            </div>
          </div>
        )}

        <Button
          variant={isAiOpen && rightTab === 'assistant' ? 'primary' : 'secondary'}
          size="sm"
          icon={<Sparkles size={14} />}
          onClick={() => {
            if (isAiOpen && rightTab === 'assistant') {
              setIsAiOpen(false);
            } else {
              setIsAiOpen(true);
              setRightTab('assistant');
            }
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
        {isOutlineOpen && (
          <>
            <aside
              aria-label="Document outline"
              style={{
                width: `${String(outlineWidth)}px`,
                flexShrink: 0,
                overflowY: 'auto',
                padding: `${tokens.spacing[4]} 13px ${tokens.spacing[4]} ${tokens.spacing[3]}`,
                backgroundColor: tokens.colors.surface.subtle,
                borderRight: `1px solid ${tokens.colors.border.default}`,
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[3],
                boxSizing: 'border-box',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${tokens.spacing[2]}` }}>
                <span
                  style={{
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.sm.fontSize,
                    lineHeight: tokens.typeScale.sm.lineHeight,
                    fontWeight: tokens.fontWeight.regular,
                    color: tokens.colors.text.secondary,
                    letterSpacing: '0.65px',
                  }}
                >
                  OUTLINE
                </span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: tokens.spacing[2] }}>
                  <span
                    style={{
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.xs.fontSize,
                      lineHeight: tokens.typeScale.xs.lineHeight,
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    {outlineEntries.length} sections
                  </span>
                  <button
                    type="button"
                    aria-label="Close outline"
                    title="Hide outline"
                    className="folio-icon-btn"
                    onClick={() => {
                      setIsOutlineOpen(false);
                    }}
                    style={{
                      width: '22px',
                      height: '22px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: tokens.radius.control,
                      border: 'none',
                      backgroundColor: tokens.colors.border.transparent,
                      color: tokens.colors.text.secondary,
                      cursor: 'pointer',
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              <nav style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                {outlineEntries.map(({ label: item, isSub }) => {
                  const active = effectiveOutline === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      className="folio-nav-item"
                      onClick={() => {
                        setActiveOutline(item);
                        const el = document.getElementById(outlineSectionId(item));
                        if (el && typeof el.scrollIntoView === 'function') {
                          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                      }}
                      style={{
                        textAlign: 'left',
                        padding: `${tokens.spacing[1]} ${tokens.spacing[2]} ${tokens.spacing[1]} ${isSub ? tokens.spacing[4] : tokens.spacing[2]}`,
                        borderRadius: tokens.radius.control,
                        border: 'none',
                        backgroundColor: active ? tokens.colors.surface.mint : tokens.colors.border.transparent,
                        color: active ? tokens.colors.brand.inkOnMint : tokens.colors.text.secondary,
                        fontFamily: tokens.fontFamily,
                        fontSize: isSub ? tokens.typeScale.sm.fontSize : tokens.typeScale.base.fontSize,
                        lineHeight: isSub ? tokens.typeScale.sm.lineHeight : tokens.typeScale.baseRelaxed.lineHeight,
                        fontWeight: tokens.fontWeight.regular,
                        cursor: 'pointer',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item}
                    </button>
                  );
                })}
              </nav>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: tokens.spacing[2],
                  marginTop: tokens.spacing[2],
                  paddingTop: tokens.spacing[2],
                  borderTop: `1px solid ${tokens.colors.border.default}`,
                }}
              >
                {isAddingSection ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = newSectionTitle.trim();
                      if (!trimmed) return;
                      const nextTypst = upsertTypstSection(file.typstSource, trimmed, '', 2);
                      updateDocumentContent(file.id, {
                        typstSource: nextTypst,
                        wordCount: countManuscriptWords(nextTypst),
                        citationsCount: extractTypstCitations(nextTypst).length,
                      });
                      setActiveOutline(trimmed);
                      setNewSectionTitle('');
                      setIsAddingSection(false);
                    }}
                    style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}
                  >
                    <input
                      type="text"
                      aria-label="New section title"
                      placeholder="Section title"
                      value={newSectionTitle}
                      onChange={(e) => {
                        setNewSectionTitle(e.target.value);
                      }}
                      style={{
                        height: '30px',
                        padding: `0 ${tokens.spacing[2]}`,
                        borderRadius: tokens.radius.control,
                        border: `1px solid ${tokens.colors.border.default}`,
                        backgroundColor: tokens.colors.surface.white,
                        fontFamily: tokens.fontFamily,
                        fontSize: tokens.typeScale.xs.fontSize,
                        color: tokens.colors.text.primary,
                      }}
                    />
                    <div style={{ display: 'flex', gap: tokens.spacing[1] }}>
                      <Button type="submit" variant="primary" size="sm">
                        Add
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setIsAddingSection(false);
                          setNewSectionTitle('');
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    aria-label="Add section"
                    className="folio-nav-item"
                    onClick={() => {
                      setIsAddingSection(true);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: tokens.spacing[1],
                      padding: `${tokens.spacing[1]} ${tokens.spacing[2]}`,
                      borderRadius: tokens.radius.control,
                      border: 'none',
                      backgroundColor: tokens.colors.border.transparent,
                      color: tokens.colors.text.secondary,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.xs.fontSize,
                      fontWeight: tokens.fontWeight.bold,
                      cursor: 'pointer',
                    }}
                  >
                    <Plus size={14} />
                    <span>Add section</span>
                  </button>
                )}
              </div>
            </aside>
            <ResizeHandle
              ariaLabel="Resize outline sidebar"
              value={outlineWidth}
              min={OUTLINE_MIN_WIDTH}
              max={OUTLINE_MAX_WIDTH}
              defaultValue={OUTLINE_DEFAULT_WIDTH}
              onChange={setOutlineWidth}
            />
          </>
        )}

        <main
          aria-label="Manuscript canvas"
          style={{
            flex: 1,
            minWidth: 0,
            overflowY: 'auto',
            padding: tokens.spacing[6],
            backgroundColor: tokens.colors.surface.white,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: tokens.spacing[4],
          }}
        >
          {mode === 'typst' ? (
            <div
              style={{
                width: '100%',
                maxWidth: '1280px',
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[3],
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacing[3] }}>
                <span style={{ fontSize: tokens.typeScale.xs.fontSize, fontWeight: tokens.fontWeight.bold, color: tokens.colors.text.secondary }}>
                  Typst Source &amp; Live WASM Preview
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacing[2] }}>
                  <PillToggle
                    ariaLabel="Typst layout mode"
                    value={typstLayout}
                    onChange={setTypstLayout}
                    options={[
                      { value: 'split', label: 'Split' },
                      { value: 'code', label: 'Code' },
                      { value: 'preview', label: 'Preview' },
                    ]}
                  />
                  {typstLayout !== 'code' && (
                    <PillToggle
                      ariaLabel="Typst preview zoom"
                      value={typstZoom}
                      onChange={setTypstZoom}
                      options={[
                        { value: 'fit', label: 'Fit' },
                        { value: '100%', label: '100%' },
                      ]}
                    />
                  )}
                  <Badge variant={typstStatus === 'error' ? 'risk' : 'mint'}>
                    {typstStatus === 'compiling'
                      ? 'Compiling...'
                      : typstStatus === 'ready'
                        ? 'Compiled WASM'
                        : typstStatus === 'error'
                          ? 'Compile error'
                          : 'Live syntax ready'}
                  </Badge>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Download size={14} />}
                    disabled={isExportingPdf}
                    onClick={() => {
                      void handleExportTypstPdf();
                    }}
                  >
                    {isExportingPdf ? 'Exporting PDF...' : 'Export PDF'}
                  </Button>
                </div>
              </div>
              <div
                ref={typstGridRef}
                style={{
                  display: typstLayout === 'split' ? 'flex' : 'block',
                  alignItems: 'stretch',
                  gap: typstLayout === 'split' ? tokens.spacing[2] : 0,
                  width: '100%',
                }}
              >
                {typstLayout !== 'preview' && (
                  <textarea
                    aria-label="Typst source editor"
                    value={file.typstSource}
                    onChange={(e) => {
                      const nextTypst = e.target.value;
                      const parsedAbstract = getTypstSectionBody(nextTypst, 'Abstract');
                      const citedKeys = extractTypstCitations(nextTypst);
                      updateDocumentContent(file.id, {
                        typstSource: nextTypst,
                        wordCount: countManuscriptWords(nextTypst),
                        citationsCount: citedKeys.length,
                        ...(parsedAbstract !== null ? { abstract: parsedAbstract } : {}),
                      });
                    }}
                    style={{
                      width: typstLayout === 'split' ? `${String(typstSplitPercent)}%` : '100%',
                      flexShrink: typstLayout === 'split' ? 0 : 1,
                      minWidth: 0,
                      minHeight: '560px',
                      padding: tokens.spacing[5],
                      borderRadius: tokens.radius.none,
                      border: `1px solid ${tokens.colors.border.default}`,
                      backgroundColor: tokens.colors.surface.white,
                      color: tokens.colors.text.primary,
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                      fontSize: tokens.typeScale.smRelaxed.fontSize,
                      lineHeight: tokens.typeScale.baseRelaxed.lineHeight,
                      resize: 'none',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                )}
                {typstLayout === 'split' && (
                  <ResizeHandle
                    ariaLabel="Resize Typst split view"
                    value={typstSplitPercent}
                    min={30}
                    max={70}
                    defaultValue={50}
                    step={5}
                    onChange={setTypstSplitPercent}
                  />
                )}
                {typstLayout !== 'code' && (
                  <div
                    aria-label="Typst compiled preview"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      minHeight: '560px',
                      padding: tokens.spacing[4],
                      borderRadius: tokens.radius.none,
                      border: `1px solid ${tokens.colors.border.default}`,
                      backgroundColor: tokens.colors.surface.subtle,
                      overflow: 'auto',
                      boxSizing: 'border-box',
                    }}
                  >
                    {typstStatus === 'compiling' && !typstSvg && (
                      <LoadingState label="Compiling Typst preview..." />
                    )}
                    {typstError && (
                      <ErrorState title="Typst compilation error" description={typstError} />
                    )}
                    {typstSvg && (
                      <div
                        className={typstZoom === 'fit' ? 'typst-preview-svg' : undefined}
                        dangerouslySetInnerHTML={{ __html: typstSvg }}
                        style={{
                          backgroundColor: tokens.colors.surface.white,
                          border: `1px solid ${tokens.colors.border.default}`,
                          padding: tokens.spacing[3],
                          width: typstZoom === '100%' ? 'max-content' : '100%',
                          boxSizing: 'border-box',
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <div
                style={{
                  width: '100%',
                  maxWidth: pageSize === 'a4' ? '660px' : '680px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: tokens.spacing[2],
                }}
              >
                <div
                  role="group"
                  aria-label="Document zoom controls"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '2px',
                    padding: '2px',
                    borderRadius: tokens.radius.pill,
                    border: `1px solid ${tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.subtle,
                  }}
                >
                  <button
                    type="button"
                    aria-label="Zoom out"
                    disabled={docZoom <= ZOOM_MIN}
                    className="folio-icon-btn"
                    onClick={() => {
                      setDocZoom(docZoom - ZOOM_STEP);
                    }}
                    style={{
                      width: '26px',
                      height: '24px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: tokens.radius.pill,
                      border: 'none',
                      backgroundColor: tokens.colors.border.transparent,
                      color: tokens.colors.text.secondary,
                      cursor: docZoom <= ZOOM_MIN ? 'not-allowed' : 'pointer',
                      opacity: docZoom <= ZOOM_MIN ? 0.5 : 1,
                    }}
                  >
                    <Minus size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label="Reset zoom to 100%"
                    title="Reset zoom to 100%"
                    className="folio-icon-btn"
                    onClick={() => {
                      setDocZoom(100);
                    }}
                    style={{
                      minWidth: '46px',
                      height: '24px',
                      padding: `0 ${tokens.spacing[1]}`,
                      borderRadius: tokens.radius.pill,
                      border: 'none',
                      backgroundColor: tokens.colors.border.transparent,
                      color: tokens.colors.text.primary,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.xs.fontSize,
                      fontVariantNumeric: 'tabular-nums',
                      cursor: 'pointer',
                    }}
                  >
                    {docZoom}%
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    disabled={docZoom >= ZOOM_MAX}
                    className="folio-icon-btn"
                    onClick={() => {
                      setDocZoom(docZoom + ZOOM_STEP);
                    }}
                    style={{
                      width: '26px',
                      height: '24px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: tokens.radius.pill,
                      border: 'none',
                      backgroundColor: tokens.colors.border.transparent,
                      color: tokens.colors.text.secondary,
                      cursor: docZoom >= ZOOM_MAX ? 'not-allowed' : 'pointer',
                      opacity: docZoom >= ZOOM_MAX ? 0.5 : 1,
                    }}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            <article
              aria-label="Document sheet"
              style={{
                width: '100%',
                maxWidth: pageSize === 'a4' ? '660px' : '680px',
                minHeight: '780px',
                padding:
                  pageMargin === '0.5in'
                    ? '28px 32px'
                    : pageMargin === '1.25in'
                      ? '52px 64px'
                      : '41px 53px',
                borderRadius: tokens.radius.none,
                backgroundColor: tokens.colors.surface.white,
                border: `1px solid ${tokens.colors.border.default}`,
                boxShadow: tokens.shadow.control,
                display: 'flex',
                flexDirection: 'column',
                gap: tokens.spacing[6],
                columnCount: pageColumns === '2' ? 2 : 1,
                lineHeight: lineSpacing,
                boxSizing: 'border-box',
                transform: docZoom === 100 ? undefined : `scale(${String(docZoom / 100)})`,
                transformOrigin: 'top center',
                transition: `transform ${tokens.motion.fast}`,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: tokens.spacing[2],
                  paddingBottom: '17px',
                  borderBottom: `1px solid ${tokens.colors.border.default}`,
                }}
              >
                <h1
                  style={{
                    margin: 0,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.display.fontSize,
                    lineHeight: tokens.typeScale.display.lineHeight,
                    fontWeight: tokens.fontWeight.bold,
                    letterSpacing: '-0.5px',
                    color: tokens.colors.text.primary,
                  }}
                >
                  {isSeededDemoDoc
                    ? `${file.title.replace(/\.(docx|typ|tex|md)$/i, '')}: A Comparative Study`
                    : file.title.replace(/\.(docx|typ|tex|md)$/i, '')}
                </h1>
                <p
                  style={{
                    margin: 0,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.base.fontSize,
                    lineHeight: tokens.typeScale.baseRelaxed.lineHeight,
                    color: tokens.colors.text.secondary,
                  }}
                >
                  {file.authors} · {file.affiliation}
                </p>
              </div>

              <section id={outlineSectionId('Abstract')} style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
                <h2 style={{ margin: 0, fontSize: tokens.typeScale.h2.fontSize, lineHeight: tokens.typeScale.h2.lineHeight, letterSpacing: '-0.2px', fontWeight: tokens.fontWeight.bold }}>
                  Abstract
                </h2>
                <textarea
                  aria-label="Document abstract"
                  placeholder="Write your abstract here..."
                  value={file.abstract}
                  onChange={(e) => {
                    const nextAbstract = e.target.value;
                    const nextTypst = upsertTypstSection(file.typstSource, 'Abstract', nextAbstract);
                    updateDocumentContent(file.id, {
                      abstract: nextAbstract,
                      typstSource: nextTypst,
                      wordCount: countManuscriptWords(nextTypst),
                      citationsCount: extractTypstCitations(nextTypst).length,
                    });
                  }}
                  rows={5}
                  style={{
                    width: '100%',
                    padding: 0,
                    borderRadius: tokens.radius.control,
                    border: `1px solid ${tokens.colors.border.transparent}`,
                    backgroundColor: tokens.colors.border.transparent,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.lg.fontSize,
                    lineHeight: '28px',
                    color: tokens.colors.text.primary,
                    resize: 'none',
                    overflow: 'hidden',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                {(() => {
                  const abstractKeys = new Set(extractTypstCitations(file.abstract));
                  const abstractCitations = citations.filter((citation) =>
                    abstractKeys.has(getCitationBibtexKey(citation)),
                  );
                  if (abstractCitations.length === 0) {
                    return null;
                  }
                  return (
                    <div
                      aria-label="Citations in Abstract"
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: tokens.spacing[2],
                        paddingTop: tokens.spacing[1],
                      }}
                    >
                      {abstractCitations.map((citation) => {
                        const isActiveChip = activeCitation?.id === citation.id;
                        return (
                          <button
                            key={citation.id}
                            type="button"
                            title={citation.title}
                            onClick={() => {
                              selectPaperInSidebar(citation.id, 'Abstract');
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: tokens.spacing[1],
                              padding: `2px ${tokens.spacing[2]}`,
                              borderRadius: tokens.radius.pill,
                              border: `1px solid ${isActiveChip ? tokens.colors.brand.primary : tokens.colors.border.brandSecondary}`,
                              backgroundColor: isActiveChip
                                ? tokens.colors.surface.mintStrong
                                : tokens.colors.surface.mint,
                              color: tokens.colors.brand.inkOnMint,
                              fontFamily: tokens.fontFamily,
                              fontSize: tokens.typeScale.xs.fontSize,
                              lineHeight: tokens.typeScale.xs.lineHeight,
                              fontWeight: tokens.fontWeight.bold,
                              cursor: 'pointer',
                            }}
                          >
                            <Quote size={12} />
                            <span>{formatCite(citation.id)}</span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}
              </section>

              {isSeededDemoDoc && (
                <>
              <section id={outlineSectionId('1. Introduction')} style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
                <h2 style={{ margin: 0, fontSize: tokens.typeScale.h2.fontSize, lineHeight: tokens.typeScale.h2.lineHeight, letterSpacing: '-0.2px', fontWeight: tokens.fontWeight.bold }}>
                  1. Introduction
                </h2>
                <p style={{ margin: 0, fontSize: tokens.typeScale.lg.fontSize, lineHeight: '28px', color: tokens.colors.text.primary }}>
                  Emergency department triage requires rapid synthesis of evolving clinical guidelines alongside patient-specific vitals.{' '}
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      selectPaperInSidebar('vaswani-2017', '1. Introduction');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectPaperInSidebar('vaswani-2017', '1. Introduction');
                      }
                    }}
                    style={{
                      display: 'inline',
                      borderBottom: `2px solid ${tokens.colors.border.brandSecondary}`,
                      padding: '1px 2px',
                      borderRadius: tokens.radius.highlight,
                      backgroundColor: tokens.colors.surface.mintStrong,
                      color: tokens.colors.text.primary,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.lg.fontSize,
                      lineHeight: '28px',
                      cursor: 'pointer',
                    }}
                  >
                    {vaswaniClaim.replace(/\.$/, '')} {formatCite('vaswani-2017')}
                  </span>
                  .
                </p>
              </section>

              <section id={outlineSectionId('2. Related Work')} style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}>
                <h2 style={{ margin: 0, fontSize: tokens.typeScale.h2.fontSize, lineHeight: tokens.typeScale.h2.lineHeight, letterSpacing: '-0.2px', fontWeight: tokens.fontWeight.bold }}>
                  2. Related Work
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 id={outlineSectionId('2.1 Retrieval-Augmented Generation')} style={{ margin: 0, fontSize: tokens.typeScale.xl.fontSize, lineHeight: tokens.typeScale.xl.lineHeight, letterSpacing: '-0.1px', fontWeight: tokens.fontWeight.bold }}>
                    2.1 Retrieval-Augmented Generation
                  </h3>
                  <Badge variant="mint" style={{ fontWeight: tokens.fontWeight.bold, letterSpacing: '0.2px' }}>
                    <Sparkles size={14} />
                    <span>Scoped to AI Assistant</span>
                  </Badge>
                </div>
                <p style={{ margin: 0, fontSize: tokens.typeScale.lg.fontSize, lineHeight: '28px', color: tokens.colors.text.primary }}>
                  Grounding generation in external corpora mitigates factual drift.{' '}
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      selectPaperInSidebar('lewis-2020', '2.1 Retrieval-Augmented Generation');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectPaperInSidebar('lewis-2020', '2.1 Retrieval-Augmented Generation');
                      }
                    }}
                    style={{
                      display: 'inline',
                      borderBottom: `2px solid ${paraphrasedIds['lewis-2020'] ? tokens.colors.border.brandSecondary : tokens.colors.border.risk}`,
                      padding: '1px 2px',
                      borderRadius: tokens.radius.highlight,
                      backgroundColor: paraphrasedIds['lewis-2020'] ? tokens.colors.surface.mintStrong : tokens.colors.surface.risk,
                      color: tokens.colors.text.primary,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.lg.fontSize,
                      lineHeight: '28px',
                      cursor: 'pointer',
                    }}
                  >
                    {ragParagraph.replace(/\.$/, '')} {formatCite('lewis-2020')}.
                  </span>{' '}
                  Subsequent work demonstrated that scaling context windows alone does not eliminate attribution errors when retrieved passages conflict with prior weights{' '}
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      selectPaperInSidebar('brown-2020', '2.1 Retrieval-Augmented Generation');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectPaperInSidebar('brown-2020', '2.1 Retrieval-Augmented Generation');
                      }
                    }}
                    style={{
                      display: 'inline',
                      borderBottom: `2px solid ${tokens.colors.border.brandSecondary}`,
                      padding: '1px 2px',
                      borderRadius: tokens.radius.highlight,
                      backgroundColor: tokens.colors.surface.mintStrong,
                      color: tokens.colors.text.primary,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.lg.fontSize,
                      lineHeight: '28px',
                      cursor: 'pointer',
                    }}
                  >
                    {brownClaim.replace(/\.$/, '')} {formatCite('brown-2020')}
                  </span>
                  .
                </p>
              </section>

              <section id={outlineSectionId('2.2 Clinical Decision Support')} style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
                <h3 style={{ margin: 0, fontSize: tokens.typeScale.xl.fontSize, lineHeight: tokens.typeScale.xl.lineHeight, letterSpacing: '-0.1px', fontWeight: tokens.fontWeight.bold }}>
                  2.2 Clinical Decision Support
                </h3>
                <p style={{ margin: 0, fontSize: tokens.typeScale.lg.fontSize, lineHeight: '28px', color: tokens.colors.text.primary }}>
                  Prior clinical NLP systems prioritized structured ontology mapping over open-ended synthesis.{' '}
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      selectPaperInSidebar('singhal-2023', '2.2 Clinical Decision Support');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectPaperInSidebar('singhal-2023', '2.2 Clinical Decision Support');
                      }
                    }}
                    style={{
                      display: 'inline',
                      borderBottom: `2px solid ${tokens.colors.border.brandSecondary}`,
                      padding: '1px 2px',
                      borderRadius: tokens.radius.highlight,
                      backgroundColor: tokens.colors.surface.mintStrong,
                      color: tokens.colors.text.primary,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.lg.fontSize,
                      lineHeight: '28px',
                      cursor: 'pointer',
                    }}
                  >
                    {singhalClaim.replace(/\.$/, '')} {formatCite('singhal-2023')}
                  </span>
                  , yet prospective bedside trials remain limited by auditability requirements.
                </p>
              </section>

              <section id={outlineSectionId('3. Methodology')} style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
                <h2 style={{ margin: 0, fontSize: tokens.typeScale.h2.fontSize, lineHeight: tokens.typeScale.h2.lineHeight, letterSpacing: '-0.2px', fontWeight: tokens.fontWeight.bold }}>
                  3. Methodology
                </h2>
                <p style={{ margin: 0, fontSize: tokens.typeScale.lg.fontSize, lineHeight: '28px', color: tokens.colors.text.primary }}>
                  We index 1,420 emergency triage vignettes with temporal guideline snapshots and evaluate top-k dense retrieval against BM25 baselines under {file.style} provenance tracking.
                </p>
              </section>

              <section id={outlineSectionId('References')} style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
                <h2 style={{ margin: 0, fontSize: tokens.typeScale.h2.fontSize, lineHeight: tokens.typeScale.h2.lineHeight, letterSpacing: '-0.2px', fontWeight: tokens.fontWeight.bold }}>
                  References
                </h2>
                <ul style={{ margin: 0, paddingLeft: tokens.spacing[4], display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontSize: tokens.typeScale.base.fontSize, lineHeight: tokens.typeScale.baseRelaxed.lineHeight, color: tokens.colors.text.secondary }}>
                  {citations.map((citation, index) => {
                    const isSelectedRef = citation.id === activeCitation?.id;
                    return (
                      <li key={citation.id}>
                        <button
                          type="button"
                          onClick={() => {
                            selectPaperInSidebar(citation.id);
                          }}
                          style={{
                            border: 'none',
                            padding: `2px ${tokens.spacing[1]}`,
                            borderRadius: tokens.radius.highlight,
                            backgroundColor: isSelectedRef
                              ? tokens.colors.surface.mintStrong
                              : tokens.colors.border.transparent,
                            color: isSelectedRef
                              ? tokens.colors.brand.inkOnMint
                              : tokens.colors.text.secondary,
                            fontFamily: tokens.fontFamily,
                            fontSize: tokens.typeScale.base.fontSize,
                            lineHeight: tokens.typeScale.baseRelaxed.lineHeight,
                            textAlign: 'left',
                            cursor: 'pointer',
                          }}
                        >
                          {formatReferenceEntry(
                            citation,
                            activeCitationStyle,
                            index + 1,
                            isSelectedRef ? citationOptions : undefined,
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
                </>
              )}

              {dynamicTypstSections.map((section) => {
                const sectionKeys = new Set(extractTypstCitations(section.body));
                const sectionCitations = citations.filter((citation) =>
                  sectionKeys.has(getCitationBibtexKey(citation)),
                );
                return (
                <section
                  key={`${String(section.level)}-${section.heading}`}
                  id={outlineSectionId(section.heading)}
                  style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacing[2] }}>
                    <h2
                      style={{
                        margin: 0,
                        fontSize: section.level >= 3 ? tokens.typeScale.xl.fontSize : tokens.typeScale.h2.fontSize,
                        lineHeight:
                          section.level >= 3 ? tokens.typeScale.xl.lineHeight : tokens.typeScale.h2.lineHeight,
                        letterSpacing: section.level >= 3 ? '-0.1px' : '-0.2px',
                        fontWeight: tokens.fontWeight.bold,
                      }}
                    >
                      {section.heading}
                    </h2>
                    <button
                      type="button"
                      aria-label={`Remove section: ${section.heading}`}
                      className="folio-icon-btn"
                      onClick={() => {
                        const nextTypst = removeTypstSection(file.typstSource, section.heading);
                        updateDocumentContent(file.id, {
                          typstSource: nextTypst,
                          wordCount: countManuscriptWords(nextTypst),
                          citationsCount: extractTypstCitations(nextTypst).length,
                        });
                        if (activeOutline === section.heading) {
                          setActiveOutline('Abstract');
                        }
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '24px',
                        height: '24px',
                        borderRadius: tokens.radius.control,
                        border: 'none',
                        backgroundColor: tokens.colors.border.transparent,
                        color: tokens.colors.text.secondary,
                        cursor: 'pointer',
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <textarea
                    aria-label={`Section: ${section.heading}`}
                    value={section.body}
                    onChange={(e) => {
                      const nextTypst = upsertTypstSection(
                        file.typstSource,
                        section.heading,
                        e.target.value,
                        section.level,
                      );
                      updateDocumentContent(file.id, {
                        typstSource: nextTypst,
                        wordCount: countManuscriptWords(nextTypst),
                        citationsCount: extractTypstCitations(nextTypst).length,
                      });
                    }}
                    rows={4}
                    style={{
                      width: '100%',
                      padding: 0,
                      borderRadius: tokens.radius.control,
                      border: `1px solid ${tokens.colors.border.transparent}`,
                      backgroundColor: tokens.colors.border.transparent,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.lg.fontSize,
                      lineHeight: '28px',
                      color: tokens.colors.text.primary,
                      resize: 'none',
                      overflow: 'hidden',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  {sectionCitations.length > 0 && (
                    <div
                      aria-label={`Citations in ${section.heading}`}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: tokens.spacing[2],
                        paddingTop: tokens.spacing[1],
                      }}
                    >
                      {sectionCitations.map((citation) => {
                        const isActiveChip = activeCitation?.id === citation.id;
                        return (
                          <button
                            key={citation.id}
                            type="button"
                            title={citation.title}
                            onClick={() => {
                              selectPaperInSidebar(citation.id, section.heading);
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: tokens.spacing[1],
                              padding: `2px ${tokens.spacing[2]}`,
                              borderRadius: tokens.radius.pill,
                              border: `1px solid ${isActiveChip ? tokens.colors.brand.primary : tokens.colors.border.brandSecondary}`,
                              backgroundColor: isActiveChip
                                ? tokens.colors.surface.mintStrong
                                : tokens.colors.surface.mint,
                              color: tokens.colors.brand.inkOnMint,
                              fontFamily: tokens.fontFamily,
                              fontSize: tokens.typeScale.xs.fontSize,
                              lineHeight: tokens.typeScale.xs.lineHeight,
                              fontWeight: tokens.fontWeight.bold,
                              cursor: 'pointer',
                            }}
                          >
                            <Quote size={12} />
                            <span>{formatCite(citation.id)}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
                );
              })}

              {!isSeededDemoDoc && dynamicTypstSections.length === 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: tokens.spacing[3],
                    padding: tokens.spacing[5],
                    borderRadius: tokens.radius.card,
                    border: `1px dashed ${tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.subtle,
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.base.fontSize,
                      lineHeight: tokens.typeScale.baseRelaxed.lineHeight,
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    Start your manuscript by adding a section or inserting a citation from your library.
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Plus size={14} />}
                      onClick={() => {
                        setIsOutlineOpen(true);
                        setIsAddingSection(true);
                      }}
                    >
                      Add section
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Quote size={14} style={{ color: tokens.colors.brand.primary }} />}
                      onClick={() => {
                        setIsCiteModalOpen(true);
                      }}
                    >
                      Cite paper
                    </Button>
                  </div>
                </div>
              )}

              {!isSeededDemoDoc && citedLibraryEntries.length > 0 && (
                <section id={outlineSectionId('References')} style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
                  <h2 style={{ margin: 0, fontSize: tokens.typeScale.h2.fontSize, lineHeight: tokens.typeScale.h2.lineHeight, letterSpacing: '-0.2px', fontWeight: tokens.fontWeight.bold }}>
                    References
                  </h2>
                  <ul style={{ margin: 0, paddingLeft: tokens.spacing[4], display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontSize: tokens.typeScale.base.fontSize, lineHeight: tokens.typeScale.baseRelaxed.lineHeight, color: tokens.colors.text.secondary }}>
                    {citedLibraryEntries.map((citation, index) => {
                      const isSelectedRef = citation.id === activeCitation?.id;
                      return (
                        <li key={citation.id}>
                          <button
                            type="button"
                            onClick={() => {
                              selectPaperInSidebar(citation.id);
                            }}
                            style={{
                              border: 'none',
                              padding: `2px ${tokens.spacing[1]}`,
                              borderRadius: tokens.radius.highlight,
                              backgroundColor: isSelectedRef
                                ? tokens.colors.surface.mintStrong
                                : tokens.colors.border.transparent,
                              color: isSelectedRef
                                ? tokens.colors.brand.inkOnMint
                                : tokens.colors.text.secondary,
                              fontFamily: tokens.fontFamily,
                              fontSize: tokens.typeScale.base.fontSize,
                              lineHeight: tokens.typeScale.baseRelaxed.lineHeight,
                              textAlign: 'left',
                              cursor: 'pointer',
                            }}
                          >
                            {formatReferenceEntry(
                              citation,
                              activeCitationStyle,
                              index + 1,
                              isSelectedRef ? citationOptions : undefined,
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </article>
            </>
          )}
        </main>

        {isAiOpen && (
          <>
          <ResizeHandle
            ariaLabel="Resize right sidebar"
            value={inspectorWidth}
            min={INSPECTOR_MIN_WIDTH}
            max={INSPECTOR_MAX_WIDTH}
            defaultValue={INSPECTOR_DEFAULT_WIDTH}
            invert
            onChange={setInspectorWidth}
          />
          <aside
            aria-label="AI Assistant sidebar"
            style={{
              width: `${String(inspectorWidth)}px`,
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: tokens.colors.surface.subtle,
              borderLeft: `1px solid ${tokens.colors.border.default}`,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'stretch',
                backgroundColor: tokens.colors.surface.white,
                borderBottom: `1px solid ${tokens.colors.border.default}`,
                flexShrink: 0,
              }}
            >
              <div
                role="tablist"
                aria-label="Sidebar mode"
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === 'citations'}
                  onClick={() => {
                    setRightTab('citations');
                  }}
                  style={{
                    height: '44px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: tokens.spacing[1],
                    border: 'none',
                    borderBottom: `2px solid ${rightTab === 'citations' ? tokens.colors.brand.primary : tokens.colors.border.transparent}`,
                    backgroundColor: tokens.colors.border.transparent,
                    color: rightTab === 'citations' ? tokens.colors.brand.primary : tokens.colors.text.secondary,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.sm.fontSize,
                    lineHeight: tokens.typeScale.sm.lineHeight,
                    cursor: 'pointer',
                  }}
                >
                  <Quote size={16} />
                  <span>Citations ({file.citationsCount})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === 'assistant'}
                  onClick={() => {
                    setRightTab('assistant');
                  }}
                  style={{
                    height: '44px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: tokens.spacing[1],
                    border: 'none',
                    borderBottom: `2px solid ${rightTab === 'assistant' ? tokens.colors.brand.primary : tokens.colors.border.transparent}`,
                    backgroundColor: tokens.colors.border.transparent,
                    color: rightTab === 'assistant' ? tokens.colors.brand.primary : tokens.colors.text.secondary,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.sm.fontSize,
                    lineHeight: tokens.typeScale.sm.lineHeight,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={16} />
                  <span>AI Assistant</span>
                </button>
              </div>
              <button
                type="button"
                aria-label="Close right sidebar"
                title="Hide panel (Ctrl+Shift+\)"
                className="folio-icon-btn"
                onClick={() => {
                  setIsAiOpen(false);
                }}
                style={{
                  width: '36px',
                  height: '44px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: 'none',
                  borderLeft: `1px solid ${tokens.colors.border.default}`,
                  backgroundColor: tokens.colors.border.transparent,
                  color: tokens.colors.text.secondary,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <X size={16} />
              </button>
            </div>

            {rightTab === 'citations' ? (
              <CitationInspector
                citations={citations}
                activeCiteId={activeCitation?.id ?? activeCiteId}
                onSelectCiteId={(id) => {
                  setActiveCiteId(id);
                }}
                citeSubTab={citeSubTab}
                onChangeCiteSubTab={setCiteSubTab}
                citationStyleKey={citationStyleKey}
                onChangeCitationStyleKey={setCitationStyleKey}
                citationOptions={citationOptions}
                onChangeCitationOptions={(patch) => {
                  setCitationOptions((prev) => ({ ...prev, ...patch }));
                }}
                typstSource={file.typstSource}
                activeSectionHeading={effectiveOutline}
                activeClaimText={activeClaimText}
                onChangeClaimText={(nextText) => {
                  if (!activeCitation) {
                    return;
                  }
                  setClaimsByCitationId((prev) => ({
                    ...prev,
                    [activeCitation.id]: nextText,
                  }));
                }}
                canUndoRewrite={undoSnapshot !== null}
                onApplyRewrite={handleApplyParaphrase}
                onUndoRewrite={handleUndoParaphrase}
                onInsertCitationKey={handleInsertCitationKey}
                allowDefaultFallback={isSeededDemoDoc}
              />
            ) : (
              <>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: `${tokens.spacing[4]} ${tokens.spacing[4]} 0`,
                gap: tokens.spacing[2],
              }}
            >
              <Button
                variant="secondary"
                size="sm"
                shape="control"
                icon={<History size={16} />}
                style={{ paddingLeft: '9px', paddingRight: '9px' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: tokens.spacing[1] }}>
                  <span>Sec 2.1 · {selectedCitation}</span>
                  <ChevronDown size={14} />
                </span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                shape="control"
                icon={<Plus size={15} />}
                onClick={() => {
                  setMessages(INITIAL_MESSAGES);
                }}
                style={{
                  paddingLeft: '9px',
                  paddingRight: '9px',
                  fontSize: tokens.typeScale.xs.fontSize,
                  fontWeight: tokens.fontWeight.bold,
                  letterSpacing: '0.2px',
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
                    alignSelf: msg.role === 'user' ? 'flex-end' : 'stretch',
                    maxWidth: msg.role === 'user' ? '85%' : '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: tokens.spacing[2],
                    padding: msg.role === 'user' ? `${tokens.spacing[2]} ${tokens.spacing[3]}` : '13px',
                    borderRadius: tokens.radius.panel,
                    backgroundColor:
                      msg.role === 'user' ? tokens.colors.brand.primary : tokens.colors.surface.white,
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
                      fontSize: tokens.typeScale.smRelaxed.fontSize,
                      lineHeight: tokens.typeScale.smRelaxed.lineHeight,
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
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: tokens.spacing[1],
                          padding: '9px',
                          borderRadius: tokens.radius.control,
                          backgroundColor: tokens.colors.surface.subtle,
                          border: `1px solid ${tokens.colors.border.default}`,
                        }}
                      >
                        <span
                          style={{
                            fontSize: tokens.typeScale.xs.fontSize,
                            lineHeight: tokens.typeScale.xs.lineHeight,
                            fontWeight: tokens.fontWeight.bold,
                            letterSpacing: '0.2px',
                            color: tokens.colors.brand.primary,
                          }}
                        >
                          Suggested revision ({String(computeTextOverlap(msg.suggestion, lewisQuote).percentage)}% similarity)
                        </span>
                        <p
                          style={{
                            margin: 0,
                            fontSize: tokens.typeScale.base.fontSize,
                            lineHeight: tokens.typeScale.baseRelaxed.lineHeight,
                            color: tokens.colors.text.primary,
                          }}
                        >
                          "{msg.suggestion}"
                        </p>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
                        <Button
                          variant="primary"
                          size="sm"
                          shape="control"
                          icon={appliedSuggestionIds[msg.id] ? <Check size={12} /> : undefined}
                          onClick={() => {
                            if (msg.suggestion) {
                              setClaimsByCitationId((prev) => ({
                                ...prev,
                                'lewis-2020': msg.suggestion ?? '',
                              }));
                              setAppliedSuggestionIds((prev) => ({ ...prev, [msg.id]: true }));
                            }
                          }}
                          style={{
                            height: '28px',
                            paddingLeft: tokens.spacing[2],
                            paddingRight: tokens.spacing[2],
                            fontSize: tokens.typeScale.xs.fontSize,
                            fontWeight: tokens.fontWeight.bold,
                            letterSpacing: '0.2px',
                          }}
                        >
                          {appliedSuggestionIds[msg.id] ? 'Applied' : 'Apply to selection'}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          shape="control"
                          icon={copiedSuggestionId === msg.id ? <Check size={12} /> : undefined}
                          onClick={() => {
                            if (msg.suggestion && 'clipboard' in navigator) {
                              void navigator.clipboard.writeText(msg.suggestion);
                            }
                            setCopiedSuggestionId(msg.id);
                          }}
                          style={{
                            height: '28px',
                            paddingLeft: '9px',
                            paddingRight: '9px',
                            fontSize: tokens.typeScale.xs.fontSize,
                            fontWeight: tokens.fontWeight.bold,
                            letterSpacing: '0.2px',
                          }}
                        >
                          {copiedSuggestionId === msg.id ? 'Copied' : 'Copy'}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {isChatLoading && <LoadingState label="Reviewing with Riviw AI..." />}
            </div>

            <form
              onSubmit={(e) => {
                void handleSendChat(e);
              }}
              style={{
                padding: `8px ${tokens.spacing[4]} ${tokens.spacing[4]}`,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {chatError && (
                <div style={{ marginBottom: tokens.spacing[2] }}>
                  <ErrorState title="AI Assistant error" description={chatError} />
                </div>
              )}
              {hasTaggedPassage ? (
                <div
                  style={{
                    backgroundColor: tokens.colors.surface.white,
                    borderTop: `1px solid ${tokens.colors.border.default}`,
                    borderRight: `1px solid ${tokens.colors.border.default}`,
                    borderLeft: `4px solid ${tokens.colors.brand.primary}`,
                    borderTopLeftRadius: tokens.radius.card,
                    borderTopRightRadius: tokens.radius.card,
                    padding: '9px 13px 8px 16px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: tokens.spacing[2],
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], minWidth: 0 }}>
                    <span
                      style={{
                        fontSize: tokens.typeScale.xs.fontSize,
                        lineHeight: tokens.typeScale.xs.lineHeight,
                        fontWeight: tokens.fontWeight.bold,
                        letterSpacing: '0.2px',
                        color: tokens.colors.brand.primary,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {activeOutline} · Paragraph 1
                    </span>
                    <span
                      style={{
                        fontSize: tokens.typeScale.smRelaxed.fontSize,
                        lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                        color: tokens.colors.text.secondary,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      "{ragParagraph}"
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Clear tagged passage"
                    className="folio-icon-btn"
                    onClick={() => {
                      setHasTaggedPassage(false);
                    }}
                    style={{
                      width: '24px',
                      height: '24px',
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
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <div
                  style={{
                    backgroundColor: tokens.colors.surface.white,
                    borderTop: `1px solid ${tokens.colors.border.default}`,
                    borderLeft: `1px solid ${tokens.colors.border.default}`,
                    borderRight: `1px solid ${tokens.colors.border.default}`,
                    borderTopLeftRadius: tokens.radius.card,
                    borderTopRightRadius: tokens.radius.card,
                    padding: `${tokens.spacing[2]} ${tokens.spacing[3]}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: tokens.spacing[2],
                  }}
                >
                  <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                    No passage tagged
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setHasTaggedPassage(true);
                    }}
                    style={{
                      border: 'none',
                      padding: 0,
                      backgroundColor: tokens.colors.border.transparent,
                      color: tokens.colors.brand.primary,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.xs.fontSize,
                      fontWeight: tokens.fontWeight.bold,
                      cursor: 'pointer',
                    }}
                  >
                    Re-tag selection
                  </button>
                </div>
              )}
              <div
                style={{
                  backgroundColor: tokens.colors.surface.white,
                  border: `1px solid ${tokens.colors.border.default}`,
                  borderBottomLeftRadius: tokens.radius.card,
                  borderBottomRightRadius: tokens.radius.card,
                  padding: '9px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: tokens.spacing[2],
                }}
              >
                <input
                  type="text"
                  aria-label="Ask AI Assistant"
                  placeholder="Message agent about the tagged passage..."
                  value={chatInput}
                  onChange={(e) => {
                    setChatInput(e.target.value);
                    if (chatError) setChatError(null);
                  }}
                  style={{
                    width: '100%',
                    height: '32px',
                    border: 'none',
                    backgroundColor: tokens.colors.border.transparent,
                    color: tokens.colors.text.primary,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.smRelaxed.fontSize,
                    lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                    outline: 'none',
                  }}
                />
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span
                    style={{
                      fontSize: tokens.typeScale.smRelaxed.fontSize,
                      lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    Click any quote to tag
                  </span>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    icon={<ArrowUp size={16} />}
                    iconPosition="right"
                  >
                    Send
                  </Button>
                </div>
              </div>
            </form>
              </>
            )}
          </aside>
          </>
        )}
      </div>

      <Modal
        open={isSaveAsOpen}
        title="Save manuscript as"
        onClose={() => {
          setIsSaveAsOpen(false);
        }}
      >
        <form
          onSubmit={handleSaveAsSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}
        >
          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: tokens.spacing[1],
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.sm.fontSize,
              color: tokens.colors.text.secondary,
            }}
          >
            New document title
            <input
              type="text"
              aria-label="New document title"
              value={saveAsTitle}
              onChange={(e) => {
                setSaveAsTitle(e.target.value);
              }}
              style={{
                height: '36px',
                padding: `0 ${tokens.spacing[3]}`,
                borderRadius: tokens.radius.control,
                border: `1px solid ${tokens.colors.border.default}`,
                backgroundColor: tokens.colors.surface.white,
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.base.fontSize,
                color: tokens.colors.text.primary,
              }}
            />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: tokens.spacing[2] }}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsSaveAsOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Save copy
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={isRenameOpen}
        title="Rename manuscript"
        onClose={() => {
          setIsRenameOpen(false);
        }}
      >
        <form
          onSubmit={handleRenameSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}
        >
          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: tokens.spacing[1],
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.sm.fontSize,
              color: tokens.colors.text.secondary,
            }}
          >
            Manuscript title
            <input
              type="text"
              aria-label="Manuscript title"
              value={renameTitle}
              onChange={(e) => {
                setRenameTitle(e.target.value);
              }}
              style={{
                height: '36px',
                padding: `0 ${tokens.spacing[3]}`,
                borderRadius: tokens.radius.control,
                border: `1px solid ${tokens.colors.border.default}`,
                backgroundColor: tokens.colors.surface.white,
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.base.fontSize,
                color: tokens.colors.text.primary,
              }}
            />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: tokens.spacing[2] }}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsRenameOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Save name
            </Button>
          </div>
        </form>
      </Modal>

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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: tokens.spacing[2] }}>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                const baseName = file.title.replace(/\.(docx|typ|tex|md)$/i, '');
                downloadTextFile(`${baseName}.bib`, bibtexBundle, 'application/x-bibtex;charset=utf-8');
                setIsExportOpen(false);
              }}
            >
              BibTeX (.bib)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const baseName = file.title.replace(/\.(docx|typ|tex|md)$/i, '');
                downloadTextFile(`${baseName}.typ`, file.typstSource, 'text/plain;charset=utf-8');
                setIsExportOpen(false);
              }}
            >
              Typst (.typ)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const baseName = file.title.replace(/\.(docx|typ|tex|md)$/i, '');
                const markdown = file.typstSource
                  .replace(/^#set\s+[^\n]*\n?/gm, '')
                  .replace(/^(=+)\s+/gm, (_m, eq: string) => `${'#'.repeat(eq.length)} `)
                  .trim();
                downloadTextFile(`${baseName}.md`, markdown, 'text/markdown;charset=utf-8');
                setIsExportOpen(false);
              }}
            >
              Markdown (.md)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsExportOpen(false);
                void handleExportTypstPdf();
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

      <Modal
        open={isCiteModalOpen}
        title={citeModalTab === 'new' ? 'Insert new citation' : 'Insert citation from Mendeley library'}
        onClose={() => {
          setIsCiteModalOpen(false);
          setCiteModalSearch('');
          resetNewCitationForm();
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}>
          <div
            role="tablist"
            aria-label="Citation modal mode"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: tokens.spacing[2],
              borderBottom: `1px solid ${tokens.colors.border.default}`,
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={citeModalTab === 'new'}
              onClick={() => {
                setCiteModalTab('new');
              }}
              style={{
                padding: `${tokens.spacing[2]} ${tokens.spacing[2]}`,
                border: 'none',
                borderBottom: `2px solid ${citeModalTab === 'new' ? tokens.colors.brand.primary : tokens.colors.border.transparent}`,
                backgroundColor: tokens.colors.border.transparent,
                color: citeModalTab === 'new' ? tokens.colors.brand.primary : tokens.colors.text.secondary,
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.sm.fontSize,
                fontWeight: tokens.fontWeight.bold,
                cursor: 'pointer',
              }}
            >
              New citation
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={citeModalTab === 'library'}
              onClick={() => {
                setCiteModalTab('library');
              }}
              style={{
                padding: `${tokens.spacing[2]} ${tokens.spacing[2]}`,
                border: 'none',
                borderBottom: `2px solid ${citeModalTab === 'library' ? tokens.colors.brand.primary : tokens.colors.border.transparent}`,
                backgroundColor: tokens.colors.border.transparent,
                color: citeModalTab === 'library' ? tokens.colors.brand.primary : tokens.colors.text.secondary,
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.sm.fontSize,
                fontWeight: tokens.fontWeight.bold,
                cursor: 'pointer',
              }}
            >
              From library ({inspectorPapers.length})
            </button>
          </div>

          {citeModalTab === 'new' ? (
            <form
              onSubmit={handleCreateAndInsertCitation}
              style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}
            >
              {newCiteError && <ErrorState title="Missing details" description={newCiteError} />}
              <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontFamily: tokens.fontFamily, fontSize: tokens.typeScale.sm.fontSize, color: tokens.colors.text.secondary }}>
                Title
                <input
                  type="text"
                  aria-label="Citation title"
                  placeholder="Paper or book title"
                  value={newCiteTitle}
                  onChange={(e) => {
                    setNewCiteTitle(e.target.value);
                    if (newCiteError) setNewCiteError(null);
                  }}
                  style={{
                    height: '36px',
                    padding: `0 ${tokens.spacing[3]}`,
                    borderRadius: tokens.radius.control,
                    border: `1px solid ${tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.white,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.base.fontSize,
                    color: tokens.colors.text.primary,
                  }}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontFamily: tokens.fontFamily, fontSize: tokens.typeScale.sm.fontSize, color: tokens.colors.text.secondary }}>
                Authors
                <input
                  type="text"
                  aria-label="Citation authors"
                  placeholder="e.g. Jane Doe, John Smith"
                  value={newCiteAuthors}
                  onChange={(e) => {
                    setNewCiteAuthors(e.target.value);
                    if (newCiteError) setNewCiteError(null);
                  }}
                  style={{
                    height: '36px',
                    padding: `0 ${tokens.spacing[3]}`,
                    borderRadius: tokens.radius.control,
                    border: `1px solid ${tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.white,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.base.fontSize,
                    color: tokens.colors.text.primary,
                  }}
                />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: tokens.spacing[2] }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontFamily: tokens.fontFamily, fontSize: tokens.typeScale.sm.fontSize, color: tokens.colors.text.secondary }}>
                  Year
                  <input
                    type="number"
                    aria-label="Citation year"
                    value={newCiteYear}
                    onChange={(e) => {
                      setNewCiteYear(e.target.value);
                    }}
                    style={{
                      height: '36px',
                      padding: `0 ${tokens.spacing[3]}`,
                      borderRadius: tokens.radius.control,
                      border: `1px solid ${tokens.colors.border.default}`,
                      backgroundColor: tokens.colors.surface.white,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.base.fontSize,
                      color: tokens.colors.text.primary,
                    }}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontFamily: tokens.fontFamily, fontSize: tokens.typeScale.sm.fontSize, color: tokens.colors.text.secondary }}>
                  Type
                  <select
                    aria-label="Citation type"
                    value={newCiteType}
                    onChange={(e) => {
                      setNewCiteType(e.target.value as PublicationType);
                    }}
                    style={{
                      height: '36px',
                      padding: `0 ${tokens.spacing[2]}`,
                      borderRadius: tokens.radius.control,
                      border: `1px solid ${tokens.colors.border.default}`,
                      backgroundColor: tokens.colors.surface.white,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.base.fontSize,
                      color: tokens.colors.text.primary,
                    }}
                  >
                    <option value="Journal">Journal</option>
                    <option value="Conference">Conference</option>
                    <option value="Book">Book</option>
                    <option value="Preprint">Preprint</option>
                  </select>
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: tokens.spacing[2] }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontFamily: tokens.fontFamily, fontSize: tokens.typeScale.sm.fontSize, color: tokens.colors.text.secondary }}>
                  Venue / Journal
                  <input
                    type="text"
                    aria-label="Citation venue"
                    placeholder="e.g. Nature Medicine"
                    value={newCiteVenue}
                    onChange={(e) => {
                      setNewCiteVenue(e.target.value);
                    }}
                    style={{
                      height: '36px',
                      padding: `0 ${tokens.spacing[3]}`,
                      borderRadius: tokens.radius.control,
                      border: `1px solid ${tokens.colors.border.default}`,
                      backgroundColor: tokens.colors.surface.white,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.base.fontSize,
                      color: tokens.colors.text.primary,
                    }}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontFamily: tokens.fontFamily, fontSize: tokens.typeScale.sm.fontSize, color: tokens.colors.text.secondary }}>
                  DOI / ISBN
                  <input
                    type="text"
                    aria-label="Citation DOI"
                    placeholder="10.xxxx/..."
                    value={newCiteDoi}
                    onChange={(e) => {
                      setNewCiteDoi(e.target.value);
                    }}
                    style={{
                      height: '36px',
                      padding: `0 ${tokens.spacing[3]}`,
                      borderRadius: tokens.radius.control,
                      border: `1px solid ${tokens.colors.border.default}`,
                      backgroundColor: tokens.colors.surface.white,
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.base.fontSize,
                      color: tokens.colors.text.primary,
                    }}
                  />
                </label>
              </div>
              <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontFamily: tokens.fontFamily, fontSize: tokens.typeScale.sm.fontSize, color: tokens.colors.text.secondary }}>
                Cited passage / excerpt (optional)
                <textarea
                  aria-label="Citation excerpt"
                  placeholder="Paste the exact passage you are citing..."
                  rows={3}
                  value={newCiteQuote}
                  onChange={(e) => {
                    setNewCiteQuote(e.target.value);
                  }}
                  style={{
                    padding: tokens.spacing[2],
                    borderRadius: tokens.radius.control,
                    border: `1px solid ${tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.white,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.base.fontSize,
                    color: tokens.colors.text.primary,
                    resize: 'vertical',
                  }}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1], fontFamily: tokens.fontFamily, fontSize: tokens.typeScale.sm.fontSize, color: tokens.colors.text.secondary }}>
                Page (optional)
                <input
                  type="text"
                  aria-label="Citation excerpt page"
                  placeholder="e.g. 12-15"
                  value={newCitePage}
                  onChange={(e) => {
                    setNewCitePage(e.target.value);
                  }}
                  style={{
                    height: '36px',
                    padding: `0 ${tokens.spacing[3]}`,
                    borderRadius: tokens.radius.control,
                    border: `1px solid ${tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.white,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.base.fontSize,
                    color: tokens.colors.text.primary,
                  }}
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: tokens.spacing[2], paddingTop: tokens.spacing[1] }}>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setIsCiteModalOpen(false);
                    resetNewCitationForm();
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Add &amp; insert citation
                </Button>
              </div>
            </form>
          ) : (
            <>
          <SearchInput
            aria-label="Search Mendeley library"
            placeholder="Search by paper title, author, journal, or DOI..."
            value={citeModalSearch}
            onChange={(e) => {
              setCiteModalSearch(e.target.value);
            }}
            width="100%"
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
            {inspectorPapers.filter((paper) => {
              const q = citeModalSearch.trim().toLowerCase();
              if (!q) return true;
              return (
                paper.title.toLowerCase().includes(q) ||
                paper.meta.toLowerCase().includes(q) ||
                paper.doi.toLowerCase().includes(q)
              );
            }).map((paper) => {
              return (
                <div
                  key={paper.id}
                  style={{
                    padding: tokens.spacing[3],
                    borderRadius: tokens.radius.card,
                    border: `1px solid ${tokens.colors.border.default}`,
                    backgroundColor: tokens.colors.surface.subtle,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: tokens.spacing[3],
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                    <span
                      style={{
                        fontFamily: tokens.fontFamily,
                        fontSize: tokens.typeScale.base.fontSize,
                        fontWeight: tokens.fontWeight.bold,
                        color: tokens.colors.text.primary,
                      }}
                    >
                      {paper.title}
                    </span>
                    <span
                      style={{
                        fontFamily: tokens.fontFamily,
                        fontSize: tokens.typeScale.xs.fontSize,
                        color: tokens.colors.text.secondary,
                      }}
                    >
                      {paper.meta}
                    </span>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      const matchedCitation = citations.find((citation) => citation.id === paper.id);
                      if (matchedCitation) {
                        handleInsertCitationKey(matchedCitation);
                      }
                      setActiveCiteId(paper.id);
                      setRightTab('citations');
                      setCiteSubTab('selected');
                      setIsAiOpen(true);
                      setIsCiteModalOpen(false);
                    }}
                  >
                    Insert citation
                  </Button>
                </div>
              );
            })}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: tokens.spacing[2],
              borderTop: `1px solid ${tokens.colors.border.default}`,
            }}
          >
            <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
              Formatting as {file.style}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsCiteModalOpen(false);
                void navigate(citationTablePath(file.id));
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
                cursor: 'pointer',
              }}
            >
              <span>Open full Citation Table</span>
              <ArrowRight size={14} />
            </button>
          </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
