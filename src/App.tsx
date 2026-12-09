import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { useApplyTheme } from './store/themeStore';
import { Layout } from './components/Layout';
import { PrintReportPage } from './features/export/PrintReportPage';
import { HomePage } from './features/home/HomePage';
import { TracePage } from './features/trace/TracePage';
import { ReportCheckPage } from './features/report-check/ReportCheckPage';
import { ReportPage } from './features/report-view/ReportPage';
import { ReviewPage } from './features/review/ReviewPage';
import { Step1Page } from './features/step1-basics/Step1Page';
import { Step2Page } from './features/step2-structure/Step2Page';
import { Step3Page } from './features/step3-components/Step3Page';
import { Step4Page } from './features/step4-systemic/Step4Page';
import { Step5Page } from './features/step5-recommendations/Step5Page';

// HashRouter keeps working on GitLab Pages, which has no server-side routing.
export function App() {
  useApplyTheme();
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="step/1" element={<Step1Page />} />
          <Route path="step/2" element={<Step2Page />} />
          <Route path="step/3" element={<Step3Page />} />
          <Route path="step/4" element={<Step4Page />} />
          <Route path="step/5" element={<Step5Page />} />
          <Route path="review" element={<ReviewPage />} />
          <Route path="check" element={<ReportCheckPage />} />
          <Route path="report" element={<ReportPage />} />
          <Route path="print" element={<PrintReportPage />} />
          <Route path="trace" element={<TracePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
