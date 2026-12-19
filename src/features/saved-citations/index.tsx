import { useState, type SyntheticEvent } from 'react';
import { Plus } from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  TextInput,
  WorkspaceLayout,
  tokens,
  useFolioStore,
} from '../../platform';

export function SavedCitationsPage() {
  const { citations, citationLists, createCitationList, assignCitationList } = useFolioStore();
  const [selectedList, setSelectedList] = useState<string>('ALL');
  const [newListName, setNewListName] = useState('');
  const [listError, setListError] = useState<string | null>(null);

  const visibleCitations =
    selectedList === 'ALL'
      ? citations
      : citations.filter((citation) => citation.listName === selectedList);

  const handleCreateList = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newListName.trim()) {
      setListError('Enter a list name before creating a list.');
      return;
    }
    setListError(null);
    createCitationList(newListName);
    setNewListName('');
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
                letterSpacing: '-0.2px',
                color: tokens.colors.text.primary,
              }}
            >
              Saved citations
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
              Group papers into lists to organize reading and insert into manuscripts later.
            </p>
          </div>

          <form
            onSubmit={handleCreateList}
            style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2] }}
          >
            <TextInput
              aria-label="New list name"
              placeholder="New list name..."
              value={newListName}
              onChange={(e) => {
                setNewListName(e.target.value);
                if (listError) setListError(null);
              }}
              style={{
                width: '176px',
                height: '32px',
                borderRadius: tokens.radius.card,
                fontSize: tokens.typeScale.sm.fontSize,
              }}
            />
            <Button type="submit" variant="secondary" size="sm" icon={<Plus size={16} />}>
              New list
            </Button>
          </form>
        </header>

        {listError && <ErrorState title="Invalid list name" description={listError} />}

        <div
          role="tablist"
          aria-label="Citation lists"
          style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacing[1] }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedList === 'ALL'}
            onClick={() => {
              setSelectedList('ALL');
            }}
            style={{
              height: '32px',
              padding: `0 ${tokens.spacing[3]}`,
              borderRadius: tokens.radius.control,
              border: `1px solid ${selectedList === 'ALL' ? tokens.colors.border.transparent : tokens.colors.border.default}`,
              backgroundColor: selectedList === 'ALL' ? tokens.colors.surface.mint : tokens.colors.surface.white,
              color: selectedList === 'ALL' ? tokens.colors.brand.inkOnMint : tokens.colors.text.secondary,
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.sm.fontSize,
              lineHeight: tokens.typeScale.sm.lineHeight,
              fontWeight: tokens.fontWeight.regular,
              cursor: 'pointer',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            All saved ({citations.length})
          </button>

          {citationLists.map((listName) => {
            const active = selectedList === listName;
            return (
              <button
                key={listName}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedList(listName);
                }}
                style={{
                  height: '32px',
                  padding: `0 ${tokens.spacing[3]}`,
                  borderRadius: tokens.radius.control,
                  border: `1px solid ${active ? tokens.colors.border.transparent : tokens.colors.border.default}`,
                  backgroundColor: active ? tokens.colors.surface.mint : tokens.colors.surface.white,
                  color: active ? tokens.colors.brand.inkOnMint : tokens.colors.text.secondary,
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.sm.fontSize,
                  lineHeight: tokens.typeScale.sm.lineHeight,
                  fontWeight: tokens.fontWeight.regular,
                  cursor: 'pointer',
                }}
              >
                {listName}
              </button>
            );
          })}
        </div>

        {visibleCitations.length === 0 ? (
          <EmptyState
            title="No papers in this list"
            description="Assign papers using the Saved list selector or switch to All saved."
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSelectedList('ALL');
                }}
              >
                View all saved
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
                    Paper
                  </th>
                  <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>
                    Venue
                  </th>
                  <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>
                    Index
                  </th>
                  <th style={{ padding: `${tokens.spacing[3]} ${tokens.spacing[4]}`, fontWeight: tokens.fontWeight.regular }}>
                    Saved list
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleCitations.map((citation, index) => (
                  <tr
                    key={citation.id}
                    style={{
                      borderTop: index === 0 ? 'none' : `1px solid ${tokens.colors.border.default}`,
                    }}
                  >
                    <td style={{ padding: `${tokens.spacing[4]} ${tokens.spacing[4]}` }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                        <span
                          style={{
                            fontWeight: tokens.fontWeight.regular,
                            fontSize: tokens.typeScale.sm.fontSize,
                            lineHeight: tokens.typeScale.sm.lineHeight,
                            color: tokens.colors.text.primary,
                          }}
                        >
                          {citation.title}
                        </span>
                        <span
                          style={{
                            fontSize: tokens.typeScale.smRelaxed.fontSize,
                            lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                            color: tokens.colors.text.secondary,
                          }}
                        >
                          {citation.authors} · {citation.year}
                        </span>
                      </div>
                    </td>
                    <td style={{ padding: `${tokens.spacing[4]} ${tokens.spacing[4]}`, color: tokens.colors.text.secondary }}>
                      {citation.shortVenue}
                    </td>
                    <td style={{ padding: `${tokens.spacing[4]} ${tokens.spacing[4]}` }}>
                      <Badge variant={citation.indexTier === 'Q1' ? 'mint' : 'neutral'}>
                        {citation.indexTier}
                      </Badge>
                    </td>
                    <td style={{ padding: `${tokens.spacing[4]} ${tokens.spacing[4]}` }}>
                      <select
                        aria-label={`Saved list for ${citation.title}`}
                        value={citation.listName}
                        onChange={(e) => {
                          assignCitationList(citation.id, e.target.value);
                        }}
                        style={{
                          height: '30px',
                          padding: `0 ${tokens.spacing[2]}`,
                          borderRadius: tokens.radius.control,
                          border: `1px solid ${tokens.colors.border.default}`,
                          backgroundColor: tokens.colors.surface.white,
                          color: tokens.colors.text.primary,
                          fontFamily: tokens.fontFamily,
                          fontSize: tokens.typeScale.xs.fontSize,
                        }}
                      >
                        {citationLists.map((listName) => (
                          <option key={listName} value={listName}>
                            {listName}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
