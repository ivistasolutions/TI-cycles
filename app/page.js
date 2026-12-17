'use client';
import dynamic from 'next/dynamic';
import LoadingScreen from '@/components/ui/LoadingScreen';

// Three.js needs the browser, so the game is loaded client-side only.
const GameApp = dynamic(() => import('@/components/GameApp'), {
  ssr: false,
  loading: () => <LoadingScreen static />,
});

export default function Home() {
  return <GameApp />;
}
