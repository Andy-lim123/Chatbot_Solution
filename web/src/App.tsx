import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ChatWidget from './components/ChatWidget';
import { ChatProvider } from './features/chat/ChatContext';
import HomePage from './pages/HomePage';
import GuidePage from './pages/GuidePage';
import GangsPage from './pages/GangsPage';
import HideoutsPage from './pages/HideoutsPage';
import FaqPage from './pages/FaqPage';
import SupportPage from './pages/SupportPage';
import NotFoundPage from './pages/NotFoundPage';
import Admin from './pages/Admin';

export default function App() {
  return (
    <Routes>
      <Route path="/admin" element={<Admin />} />
      <Route element={
        <ChatProvider>
          <Layout />
          <ChatWidget />
        </ChatProvider>
      }>
        <Route index element={<HomePage />} />
        <Route path="guide" element={<GuidePage />} />
        <Route path="gangs" element={<GangsPage />} />
        <Route path="hideouts" element={<HideoutsPage />} />
        <Route path="faq" element={<FaqPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
