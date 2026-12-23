/** Loudness of a sound, from 0 to 1. */
export function meter(audio: AudioContext, source: AudioNode) {
  const node = audio.createAnalyser(), samples = new Float32Array(node.fftSize);
  source.connect(node);
  return () => { node.getFloatTimeDomainData(samples); return Math.min(1, Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length) * 6); };
}

/** Opens the microphone. The sound stays on this computer. */
export async function openMic() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), audio = new AudioContext();
  await audio.resume();
  return { stream, audio, level: meter(audio, audio.createMediaStreamSource(stream)), close() { stream.getTracks().forEach((track) => track.stop()); void audio.close(); } };
}
