import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface ThemeToggleButtonProps {
  showLabel?: boolean;
  className?: string;
}

export function ThemeToggleButton({
  showLabel = false,
  className = '',
}: ThemeToggleButtonProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex items-center justify-center gap-2 min-w-[40px] min-h-[40px] px-2.5 py-2 rounded-xl border border-[#DDD6FE] dark:border-[#3B2B5E] bg-white dark:bg-[#201633] text-[#1E293B] dark:text-[#F5F3FF] hover:bg-[#F5F3FF] dark:hover:bg-[#2D2047] transition-colors cursor-pointer shrink-0 ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-[#A78BFA]" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-[#6D28D9]" aria-hidden="true" />
      )}
      {showLabel && (
        <span className="text-xs font-semibold whitespace-nowrap">
          {isDark ? 'Light' : 'Dark'}
        </span>
      )}
    </button>
  );
}
