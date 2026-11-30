
'use strict';
const $=id=>document.getElementById(id), canvas=$('field'),ctx=canvas.getContext('2d'), W=canvas.width,H=canvas.height;
const sceneLabels = [
  'Terraced Street', 'Tree-Lined Avenue', 'Quiet Lane',
  'Back Garden', 'Patio Garden', 'Walled Garden',
  'Living Room', 'Kitchen', 'Sunroom',
  'Edinburgh Street', 'London Mews', 'Suburban Street',
  'Cottage Garden', 'Gravel Garden', 'Garden Lawn',
  'Hallway', 'Country Kitchen', 'Family Room',
  'New England Street', 'Mediterranean Street', 'Rainy Cobbles',
  'Woodland Garden', 'Rose Garden', 'Paved Courtyard',
  'Home Study', 'Bedroom', 'Conservatory',
  'Canal Towpath', 'Village Green', 'Seaside Promenade',
  'Orchard', 'Allotment', 'School Courtyard',
  'Woodland Trail', 'Riverside Park', 'Farmyard',
  'Suburban Cul-de-sac', 'Harbour Lane', 'Market Square',
  'Botanical Garden', 'Estate Lawn', 'Herb Garden',
  'Autumn Park', 'Picnic Meadow', 'Gravel Drive',
  'Rainy Park Path', 'Sunny Back Lane', 'Hill Village Lane',
  'Community Garden', 'Stone Terrace'
];
// Visible surface starts at the left, middle and right of each scene.
const floorEdges = [
  [.73,.43,.69], [.68,.45,.68], [.73,.49,.74],
  [.49,.45,.49], [.58,.50,.59], [.51,.45,.53],
  [.58,.50,.60], [.63,.58,.64], [.62,.53,.63],
  [.64,.50,.65], [.66,.50,.66], [.61,.44,.64],
  [.57,.48,.51], [.56,.43,.57], [.55,.46,.53],
  [.80,.49,.70], [.58,.59,.59], [.75,.58,.77],
  [.69,.57,.52], [.65,.51,.61], [.72,.53,.46],
  [.53,.46,.53], [.56,.51,.54], [.62,.52,.61],
  [.72,.58,.63], [.64,.57,.73], [.70,.55,.70],
  [.94,.56,.83], [.54,.49,.53], [.76,.50,.72],
  [.60,.48,.62], [.89,.47,.89], [.60,.52,.63],
  [.82,.47,.83], [.62,.53,.49], [.69,.47,.68],
  [.65,.54,.65], [.78,.48,.80], [.60,.45,.63],
  [.66,.49,.65], [.53,.44,.53], [.65,.52,.67],
  [.66,.53,.54], [.49,.45,.48], [.79,.47,.77],
  [.82,.48,.75], [.78,.48,.73], [.79,.53,.83],
  [.91,.52,.95], [.71,.53,.67]
];
const narrowGround = {
  'Canal Towpath': [.28,.86],
  'Seaside Promenade': [.16,.84],
  'Allotment': [.20,.80],
  'Woodland Trail': [.17,.83],
  'Harbour Lane': [.14,.84],
  'Gravel Drive': [.16,.84],
  'Rainy Park Path': [.18,.84],
  'Sunny Back Lane': [.14,.87],
  'Hill Village Lane': [.15,.85],
  'Community Garden': [.22,.78]
};
// Approximate eye-level horizon for each photograph, independent of where
// plants, furniture or walls hide the ground. A low foot position means a
// closer animal even when it occupies the first available placement row.
const sceneHorizons = [
 .36,.38,.36, .34,.31,.32, .28,.29,.30,
 .39,.36,.36, .33,.30,.31, .30,.28,.30,
 .38,.36,.37, .32,.32,.30, .28,.29,.30,
 .39,.36,.39, .34,.33,.35, .35,.37,.35,
 .38,.38,.37, .34,.32,.32, .37,.36,.34,
 .37,.34,.39, .34,.35
];
const scenes = sceneLabels.map((label, index) => {
 const indoor = index < 27 && index % 9 >= 6;
 return {
  label,
  atlas: `assets/scenes-${Math.floor(index / 9) + 1}.webp`,
  tile: index % 9,
  floor: floorEdges[index],
  span: narrowGround[label] ?? [0,1],
  indoor,
  horizon: sceneHorizons[index],
  cameraHeight: indoor ? 1.15 : 1.20
 };
});
const atlasLoads = new Map();
let scene = scenes[0];
let sceneDeck = [];
let openingRound = false;

