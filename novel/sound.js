(() => {
  "use strict";

  const profiles = {
    house: [580, 0.045],
    mailbox: [650, 0.045],
    room: [220, 0.037],
    roomRevised: [310, 0.038],
    darkroom: [190, 0.032],
    pier: [790, 0.07],
    radio: [350, 0.047],
    kitay: [510, 0.062],
    clubDoor: [480, 0.065],
    club: [220, 0.075],
    hse: [430, 0.046],
    savyolovsky: [705, 0.075],
    mipt: [510, 0.055],
  };
  const cues = {
    mail: [449, 656, 880],
    shift: [436, 318, 243],
    develop: [740, 988],
    signal: [400, 460, 420],
    train: [294, 440, 392],
    end: [392, 523, 659],
  };
  let context;
  let main;
  let filter;
  let ambience;
  let clubGain;
  let enabled = false;

  function clubLoop() {
    const beatLength = 60 / 112;
    const buffer = context.createBuffer(1, Math.round(context.sampleRate * beatLength * 4), context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < channel.length; index += 1) {
      const time = index / context.sampleRate;
      const beat = time % beatLength;
      const kick = Math.sin(2 * Math.PI * (47 * beat + 1.8 * (1 - Math.exp(-beat * 30)))) * Math.exp(-beat * 15);
      const hatTime = (beat + beatLength * 0.5) % beatLength;
      const hat = (Math.random() * 2 - 1) * Math.exp(-hatTime * 88);
      channel[index] = kick * 0.63 + hat * 0.09;
    }
    const loop = context.createBufferSource();
    loop.buffer = buffer;
    loop.loop = true;
    clubGain = context.createGain();
    clubGain.gain.value = 0;
    loop.connect(clubGain).connect(main);
    loop.start();
  }

  function initialize() {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Audio) return false;

    context = new Audio();
    main = context.createGain();
    main.gain.value = 0;
    main.connect(context.destination);

    const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const channel = buffer.getChannelData(0);
    let previous = 0;
    for (let index = 0; index < channel.length; index += 1) {
      previous = (previous + (Math.random() * 2 - 1) * 0.16) / 1.16;
      channel[index] = previous * 1.8;
    }

    const noise = context.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    filter = context.createBiquadFilter();
    filter.type = "lowpass";
    ambience = context.createGain();
    noise.connect(filter).connect(ambience).connect(main);
    noise.start();
    clubLoop();
    return true;
  }

  function setEnabled(value) {
    enabled = value;
    if (enabled && !context && !initialize()) return;
    if (!context) return;
    if (enabled && context.state === "suspended") context.resume().catch(() => {});
    main.gain.setTargetAtTime(enabled ? 0.76 : 0, context.currentTime, 0.09);
  }

  function playCue(notes) {
    for (const [index, frequency] of notes.entries()) {
      const when = context.currentTime + 0.095 * index;
      const tone = context.createOscillator();
      tone.type = "sine";
      tone.frequency.value = frequency;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.001, when);
      gain.gain.exponentialRampToValueAtTime(0.041, when + 0.026);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.26);
      tone.connect(gain).connect(main);
      tone.start(when);
      tone.stop(when + 0.27);
    }
  }

  function scene(id, effect) {
    if (!enabled || !context) return;
    const [cutoff, volume] = profiles[id] ?? profiles.house;
    filter.frequency.setTargetAtTime(cutoff, context.currentTime, 0.22);
    ambience.gain.setTargetAtTime(volume, context.currentTime, 0.22);
    clubGain.gain.setTargetAtTime(id === "club" ? 0.13 : id === "clubDoor" ? 0.037 : 0, context.currentTime, 0.22);
    if (cues[effect]) playCue(cues[effect]);
  }

  globalThis.VestochkaSound = Object.freeze({ setEnabled, scene });
})();
