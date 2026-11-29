import React from "react";

export default function LightBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      {/* Subtle background glow - pure CSS, zero WebGL/RAM cost */}
      <div className="absolute -top-[15%] -left-[10%] w-[450px] h-[450px] rounded-full bg-orange-600/5 blur-[120px]" />
      <div className="absolute top-[40%] -right-[10%] w-[500px] h-[500px] rounded-full bg-blue-600/5 blur-[140px]" />
      <div className="absolute -bottom-[10%] left-[20%] w-[400px] h-[400px] rounded-full bg-amber-600/5 blur-[120px]" />
      {/* Subtle grid pattern overlay */}
      <div
        className="absolute inset-0 opacity-[0.015]"
        style={{
          backgroundImage: `linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)`,
          backgroundSize: "40px 40px",
        }}
      />
    </div>
  );
}