function nextScene() {
  if (!sceneDeck.length) {
    sceneDeck = shuffle(scenes);
    if (sceneDeck.at(-1) === scene) {
      [sceneDeck[0], sceneDeck[sceneDeck.length - 1]] = [sceneDeck.at(-1), sceneDeck[0]];
    }
  }
  return sceneDeck.pop();
}

async function prepareScene(landscape) {
  if (!atlasLoads.has(landscape.atlas)) {
    atlasLoads.set(landscape.atlas, loadImage(landscape.atlas, landscape.atlas).catch(error => {
      atlasLoads.delete(landscape.atlas);
      throw error;
    }));
  }
  await atlasLoads.get(landscape.atlas);
}

function paintLandscape() {
  const landscape = scene;
  const atlas = images[landscape.atlas];
  const width = atlas.naturalWidth / 3;
  const height = atlas.naturalHeight / 3;
  const column = landscape.tile % 3;
  const row = Math.floor(landscape.tile / 3);
  ctx.drawImage(atlas, column * width, row * height, width, height, 0, 0, W, H);
}

const cats = ['ginger', 'black', 'tabby', 'calico', 'white'];
const curledCats = ['curled-ginger', 'curled-grey'];
const others = ['terrier', 'labrador', 'rabbit', 'squirrel'];
const images = {};
let phase='loading',target=0,startTime=0,raf=0,messageTimeout=0,ready=false,rounds=0,best=null,roundAnimals=[];
const guessLimit = 3;
const guessedCounts = new Set();
let scoredRounds = 0;
let solvedRounds = 0;
let timedRounds = 0;
let totalTime = 0;
try {
 const saved = JSON.parse(localStorage.getItem('cat-stats-v1') || '{}');
 rounds = Number.isSafeInteger(saved.rounds) && saved.rounds >= 0 ? saved.rounds : 0;
 if (Number.isSafeInteger(saved.scoredRounds) && saved.scoredRounds >= 0 && saved.scoredRounds <= rounds &&
     Number.isSafeInteger(saved.solvedRounds) && saved.solvedRounds >= 0 && saved.solvedRounds <= saved.scoredRounds) {
   scoredRounds = saved.scoredRounds;
   solvedRounds = saved.solvedRounds;
 }
 best = Number.isFinite(saved.best) && saved.best >= 0 ? saved.best : null;
 if (Number.isSafeInteger(saved.timedRounds) && saved.timedRounds > 0 &&
     saved.timedRounds <= rounds && Number.isFinite(saved.totalTime) && saved.totalTime >= 0) {
   timedRounds = saved.timedRounds;
   totalTime = saved.totalTime;
 }
} catch {}
function save() {
 try {
   localStorage.setItem('cat-stats-v1', JSON.stringify({rounds, best, timedRounds, totalTime, scoredRounds, solvedRounds}));
 } catch {}
}
function displayStats() {
 $('rounds').textContent = rounds;
 $('successRate').textContent = scoredRounds === 0 ? '—' : Math.round(100 * solvedRounds / scoredRounds) + '%';
 $('best').textContent = best === null ? '—' : best.toFixed(2) + 's';
 $('shareBest').disabled = best === null;
 $('average').textContent = timedRounds === 0 ? '—' : (totalTime / timedRounds).toFixed(2) + 's';
}
displayStats();
const buttons=Array.from({length:10},(_,i)=>{const b=document.createElement('button');b.type='button';b.className='number';b.textContent=i+1;b.setAttribute('aria-label',`${i+1} ${i === 0 ? 'cat' : 'cats'}`);b.disabled=true;b.addEventListener('click',()=>guess(i+1));$('numbers').append(b);return b;});
const rand=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)],shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
// A sprite is anchored where its feet or resting body touch the mapped surface.
const lanes = [
  {xs:[.10,.20,.30,.40,.50,.60,.70,.80,.90],depth:.20,zone:'far'},
  {xs:[.10,.21,.32,.43,.54,.65,.76,.87],depth:.40,zone:'mid'},
  {xs:[.10,.23,.36,.49,.62,.75,.88],depth:.62,zone:'mid'},
  {xs:[.12,.27,.42,.57,.72,.87],depth:.88,zone:'near'}
];

