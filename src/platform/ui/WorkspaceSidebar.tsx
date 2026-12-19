import { useState, type ReactNode } from 'react';
import {
  Bookmark,
  FileText,
  FolderOpen,
  Layers,
  PlusSquare,
  Settings,
  BookOpen,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { ROUTES } from '../shell';
import { useFolioStore, type CitationStyle } from '../store';
import { tokens } from '../tokens';
import { Button } from './Button';
import { Modal } from './Modal';

interface NavItemProps {
  to: string;
  label: string;
  count?: number;
  icon: ReactNode;
}

function SidebarNavItem({ to, label, count, icon }: NavItemProps) {
  return (
    <NavLink
      to={to}
      end={to === ROUTES.workspace}
      style={({ isActive }) => ({
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: '36px',
        paddingLeft: tokens.spacing[2],
        paddingRight: tokens.spacing[2],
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
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: tokens.spacing[2] }}>
            {icon}
            <span>{label}</span>
          </span>
          {count !== undefined && (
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
    updateSettings,
    connectMendeley,
    disconnectMendeley,
    resetWorkspace,
  } = useFolioStore();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  return (
    <aside
      aria-label="Workspace navigation"
      style={{
        width: '240px',
        flexShrink: 0,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: `${tokens.spacing[4]} ${tokens.spacing[3]}`,
        backgroundColor: tokens.colors.surface.subtle,
        borderRight: `1px solid ${tokens.colors.border.default}`,
        boxSizing: 'border-box',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[6] }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: tokens.spacing[2],
            paddingLeft: tokens.spacing[2],
            paddingRight: tokens.spacing[2],
          }}
        >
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
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.md.fontSize,
                lineHeight: tokens.typeScale.md.lineHeight,
                fontWeight: tokens.fontWeight.bold,
                color: tokens.colors.text.primary,
              }}
            >
              Folio
            </span>
            <span
              style={{
                fontFamily: tokens.fontFamily,
                fontSize: tokens.typeScale.smRelaxed.fontSize,
                lineHeight: tokens.typeScale.smRelaxed.lineHeight,
                color: tokens.colors.text.secondary,
              }}
            >
              Research Studio
            </span>
          </div>
        </div>

        <nav aria-label="Workspace sections" style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
          <SidebarNavItem to={ROUTES.open} label="Open" icon={<PlusSquare size={18} />} />
          <SidebarNavItem
            to={ROUTES.workspace}
            label="Files"
            count={files.length}
            icon={<FileText size={18} />}
          />
          <SidebarNavItem
            to={ROUTES.folders}
            label="Folders"
            count={folders.length}
            icon={<FolderOpen size={18} />}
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
          />
          <SidebarNavItem
            to={ROUTES.citationGroups}
            label="Citation groups"
            count={groups.length}
            icon={<Layers size={18} />}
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
          onClick={() => {
            setIsSettingsOpen(true);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: tokens.spacing[2],
            width: '100%',
            height: '36px',
            paddingLeft: tokens.spacing[2],
            paddingRight: tokens.spacing[2],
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
          <span>Settings</span>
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

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                resetWorkspace();
              }}
            >
              Reset demo data
            </Button>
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
  );
}
