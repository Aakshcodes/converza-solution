import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../features/theme/themeContextState';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to day mode' : 'Switch to night mode'}
      title={isDark ? 'Switch to day mode' : 'Switch to night mode'}
      className={`theme-toggle ${isDark ? 'is-dark' : 'is-light'}`}
      onClick={toggleTheme}
    >
      <span className="theme-toggle-track" aria-hidden="true">
        <span className="theme-toggle-stars">
          <span className="theme-star theme-star--1" />
          <span className="theme-star theme-star--2" />
          <span className="theme-star theme-star--3" />
        </span>

        <span className="theme-toggle-thumb">
          <span className="theme-icon theme-icon--sun">
            <Sun size={15} strokeWidth={2.25} />
          </span>
          <span className="theme-icon theme-icon--moon">
            <Moon size={15} strokeWidth={2.25} />
          </span>
        </span>
      </span>
    </button>
  );
}
