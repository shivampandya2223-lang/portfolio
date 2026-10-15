import useIntroAnimation from "../utils/store.js";
import { useNavigate } from "react-router-dom";
import ContactLandscape from "./contact/ContactLandscape.jsx";

const Contact = () => {
  const { setReverseGateTwo, setEnterGateTwo, setDotClick, setIntroAnimation } =
    useIntroAnimation();
  const navigate = useNavigate();

  return (
    <div className="h-screen w-screen bg-[#050d18] relative overflow-hidden">
      <ContactLandscape />

      {/* ===== Contact Content Overlay ===== */}
      <div className="absolute inset-0 z-10 flex flex-col justify-between p-8 md:p-12 pointer-events-none">
        {/* Header */}
        <div className="text-white pointer-events-auto">
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight bg-gradient-to-r from-cyan-300 to-blue-500 bg-clip-text text-transparent">
            Contact
          </h1>
          <p className="mt-4 text-lg md:text-xl text-cyan-100/70 max-w-md">
            Let&apos;s create something extraordinary together
          </p>
        </div>

        {/* Contact Form / Info */}
        <div className="flex-1 flex items-center justify-center pointer-events-auto">
          <div className="bg-black/40 backdrop-blur-md rounded-2xl p-8 md:p-12 border border-cyan-500/20 max-w-lg w-full shadow-2xl shadow-cyan-900/20">
            <div className="space-y-6">
              <a
                href="mailto:shivampandya2223@gmail.com"
                className="flex items-center gap-4 group rounded-xl -m-2 p-2 focus-visible:outline-2 focus-visible:outline-cyan-300"
              >
                <div className="w-12 h-12 shrink-0 rounded-full bg-cyan-500/20 flex items-center justify-center group-hover:bg-cyan-500/30 transition-colors">
                  <svg className="w-6 h-6 text-cyan-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="text-cyan-200/60 text-sm">Email</p>
                  <p className="text-white text-lg break-all group-hover:text-cyan-200 transition-colors">
                    shivampandya2223@gmail.com
                  </p>
                </div>
              </a>

              <div className="flex items-center gap-4">
                <div className="w-12 h-12 shrink-0 rounded-full bg-cyan-500/20 flex items-center justify-center">
                  <svg className="w-6 h-6 text-cyan-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-cyan-200/60 text-sm">Location</p>
                  <p className="text-white text-lg">Ahmedabad, India</p>
                </div>
              </div>

              <a
                href="https://www.linkedin.com/in/pandya-shivam-17b627399/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-4 group rounded-xl -m-2 p-2 focus-visible:outline-2 focus-visible:outline-cyan-300"
              >
                <div className="w-12 h-12 shrink-0 rounded-full bg-cyan-500/20 flex items-center justify-center group-hover:bg-cyan-500/30 transition-colors">
                  <svg className="w-5 h-5 text-cyan-300" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                    <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 110-4.13 2.06 2.06 0 010 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-cyan-200/60 text-sm">LinkedIn</p>
                  <p className="text-white text-lg group-hover:text-cyan-200 transition-colors">
                    Pandya Shivam
                    <span className="sr-only"> (opens in a new tab)</span>
                  </p>
                </div>
              </a>
            </div>
          </div>
        </div>

        {/* Back Button */}
        <div className="pointer-events-auto">
          <button
            className="group flex items-center gap-3 px-6 py-3 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100 rounded-xl border border-cyan-500/30 transition-all duration-300 backdrop-blur-sm"
            onClick={() => {
              setReverseGateTwo(true);
              setEnterGateTwo(false);
              setDotClick(false);
              setIntroAnimation(true);
              navigate("/");
            }}
          >
            <svg
              className="w-5 h-5 group-hover:-translate-x-1 transition-transform"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            <span>Back to Home</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Contact;
