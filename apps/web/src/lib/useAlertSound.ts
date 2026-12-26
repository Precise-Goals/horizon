import { useCallback, useEffect, useRef, useState } from 'react';

/** The looping alert sound, its short chime and the pop-up that goes with them. */
export function useAlertSound(soundEnabled: boolean) {
  const alertAudioRef = useRef<HTMLAudioElement | null>(null);
  const [isAlertSounding, setIsAlertSounding] = useState<boolean>(false);
  const [isAlertSilenced, setIsAlertSilenced] = useState<boolean>(false);
  const [isAlertToastOpen, setIsAlertToastOpen] = useState<boolean>(false);
  const [failingNodeDetails, setFailingNodeDetails] = useState<{ id: string; name: string; incidentId?: string } | null>(null);

  const startAlertAudio = useCallback(
    (nodeId: string, nodeName: string, incidentId?: string) => {
      setFailingNodeDetails({ id: nodeId, name: nodeName, incidentId });
      setIsAlertToastOpen(true);
      setIsAlertSilenced(false);

      if (!soundEnabled) return;

      try {
        if (!alertAudioRef.current) {
          alertAudioRef.current = new Audio('/alert.mp3');
          alertAudioRef.current.loop = true;
        }
        alertAudioRef.current.currentTime = 0;
        const playPromise = alertAudioRef.current.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              setIsAlertSounding(true);
            })
            .catch((err) => {
              console.warn('Audio playback waiting for user gesture or browser permission:', err);
              setIsAlertSounding(false);
            });
        }
      } catch (err) {
        console.warn('Audio initialization exception:', err);
      }
    },
    [soundEnabled]
  );

  const stopAlertAudio = useCallback(() => {
    if (alertAudioRef.current) {
      alertAudioRef.current.pause();
      alertAudioRef.current.currentTime = 0;
    }
    setIsAlertSounding(false);
    setIsAlertSilenced(true);
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (alertAudioRef.current) {
        alertAudioRef.current.pause();
        alertAudioRef.current = null;
      }
    };
  }, []);

  const playPagerChime = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1760, ctx.currentTime + 0.12);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.24);

      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.48);
    } catch {
      // Audio permitted without throwing
    }
  }, [soundEnabled]);

  const closeAlertToast = useCallback(() => setIsAlertToastOpen(false), []);

  return {
    startAlertAudio,
    stopAlertAudio,
    playPagerChime,
    closeAlertToast,
    isAlertSounding,
    isAlertSilenced,
    isAlertToastOpen,
    failingNodeDetails,
  };
}
