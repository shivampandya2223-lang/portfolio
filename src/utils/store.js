import { create } from "zustand";

const useIntroAnimation = create((set) => ({
  //============ loader ============
  loaderDone: false,
  setLoaderDone: (value) => set({ loaderDone: value }),

  //============  ..animation
  introAnimation: false,
  setIntroAnimation: (value) => set({ introAnimation: value }),

  introPlayed: false,
  setIntroPlayed: (value) => set({ introPlayed: value }),

  //============== gate entery===========
  enterGate: false,
  triggerGateEnter: (value) => set({ enterGate: value }),

  enterGateTwo: false,
  setEnterGateTwo: (value) => set({ enterGateTwo: value }),

  enterGateThree: false,
  setEnterGateThree: (value) => set({ enterGateThree: value }),
  //=============== DOTTTT =============
  dotClick: false,
  setDotClick: (value) => set({ dotClick: value }),

  // ================== reverse all the gats================
  reverseGate: false,
  setReverseGate: (value) => set({ reverseGate: value }),

  reverseGateTwo: false,
  setReverseGateTwo: (value) => set({ reverseGateTwo: value }),

  reverseGateThree: false,
  setReverseGateThree: (value) => set({ reverseGateThree: value }),

  // ==============reset all ==========
  resetGateEnter: (value) => set({ enterGate: value }),
  setIsDotClick: (value) => set({ dotClick: value }),
  resetState: () =>
    set({
      introAnimation: true,
      enterGate: false,
      dotClick: false,
      reverseGate: false,
    }),
}));
export default useIntroAnimation;
