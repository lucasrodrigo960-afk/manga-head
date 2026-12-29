import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AppProvider } from './context/AppContext'
import { Layout } from './components/Layout'
import { QuickLogModal } from './components/QuickLogModal'
import { StoryCardModal } from './components/StoryCardModal'
import { HomePage } from './pages/HomePage'
import { SearchPage } from './pages/SearchPage'
import { MangaDetailPage } from './pages/MangaDetailPage'
import { ListsPage } from './pages/ListsPage'
import { ProfilePage } from './pages/ProfilePage'

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/buscar" element={<SearchPage />} />
            <Route path="/manga/:id" element={<MangaDetailPage />} />
            <Route path="/listas" element={<ListsPage />} />
            <Route path="/perfil" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
        <QuickLogModal />
        <StoryCardModal />
      </BrowserRouter>
    </AppProvider>
  )
}

export default App
