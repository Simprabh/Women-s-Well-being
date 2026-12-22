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
      aria-pressed={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Dark mode active — switch to light mode' : 'Light mode active — switch to dark mode'}
      className={`inline-flex items-center justify-center gap-2 min-w-[40px] min-h-[40px] px-2.5 py-2 rounded-xl border border-[#C4B5FD] dark:border-[#5B4689] bg-white dark:bg-[#23183A] text-[#1E293B] dark:text-[#F5F3FF] shadow-xs hover:bg-[#EDE9FE] dark:hover:bg-[#312250] hover:border-[#6D28D9] dark:hover:border-[#A78BFA] transition-colors cursor-pointer shrink-0 ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-[#5B21B6]" aria-hidden="true" />
      )}
      {showLabel && (
        <span className="text-xs font-semibold whitespace-nowrap">
          {isDark ? 'Light' : 'Dark'}
        </span>
      )}
    </button>
  );
}
