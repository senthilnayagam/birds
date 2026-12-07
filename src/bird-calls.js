// Approximate call patterns for the scene. Each note gives its start, duration,
// and initial and final pitch in hertz.
const calls = {
  'house-crow':['rasp',[[0,.24,480,350],[.38,.21,450,315],[.72,.27,470,325]]],
  'common-myna':['rough',[[0,.14,820,1250],[.19,.11,1050,680],[.35,.21,680,960],[.62,.12,1550,1200]]],
  'rock-pigeon':['coo',[[0,.35,440,390],[.46,.17,410,365],[.69,.44,385,335]]],
  'house-sparrow':['chatter',[[0,.10,3300,2350],[.25,.115,3500,2400],[.52,.12,3250,2200]]],
  'spotted-dove':['coo',[[0,.28,660,530],[.36,.51,520,465],[.97,.17,455,405]]],
  'laughing-dove':['coo',[[0,.14,550,435],[.19,.12,490,440],[.34,.12,510,435],[.49,.29,475,395]]],
  'large-billed-crow':['rasp',[[0,.28,315,245],[.46,.31,345,230]]],
  'white-wagtail':['clear',[[0,.08,3400,4500],[.085,.09,4400,3350],[.44,.068,3700,4900]]],
  'rose-ringed-parakeet':['squeal',[[0,.18,2200,1670],[.29,.16,2350,1730],[.53,.22,1950,1450]]],
  'red-vented-bulbul':['clear',[[0,.12,2000,2500],[.17,.15,2450,1900],[.36,.17,2700,2180]]],
  'red-whiskered-bulbul':['clear',[[0,.10,2250,2900],[.12,.12,2980,2550],[.27,.17,2550,3150],[.49,.15,3100,2100]]],
  'yellow-billed-babbler':['chatter',[[0,.09,2100,3050],[.12,.09,2800,1950],[.24,.12,2250,3300],[.42,.10,2550,1900]]],
  'jungle-babbler':['chatter',[[0,.11,1550,2400],[.12,.13,2280,1340],[.28,.09,1900,2700],[.44,.13,2200,1260]]],
  'asian-koel':['whistle',[[0,.18,990,1230],[.18,.36,1190,1620],[.82,.16,1160,1390],[.99,.37,1350,1800]]],
  'black-drongo':['rough',[[0,.13,1250,1060],[.18,.082,2550,2950],[.28,.19,1400,2300],[.54,.12,2000,1180]]],
  'oriental-magpie-robin':['whistle',[[0,.21,2290,2840],[.27,.12,3450,3150],[.43,.22,3070,3890],[.72,.23,3190,2180]]],
  'purple-sunbird':['clear',[[0,.058,4700,3380],[.09,.064,4750,3400],[.19,.05,4300,3300],[.27,.075,5000,3520]]],
  'indian-robin':['whistle',[[0,.11,2750,3140],[.16,.17,3170,2660],[.39,.095,3620,2890]]],
  'greater-coucal':['coo',[[0,.26,480,330],[.43,.28,415,298],[.86,.34,370,267]]],
  'coppersmith-barbet':['knock',[[0,.12,940,885],[.53,.12,955,895],[1.06,.12,940,885]]],
  'indian-roller':['rasp',[[0,.22,665,430],[.44,.19,720,425]]],
  'indian-peafowl':['squeal',[[0,.20,490,760],[.18,.72,900,520],[1.16,.52,915,560]]],
  'asian-palm-swift':['clear',[[0,.077,5300,3950],[.12,.07,5400,4050],[.24,.067,4900,3800]]],
  'barn-swallow':['twitter',[[0,.07,3100,4450],[.10,.08,5100,3600],[.21,.07,3450,4950],[.31,.23,3200,2100]]],
  'black-kite':['squeal',[[0,.22,1900,2550],[.23,.42,2580,1700],[.78,.19,2300,1750]]],
  'brahminy-kite':['squeal',[[0,.40,1550,2250],[.46,.32,2120,1350]]],
  'shikra':['clear',[[0,.105,2250,1700],[.18,.10,2400,1850],[.36,.10,2460,1870],[.55,.12,2500,1660]]],
  'white-throated-kingfisher':['rough',[[0,.085,2400,1590],[.107,.085,2550,1730],[.214,.09,2680,1630],[.325,.14,2500,1310]]],
  'common-kingfisher':['clear',[[0,.155,4900,4050],[.30,.143,5100,4170]]],
  'green-bee-eater':['whistle',[[0,.15,1940,2210],[.08,.18,2240,1630],[.38,.14,1900,1700]]],
  'little-egret':['rasp',[[0,.21,780,435],[.39,.15,660,420]]],
  'indian-pond-heron':['rasp',[[0,.27,590,335],[.38,.20,530,305]]],
  'little-cormorant':['rough',[[0,.20,475,325],[.31,.24,450,290],[.72,.17,450,315]]],
  'black-headed-ibis':['rough',[[0,.14,580,335],[.28,.18,520,320]]],
  'asian-openbill':['knock',[[0,.055,720,365],[.081,.056,660,330],[.163,.065,740,398],[.28,.065,700,365]]],
  'red-wattled-lapwing':['squeal',[[0,.18,1550,2120],[.24,.12,2150,1830],[.42,.26,2330,1780]]],
  'greater-flamingo':['nasal',[[0,.27,550,390],[.41,.22,620,420],[.73,.27,570,365]]]
};

