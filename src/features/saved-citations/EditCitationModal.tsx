import { useState, type SyntheticEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  ErrorState,
  Modal,
  TextInput,
  tokens,
  type CitedSnippet,
  type SavedCitation,
  type UpdateCitationPatch,
} from '../../platform';

export interface EditCitationModalProps {
  citation: SavedCitation | null;
  citationLists: string[];
  onClose: () => void;
  onSaveMetadata: (citationId: string, patch: UpdateCitationPatch) => void;
  onDeleteCitation: (citationId: string) => void;
  onUpsertSnippet: (citationId: string, snippet: CitedSnippet) => void;
  onRemoveSnippet: (citationId: string, snippetId: string) => void;
}

interface EditCitationFormProps {
  citation: SavedCitation;
  citationLists: string[];
  onClose: () => void;
  onSaveMetadata: (citationId: string, patch: UpdateCitationPatch) => void;
  onDeleteCitation: (citationId: string) => void;
  onUpsertSnippet: (citationId: string, snippet: CitedSnippet) => void;
  onRemoveSnippet: (citationId: string, snippetId: string) => void;
}

function EditCitationForm({
  citation,
  citationLists,
  onClose,
  onSaveMetadata,
  onDeleteCitation,
  onUpsertSnippet,
  onRemoveSnippet,
}: EditCitationFormProps) {
  const [title, setTitle] = useState(citation.title);
  const [authors, setAuthors] = useState(citation.authors);
  const [year, setYear] = useState(String(citation.year));
  const [venue, setVenue] = useState(citation.venue);
  const [issnOrIsbn, setIssnOrIsbn] = useState(citation.issnOrIsbn);
  const [listName, setListName] = useState(citation.listName);
  const [formError, setFormError] = useState<string | null>(null);

  const [editingSnippetId, setEditingSnippetId] = useState<string | null>(null);
  const [snippetSection, setSnippetSection] = useState('');
  const [snippetPage, setSnippetPage] = useState('');
  const [snippetQuote, setSnippetQuote] = useState('');
  const [snippetError, setSnippetError] = useState<string | null>(null);

  const handleSaveMetadata = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedAuthors = authors.trim();
    const parsedYear = Number.parseInt(year.trim(), 10);
    if (!trimmedTitle || !trimmedAuthors || !Number.isFinite(parsedYear)) {
      setFormError('Title, authors, and a valid publication year are required.');
      return;
    }
    setFormError(null);
    const trimmedVenue = venue.trim();
    const trimmedIssn = issnOrIsbn.trim();
    const trimmedList = listName.trim();
    const patch: UpdateCitationPatch = {
      title: trimmedTitle,
      authors: trimmedAuthors,
      year: parsedYear,
      venue: trimmedVenue,
      issnOrIsbn: trimmedIssn,
      ...(trimmedList ? { listName: trimmedList } : {}),
    };
    onSaveMetadata(citation.id, patch);
    onClose();
  };

  const handleEditSnippet = (snippet: CitedSnippet) => {
    setEditingSnippetId(snippet.id);
    setSnippetSection(snippet.sectionLabel);
    setSnippetPage(snippet.page ?? '');
    setSnippetQuote(snippet.quote);
    setSnippetError(null);
  };

  const handleCancelSnippetEdit = () => {
    setEditingSnippetId(null);
    setSnippetSection('');
    setSnippetPage('');
    setSnippetQuote('');
    setSnippetError(null);
  };

  const handleSaveSnippet = () => {
    const trimmedSection = snippetSection.trim();
    const trimmedQuote = snippetQuote.trim();
    const trimmedPage = snippetPage.trim();
    if (!trimmedSection || !trimmedQuote) {
      setSnippetError('Section label and quote are required for a snippet.');
      return;
    }
    setSnippetError(null);
    const existing = editingSnippetId
      ? citation.citedSnippets.find((s) => s.id === editingSnippetId)
      : undefined;
    const nextSnippet: CitedSnippet = {
      id: editingSnippetId ?? `snip-${String(Date.now())}`,
      sectionLabel: trimmedSection,
      quote: trimmedQuote,
      ...(existing?.similarityScore !== undefined
        ? { similarityScore: existing.similarityScore }
        : {}),
      ...(trimmedPage ? { page: trimmedPage } : {}),
    };
    onUpsertSnippet(citation.id, nextSnippet);
    handleCancelSnippetEdit();
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: tokens.spacing[4],
        maxHeight: '72vh',
        overflowY: 'auto',
        paddingRight: tokens.spacing[1],
      }}
    >
      <form
        onSubmit={handleSaveMetadata}
        style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[3] }}
      >
        {formError && <ErrorState title="Invalid citation metadata" description={formError} />}

        <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
          <span
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              fontWeight: tokens.fontWeight.bold,
              color: tokens.colors.text.secondary,
            }}
          >
            Title
          </span>
          <TextInput
            aria-label="Citation title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
            }}
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
          <span
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              fontWeight: tokens.fontWeight.bold,
              color: tokens.colors.text.secondary,
            }}
          >
            Authors
          </span>
          <TextInput
            aria-label="Citation authors"
            value={authors}
            onChange={(e) => {
              setAuthors(e.target.value);
            }}
          />
        </label>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 2fr',
            gap: tokens.spacing[3],
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.xs.fontSize,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.secondary,
              }}
            >
              Year
            </span>
            <TextInput
              aria-label="Citation year"
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.xs.fontSize,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.secondary,
              }}
            >
              Venue
            </span>
            <TextInput
              aria-label="Citation venue"
              value={venue}
              onChange={(e) => {
                setVenue(e.target.value);
              }}
            />
          </label>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: tokens.spacing[3],
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.xs.fontSize,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.secondary,
              }}
            >
              ISSN / ISBN / DOI
            </span>
            <TextInput
              aria-label="Citation ISSN or DOI"
              value={issnOrIsbn}
              onChange={(e) => {
                setIssnOrIsbn(e.target.value);
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.xs.fontSize,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.secondary,
              }}
            >
              Saved list
            </span>
            <TextInput
              aria-label="Citation list name"
              list="citation-list-options"
              value={listName}
              onChange={(e) => {
                setListName(e.target.value);
              }}
            />
            <datalist id="citation-list-options">
              {citationLists.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: tokens.spacing[2],
            paddingTop: tokens.spacing[1],
          }}
        >
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon={<Trash2 size={14} />}
            onClick={() => {
              onDeleteCitation(citation.id);
              onClose();
            }}
            style={{ color: tokens.colors.text.risk }}
          >
            Delete citation
          </Button>

          <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}>
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Save changes
            </Button>
          </div>
        </div>
      </form>

      <div
        style={{
          borderTop: `1px solid ${tokens.colors.border.default}`,
          paddingTop: tokens.spacing[3],
          display: 'flex',
          flexDirection: 'column',
          gap: tokens.spacing[3],
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.sm.fontSize,
              fontWeight: tokens.fontWeight.bold,
              color: tokens.colors.text.primary,
            }}
          >
            Cited snippets ({citation.citedSnippets.length})
          </span>
        </div>

        {citation.citedSnippets.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
            {citation.citedSnippets.map((snippet) => (
              <div
                key={snippet.id}
                style={{
                  padding: tokens.spacing[3],
                  borderRadius: tokens.radius.control,
                  border: `1px solid ${tokens.colors.border.default}`,
                  backgroundColor: tokens.colors.surface.subtle,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: tokens.spacing[2],
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: tokens.spacing[2],
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2], flexWrap: 'wrap' }}>
                    <Badge variant="mint">{snippet.sectionLabel}</Badge>
                    {snippet.page && <Badge variant="neutral">p. {snippet.page}</Badge>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[1] }}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Edit snippet ${snippet.sectionLabel}`}
                      icon={<Pencil size={13} />}
                      onClick={() => {
                        handleEditSnippet(snippet);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete snippet ${snippet.sectionLabel}`}
                      icon={<Trash2 size={13} />}
                      onClick={() => {
                        onRemoveSnippet(citation.id, snippet.id);
                        if (editingSnippetId === snippet.id) {
                          handleCancelSnippetEdit();
                        }
                      }}
                      style={{ color: tokens.colors.text.risk }}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
                <p
                  style={{
                    margin: 0,
                    fontFamily: tokens.fontFamily,
                    fontSize: tokens.typeScale.xs.fontSize,
                    lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                    color: tokens.colors.text.primary,
                  }}
                >
                  {snippet.quote}
                </p>
              </div>
            ))}
          </div>
        )}

        <div
          style={{
            padding: tokens.spacing[3],
            borderRadius: tokens.radius.control,
            border: `1px solid ${tokens.colors.border.default}`,
            backgroundColor: tokens.colors.surface.white,
            display: 'flex',
            flexDirection: 'column',
            gap: tokens.spacing[2],
          }}
        >
          <span
            style={{
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              fontWeight: tokens.fontWeight.bold,
              color: tokens.colors.text.secondary,
            }}
          >
            {editingSnippetId ? 'Edit snippet' : 'Add snippet'}
          </span>
          {snippetError && <ErrorState title="Snippet error" description={snippetError} />}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '2fr 1fr',
              gap: tokens.spacing[2],
            }}
          >
            <TextInput
              aria-label="Snippet section label"
              placeholder="Section label (e.g. Sec 2.1)"
              value={snippetSection}
              onChange={(e) => {
                setSnippetSection(e.target.value);
              }}
            />
            <TextInput
              aria-label="Snippet page"
              placeholder="Page (e.g. 4)"
              value={snippetPage}
              onChange={(e) => {
                setSnippetPage(e.target.value);
              }}
            />
          </div>

          <textarea
            aria-label="Snippet quote"
            placeholder="Verbatim excerpt from source..."
            rows={3}
            value={snippetQuote}
            onChange={(e) => {
              setSnippetQuote(e.target.value);
            }}
            style={{
              width: '100%',
              padding: tokens.spacing[2],
              borderRadius: tokens.radius.control,
              border: `1px solid ${tokens.colors.border.default}`,
              backgroundColor: tokens.colors.surface.white,
              color: tokens.colors.text.primary,
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.sm.fontSize,
              lineHeight: tokens.typeScale.sm.lineHeight,
              resize: 'vertical',
              boxSizing: 'border-box',
            }}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: tokens.spacing[2] }}>
            {editingSnippetId && (
              <Button type="button" variant="secondary" size="sm" onClick={handleCancelSnippetEdit}>
                Cancel edit
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Plus size={14} />}
              onClick={handleSaveSnippet}
            >
              {editingSnippetId ? 'Save snippet' : 'Add snippet'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function EditCitationModal({
  citation,
  citationLists,
  onClose,
  onSaveMetadata,
  onDeleteCitation,
  onUpsertSnippet,
  onRemoveSnippet,
}: EditCitationModalProps) {
  if (!citation) {
    return null;
  }

  return (
    <Modal open={true} title="Edit citation" onClose={onClose}>
      <EditCitationForm
        key={citation.id}
        citation={citation}
        citationLists={citationLists}
        onClose={onClose}
        onSaveMetadata={onSaveMetadata}
        onDeleteCitation={onDeleteCitation}
        onUpsertSnippet={onUpsertSnippet}
        onRemoveSnippet={onRemoveSnippet}
      />
    </Modal>
  );
}
