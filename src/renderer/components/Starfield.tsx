import React, { useMemo } from 'react';

type Star = { left: number; top: number; size: number; opacity: number; delay: number };

function makeStars(count: number): Star[] {
  const stars: Star[] = [];
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i += 1) {
    stars.push({
      left: rand() * 100,
      top: rand() * 100,
      size: 1 + rand() * 2.2,
      opacity: 0.35 + rand() * 0.55,
      delay: rand() * 6,
    });
  }
  return stars;
}

/** 可见星空层：固定粒子，随皮肤变色 */
export const Starfield: React.FC = () => {
  const stars = useMemo(() => makeStars(96), []);
  return (
    <div className="app-starfield" aria-hidden>
      {stars.map((s, i) => (
        <span
          key={i}
          className="app-star"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: s.size,
            height: s.size,
            opacity: s.opacity,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}
    </div>
  );
};
