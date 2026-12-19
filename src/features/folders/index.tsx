import { useState, type SyntheticEvent } from 'react';
import { FolderOpen, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  EmptyState,
  ErrorState,
  Modal,
  TextInput,
  WorkspaceLayout,
  editorPath,
  tokens,
  useFolioStore,
} from '../../platform';

export function FoldersPage() {
  const navigate = useNavigate();
  const { folders, files, activeDocId, createFolder } = useFolioStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [folderError, setFolderError] = useState<string | null>(null);

  const handleCreateFolder = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!folderName.trim()) {
      setFolderError('Folder name is required.');
      return;
    }
    setFolderError(null);
    createFolder({ name: folderName, description: '0 manuscripts · 0 citations' });
    setFolderName('');
    setIsModalOpen(false);
  };

  const openPreviewFile = (fileTitle: string) => {
    const matched = files.find((f) => f.title === fileTitle);
    void navigate(editorPath(matched ? matched.id : activeDocId));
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
              Folders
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
              Organize manuscripts and linked citation libraries by research project.
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            icon={<Plus size={16} />}
            onClick={() => {
              setIsModalOpen(true);
            }}
          >
            New folder
          </Button>
        </header>

        {folders.length === 0 ? (
          <EmptyState
            title="No project folders"
            description="Create a folder to organize manuscripts and citations by project."
          />
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: tokens.spacing[3],
            }}
          >
            {folders.map((folder, index) => (
              <article
                key={folder.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: tokens.spacing[3],
                  padding: '17px',
                  borderRadius: tokens.radius.panel,
                  backgroundColor: tokens.colors.surface.white,
                  border: `1px solid ${tokens.colors.border.default}`,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: tokens.spacing[3],
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[3] }}>
                    <div
                      style={{
                        width: '40px',
                        height: '40px',
                        borderRadius: tokens.radius.control,
                        backgroundColor: index < 2 ? tokens.colors.surface.mint : tokens.colors.surface.muted,
                        color: index < 2 ? tokens.colors.brand.primary : tokens.colors.text.secondary,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <FolderOpen size={20} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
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
                        {folder.name}
                      </h2>
                      <span
                        style={{
                          fontFamily: tokens.fontFamily,
                          fontSize: tokens.typeScale.smRelaxed.fontSize,
                          lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                          color: tokens.colors.text.secondary,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {folder.description}
                      </span>
                    </div>
                  </div>
                  <span
                    style={{
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.xs.fontSize,
                      lineHeight: tokens.typeScale.xs.lineHeight,
                      color: tokens.colors.text.secondary,
                    }}
                  >
                    {folder.updatedAt}
                  </span>
                </div>

                <div
                  style={{
                    borderTop: `1px solid ${tokens.colors.border.default}`,
                    paddingTop: '9px',
                  }}
                >
                  {folder.previewFiles.length === 0 ? (
                    <p
                      style={{
                        margin: 0,
                        fontFamily: tokens.fontFamily,
                        fontSize: tokens.typeScale.smRelaxed.fontSize,
                        lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                        color: tokens.colors.text.muted,
                      }}
                    >
                      No manuscripts in this folder yet.
                    </p>
                  ) : (
                    <ul
                      style={{
                        margin: 0,
                        padding: 0,
                        listStyle: 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: tokens.spacing[1],
                      }}
                    >
                      {folder.previewFiles.map((fileName) => (
                        <li key={fileName}>
                          <button
                            type="button"
                            onClick={() => {
                              openPreviewFile(fileName);
                            }}
                            style={{
                              border: 'none',
                              padding: 0,
                              backgroundColor: tokens.colors.border.transparent,
                              color: tokens.colors.text.primary,
                              fontFamily: tokens.fontFamily,
                              fontSize: tokens.typeScale.smRelaxed.fontSize,
                              lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                              textAlign: 'left',
                              cursor: 'pointer',
                            }}
                          >
                            • {fileName}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={isModalOpen}
        title="New folder"
        onClose={() => {
          setIsModalOpen(false);
          setFolderError(null);
        }}
      >
        <form
          onSubmit={handleCreateFolder}
          style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[4] }}
        >
          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: tokens.spacing[1],
              fontSize: tokens.typeScale.xs.fontSize,
              fontWeight: tokens.fontWeight.bold,
            }}
          >
            Folder name
            <TextInput
              placeholder="e.g. Systematic Reviews"
              value={folderName}
              onChange={(e) => {
                setFolderName(e.target.value);
                if (folderError) setFolderError(null);
              }}
            />
          </label>

          {folderError && <ErrorState title="Invalid folder" description={folderError} />}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: tokens.spacing[2] }}>
            <Button
              variant="secondary"
              onClick={() => {
                setIsModalOpen(false);
                setFolderError(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create folder
            </Button>
          </div>
        </form>
      </Modal>
    </WorkspaceLayout>
  );
}