// Relative strengths for the second and third harmonics, breath, and flutter.
const voices = {
  whistle:[.14,.055,.018,0], clear:[.14,.07,.028,12], twitter:[.23,.12,.11,31],
  coo:[.18,.07,.014,9], chatter:[.32,.19,.23,48], rough:[.52,.34,.30,38],
  rasp:[.66,.45,.44,55], squeal:[.44,.24,.14,22], nasal:[.68,.43,.22,30],
  knock:[.39,.21,.30,0]
};

const tau=Math.PI*2;

export function renderBirdCall(id,sampleRate,seed=1597) {
  const profile=calls[id];
  if (!profile) throw new Error('Missing call for '+id);
  const [voice,notes]=profile;
  const [second,third,breath,flutter]=voices[voice];
  const duration=Math.max(...notes.map(([start,length])=>start+length))+.045;
  const samples=new Float32Array(Math.ceil(duration*sampleRate));
  const random=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/2147483648-1;
  };

  for (const [start,length,first,last] of notes) {
    const offset=Math.round(start*sampleRate);
    const count=Math.round(length*sampleRate);
    const pitchRatio=1+random()*.022;
    const strength=.88+random()*.12;
    let phase=0;
    let low=0;
    for(let i=0;i<count;i++) {
      const seconds=i/sampleRate;
      const progress=i/count;
      const ramp=Math.min(1,seconds/.014,(length-seconds)/.055);
      const envelope=Math.max(0,ramp)*Math.sin(Math.PI*progress)**.43;
      const pitch=(first+(last-first)*progress+Math.sin(progress*Math.PI)*Math.abs(last-first)*.17)*pitchRatio;
      const vibrato=1+(.010+breath*.035)*Math.sin(tau*13*seconds);
      phase+=tau*pitch*vibrato/sampleRate;
      const noise=random();
      low+=(noise-low)*.14;
      const pulse=flutter? .79+.21*Math.sin(tau*flutter*seconds):1;
      const harmonics=(2*pitch<sampleRate*.48?second*Math.sin(2*phase+.2):0)
        +(3*pitch<sampleRate*.48?third*Math.sin(3*phase+.5):0);
      const signal=Math.sin(phase+low*breath*1.9)+harmonics+breath*(noise-low);
      samples[offset+i]+=signal*pulse*envelope*strength*.38;
    }
  }
  return samples;
}
