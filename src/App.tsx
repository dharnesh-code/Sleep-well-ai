import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { SidebarLayout } from './components/SidebarLayout.tsx';
import { AboutProjectPage } from './pages/AboutProjectPage.tsx';
import { HomeDashboard } from './pages/HomeDashboard.tsx';
import { KnowledgeBasePage } from './pages/KnowledgeBasePage.tsx';
import { PossibleCausesPage } from './pages/PossibleCausesPage.tsx';
import { PredictionHistoryPage } from './pages/PredictionHistoryPage.tsx';
import { PredictionResultsPage } from './pages/PredictionResultsPage.tsx';
import { RagAssistantPage } from './pages/RagAssistantPage.tsx';
import { RecommendationsPage } from './pages/RecommendationsPage.tsx';
import { SleepAnalyticsPage } from './pages/SleepAnalyticsPage.tsx';
import { SleepAssessmentPage } from './pages/SleepAssessmentPage.tsx';
import { api } from './services/api.ts';
import {
  HealthStatus,
  ModelInfoResponse,
  PageId,
  StoredAssessmentRecord,
} from './types/sleep.ts';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('home');
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [modelInfo, setModelInfo] = useState<ModelInfoResponse | null>(null);
  const [activeRecord, setActiveRecord] = useState<StoredAssessmentRecord | null>(null);

  const refreshSystemState = () => {
    api.getHealth().then(setHealth).catch(() => undefined);
    api.getModelInfo().then(setModelInfo).catch(() => undefined);
    api
      .getHistory()
      .then((res) => {
        if (res.records.length > 0 && !activeRecord) {
          setActiveRecord(res.records[0]);
        }
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    refreshSystemState();
  }, []);

  const handleAssessmentSuccess = (record: StoredAssessmentRecord) => {
    setActiveRecord(record);
    setActivePage('results');
    api.getHealth().then(setHealth).catch(() => undefined);
  };

  const handleSelectHistoryRecord = (record: StoredAssessmentRecord, targetPage: PageId) => {
    setActiveRecord(record);
    setActivePage(targetPage);
  };

  return (
    <SidebarLayout activePage={activePage} onNavigate={setActivePage}>
      <AnimatePresence mode="wait">
        <motion.div
          key={activePage}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          {activePage === 'home' && (
            <HomeDashboard
              health={health}
              modelInfo={modelInfo}
              latestRecord={activeRecord}
              onNavigate={setActivePage}
            />
          )}
          {activePage === 'assessment' && (
            <SleepAssessmentPage onSuccess={handleAssessmentSuccess} />
          )}
          {activePage === 'results' && (
            <PredictionResultsPage record={activeRecord} onNavigate={setActivePage} />
          )}
          {activePage === 'causes' && (
            <PossibleCausesPage record={activeRecord} onNavigate={setActivePage} />
          )}
          {activePage === 'recommendations' && (
            <RecommendationsPage record={activeRecord} onNavigate={setActivePage} />
          )}
          {activePage === 'analytics' && (
            <SleepAnalyticsPage onNavigate={setActivePage} />
          )}
          {activePage === 'assistant' && (
            <RagAssistantPage latestRecord={activeRecord} />
          )}
          {activePage === 'knowledge' && <KnowledgeBasePage />}
          {activePage === 'history' && (
            <PredictionHistoryPage
              onSelectRecord={handleSelectHistoryRecord}
              onNavigate={setActivePage}
            />
          )}
          {activePage === 'about' && <AboutProjectPage modelInfo={modelInfo} />}
        </motion.div>
      </AnimatePresence>
    </SidebarLayout>
  );
}
