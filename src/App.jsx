import { useState } from "react";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import HomePage from "./components/HomePage";
import Projects from "./components/Projects";
import Infomation from "./components/Infomation";
import Contact from "./components/Contact";
import Loader from "./components/Loader";
import CustomCursor from "./components/CustomCursor";
import useIntroAnimation from "./utils/store.js";

const App = () => {
  const [assetsReady, setAssetsReady] = useState(false);
  const [showLoader, setShowLoader] = useState(true);
  const setLoaderDone = useIntroAnimation((state) => state.setLoaderDone);

  return (
    <Router>
      {/* Mount the scenes only once assets are cached; they warm up under the loader. */}
      {assetsReady && (
        <div inert={showLoader}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/info" element={<Infomation />} />
            <Route path="/contact" element={<Contact />} />
          </Routes>
        </div>
      )}
      {showLoader && (
        <Loader
          onReady={() => setAssetsReady(true)}
          onReveal={() => setLoaderDone(true)}
          onDone={() => setShowLoader(false)}
        />
      )}
      <CustomCursor />
    </Router>
  );
};

export default App;
