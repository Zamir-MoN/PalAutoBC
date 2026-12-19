import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  driftOffset: number;
  alpha: number;
  color: string;
}

const PARTICLE_COLORS = [
  '103, 232, 249', // cyan glow (#67E8F9)
  '56, 189, 248',  // portal blue (#38BDF8)
  '52, 211, 153',  // emerald (#34D399)
  '163, 230, 53',  // soft lime (#A3E635)
];

export function AmbientBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const PARTICLE_COUNT = 26; // Small and few particles

    const createParticle = (startRandomY = false): Particle => ({
      x: Math.random() * width,
      y: startRandomY ? Math.random() * height : -10 - Math.random() * 60,
      radius: 1.1 + Math.random() * 1.7,
      speedY: 0.35 + Math.random() * 0.65,
      speedX: (Math.random() - 0.5) * 0.25,
      driftOffset: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.45,
      color: PARTICLE_COLORS[Math.floor(Math.random() * PARTICLE_COLORS.length)],
    });

    const particles: Particle[] = Array.from({ length: PARTICLE_COUNT }, () => createParticle(true));

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    let tick = 0;
    const render = () => {
      tick += 0.015;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y += p.speedY;
        p.x += p.speedX + Math.sin(tick + p.driftOffset) * 0.2;

        if (p.y > height + 12) {
          particles[i] = createParticle(false);
          continue;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
        ctx.shadowColor = `rgba(${p.color}, 0.85)`;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.restore();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#05080D]">
      {/* Palworld Background Image */}
      <img
        src="/bg-palworld.jpg"
        alt=""
        className="w-full h-full object-cover object-center opacity-35 select-none"
      />
      {/* Dark readability vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, rgba(6, 12, 20, 0.45) 0%, rgba(5, 7, 11, 0.88) 100%)',
        }}
      />
      {/* Falling matching cyan/emerald particles */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
