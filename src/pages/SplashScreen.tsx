import { useEffect } from "react";
import { getFeeConfig } from "../api/config";
import { useFeeStore } from "../stores/feeStore";

export function SplashScreen() {
  const setFeeConfig = useFeeStore((state) => state.setFeeConfig);

  useEffect(() => {
    void (async () => {
      try {
        const response = await getFeeConfig();
        setFeeConfig(response.data);
      } catch {
        // Fee config failure should not block app startup.
      }
    })();
  }, [setFeeConfig]);

  return (
    <div className="grid min-h-dvh place-items-center bg-coffee px-8 text-center text-white">
      <div>
        <div className="mx-auto mb-6 grid h-24 w-24 place-items-center rounded-[32px] bg-[#ffca98] text-coffee-dark shadow-ambient">
          <span className="font-display text-3xl font-bold">B</span>
        </div>
        <h1 className="font-display text-3xl font-bold">Bahiran Delivery</h1>
        <p className="mt-3 font-body text-sm text-white/75">Preparing your culinary journey</p>
      </div>
    </div>
  );
}
