/** Local, non-musical glass sparkle. Audio support is optional on TV browsers. */
export function createSparkle() {
  let audio: AudioContext | undefined;
  let output: GainNode | undefined;

  function unlock() {
    if (!window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === "suspended") void audio.resume().catch(() => {});
    } catch {
      // A browser may disable Web Audio. Keep the visual reveal independent.
    }
  }
  function silence() {
    output?.disconnect();
    output = undefined;
  }
  function play() {
    if (!audio || audio.state !== "running") return;
    silence();
    try {
      output = audio.createGain();
      output.gain.value = 0.045;
      output.connect(audio.destination);
      const start = audio.currentTime;
      for (const [offset, frequency] of [[0, 1427], [0.013, 2179], [0.071, 2633], [0.14, 3311]]) {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        const time = start + offset;
        oscillator.frequency.setValueAtTime(frequency, time);
        oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.04, time + 0.09);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(1, time + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.48);
        oscillator.connect(gain).connect(output);
        oscillator.start(time);
        oscillator.stop(time + 0.5);
      }
    } catch {
      silence();
    }
  }

  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  window.addEventListener("click", unlock);
  return {
    play, silence,
    dispose() {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("click", unlock);
      silence();
      void audio?.close().catch(() => {});
    },
  };
}
