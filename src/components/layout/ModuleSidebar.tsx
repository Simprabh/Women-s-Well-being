import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export const ModuleSidebarContext = createContext<HTMLElement | null>(null);

/** Render module-specific navigation in the workspace shell, with a fallback outside it. */
export function ModuleSidebar({ children }: { children: ReactNode }) {
  const target = useContext(ModuleSidebarContext);
  return target ? createPortal(children, target) : <div className="space-y-2">{children}</div>;
}

export function ModuleNavButton({ children, active, onClick }: { children: ReactNode; active?: boolean; onClick: () => void }) {
  return <button type="button" aria-pressed={active} onClick={onClick}
    className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${active ? 'bg-[#581845] dark:bg-[#6D28D9] text-white' : 'text-[#334155] dark:text-[#E2D9F3] hover:bg-[#EDE9FE] dark:hover:bg-[#30234A]'}`}>
    {children}
  </button>;
}
