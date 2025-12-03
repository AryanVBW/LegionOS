/**
 * UpdateBackground3D - Stunning CSS-based animated background for update modal
 * 
 * Creates a beautiful, performant animated background using pure CSS
 * with gradients, particles, and dynamic effects based on update state.
 */

import React, { useMemo } from 'react'

interface UpdateBackground3DProps {
  mode: 'checking' | 'available' | 'mandatory' | 'downloading' | 'ready' | 'error'
  progress?: number
}

// Animated orb component
const AnimatedOrb: React.FC<{
  size: number
  color: string
  delay: number
  duration: number
  x: number
  y: number
}> = ({ size, color, delay, duration, x, y }) => (
  <div
    className="absolute rounded-full blur-3xl animate-orb-float"
    style={{
      width: size,
      height: size,
      background: `radial-gradient(circle, ${color} 0%, transparent 70%)`,
      left: `${x}%`,
      top: `${y}%`,
      animationDelay: `${delay}s`,
      animationDuration: `${duration}s`,
      transform: 'translate(-50%, -50%)',
    }}
  />
)

// Grid overlay for tech effect
const GridOverlay: React.FC<{ color: string }> = ({ color }) => (
  <div
    className="absolute inset-0 opacity-10"
    style={{
      backgroundImage: `
        linear-gradient(${color} 1px, transparent 1px),
        linear-gradient(90deg, ${color} 1px, transparent 1px)
      `,
      backgroundSize: '40px 40px',
    }}
  />
)

// Animated gradient mesh
const GradientMesh: React.FC<{ colors: string[] }> = ({ colors }) => (
  <div className="absolute inset-0 overflow-hidden">
    <div
      className="absolute inset-0 animate-gradient-shift"
      style={{
        background: `
          radial-gradient(ellipse at 20% 20%, ${colors[0]}40 0%, transparent 50%),
          radial-gradient(ellipse at 80% 20%, ${colors[1]}40 0%, transparent 50%),
          radial-gradient(ellipse at 50% 80%, ${colors[2]}40 0%, transparent 50%)
        `,
      }}
    />
  </div>
)

// Floating particles
const FloatingParticles: React.FC<{ count: number; color: string }> = ({ count, color }) => {
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        size: 2 + Math.random() * 4,
        x: Math.random() * 100,
        y: Math.random() * 100,
        delay: Math.random() * 5,
        duration: 10 + Math.random() * 10,
      })),
    [count]
  )

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute rounded-full animate-particle-rise"
          style={{
            width: p.size,
            height: p.size,
            backgroundColor: color,
            left: `${p.x}%`,
            bottom: '-10%',
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            opacity: 0.6,
          }}
        />
      ))}
    </div>
  )
}

// Progress wave effect
const ProgressWave: React.FC<{ progress: number; color: string }> = ({ progress, color }) => (
  <div className="absolute inset-x-0 bottom-0 overflow-hidden" style={{ height: `${progress}%` }}>
    <div
      className="absolute inset-0 animate-wave"
      style={{
        background: `linear-gradient(180deg, ${color}20 0%, ${color}05 100%)`,
      }}
    />
    <div
      className="absolute inset-x-0 top-0 h-1 animate-wave-line"
      style={{
        background: `linear-gradient(90deg, transparent, ${color}, transparent)`,
      }}
    />
  </div>
)

// Pulsing rings effect
const PulsingRings: React.FC<{ color: string }> = ({ color }) => (
  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
    {[0, 1, 2].map((i) => (
      <div
        key={i}
        className="absolute rounded-full border animate-ring-pulse"
        style={{
          width: 100 + i * 80,
          height: 100 + i * 80,
          borderColor: color,
          animationDelay: `${i * 0.5}s`,
          opacity: 0.3 - i * 0.1,
        }}
      />
    ))}
  </div>
)

// Scanning beam effect
const ScanningBeam: React.FC<{ color: string }> = ({ color }) => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none">
    <div
      className="absolute inset-x-0 h-32 animate-scan-beam"
      style={{
        background: `linear-gradient(180deg, transparent, ${color}30, transparent)`,
      }}
    />
  </div>
)

// Success celebration effect
const CelebrationEffect: React.FC = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none">
    {Array.from({ length: 20 }, (_, i) => (
      <div
        key={i}
        className="absolute animate-confetti"
        style={{
          left: `${Math.random() * 100}%`,
          top: '-5%',
          width: 8,
          height: 8,
          backgroundColor: ['#10b981', '#34d399', '#6ee7b7', '#a7f3d0'][i % 4],
          borderRadius: Math.random() > 0.5 ? '50%' : '2px',
          animationDelay: `${Math.random() * 2}s`,
          animationDuration: `${2 + Math.random() * 2}s`,
        }}
      />
    ))}
  </div>
)

// Warning pulse effect
const WarningPulse: React.FC = () => (
  <div className="absolute inset-0 pointer-events-none">
    <div className="absolute inset-0 animate-warning-pulse bg-gradient-to-b from-amber-500/10 to-transparent" />
  </div>
)

