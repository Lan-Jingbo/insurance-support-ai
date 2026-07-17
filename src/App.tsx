import { Navigate, Route, Routes } from 'react-router-dom'
import AdminPage from './pages/AdminPage'
import ConsumerPage from './pages/ConsumerPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<ConsumerPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