function surfaceEdge(x) {
 const [left, middle, right] = scene.floor;
 return x < .5 ? left + (middle - left) * x * 2
               : middle + (right - middle) * (x - .5) * 2;
}

function makeSlot(lane, x) {
 const [left, right] = scene.span;
 x = left + (right - left) * x + rand(-.010,.010);
 const edge = surfaceEdge(x);
 return {x, y: edge + (.97 - edge) * lane.depth + rand(-.005,.005),
         depth: lane.depth, size: rand(.93,1.07), zone: lane.zone};
}

function overlapArea(a, b) {
 const width = Math.max(0, Math.min(a.x + a.w/2, b.x + b.w/2) - Math.max(a.x - a.w/2, b.x - b.w/2));
 const height = Math.max(0, Math.min(a.y, b.y) - Math.max(a.y - a.h, b.y - b.h));
 return width * height;
}

function layout(n) {
 const slots = shuffle(lanes.flatMap(lane => lane.xs.map(x => makeSlot(lane, x))));
 const animals = [];
 const bounds = [];
 function place(kind, name, preferredZone) {
   let bestIndex = 0;
   let bestScore = Infinity;
   for (const [index, slot] of slots.entries()) {
     const shape = animalBounds({...slot, name});
     const overlap = bounds.reduce((sum, other) =>
       sum + overlapArea(shape, other) / Math.min(shape.w * shape.h, other.w * other.h), 0);
     const preference = preferredZone && slot.zone !== preferredZone ? .025 : 0;
     const score = overlap + preference;
     if (score < bestScore) {
       bestIndex = index;
       bestScore = score;
       if (score === 0) break;
     }
   }
   const [slot] = slots.splice(bestIndex, 1);
   const animal = {...slot, kind, name, flip: Math.random() > .5};
   animals.push(animal);
   bounds.push(animalBounds(animal));
 }

 const resting = scene.indoor || Math.random() < .65;
 for (let i = 0; i < n; i++) {
   const asleep = resting && (i === 0 || (scene.indoor && Math.random() < .25));
   const zone = i === 0 ? (asleep ? 'near' : 'far')
     : i === 1 ? (resting ? 'far' : 'near') : undefined;
   place('cat', pick(asleep ? curledCats : cats), zone);
 }
 place('other', pick(['terrier', 'labrador']));
 place('other', 'rabbit');
 place('other', 'squirrel');
 for (let extra = Math.floor(Math.random() * 5); extra > 0; extra--) {
   place('other', pick(others));
 }
 return animals.sort((a,b) => a.y - b.y);
}
// Heights reflect these poses, including raised tails and ears.
const animalHeights = {
 ginger: .43, black: .46, tabby: .43, calico: .45, white: .42,
 'curled-ginger': .18, 'curled-grey': .17,
 terrier: .43, labrador: .66, rabbit: .29, squirrel: .23
};

