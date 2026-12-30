import '@fontsource-variable/manrope'
import '@fontsource-variable/space-grotesk'
import './styles/globals.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useContent } from '@/store/content-store'
import { STORE_KEYS } from '@/store/storage'
import { router } from './router'

// Keep tabs in sync: edits in the admin show up in an open website tab and vice versa.
window.addEventListener('storage', (event) => {
  if (event.key === STORE_KEYS.content) void useContent.persist.rehydrate()
  if (event.key === STORE_KEYS.business) void import('@/store/business-store').then((m) => m.useBusiness.persist.rehydrate())
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation} strict>
      <TooltipProvider delayDuration={250} skipDelayDuration={150}>
        <RouterProvider router={router} />
      </TooltipProvider>
      </LazyMotion>
    </MotionConfig>
  </StrictMode>,
)
