"use client";

import { motion } from "framer-motion";
import { EASE, Reveal } from "@/components/motion/Reveal";
import { HorizontalScroll } from "@/components/motion/Scroll";
import { Camera, Video, MonitorPlay, Film, Share2, Award } from "lucide-react";

export default function Services() {
  const servicesList = [
    {
      icon: Camera,
      title: "Captação de Imagens",
      description: "Filmagem profissional em alta resolução (4K/8K) e captação aérea com drone, trazendo ângulos deslumbrantes para o seu projeto.",
    },
    {
      icon: Video,
      title: "Edição de Vídeos",
      description: "Pós-produção completa com montagem dinâmica, color grading avançado, motion graphics e mixagem de som imersiva.",
    },
    {
      icon: Film,
      title: "Vídeos Institucionais",
      description: "Filmes corporativos autênticos que narram a história, valores e infraestrutura da sua marca para conquistar e engajar clientes.",
    },
    {
      icon: Award,
      title: "Comerciais & Eventos",
      description: "Produção de comerciais publicitários cinematográficos e cobertura completa de eventos, capturando momentos essenciais com precisão.",
    },
    {
      icon: Share2,
      title: "Redes Sociais",
      description: "Produção de Reels, TikToks e Shorts otimizados para prender a atenção do público nos primeiros segundos e maximizar o engajamento.",
    },
    {
      icon: MonitorPlay,
      title: "Fotografia Profissional",
      description: "Retratos corporativos, fotografia de produto, cobertura de eventos e ensaios premium com tratamento de imagem sofisticado.",
    },
  ];

  // Stores the cursor position so the card can draw a soft light under it.
  const trackPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--x", `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY - box.top}px`);
  };

  const cardVariants = {
    hidden: { opacity: 0, y: 60, scale: 0.96 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.9, ease: EASE },
    },
  } as const;

  return (
    <section id="servicos" className="relative py-28 lg:py-0 bg-dark-card text-white">
      <HorizontalScroll
        header={
          <div className="text-center max-w-3xl mx-auto mb-12 px-6">
          <Reveal>
            <span className="text-primary uppercase tracking-[0.25em] text-xs font-semibold mb-4 block">
              Nossas Especialidades
            </span>
            <h2 className="text-4xl md:text-6xl font-bold tracking-[-0.03em] leading-[1.1] font-display">
              Serviços de <span className="text-primary">Produção Audiovisual</span>
            </h2>
            <p className="text-gray-400 font-sans font-light mt-6 text-base md:text-xl">
              Do desenvolvimento do roteiro à entrega final, oferecemos soluções completas para destacar sua marca no mercado.
            </p>
          </Reveal>
          </div>
        }
      >
          {servicesList.map((service, index) => (
            <motion.div
              key={index}
              variants={cardVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              onPointerMove={trackPointer}
              whileHover={{ y: -8, transition: { duration: 0.3 } }}
              className="relative p-6 sm:p-7 md:p-8 rounded-3xl bg-[#0B0B0B]/60 border border-white/5 hover:border-primary/30 transition-all duration-300 group overflow-hidden service-card"
            >
              {/* Card Hover Radial Gradient Background */}
              <div className="spotlight absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

              {/* Icon Container with border accent */}
              <div className="w-14 h-14 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mb-6 group-hover:bg-primary/10 group-hover:border-primary/45 transition-all duration-300">
                <service.icon className="w-6 h-6 text-primary group-hover:scale-110 transition-transform duration-300" />
              </div>

              {/* Title */}
              <h3 className="text-xl font-bold mb-4 font-display text-white tracking-wide group-hover:text-primary transition-colors duration-300">
                {service.title}
              </h3>

              {/* Description */}
              <p className="text-gray-400 font-sans font-light leading-relaxed text-sm transition-colors duration-300">
                {service.description}
              </p>

              {/* Decorative Accent Line */}
              <div className="absolute bottom-0 left-0 w-0 h-[2px] bg-primary group-hover:w-full transition-all duration-500" />
            </motion.div>
          ))}
      </HorizontalScroll>
    </section>
  );
}
