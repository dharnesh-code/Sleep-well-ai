import {
  Activity,
  AlertCircle,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Database,
  History,
  Home,
  Info,
  Lightbulb,
  Menu,
  MessageSquareText,
  Moon,
  X,
} from 'lucide-react';
import { ReactNode, useState } from 'react';
import { PageId } from '../types/sleep.ts';

interface NavItem {
  id: PageId;
  label: string;
  icon: typeof Home;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home Dashboard', icon: Home },
  { id: 'assessment', label: 'Sleep Assessment', icon: ClipboardCheck },
  { id: 'results', label: 'Prediction Results', icon: Activity },
  { id: 'causes', label: 'Possible Causes', icon: AlertCircle },
  { id: 'recommendations', label: 'Recommendations', icon: Lightbulb },
  { id: 'analytics', label: 'Sleep Analytics', icon: BarChart3 },
  { id: 'assistant', label: 'SleepWell Assistant', icon: MessageSquareText },
  { id: 'knowledge', label: 'Knowledge Base', icon: Database },
  { id: 'history', label: 'Prediction History', icon: History },
  { id: 'about', label: 'About Project', icon: Info },
];

interface SidebarLayoutProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  children: ReactNode;
}

export function SidebarLayout({ activePage, onNavigate, children }: SidebarLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentLabel = NAV_ITEMS.find((n) => n.id === activePage)?.label ?? 'Dashboard';

  const handleNav = (id: PageId) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200">
      <div>
        <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-200">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0f2744] text-white">
            <Moon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block font-display text-base font-bold tracking-tight text-[#0f2744] whitespace-nowrap">
              SleepWell AI
            </span>
          </div>
        </div>

        <nav aria-label="Primary Navigation" className="px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0f2744] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-300' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 bg-slate-50/70">
        <div className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
          <BookOpen className="h-4 w-4 shrink-0 text-teal-700 mt-0.5" />
          <p>
            Educational sleep-health analysis powered by ML & RAG. Not a medical diagnostic tool.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[260px] max-w-[85vw] h-full shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-4 right-3 p-2 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="font-medium text-slate-900 whitespace-nowrap">SleepWell AI</span>
              <span aria-hidden="true">/</span>
              <span className="text-slate-600 truncate">{currentLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('assessment')}
              className="px-4 py-2 rounded-lg bg-[#0f2744] text-white text-sm font-medium hover:bg-[#173861] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600 focus-visible:outline-offset-2"
            >
              New Assessment
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1260px] w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 sm:px-8 py-4">
          <p className="text-xs text-slate-500 max-w-[1260px] mx-auto leading-relaxed">
            This application provides educational sleep-health information and ML-based predictions. It is not a medical diagnostic tool and cannot replace professional healthcare advice.
          </p>
        </footer>
      </div>
    </div>
  );
}