function animalBounds(animal) {
 const image = images[animal.name];
 // Ground-plane perspective: an animal's apparent height is proportional
 // to its feet's distance below the horizon, relative to camera height.
 const pixelsPerMetre = H * Math.max(.06, animal.y - scene.horizon) / scene.cameraHeight;
 const height = animalHeights[animal.name] * pixelsPerMetre * animal.size;
 const width = height * image.width / image.height;
 const edge = width / 2 + 4;
 const x = Math.max(edge, Math.min(W - edge, animal.x * W));
 return {im: image, w: width, h: height, x, y: animal.y * H};
}
function drawAnimal(a){
 const {im, w, h, x, y} = animalBounds(a);
 const resting = curledCats.includes(a.name);
 ctx.save();
 ctx.translate(x, y - h * (resting ? .07 : .02));
 ctx.scale(1, resting ? .27 : .17);
 const shadow = ctx.createRadialGradient(0,0,0,0,0,w*.51);
 shadow.addColorStop(0, resting ? '#16140f90' : '#16140f65');
 shadow.addColorStop(1, '#16140f00');
 ctx.fillStyle = shadow;
 ctx.beginPath();
 ctx.ellipse(0,0,w*.51,w*.51,0,0,Math.PI*2);
 ctx.fill();
 ctx.restore();
 ctx.save();
 ctx.translate(x,y);
 if(a.flip)ctx.scale(-1,1);
 ctx.filter = a.y < scene.horizon + .20 ? 'contrast(.87) saturate(.82) brightness(.94) blur(.45px)'
   : scene.indoor ? 'saturate(.83) brightness(.92)' : 'saturate(.91) brightness(.97)';
 ctx.drawImage(im,-w/2,-h,w,h);
 ctx.restore();
}
function drawCatOutline(animal) {
 const {w, h, x, y} = animalBounds(animal);
 const padding = Math.max(5, w * .07);
 ctx.beginPath();
 ctx.ellipse(x, y - h / 2, w / 2 + padding, h / 2 + padding, 0, 0, Math.PI * 2);
 ctx.strokeStyle = '#fff5e8';
 ctx.lineWidth = 9;
 ctx.stroke();
 ctx.strokeStyle = '#db2525';
 ctx.lineWidth = 5;
 ctx.stroke();
}
function draw() {
 paintLandscape();
 for (const animal of roundAnimals) drawAnimal(animal);
 if (phase === 'finished') {
   ctx.save();
   for (const animal of roundAnimals) {
     if (animal.kind === 'cat') drawCatOutline(animal);
   }
   ctx.restore();
 }
}
function clock(){if(phase==='active'){$('timer').textContent=((performance.now()-startTime)/1000).toFixed(2)+'s';raf=requestAnimationFrame(clock);}}
function notify(text,correct=false,persistent=correct){clearTimeout(messageTimeout);const m=$('message');m.textContent=text;m.className='message visible'+(correct?' correct':'');if(!persistent)messageTimeout=setTimeout(()=>{m.className='message';},1500);}
async function begin(){
 if(!ready||phase==='active'||openingRound)return;
 openingRound = true;
 $('start').disabled = true;
 $('start').textContent = 'Loading scene…';
 let upcoming = phase === 'idle' ? scene : nextScene();
 try {
   await prepareScene(upcoming);
 } catch (error) {
   console.warn('A scene could not load.', error);
   upcoming = pick(scenes.filter(candidate => candidate !== scene && images[candidate.atlas]));
 }
 scene = upcoming;
 openingRound = false;
 clearTimeout(messageTimeout);$('message').className='message';$('message').textContent='';target=1+Math.floor(Math.random()*10);roundAnimals=layout(target);guessedCounts.clear();$('guesses').textContent='3 guesses left';buttons.forEach(b=>{b.disabled=false;b.className='number';});$('start').disabled=true;$('start').textContent='Count the cats';$('instruction').textContent='How many cats can you see?';$('sceneTag').textContent=scene.label;phase='active';draw();$('timer').textContent='0.00s';// Start the timer as soon as the completed scene is painted.
 startTime=performance.now();cancelAnimationFrame(raf);clock();}
function guess(n) {
 if (phase !== 'active' || guessedCounts.has(n)) return;
 guessedCounts.add(n);
 if (n === target) {
   finishRound(true);
   return;
 }
 const button = buttons[n - 1];
 button.disabled = true;
 button.classList.add('wrong');
 const remaining = guessLimit - guessedCounts.size;
 if (remaining === 0) {
   finishRound(false);
   return;
 }
 const hint = `${remaining} ${remaining === 1 ? 'guess' : 'guesses'} left`;
 $('guesses').textContent = hint;
 notify(`Wrong · ${hint}`);
}

const statsEndpoint = 'https://horse-game-stats.opal-rat-2323.chatgpt.site/cat/rounds';
let statsPlayer;

