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
        <div className="absolute z-2 text-9xl flex items-center justify-center text-center h-screen w-screen gap-30 2xl:gap-36 2xl:pb-60 lg:pb-50">
          <Dot onClick={handleSecondDot} label="Contact" />
          <Dot onClick={handleDotClick} label="Projects" />
          <Dot onClick={handlethirdDot} label="About" />
        </div>
      )}
    </>
  );
};

export default HomePage;
