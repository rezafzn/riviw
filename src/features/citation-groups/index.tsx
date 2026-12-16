import { Layers } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  EmptyState,
  ROUTES,
  WorkspaceLayout,
  tokens,
  useFolioStore,
} from '../../platform';

export function CitationGroupsPage() {
  const navigate = useNavigate();
  const { groups, citations } = useFolioStore();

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
              Citation groups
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
              Browse grouped citation collections and open any group to inspect or assign papers.
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void navigate(ROUTES.savedCitations);
            }}
          >
            Manage all saved citations
          </Button>
        </header>

        {groups.length === 0 ? (
          <EmptyState
            title="No citation groups"
            description="Create a list in Saved citations to organize papers into groups."
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  void navigate(ROUTES.savedCitations);
                }}
              >
                Go to saved citations
              </Button>
            }
          />
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: tokens.spacing[4],
            }}
          >
            {groups.map((group) => {
              const members = citations.filter((c) => group.paperIds.includes(c.id));
              return (
                <article
                  key={group.id}
                  onClick={() => {
                    void navigate(ROUTES.savedCitations);
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: tokens.spacing[4],
                    padding: tokens.spacing[5],
                    borderRadius: tokens.radius.panel,
                    backgroundColor: tokens.colors.surface.white,
                    border: `1px solid ${tokens.colors.border.default}`,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[3] }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: tokens.radius.control,
                        backgroundColor: tokens.colors.surface.mint,
                        color: tokens.colors.brand.primary,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Layers size={18} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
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
                        {group.name}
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
                        {members.length} {members.length === 1 ? 'paper' : 'papers'} · {group.updatedAt}
                      </span>
                    </div>
                  </div>

                  {members.length === 0 ? (
                    <p
                      style={{
                        margin: 0,
                        fontFamily: tokens.fontFamily,
                        fontSize: tokens.typeScale.xs.fontSize,
                        color: tokens.colors.text.muted,
                      }}
                    >
                      No papers assigned to this group.
                    </p>
                  ) : (
                    <ul
                      style={{
                        margin: 0,
                        padding: 0,
                        listStyle: 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: tokens.spacing[2],
                      }}
                    >
                      {members.slice(0, 3).map((paper) => {
                        const firstAuthor = paper.authors.split(',')[0] ?? paper.authors;
                        return (
                          <li
                            key={paper.id}
                            style={{
                              fontFamily: tokens.fontFamily,
                              fontSize: tokens.typeScale.xs.fontSize,
                              lineHeight: tokens.typeScale.xs.lineHeight,
                              color: tokens.colors.text.secondary,
                            }}
                          >
                            • {firstAuthor} et al. ({paper.year}) — {paper.shortVenue}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