function reportRound(elapsedMs, solved) {
 try {
   if (!statsPlayer) {
     statsPlayer = localStorage.getItem('cat-stats-player-v1');
     if (!statsPlayer) {
       statsPlayer = crypto.randomUUID();
       localStorage.setItem('cat-stats-player-v1', statsPlayer);
     }
   }
   const body = JSON.stringify({
     id: crypto.randomUUID(),
     player: statsPlayer,
     elapsedMs: Math.round(elapsedMs),
     solved
   });
   fetch(statsEndpoint, {method: 'POST', body, keepalive: true}).catch(() => {});
 } catch {
   // Personal scores remain available when reporting is unavailable.
 }
}

function finishRound(solved) {
 const elapsedMs = performance.now() - startTime;
 const time = elapsedMs / 1000;
 phase = 'finished';
 reportRound(elapsedMs, solved);
 cancelAnimationFrame(raf);
 draw();
 $('timer').textContent = time.toFixed(2) + 's';
 $('guesses').textContent = '3 guesses per round';
 rounds++;
 scoredRounds++;
 const record = solved && (best === null || time < best);
 if (solved) {
   solvedRounds++;
   timedRounds++;
   totalTime += time;
   if (record) best = time;
 }
 save();
 displayStats();
 buttons.forEach((button, index) => {
   button.disabled = true;
   if (index + 1 === target) button.classList.add('right');
 });
 const answer = `${target} ${target === 1 ? 'cat' : 'cats'}`;
 const result = solved ? `Correct! ${answer} · ${time.toFixed(2)}s` : `Out of guesses · ${answer}`;
 notify(result, solved, true);
 $('instruction').textContent = record ? 'New personal best!' : solved ? 'Round complete' : 'Round lost';
 $('start').disabled = false;
 $('start').textContent = '▶ Play again';
}
$('start').addEventListener('click',begin);$('shareBest').addEventListener('click', async () => {
 if (best === null) return;
 const text = `My best time at Cat! is ${best.toFixed(2)}s. Can you beat it?`;
 const url = 'https://paullenz.github.io/Cat/';
 const message = text + '\n' + url;
 if (typeof navigator.share === 'function') {
   try {
     await navigator.share({text, url});
     return;
   } catch (error) {
     if (error.name === 'AbortError') return;
   }
 }
 try {
   await navigator.clipboard.writeText(message);
   $('shareBest').textContent = 'Copied!';
   $('status').textContent = 'Challenge copied to your clipboard.';
   setTimeout(() => { $('shareBest').textContent = 'Share best time'; }, 1800);
 } catch {
   window.prompt('Copy your Cat! challenge', message);
 }
});
$('resetBest').addEventListener('click', () => {
 if (!confirm('Reset your saved best time?')) return;
 best = null;
 save();
 displayStats();
});
$('resetAverage').addEventListener('click', () => {
 if (!confirm('Reset your saved average time?')) return;
 timedRounds = 0;
 totalTime = 0;
 save();
 displayStats();
});
document.addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.tagName==='INPUT')return;if(e.code==='Space'&&phase!=='active'&&e.target.tagName!=='BUTTON'){e.preventDefault();begin();}else if(/^[0-9]$/.test(e.key)&&phase==='active'){e.preventDefault();guess(e.key==='0'?10:Number(e.key));}});
function loadImage(name, url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      images[name] = image;
      resolve(name);
    };
    image.onerror = () => reject(new Error(name));
    image.src = url;
  });
}
scene = pick(scenes);
const requiredImages = Promise.all([...cats, ...curledCats, ...others].map(name => loadImage(name, `assets/${name}.webp`)));
Promise.all([requiredImages, prepareScene(scene)]).then(() => {
  sceneDeck = shuffle(scenes.filter(candidate => candidate !== scene));
  $('sceneTag').textContent = scene.label;
  draw();
  ready = true;
  phase = 'idle';
  $('start').disabled = false;
  $('start').textContent = '▶ Show animals';
}).catch(error => {
  $('instruction').textContent = 'Artwork could not load. Please reload the page.';
  $('start').textContent = 'Unavailable';
  console.error(error);
});
