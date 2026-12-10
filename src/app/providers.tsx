'use client'

import { ReactNode, useRef, useEffect } from 'react'
import { MotionConfig } from 'motion/react'
import autoAnimate from '@formkit/auto-animate'

function AutoAnimateWrapper({ children }: { children: ReactNode }) {
  const parentRef = useRef<HTMLDivElement>(null)
  
  useEffect(() => {
    if (parentRef.current) {
      autoAnimate(parentRef.current)
    }
  }, [])
  
  return <div ref={parentRef}>{children}</div>
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
    >
      <AutoAnimateWrapper>{children}</AutoAnimateWrapper>
    </MotionConfig>
  )
}