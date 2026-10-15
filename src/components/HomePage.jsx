// import { useEffect } from "react";
import Dot from "./Dot.jsx";
import useIntroAnimation from "../utils/store.js";
import IntroModel from "./IntroModel.jsx";
const HomePage = () => {
  const { triggerGateEnter, setEnterGateTwo, setEnterGateThree } =
    useIntroAnimation();
  const setDotClick = useIntroAnimation.getState().setDotClick;
  const introAnimation = useIntroAnimation((state) => state.introAnimation);

  console.log(introAnimation);
  const handleDotClick = () => {
    triggerGateEnter(true);
    setDotClick(true);
  };
  const handleSecondDot = () => {
    setEnterGateTwo(true);
    setDotClick(true);
  };
  const handlethirdDot = () => {
    setEnterGateThree(true);
    setDotClick(true);
  };
  return (
    <>
      <IntroModel />
      {introAnimation && (
        // IntroModel moves each #gate-dot-N onto its doorway center every frame.
        <div className="fixed inset-0 z-2 pointer-events-none">
          {[
            { onClick: handleSecondDot, label: "Contact" },
            { onClick: handleDotClick, label: "Projects" },
            { onClick: handlethirdDot, label: "About" },
          ].map((dot, i) => (
            <div
              key={dot.label}
              id={`gate-dot-${i}`}
              className="absolute top-0 left-0 pointer-events-auto"
              style={{ transform: "translate(-200px, -200px)" }}
            >
              <Dot onClick={dot.onClick} label={dot.label} />
            </div>
          ))}
        </div>
      )}
    </>
  );
};

export default HomePage;
