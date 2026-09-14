'use client';

import React, { useState, useEffect, useRef } from 'react';

interface UserMsg {
  index: number;
  content: string;
}

interface MessageNavBarProps {
  userMessages: UserMsg[];
  scrollContainerRef: React.RefObject<HTMLDivElement>;
  messageRefs: Map<number, HTMLDivElement>;
  onNavigate: (msgIndex: number) => void;
}

export default function MessageNavBar({
  userMessages,
  scrollContainerRef,
  messageRefs,
  onNavigate,
}: MessageNavBarProps) {
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [hoveredIndex, setHoveredIndex] = useState<number>(-1);
  const [navClickActive, setNavClickActive] = useState<number | null>(null);
  const navRef = useRef<HTMLDivElement>(null);

  // Track which user message is closest to the top of the viewport
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const findTopmostUserMsg = () => {
      // Skip auto-detection when user just clicked a bar (let scroll settle first)
      if (navClickActive !== null) return;

      const containerRect = container.getBoundingClientRect();
      let bestIdx = -1;
      let bestDist = Infinity;

      // Check if scrolled near the bottom (within 100px)
      const nearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;

      if (nearBottom) {
        // At the bottom — highlight the last visible user message
        let lastVisibleIdx = -1;
        for (const msg of userMessages) {
          const el = messageRefs.get(msg.index);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          const distFromTop = rect.top - containerRect.top;
          if (distFromTop >= 0 && distFromTop < containerRect.height) {
            lastVisibleIdx = msg.index;
          }
        }
        if (lastVisibleIdx !== -1) {
          setActiveIndex(lastVisibleIdx);
          return;
        }
      }

      for (const msg of userMessages) {
        const el = messageRefs.get(msg.index);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        // Distance from top of the message to top of the viewport
        const dist = rect.top - containerRect.top;
        // Pick the closest user message whose top is at or above the viewport center
        if (dist <= containerRect.height * 0.5 && Math.abs(dist) < bestDist) {
          bestDist = Math.abs(dist);
          bestIdx = msg.index;
        }
      }

      if (bestIdx !== -1) setActiveIndex(bestIdx);
    };

    findTopmostUserMsg();
    container.addEventListener('scroll', findTopmostUserMsg, { passive: true });
    window.addEventListener('resize', findTopmostUserMsg);

    return () => {
      container.removeEventListener('scroll', findTopmostUserMsg);
      window.removeEventListener('resize', findTopmostUserMsg);
    };
  }, [scrollContainerRef, userMessages, messageRefs]);

  const handleNavigate = (msgIndex: number) => {
    const el = messageRefs.get(msgIndex);
    const container = scrollContainerRef.current;
    if (el && container) {
      const elRect = el.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const offset = container.scrollTop + (elRect.top - containerRect.top) - 40;
      container.scrollTo({ top: offset, behavior: 'smooth' });
      setActiveIndex(msgIndex);
      onNavigate(msgIndex);
      // Temporarily skip auto-detection so scroll-to-bottom fallback doesn't override
      setNavClickActive(msgIndex);
      setTimeout(() => setNavClickActive(null), 600);
    }
  };

  const truncate = (s: string, max: number) => {
    const oneLine = s.replace(/\n/g, ' ').trim();
    return oneLine.length > max ? oneLine.slice(0, max) + '…' : oneLine;
  };

  if (userMessages.length < 5) return null;

  return (
    <div
      ref={navRef}
      className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex-col items-center pointer-events-none hidden md:flex"
    >
      <div className="relative flex flex-col items-center gap-[6px] pointer-events-auto">
        {userMessages.map((msg, i) => {
          const isActive = msg.index === activeIndex;
          const isHovered = msg.index === hoveredIndex;

          return (
            <div
              key={msg.index}
              className="relative group/nav"
              onMouseEnter={() => setHoveredIndex(msg.index)}
              onMouseLeave={() => setHoveredIndex(-1)}
            >
              {/* Tooltip */}
              {isHovered && (
                <div className="absolute right-full mr-2 top-1/2 -translate-y-1/2 whitespace-nowrap bg-bg-tertiary border border-[var(--border-color-light)] rounded-lg px-3 py-1.5 text-xs text-text-secondary shadow-lg pointer-events-none z-30 max-w-[240px] truncate">
                  {truncate(msg.content, 60)}
                </div>
              )}

              {/* Bar */}
              <button
                onClick={() => handleNavigate(msg.index)}
                className="block rounded-full transition-all duration-200 cursor-pointer"
                style={{
                  width: 24,
                  height: 3,
                  backgroundColor: isActive
                    ? 'var(--text-primary)'
                    : isHovered
                    ? 'var(--text-secondary)'
                    : 'var(--text-muted)',
                  opacity: isActive ? 1 : isHovered ? 0.8 : 0.4,
                }}
                title={truncate(msg.content, 80)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
