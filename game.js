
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
  'Home Study', 'Bedroom', 'Conservatory'
];
const scenes = sceneLabels.map((label, index) => ({
  label,
  atlas: `assets/scenes-${Math.floor(index / 9) + 1}.webp`,
  tile: index % 9
}));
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
// y is the point where the animal's feet meet the ground.
const lanes = [
  {xs:[.10,.20,.30,.40,.50,.60,.70,.80,.90],y:.58,j:.010,w:.036,zone:'far'},
  {xs:[.12,.24,.36,.48,.60,.72,.84,.95],y:.68,j:.012,w:.057,zone:'mid'},
  {xs:[.10,.26,.42,.58,.74,.90],y:.79,j:.013,w:.082,zone:'mid'},
  {xs:[.12,.31,.50,.69,.88],y:.93,j:.015,w:.113,zone:'near'}
];
function layout(n){
 const groups=lanes.map(l=>shuffle(l.xs.map(x=>({x:x+rand(-.014,.014),y:l.y+rand(-l.j,l.j),w:l.w*rand(.85,1.15),zone:l.zone}))));
 // At least one cat at a distance, and for larger herds at least one close cat.
 const slots=[];if(n>=1)slots.push(groups[0].pop());if(n>=2)slots.push(groups[3].pop());if(n>=3)slots.push(groups[1].pop());
 const rest=shuffle(groups.flat());while(slots.length<n)slots.push(rest.pop());
 const decoyCount=3+Math.floor(Math.random()*5),decoySlots=rest.slice(0,decoyCount);
 const animals=[...slots.map((s,i)=>({...s,kind:'cat',name:pick(cats)})),...decoySlots.map((s,i)=>({...s,kind:'other',name:i === 0 ? pick(['terrier','labrador']) : i === 1 ? 'rabbit' : i === 2 ? 'squirrel' : pick(others)}))];
 return animals.map(a=>({...a,flip:Math.random()>.5})).sort((a,b)=>a.y-b.y);
}
function animalBounds(animal) {
 const image = images[animal.name];
 const scale = {terrier: 1, labrador: 1.35, rabbit: .66, squirrel: .57}[animal.name] ?? 1;
 const width = animal.w * W * scale;
 const height = width * image.height / image.width;
 const edge = width / 2 + 4;
 const x = Math.max(edge, Math.min(W - edge, animal.x * W));
 return {im: image, w: width, h: height, x, y: animal.y * H};
}
function drawAnimal(a){
 const {im, w, h, x, y} = animalBounds(a);
 // Shadows become shorter and lighter in the distance.
 ctx.save();ctx.translate(x,y-h*.018);ctx.scale(1,.20);const gr=ctx.createRadialGradient(0,0,0,0,0,w*.44);gr.addColorStop(0,a.zone==='far'?'#18201745':'#18201770');gr.addColorStop(1,'#18201700');ctx.fillStyle=gr;ctx.beginPath();ctx.ellipse(0,0,w*.48,w*.48,0,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.save();ctx.translate(x,y);if(a.flip)ctx.scale(-1,1);ctx.filter=a.zone==='far'?'contrast(.82) saturate(.78) brightness(.95) blur(.45px)':'saturate(.86) brightness(.96)';ctx.drawImage(im,-w/2,-h,w,h);ctx.restore();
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

function finishRound(solved) {
 const time = (performance.now() - startTime) / 1000;
 phase = 'finished';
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
const requiredImages = Promise.all([...cats, ...others].map(name => loadImage(name, `assets/${name}.webp`)));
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
