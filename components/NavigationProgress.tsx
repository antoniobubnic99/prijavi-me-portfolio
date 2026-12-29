'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export function NavigationProgress() {
  const pathname = usePathname();
  const [loading, setLoading] = useState(false);
  const [width, setWidth] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Detektira klik na bilo koji link na stranici
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const anchor = (e.target as Element).closest('a');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href) return;
      // Preskoči vanjske linkove, hash linkove i mailto
      if (href.startsWith('http') || href.startsWith('#') || href.startsWith('mailto')) return;
      setLoading(true);
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  // Pathname se mijenja kada navigacija završi
  useEffect(() => {
    setLoading(false);
  }, [pathname]);

  useEffect(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (loading) {
      setWidth(0);
      timers.current.push(setTimeout(() => setWidth(35), 10));
      timers.current.push(setTimeout(() => setWidth(60), 250));
      timers.current.push(setTimeout(() => setWidth(85), 700));
    } else {
      setWidth(prev => prev > 0 ? 100 : 0);
      timers.current.push(setTimeout(() => setWidth(0), 350));
    }
    return () => timers.current.forEach(clearTimeout);
  }, [loading]);

  if (width === 0) return null;

  return (
    <div
      className="fixed top-0 left-0 h-[3px] bg-blue-500 z-[9999] rounded-r-full"
      style={{
        width: `${width}%`,
        transition: loading ? 'width 0.4s ease-out' : 'width 0.25s ease-in, opacity 0.3s',
        opacity: width === 100 && !loading ? 0 : 1,
      }}
    />
  );
}
