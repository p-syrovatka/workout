import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import Home from '@/pages/home'
import './index.css'

const Workout = lazy(() => import('@/pages/workout'))
const Edit = lazy(() => import('@/pages/edit'))
const Import = lazy(() => import('@/pages/import'))

// The address is kept after the #, since GitHub Pages only knows the one page.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <Suspense>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/day/:id" element={<Workout />} />
          <Route path="/edit/:id" element={<Edit />} />
          <Route path="/import" element={<Import />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </HashRouter>
    <Toaster position="top-center" />
  </StrictMode>,
)
