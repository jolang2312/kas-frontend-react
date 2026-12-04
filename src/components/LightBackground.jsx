import React from "react";

/**
 * Pure CSS radial-gradient ambient glow.
 * Zero CSS filter: blur() -> zero GPU overdraw / lag on mobile phones.
 */
export default function LightBackground() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      style={{
        backgroundImage: `
          radial-gradient(600px circle at 8% -5%, rgba(249, 115, 22, 0.08), transparent 60%),
          radial-gradient(520px circle at 95% 42%, rgba(59, 130, 246, 0.06), transparent 60%),
          radial-gradient(480px circle at 25% 100%, rgba(245, 158, 11, 0.06), transparent 60%)
        `,
      }}
    />
  );
}
