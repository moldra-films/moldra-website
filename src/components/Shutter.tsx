"use client";

import { useState } from "react";
import { animate, AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, RotateCcw } from "lucide-react";
import { EASE, Reveal } from "@/components/motion/Reveal";

// Free-licence photos from Unsplash, shown one per click. Replace with the studio's own work when available.
const PHOTOS = [
  { id: "photo-1756526511266-00ddcf925418", alt: "Família abraçada em um campo" },
  { id: "photo-1738956952892-7553e0327906", alt: "Casal com os rostos próximos" },
  { id: "photo-1624448445915-97154f5e688c", alt: "Pais brincando com o bebê em casa" },
  { id: "photo-1561240055-102e7eaa2961", alt: "Casal ao pôr do sol" },
  { id: "photo-1627007410492-f410bb5ae2d6", alt: "Família de branco reunida em uma ponte" },
  { id: "photo-1624592338259-f732ee1e2922", alt: "Casal sorrindo abraçado" },
];
const photoUrl = (id: string) => `https://images.unsplash.com/${id}?w=700&h=700&fit=crop&crop=faces&q=80`;

const OPEN = 40;
const RADIUS = 96;

/** Outline of one of the six blades when the opening has radius `r`. */
function blade(i: number, r: number) {
  const point = (k: number) => [r * Math.cos((k * Math.PI) / 3), r * Math.sin((k * Math.PI) / 3)];
  // Follows one side of the opening until it reaches the rim.
  const rim = (k: number) => {
    const [x, y] = point(k);
    const angle = ((k + 2) * Math.PI) / 3;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const dot = x * dx + y * dy;
    const t = -dot + Math.sqrt(dot * dot - r * r + RADIUS * RADIUS);
    return [x + t * dx, y + t * dy];
  };
  // Rounded so the server and the browser write exactly the same path.
  const fmt = (p: number[]) => p.map((n) => n.toFixed(2)).join(" ");
  return `M ${fmt(point(i))} L ${fmt(rim(i))} A ${RADIUS} ${RADIUS} 0 0 0 ${fmt(rim(i - 1))} Z`;
}

export default function Shutter({ onScrollToSection }: { onScrollToSection: (id: string) => void }) {
  const reduced = useReducedMotion();
  const [opening, setOpening] = useState(OPEN);
  const [stage, setStage] = useState<"ready" | "shooting" | "photo">("ready");

  const [shot, setShot] = useState(0);
  const photo = PHOTOS[shot % PHOTOS.length];

  const shoot = async () => {
    if (stage !== "ready") return;
    setStage("shooting");
    // Starts loading while the blades move, so the photo is there to develop.
    new window.Image().src = photoUrl(photo.id);
    if (!reduced) {
      await animate(OPEN, 0, { duration: 0.22, ease: "easeIn", onUpdate: setOpening });
      await animate(0, OPEN, { duration: 0.3, delay: 0.12, ease: "easeOut", onUpdate: setOpening });
    }
    setStage("photo");
  };

  return (
    <section id="clique" className="relative overflow-hidden bg-dark-bg py-28 md:py-40 text-white">
      <div className="container mx-auto flex flex-col items-center px-6 text-center">
        <Reveal>
          <span className="mb-4 block text-xs font-semibold uppercase tracking-[0.25em] text-primary">Sua vez</span>
          <h2 className="font-display text-4xl md:text-6xl font-bold leading-[1.1] tracking-[-0.03em]">
            Clique e <span className="text-primary">registre o momento</span>
          </h2>
        </Reveal>

        <div className="relative mt-14 flex min-h-[540px] w-full items-center justify-center">
          <AnimatePresence mode="wait">
            {stage !== "photo" ? (
              <motion.div key="lens" exit={{ opacity: 0, scale: 0.85 }} transition={{ duration: 0.3 }} className="flex flex-col items-center">
                <motion.button
                  type="button"
                  onClick={shoot}
                  aria-label="Tirar uma foto"
                  whileHover={{ scale: 1.05, rotate: 8 }}
                  whileTap={{ scale: 0.95 }}
                  className="h-64 w-64 md:h-80 md:w-80 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-primary"
                >
                  <svg viewBox="-110 -110 220 220" className="h-full w-full drop-shadow-[0_0_60px_rgba(200,169,106,0.25)]">
                    <defs>
                      <radialGradient id="glass">
                        <stop offset="0%" stopColor="#3b5bb5" />
                        <stop offset="45%" stopColor="#101b38" />
                        <stop offset="100%" stopColor="#000" />
                      </radialGradient>
                    </defs>
                    <circle r="108" fill="#111" stroke="#C8A96A" strokeWidth="2" />
                    <circle r={RADIUS} fill="url(#glass)" />
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <path key={i} d={blade(i, opening)} fill="#1d1d1d" stroke="#C8A96A" strokeWidth="0.8" />
                    ))}
                    <circle cx="-14" cy="-16" r="7" fill="#fff" opacity={opening > 20 ? 0.35 : 0} />
                  </svg>
                </motion.button>
                <motion.p
                  animate={reduced ? undefined : { opacity: [0.5, 1, 0.5] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="mt-8 text-sm font-semibold uppercase tracking-[0.3em] text-primary"
                >
                  Clique no obturador
                </motion.p>
              </motion.div>
            ) : (
              <motion.div key="photo" exit={{ opacity: 0, y: 40 }} className="flex flex-col items-center">
                <motion.figure
                  initial={{ opacity: 0, y: -60, rotate: 0, scale: 1.1 }}
                  animate={{ opacity: 1, y: 0, rotate: -3, scale: 1 }}
                  transition={{ duration: 0.9, ease: EASE }}
                  className="p-4 pb-6 shadow-2xl"
                  style={{ background: "#f7f4ee", width: "min(300px, 100%)" }}
                >
                  <motion.img
                    src={photoUrl(photo.id)}
                    alt={photo.alt}
                    initial={reduced ? false : { filter: "brightness(2.6) sepia(1) blur(8px)" }}
                    animate={{ filter: "brightness(1) sepia(0) blur(0px)" }}
                    transition={{ duration: 2.4, delay: 0.3 }}
                    className="aspect-square w-full object-cover"
                  />
                  <figcaption className="mt-4 font-display text-lg font-semibold" style={{ color: "#141414" }}>
                    A sua história merece esse clique.
                  </figcaption>
                </motion.figure>
                <div className="mt-12 flex flex-col gap-4 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => onScrollToSection("contato")}
                    className="flex items-center justify-center gap-2 rounded-full bg-primary px-8 py-4 text-sm font-semibold text-black cursor-pointer"
                  >
                    Solicitar Orçamento <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShot((n) => n + 1);
                      setStage("ready");
                    }}
                    className="flex items-center justify-center gap-2 rounded-full border border-white/20 px-8 py-4 text-sm font-semibold cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" /> Tirar outra
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Single soft camera flash */}
      {!reduced && stage === "photo" && (
        <motion.div
          aria-hidden
          initial={{ opacity: 0.9 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.7 }}
          className="pointer-events-none absolute inset-0"
          style={{ background: "#fff" }}
        />
      )}
    </section>
  );
}
