'use client'
import dynamic from 'next/dynamic'

const VanConfigurator = dynamic(
  () => import('./components/VanConfigurator'),
  { ssr: false }
)

export default function Home() {
  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', margin: 0, padding: 0 }}>
      <VanConfigurator />
    </div>
  )
}
