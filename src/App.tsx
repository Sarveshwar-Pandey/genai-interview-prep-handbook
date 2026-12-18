import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ChapterPage } from './pages/ChapterPage';
import { LearningPathPage } from './pages/LearningPathPage';
import { CodingLabPage } from './pages/CodingLabPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ChecklistPage } from './pages/ChecklistPage';

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/module/:moduleSlug/:chapterId" element={<ChapterPage />} />
            <Route path="/learning-path" element={<LearningPathPage />} />
            <Route path="/coding" element={<CodingLabPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/checklist" element={<ChecklistPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
