import React from "react";
import useIntroAnimation from "../utils/store";
import { useEffect } from "react";
import gsap from "gsap";

const Dot = ({ onClick, label }) => {
  const introAnimation = useIntroAnimation((state) => state.introAnimation);
  const dotClick = useIntroAnimation((state) => state.dotClick);

  useEffect(() => {
    if (!introAnimation) return;
    gsap.to(".dott", {
      scale: 2.5,
      duration: 1.5,
      opacity: 0,
      repeat: -1,
    });
  }, [introAnimation]);

  if (!introAnimation) return null;
  if (dotClick) return null;
  return (
    <div className="flex">
      <svg
        width="40"
        height="40"
        viewBox="0 0 24 24"
        fill="none"
        className="relative w-10 h-10"
        onClick={onClick}
        data-cursor={label}
      >
        <circle cx="12" cy="12" r="6" fill="white" />
      </svg>
      <svg
        width="40"
        height="40"
        viewBox="0 0 24 24"
        fill="none"
        className="dott absolute pointer-events-none"
      >
        <circle cx="12" cy="12" r="6" fill="white" />
      </svg>
    </div>
  );
};

export default Dot;
