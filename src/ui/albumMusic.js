import { sound, startAudio } from '../systems/audio.js';
import { music } from '../systems/music.js';

// A slow, repeating music-box phrase through the studio's master volume.
export function playAlbumMusic() {
  if (music.on || !sound.on) return () => {};
  startAudio();
  const ctx = sound.ctx, bus = ctx.createGain();
  bus.connect(sound.master);
  bus.gain.value = 0;
  bus.gain.linearRampToValueAtTime(.065, ctx.currentTime + 2);
  const notes = [50,57,64,66,69,66,64,57,47,54,62,66,69,73,71,66,
    43,50,59,62,66,62,59,57,45,52,61,64,71,69,64,61];
  let step = 0, time = ctx.currentTime;
  function schedule() {
    time = Math.max(time,ctx.currentTime);
    while (time < ctx.currentTime + .8) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = 440 * 2 ** ((notes[step++ % notes.length]-69)/12);
      gain.gain.setValueAtTime(0,time);
      gain.gain.linearRampToValueAtTime(.65,time+.045);
      gain.gain.exponentialRampToValueAtTime(.0001,time+2.9);
      osc.connect(gain).connect(bus);
      osc.start(time);
      osc.stop(time+3);
      time += .48;
    }
  }
  schedule();
  const timer = setInterval(schedule,500);
  return () => {
    clearInterval(timer);
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(0,ctx.currentTime,.15);
    setTimeout(()=>bus.disconnect(),900);
  };
}
