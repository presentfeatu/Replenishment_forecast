import { useEffect, useRef, useState } from 'react';
import { parseHashToView, viewToHash, type PageView } from './types/audience';
import type { ContactPrefillRequest, ContactRole } from './lib/contactState';
import { Navbar } from './components/Navbar';
import { OverviewPage } from './components/OverviewPage';
import { DemandPage } from './components/DemandPage';
import { InvestorPage } from './components/InvestorPage';
import { BusinessPlanPage } from './components/BusinessPlanPage';
import { Footer } from './components/Footer';

export function App() {
  const [currentView, setCurrentView] = useState<PageView>(() =>
    typeof window !== 'undefined' ? parseHashToView(window.location.hash) : 'overview',
  );
  const [, setContactRole] = useState<ContactRole>(() => {
    if (typeof window === 'undefined') return 'demand';
    return parseHashToView(window.location.hash) === 'investor' ? 'investor' : 'demand';
  });
  const [prefillRequest, setPrefillRequest] = useState<ContactPrefillRequest | null>(null);
  const prefillSeq = useRef(0);
  const skipNextHashScroll = useRef(false);

  // Sync with browser Back / Forward hash navigation
  useEffect(() => {
    function handleHashChange() {
      const next = parseHashToView(window.location.hash);
      setCurrentView(next);
      if (next === 'demand' || next === 'investor') {
        setContactRole(next);
      }
      if (skipNextHashScroll.current) {
        skipNextHashScroll.current = false;
        return;
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  function navigateTo(view: PageView) {
    setCurrentView(view);
    if (view === 'demand' || view === 'investor') {
      setContactRole(view);
    }
    const targetHash = viewToHash(view);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function jumpToContact(role: ContactRole, intent?: string, scaleOrStage?: string) {
    setContactRole(role);
    prefillSeq.current += 1;
    setPrefillRequest({
      id: prefillSeq.current,
      role,
      intent,
      scaleOrStage,
    });

    const targetView: PageView = role === 'investor' ? 'investor' : 'demand';
    if (currentView !== targetView) {
      setCurrentView(targetView);
      const targetHash = viewToHash(targetView);
      if (window.location.hash !== targetHash) {
        skipNextHashScroll.current = true;
        window.location.hash = targetHash;
      }
      setTimeout(() => {
        document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } else {
      document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleQuickContact() {
    if (currentView === 'overview') {
      document.getElementById('choose-role')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    jumpToContact(currentView === 'investor' || currentView === 'bp' ? 'investor' : 'demand');
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#161618] text-[#ececee]">
      <Navbar
        currentView={currentView}
        onNavigate={navigateTo}
        onQuickContact={handleQuickContact}
      />

      <main className="flex-1">
        {currentView === 'overview' && (
          <OverviewPage
            onNavigate={navigateTo}
            onApplyPilot={() => jumpToContact('demand', '申请 4 周免费影子试点')}
          />
        )}

        {currentView === 'demand' && (
          <DemandPage
            onNavigate={navigateTo}
            onRequestPilot={(intent, scale) => jumpToContact('demand', intent, scale)}
            onContactRoleChange={setContactRole}
            prefillRequest={prefillRequest}
          />
        )}

        {currentView === 'investor' && (
          <InvestorPage
            onNavigate={navigateTo}
            onOpenBp={() => navigateTo('bp')}
            onRequestMeeting={(role, intent) => jumpToContact(role, intent)}
            onContactRoleChange={setContactRole}
            prefillRequest={prefillRequest}
          />
        )}

        {currentView === 'bp' && (
          <BusinessPlanPage
            onNavigate={navigateTo}
            onRequestMeeting={(intent) => jumpToContact('investor', intent)}
          />
        )}
      </main>

      <Footer onNavigate={navigateTo} />
    </div>
  );
}

export default App;