export const UpdateBackground3D: React.FC<UpdateBackground3DProps> = ({ mode, progress = 0 }) => {
  // Color schemes for different modes
  const colorSchemes = {
    checking: {
      primary: '#3b82f6',
      secondary: '#8b5cf6',
      tertiary: '#06b6d4',
      gradient: ['#3b82f6', '#8b5cf6', '#06b6d4'],
    },
    available: {
      primary: '#3b82f6',
      secondary: '#8b5cf6',
      tertiary: '#ec4899',
      gradient: ['#3b82f6', '#8b5cf6', '#ec4899'],
    },
    mandatory: {
      primary: '#f59e0b',
      secondary: '#ef4444',
      tertiary: '#f97316',
      gradient: ['#f59e0b', '#ef4444', '#f97316'],
    },
    downloading: {
      primary: '#06b6d4',
      secondary: '#3b82f6',
      tertiary: '#8b5cf6',
      gradient: ['#06b6d4', '#3b82f6', '#8b5cf6'],
    },
    ready: {
      primary: '#10b981',
      secondary: '#34d399',
      tertiary: '#06b6d4',
      gradient: ['#10b981', '#34d399', '#06b6d4'],
    },
    error: {
      primary: '#ef4444',
      secondary: '#f97316',
      tertiary: '#f59e0b',
      gradient: ['#ef4444', '#f97316', '#f59e0b'],
    },
  }

  const colors = colorSchemes[mode]

  // Generate orbs based on mode
  const orbs = useMemo(
    () => [
      { size: 200, color: colors.primary, delay: 0, duration: 8, x: 20, y: 30 },
      { size: 150, color: colors.secondary, delay: 2, duration: 10, x: 80, y: 20 },
      { size: 180, color: colors.tertiary, delay: 4, duration: 12, x: 50, y: 70 },
      { size: 120, color: colors.primary, delay: 1, duration: 9, x: 70, y: 60 },
      { size: 100, color: colors.secondary, delay: 3, duration: 11, x: 30, y: 80 },
    ],
    [colors]
  )

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* Base gradient */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse at center, ${colors.primary}10 0%, transparent 70%)`,
        }}
      />

      {/* Gradient mesh */}
      <GradientMesh colors={colors.gradient} />

      {/* Grid overlay */}
      <GridOverlay color={colors.primary} />

      {/* Animated orbs */}
      {orbs.map((orb, i) => (
        <AnimatedOrb key={i} {...orb} />
      ))}

      {/* Floating particles */}
      <FloatingParticles count={12} color={colors.primary} />

      {/* Mode-specific effects */}
      {mode === 'checking' && <ScanningBeam color={colors.primary} />}
      {mode === 'checking' && <PulsingRings color={colors.primary} />}
      {mode === 'downloading' && <ProgressWave progress={progress} color={colors.primary} />}
      {mode === 'ready' && <CelebrationEffect />}
      {mode === 'mandatory' && <WarningPulse />}
      {mode === 'error' && <WarningPulse />}

      {/* Vignette overlay */}
      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse at center, transparent 30%, rgba(0,0,0,0.4) 100%)',
        }}
      />

      {/* Noise texture overlay for depth */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
        }}
      />

      {/* Custom animations */}
      <style>{`
        @keyframes orb-float {
          0%, 100% {
            transform: translate(-50%, -50%) scale(1);
            opacity: 0.4;
          }
          50% {
            transform: translate(-50%, -50%) scale(1.2) translateY(-20px);
            opacity: 0.6;
          }
        }

        @keyframes gradient-shift {
          0%, 100% {
            transform: rotate(0deg) scale(1);
          }
          50% {
            transform: rotate(180deg) scale(1.2);
          }
        }

        @keyframes particle-rise {
          0% {
            transform: translateY(0) translateX(0);
            opacity: 0;
          }
          10% {
            opacity: 0.6;
          }
          90% {
            opacity: 0.6;
          }
          100% {
            transform: translateY(-120vh) translateX(20px);
            opacity: 0;
          }
        }

        @keyframes wave {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-5px);
          }
        }

        @keyframes wave-line {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }

        @keyframes ring-pulse {
          0% {
            transform: scale(0.8);
            opacity: 0.4;
          }
          50% {
            opacity: 0.2;
          }
          100% {
            transform: scale(1.5);
            opacity: 0;
          }
        }

        @keyframes scan-beam {
          0% {
            transform: translateY(-100%);
          }
          100% {
            transform: translateY(400%);
          }
        }

        @keyframes confetti {
          0% {
            transform: translateY(0) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(120vh) rotate(720deg);
            opacity: 0;
          }
        }

        @keyframes warning-pulse {
          0%, 100% {
            opacity: 0.1;
          }
          50% {
            opacity: 0.3;
          }
        }

        .animate-orb-float {
          animation: orb-float ease-in-out infinite;
        }

        .animate-gradient-shift {
          animation: gradient-shift 20s ease-in-out infinite;
        }

        .animate-particle-rise {
          animation: particle-rise linear infinite;
        }

        .animate-wave {
          animation: wave 2s ease-in-out infinite;
        }

        .animate-wave-line {
          animation: wave-line 2s linear infinite;
        }

        .animate-ring-pulse {
          animation: ring-pulse 2s ease-out infinite;
        }

        .animate-scan-beam {
          animation: scan-beam 2s linear infinite;
        }

        .animate-confetti {
          animation: confetti ease-out infinite;
        }

        .animate-warning-pulse {
          animation: warning-pulse 1.5s ease-in-out infinite;
        }
      `}</style>
    </div>
  )
}

export default UpdateBackground3D
