"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";

/** True when the screen matches the query (false while rendering on the server). */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/** Thin gold line at the top showing how far the page has been read. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  return <motion.div aria-hidden style={{ scaleX }} className="fixed left-0 top-0 z-[60] h-[3px] w-full origin-left bg-primary" />;
}

/** Two rows of giant words sliding in opposite directions with the scroll. */
export function Marquee({ top, bottom }: { top: string[]; bottom: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const left = useTransform(scrollYProgress, [0, 1], ["0%", reduced ? "0%" : "-25%"]);
  const right = useTransform(scrollYProgress, [0, 1], ["-25%", reduced ? "-25%" : "0%"]);
  const row = "flex w-max gap-10 whitespace-nowrap font-display text-6xl md:text-8xl font-bold uppercase tracking-tight";

  return (
    <div ref={ref} aria-hidden className="overflow-hidden bg-dark-bg py-16 md:py-24 select-none">
      <motion.div style={{ x: left }} className={`${row} text-white`}>
        {[...top, ...top, ...top].map((word, i) => (
          <span key={i}>{word} <span className="text-primary">•</span></span>
        ))}
      </motion.div>
      <motion.div style={{ x: right }} className={`${row} mt-3 text-primary/30`}>
        {[...bottom, ...bottom, ...bottom].map((word, i) => (
          <span key={i}>{word} •</span>
        ))}
      </motion.div>
    </div>
  );
}

/** Moves its content a little slower or faster than the page. */
export function Parallax({ children, distance = 60, className }: { children: React.ReactNode; distance?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const wide = useMediaQuery("(min-width: 1024px)");
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const move = reduced || !wide ? 0 : distance;
  const y = useTransform(scrollYProgress, [0, 1], [move, -move]);
  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  );
}

/** Opens from a small framed window to the full picture as it comes into view. */
export function ScrollZoom({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const clipPath = useTransform(scrollYProgress, [0, 1], [reduced ? "inset(0% round 16px)" : "inset(22% round 48px)", "inset(0% round 16px)"]);
  const scale = useTransform(scrollYProgress, [0, 1], [reduced ? 1 : 1.35, 1]);
  return (
    <div ref={ref} className={className}>
      <motion.div style={{ clipPath }} className="h-full w-full overflow-hidden">
        <motion.div style={{ scale }} className="relative h-full w-full">{children}</motion.div>
      </motion.div>
    </div>
  );
}

/**
 * On wide screens the section stays fixed while vertical scrolling slides the
 * cards sideways. Elsewhere it is an ordinary grid.
 */
export function HorizontalScroll({ header, children }: { header: React.ReactNode; children: React.ReactNode }) {
  const section = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const wide = useMediaQuery("(min-width: 1024px) and (min-height: 640px)");
  const pinned = wide && !reduced;
  const [distance, setDistance] = useState(0);

  useEffect(() => {
    const element = track.current;
    if (!pinned || !element) return;
    const measure = () => setDistance(Math.max(0, element.scrollWidth - window.innerWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [pinned]);

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, (p) => (pinned ? -p * distance : 0));

  return (
    <div ref={section} style={pinned ? { height: `calc(100vh + ${distance}px)` } : undefined}>
      <div className={pinned ? "sticky top-0 flex h-screen flex-col justify-center overflow-hidden pt-16" : "container mx-auto px-6"}>
        {header}
        <motion.div
          ref={track}
          style={{ x }}
          className={pinned ? "hscroll-track flex w-max gap-8 px-[8vw]" : "grid grid-cols-1 md:grid-cols-2 gap-6"}
        >
          {children}
        </motion.div>
      </div>
    </div>
  );
}
