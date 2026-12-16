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
import { useFolioStore } from '../store';
import { tokens } from '../tokens';

interface NavItemProps {
  to: string;
  label: string;
  count?: number;
  icon: React.ReactNode;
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
        fontWeight: isActive ? tokens.fontWeight.bold : tokens.fontWeight.regular,
        backgroundColor: isActive ? tokens.colors.surface.mint : tokens.colors.border.transparent,
        color: isActive ? tokens.colors.brand.inkOnMint : tokens.colors.text.secondary,
        transition: `background-color ${tokens.motion.fast}, color ${tokens.motion.fast}`,
      })}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: tokens.spacing[2] }}>
        {icon}
        <span>{label}</span>
      </span>
      {count !== undefined && (
        <span
          style={{
            fontSize: tokens.typeScale.xs.fontSize,
            lineHeight: tokens.typeScale.xs.lineHeight,
            color: tokens.colors.text.muted,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {count}
        </span>
      )}
    </NavLink>
  );
}

export function WorkspaceSidebar() {
  const { files, folders, citations, groups } = useFolioStore();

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
            gap: tokens.spacing[3],
            paddingLeft: tokens.spacing[2],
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
                fontSize: tokens.typeScale.xs.fontSize,
                lineHeight: tokens.typeScale.xs.lineHeight,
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
              margin: `${tokens.spacing[2]} 0`,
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

      <button
        type="button"
        disabled
        title="Settings will be added after core features"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: tokens.spacing[2],
          height: '36px',
          paddingLeft: tokens.spacing[2],
          paddingRight: tokens.spacing[2],
          borderRadius: tokens.radius.control,
          border: 'none',
          backgroundColor: tokens.colors.border.transparent,
          color: tokens.colors.text.muted,
          fontFamily: tokens.fontFamily,
          fontSize: tokens.typeScale.sm.fontSize,
          cursor: 'not-allowed',
        }}
      >
        <Settings size={18} />
        <span>Settings</span>
      </button>
    </aside>
  );
}
