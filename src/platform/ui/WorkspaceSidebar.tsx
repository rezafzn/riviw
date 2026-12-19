import { useEffect, useState, type ReactNode } from 'react';
import {
  Bookmark,
  FileText,
  FolderOpen,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  PlusSquare,
  Settings,
  BookOpen,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { fetchIntegrationHealth, type IntegrationHealth } from '../integrations/ai';
import { ROUTES } from '../shell';
import { useFolioStore, type CitationStyle } from '../store/context';
import { tokens } from '../tokens';
import { Button } from './Button';
import { Modal } from './Modal';
import { ResizeHandle } from './ResizeHandle';
import { usePersistedBoolean, usePersistedNumber } from './usePersistedState';

const SIDEBAR_DEFAULT_WIDTH = 240;
const SIDEBAR_MIN_WIDTH = 180;
const SIDEBAR_MAX_WIDTH = 360;
const SIDEBAR_COLLAPSED_WIDTH = 64;

interface NavItemProps {
  to: string;
  label: string;
  count?: number;
  icon: ReactNode;
  collapsed: boolean;
}

function SidebarNavItem({ to, label, count, icon, collapsed }: NavItemProps) {
  return (
    <NavLink
      to={to}
      end={to === ROUTES.workspace}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      className="folio-nav-item"
      style={({ isActive }) => ({
        display: 'flex',
        alignItems: 'center',
        justifyContent: collapsed ? 'center' : 'space-between',
        height: '36px',
        paddingLeft: collapsed ? 0 : tokens.spacing[2],
        paddingRight: collapsed ? 0 : tokens.spacing[2],
        borderRadius: tokens.radius.control,
        textDecoration: 'none',
        fontFamily: tokens.fontFamily,
        fontSize: tokens.typeScale.sm.fontSize,
        lineHeight: tokens.typeScale.sm.lineHeight,
        fontWeight: tokens.fontWeight.regular,
        backgroundColor: isActive ? tokens.colors.surface.mint : tokens.colors.border.transparent,
        color: isActive ? tokens.colors.brand.inkOnMint : tokens.colors.text.secondary,
        transition: `background-color ${tokens.motion.fast}, color ${tokens.motion.fast}`,
      })}
    >
      {({ isActive }) => (
        <>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: tokens.spacing[2],
              minWidth: 0,
            }}
          >
            {icon}
            {!collapsed && (
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {label}
              </span>
            )}
          </span>
          {!collapsed && count !== undefined && (
            <span
              style={{
                fontSize: tokens.typeScale.xs.fontSize,
                lineHeight: tokens.typeScale.xs.lineHeight,
                color: isActive ? tokens.colors.brand.inkOnMint : tokens.colors.text.secondary,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {count}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

export function WorkspaceSidebar() {
  const {
    files,
    folders,
    citations,
    groups,
    settings,
    mendeleySyncStatus,
    mendeleyError,
    workspaceSyncStatus,
    workspaceSyncError,
    workspaceLastSyncedAt,
    updateSettings,
    connectMendeley,
    disconnectMendeley,
    saveWorkspaceToServer,
    loadWorkspaceFromServer,
    resetServerWorkspace,
    startBlankWorkspace,
    resetWorkspace,
  } = useFolioStore();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [integrationHealth, setIntegrationHealth] = useState<IntegrationHealth | null>(null);
  const [healthUnavailable, setHealthUnavailable] = useState(false);
  const [isCollapsed, setIsCollapsed] = usePersistedBoolean('folio:ui:workspaceSidebarCollapsed', false);

  useEffect(() => {
    if (!isSettingsOpen) return;
    const controller = new AbortController();
    setHealthUnavailable(false);
    void fetchIntegrationHealth(controller.signal)
      .then((health) => {
        if (controller.signal.aborted) return;
        setIntegrationHealth(health);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setIntegrationHealth(null);
        setHealthUnavailable(true);
      });
    return () => {
      controller.abort();
    };
  }, [isSettingsOpen]);
  const [sidebarWidth, setSidebarWidth] = usePersistedNumber(
    'folio:ui:workspaceSidebarWidth',
    SIDEBAR_DEFAULT_WIDTH,
    SIDEBAR_MIN_WIDTH,
    SIDEBAR_MAX_WIDTH,
  );

  return (
    <>
      <aside
        aria-label="Workspace navigation"
        style={{
          width: isCollapsed ? `${String(SIDEBAR_COLLAPSED_WIDTH)}px` : `${String(sidebarWidth)}px`,
          flexShrink: 0,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: `${tokens.spacing[4]} ${isCollapsed ? tokens.spacing[2] : tokens.spacing[3]}`,
          backgroundColor: tokens.colors.surface.subtle,
          borderRight: `1px solid ${tokens.colors.border.default}`,
          boxSizing: 'border-box',
          overflow: 'hidden',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[6] }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              gap: tokens.spacing[2],
              paddingLeft: isCollapsed ? 0 : tokens.spacing[2],
              paddingRight: isCollapsed ? 0 : 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing[2], minWidth: 0 }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: tokens.radius.control,
                  backgroundColor: tokens.colors.brand.primary,
                  color: tokens.colors.text.inverse,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <BookOpen size={18} />
              </div>
              {!isCollapsed && (
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span
                    style={{
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.md.fontSize,
                      lineHeight: tokens.typeScale.md.lineHeight,
                      fontWeight: tokens.fontWeight.bold,
                      color: tokens.colors.text.primary,
                    }}
                  >
                    Riviw
                  </span>
                  <span
                    style={{
                      fontFamily: tokens.fontFamily,
                      fontSize: tokens.typeScale.smRelaxed.fontSize,
                      lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                      color: tokens.colors.text.secondary,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Research Studio
                  </span>
                </div>
              )}
            </div>
            {!isCollapsed && (
              <button
                type="button"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="folio-icon-btn"
                onClick={() => {
                  setIsCollapsed(true);
                }}
                style={{
                  width: '28px',
                  height: '28px',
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
                <PanelLeftClose size={16} />
              </button>
            )}
          </div>

          <nav aria-label="Workspace sections" style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
            {isCollapsed && (
              <button
                type="button"
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="folio-icon-btn"
                onClick={() => {
                  setIsCollapsed(false);
                }}
                style={{
                  width: '100%',
                  height: '36px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: tokens.radius.control,
                  border: 'none',
                  backgroundColor: tokens.colors.border.transparent,
                  color: tokens.colors.text.secondary,
                  cursor: 'pointer',
                  marginBottom: tokens.spacing[1],
                }}
              >
                <PanelLeftOpen size={18} />
              </button>
            )}
            <SidebarNavItem to={ROUTES.open} label="Open" icon={<PlusSquare size={18} />} collapsed={isCollapsed} />
            <SidebarNavItem
              to={ROUTES.workspace}
              label="Files"
              count={files.length}
              icon={<FileText size={18} />}
              collapsed={isCollapsed}
            />
            <SidebarNavItem
              to={ROUTES.folders}
              label="Folders"
              count={folders.length}
              icon={<FolderOpen size={18} />}
              collapsed={isCollapsed}
            />

            <div
              role="separator"
              style={{
                height: '1px',
                backgroundColor: tokens.colors.border.default,
                margin: `${tokens.spacing[1]} 0`,
              }}
            />

            <SidebarNavItem
              to={ROUTES.savedCitations}
              label="Saved citations"
              count={citations.length}
              icon={<Bookmark size={18} />}
              collapsed={isCollapsed}
            />
            <SidebarNavItem
              to={ROUTES.citationGroups}
              label="Citation groups"
              count={groups.length}
              icon={<Layers size={18} />}
              collapsed={isCollapsed}
            />
          </nav>
        </div>

        <div
          style={{
            borderTop: `1px solid ${tokens.colors.border.default}`,
            paddingTop: '13px',
          }}
        >
          <button
            type="button"
            aria-label={isCollapsed ? 'Settings' : undefined}
            title={isCollapsed ? 'Settings' : undefined}
            className="folio-icon-btn"
            onClick={() => {
              setIsSettingsOpen(true);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'flex-start',
              gap: tokens.spacing[2],
              width: '100%',
              height: '36px',
              paddingLeft: isCollapsed ? 0 : tokens.spacing[2],
              paddingRight: isCollapsed ? 0 : tokens.spacing[2],
              borderRadius: tokens.radius.control,
              border: 'none',
              backgroundColor: tokens.colors.border.transparent,
              color: tokens.colors.text.secondary,
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.sm.fontSize,
              lineHeight: tokens.typeScale.sm.lineHeight,
              cursor: 'pointer',
            }}
          >
            <Settings size={18} />
            {!isCollapsed && <span>Settings</span>}
          </button>
        </div>

      <Modal
        open={isSettingsOpen}
        title="Workspace settings"
        onClose={() => {
          setIsSettingsOpen(false);
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[4] }}>
          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: tokens.spacing[1],
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              fontWeight: tokens.fontWeight.bold,
              color: tokens.colors.text.primary,
            }}
          >
            Default citation style
            <select
              aria-label="Default citation style"
              value={settings.defaultStyle}
              onChange={(e) => {
                updateSettings({ defaultStyle: e.target.value as CitationStyle });
              }}
              style={{
                height: '36px',
                padding: `0 ${tokens.spacing[3]}`,
                borderRadius: tokens.radius.control,
                border: `1px solid ${tokens.colors.border.default}`,
                backgroundColor: tokens.colors.surface.white,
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

          <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.sm.fontSize,
                color: tokens.colors.text.primary,
              }}
            >
              <span>Mendeley cloud sync</span>
              <input
                type="checkbox"
                aria-label="Mendeley cloud sync"
                checked={settings.mendeleyConnected}
                onChange={(e) => {
                  if (e.target.checked) {
                    updateSettings({ mendeleyConnected: true });
                  } else {
                    disconnectMendeley();
                  }
                }}
              />
            </label>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacing[2] }}>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void connectMendeley();
                }}
              >
                Connect Mendeley OAuth
              </Button>
              {mendeleySyncStatus === 'error' && mendeleyError && (
                <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.risk }}>
                  {mendeleyError}
                </span>
              )}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: tokens.spacing[2],
              paddingTop: tokens.spacing[3],
              borderTop: `1px solid ${tokens.colors.border.default}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacing[2] }}>
              <span
                style={{
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.xs.fontSize,
                  fontWeight: tokens.fontWeight.bold,
                  color: tokens.colors.text.primary,
                }}
              >
                Server workspace backup
              </span>
              <span
                role="status"
                style={{
                  fontFamily: tokens.fontFamily,
                  fontSize: tokens.typeScale.xs.fontSize,
                  color:
                    workspaceSyncStatus === 'error'
                      ? tokens.colors.text.risk
                      : workspaceSyncStatus === 'saved'
                        ? tokens.colors.brand.primary
                        : tokens.colors.text.secondary,
                }}
              >
                {workspaceSyncStatus === 'saving'
                  ? 'Saving...'
                  : workspaceSyncStatus === 'loading'
                    ? 'Restoring...'
                    : workspaceSyncStatus === 'saved'
                      ? 'Synced'
                      : workspaceSyncStatus === 'error'
                        ? 'Sync failed'
                        : 'Not synced'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: tokens.spacing[2] }}>
              <Button
                variant="secondary"
                size="sm"
                disabled={workspaceSyncStatus === 'saving' || workspaceSyncStatus === 'loading'}
                onClick={() => {
                  void saveWorkspaceToServer();
                }}
              >
                Save to server
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={workspaceSyncStatus === 'saving' || workspaceSyncStatus === 'loading'}
                onClick={() => {
                  void loadWorkspaceFromServer();
                }}
              >
                Restore from server
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={workspaceSyncStatus === 'saving' || workspaceSyncStatus === 'loading'}
                onClick={() => {
                  void resetServerWorkspace();
                }}
              >
                Reset server backup
              </Button>
            </div>
            {workspaceSyncStatus === 'error' && workspaceSyncError && (
              <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.risk }}>
                {workspaceSyncError}
              </span>
            )}
            {workspaceLastSyncedAt && (
              <span style={{ fontSize: tokens.typeScale.xs.fontSize, color: tokens.colors.text.secondary }}>
                Last synced: {workspaceLastSyncedAt}
              </span>
            )}
          </div>

          <div
            aria-label="Integration status"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: tokens.spacing[2],
              paddingTop: tokens.spacing[3],
              borderTop: `1px solid ${tokens.colors.border.default}`,
              fontFamily: tokens.fontFamily,
              fontSize: tokens.typeScale.xs.fontSize,
              color: tokens.colors.text.secondary,
            }}
          >
            <span
              style={{
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.primary,
              }}
            >
              Integration status
            </span>
            {healthUnavailable ? (
              <span style={{ color: tokens.colors.text.risk }}>
                Local API server unreachable. Offline fallback active.
              </span>
            ) : !integrationHealth ? (
              <span>Checking server integrations...</span>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Gemini AI ({integrationHealth.geminiModel})</span>
                  <span style={{ color: integrationHealth.geminiConfigured ? tokens.colors.brand.primary : tokens.colors.text.secondary }}>
                    {integrationHealth.geminiConfigured ? 'Configured' : 'Not configured'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Ollama local LLM ({integrationHealth.ollamaModel})</span>
                  <span style={{ color: integrationHealth.ollamaConfigured ? tokens.colors.brand.primary : tokens.colors.text.secondary }}>
                    {integrationHealth.ollamaConfigured ? 'Configured' : 'Not configured'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Mendeley OAuth</span>
                  <span style={{ color: integrationHealth.mendeleyConfigured ? tokens.colors.brand.primary : tokens.colors.text.secondary }}>
                    {integrationHealth.mendeleyConfigured ? 'Configured' : 'Not configured'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Active AI provider</span>
                  <span style={{ color: tokens.colors.text.primary, fontWeight: tokens.fontWeight.bold }}>
                    {integrationHealth.aiProvider}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: tokens.spacing[2] }}>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: tokens.spacing[2] }}>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  startBlankWorkspace();
                }}
              >
                Start blank workspace
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  resetWorkspace();
                }}
              >
                Reset demo data
              </Button>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setIsSettingsOpen(false);
              }}
            >
              Done
            </Button>
          </div>
        </div>
      </Modal>
      </aside>
      {!isCollapsed && (
        <ResizeHandle
          ariaLabel="Resize workspace sidebar"
          value={sidebarWidth}
          min={SIDEBAR_MIN_WIDTH}
          max={SIDEBAR_MAX_WIDTH}
          defaultValue={SIDEBAR_DEFAULT_WIDTH}
          onChange={setSidebarWidth}
        />
      )}
    </>
  );
}
