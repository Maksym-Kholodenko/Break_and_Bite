import React from 'react';
import RewardsPanel, {RewardIcon as RewardsPanelIcon} from './RewardsPanel.jsx';
import {buildRewards} from './rewards.js';
import {ACCESSORY_SHOP,availableGems,purchaseAccessory} from './accessoryShop.js';
import WeeklyCalendar,{storedEvents} from './WeeklyCalendar.jsx';
import {buildDayPlan,DEFAULT_MEAL_TIMES} from './mealSuggestions.js';
import TimeField,{formatTime} from './TimeField.jsx';
import {normalizeMealTime} from './timeFormat.js';
import {BUILTIN_SOUNDS, MAX_SOUND_BYTES, MAX_SOUND_SECONDS, normalizeReminderPrefs, uploadSlot, storeCustomSound, removeCustomSound, resolveSound, soundVolume, setSoundVolume, playbackGain} from './reminderSounds.js';

/* Break & Bite — desktop-first React prototype.
   Recipe content comes from the original 50-recipe Quick Bites demo.
   The animated Jelly is embedded from the unchanged V18 SVG engine with a small integration bridge. */

const RECIPES = (window.BREAKBITE_RECIPES || []).map((r, i) => ({ ...r, number: i + 1 }));
const MEALS = [
  { key: 'Breakfast', icon: 'sunrise', clock: '8:00 AM', label: 'Breakfast', note: 'A gentle start to your day', color: 'peach' },
  { key: 'Lunch', icon: 'sun', clock: '12:30 PM', label: 'Lunch', note: 'Take a moment to recharge', color: 'lemon' },
  { key: 'Dinner', icon: 'moon', clock: '6:30 PM', label: 'Dinner', note: 'Wind down with a meal', color: 'lilac' },
];
const ASSET_BASE = (location.protocol === 'file:' || window.__BREAKBITE_DEMO__) ? './public' : '';
const imgOf = r => `${ASSET_BASE}/images/recipes/${String(r.number).padStart(2, '0')}.webp`;
const pad = n => String(n).padStart(2, '0');
const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const makeDate = s => new Date(`${s}T12:00:00`);
const shiftDay = (s, n) => { const d = makeDate(s); d.setDate(d.getDate() + n); return dateKey(d); };
const friendlyDate = (s, opts) => makeDate(s).toLocaleDateString('en-US', opts || { weekday: 'long', month: 'long', day: 'numeric' });
// Automatic timing retains the original edge-of-day placement.
function RoutineTiming({routine,preferences,setPreferences,format}){
  const morning=routine==='morning';
  const enabled=preferences[`${routine}Routine`];
  const customKey=`${routine}CustomTime`, timeKey=`${routine}Time`;
  const label=morning?'Morning routine':'Evening routine';
  const custom=!!preferences[customKey];
  return <div className="b17-routine-timing">
    <div className="b17-routine-mode"><span>Timing</span><select aria-label={`${label} timing`} value={custom?'preferred':'auto'} disabled={!enabled} onChange={e=>setPreferences(p=>({...p,[customKey]:e.target.value==='preferred'}))}><option value="auto">Automatic</option><option value="preferred">Preferred time</option></select></div>
    {enabled&&custom&&<><div className="b17-routine-start"><span>Start time</span><TimeField label={`${label} start`} period={morning?'AM':'PM'} minHour={morning?6:12} maxHour={morning?11:22} value={preferences[timeKey]||(morning?'06:00':'20:30')} format={format} onChange={value=>setPreferences(p=>({...p,[timeKey]:value}))}/></div><small>Uses the closest free slot if this time is busy.</small></>}
  </div>;
}
function saved(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch { return fallback; } }
function dayName(k) { return friendlyDate(k, { weekday: 'short' }); }
function routeNow() { return decodeURI(location.hash.slice(1) || '/'); }

const RECIPE_TIME_STOPS = [0, 5, 10, 15]; // Any, 5, 10 or 15 minutes.

const ACCESSORY_SLOT_LABEL = { mouth:'Mystery smile', eyes:'Mystery lashes', face:'Mystery glasses', head:'Mystery hat' };
function AccessoryPreview({icon,locked=false}){
  return <div className={`bb20-preview ${locked?'locked':''} bb20-preview-${icon||'mystery'}`} aria-hidden="true">
    <span className="bb20-preview-question">?</span>
    {icon==='mouth'&&<span className="bb20-art bb20-art-mouth"><i/><i/><i/><i/></span>}
    {icon==='lashes'&&<span className="bb20-art bb20-art-lashes"><i/><b/><em/></span>}
    {icon==='glasses'&&<span className="bb20-art bb20-art-glasses"><i/><i/><b/></span>}
    {icon==='beanie'&&<span className="bb20-art bb20-art-beanie"><i/><b/></span>}
  </div>;
}
function AccessoryCard({item,unlocked,equipped,canAfford,onUnlock,onToggle}){
  return <article className={`bb20-card ${unlocked?'is-unlocked':'is-locked'} ${equipped?'is-equipped':''}`}>
    <AccessoryPreview icon={item.icon} locked={!unlocked}/>
    <div className="bb20-card-body">
      <div className="bb20-card-copy">
        <small>{unlocked?item.slot:'Mystery accessory'}</small>
        <h3>{unlocked?item.title:ACCESSORY_SLOT_LABEL[item.slot]||'Mystery item'}</h3>
        <p>{unlocked ? item.hint : "Buy it to reveal the real accessory and add it to Jelly's closet."}</p>
      </div>
      <div className="bb20-card-actions">
        {!unlocked ? <>
          <span className="bb20-price"><RewardsPanelIcon type="crystal" size={16}/>{item.price}</span>
          <button type="button" className="btn btn-outline" onClick={onUnlock} disabled={!canAfford}>{canAfford?'Unlock':'Not enough gems'}</button>
        </> : <>
          <span className={`bb20-slot-pill ${equipped?'active':''}`}>{equipped?'Equipped':'Unlocked'}</span>
          <button type="button" className={`btn ${equipped?'btn-outline':'btn-deep'}`} onClick={onToggle}>{equipped?'Remove':'Equip'}</button>
        </>}
      </div>
    </div>
  </article>;
}
// Play the actual bundled WAV files, or the user's saved audio. The third sound retains its original synthesis.
let reminderAudio=null;
let reminderAudioContext=null;
let reminderTones=[];
let reminderMaster=null;
let playingSoundKey=null;
function adjustPlayingVolume(key,volume){
  if(playingSoundKey!==key)return;
  if(reminderAudio)reminderAudio.volume=playbackGain(playingSoundKey,volume);
  if(reminderMaster)reminderMaster.gain.setValueAtTime(playbackGain(key,volume),reminderAudioContext.currentTime);
}
function playReminderSound(sound,volume){
  if(reminderAudio){reminderAudio.pause();reminderAudio=null;}
  reminderTones.forEach(t=>{try{t.stop();}catch{}});reminderTones=[];
  if(reminderMaster){reminderMaster.disconnect();reminderMaster=null;}
  playingSoundKey=sound.key;
  if(volume===0)return Promise.resolve();
  if(sound.file||sound.data){
    reminderAudio=new Audio(sound.data||`${ASSET_BASE}/sounds/${sound.file}`);
    reminderAudio.volume=playbackGain(playingSoundKey,volume);
    return reminderAudio.play();
  }
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx)return Promise.reject(new Error('Audio is unavailable in this browser.'));
  try{
    const ctx=reminderAudioContext||(reminderAudioContext=new AudioCtx());
    const ready=ctx.state==='suspended'?ctx.resume():Promise.resolve();
    const now=ctx.currentTime+.02;
    const master=ctx.createGain();reminderMaster=master;master.gain.setValueAtTime(playbackGain(sound.key,volume),ctx.currentTime);master.connect(ctx.destination);
    const tone=(freq,start,duration,type,peak)=>{
      const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,start);
      gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(peak,start+.018);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
      osc.connect(gain);gain.connect(master);osc.start(start);osc.stop(start+duration+.03);reminderTones.push(osc);
      osc.onended=()=>{osc.disconnect();gain.disconnect();};
    };
    tone(740,now,.22,'triangle',.14);tone(988,now+.18,.28,'triangle',.14);tone(1480,now+.18,.16,'sine',.05);
    return ready;
  }catch(error){return Promise.reject(error);}
}
// Validate a short, playable audio file before changing any saved slot.
function readCustomAudio(file){
  if(!file.size||file.size>MAX_SOUND_BYTES)return Promise.reject(new Error('Choose an audio file up to 512 KB.'));
  if(file.type&&!file.type.startsWith('audio/')&&!/\.(wav|mp3|ogg|m4a|aac|flac|webm)$/i.test(file.name))return Promise.reject(new Error('Choose an audio file.'));
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error('Could not read this audio file.'));
    reader.onload=()=>{
      const data=reader.result;
      const audio=new Audio();audio.preload='metadata';
      let timer;
      const finish=(error)=>{clearTimeout(timer);audio.onloadedmetadata=null;audio.onerror=null;audio.removeAttribute('src');audio.load();error?reject(error):resolve({name:file.name,data});};
      audio.onloadedmetadata=()=>finish(Number.isFinite(audio.duration)&&audio.duration>0&&audio.duration<=MAX_SOUND_SECONDS?null:new Error('Choose a sound no longer than 10 seconds.'));
      audio.onerror=()=>finish(new Error('This audio format cannot be played.'));
      timer=setTimeout(()=>finish(new Error('Could not read audio duration.')),5000);audio.src=data;
    };
    reader.readAsDataURL(file);
  });
}
function buildReminderFavicon(active=false){
  if(!active) return '/favicon-v4.svg';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#F9BCD7"/><stop offset="1" stop-color="#CF80C5"/></linearGradient><linearGradient id="snack" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#FFF8FD"/><stop offset="1" stop-color="#FEE5F5"/></linearGradient><mask id="bite"><rect width="64" height="64" fill="white"/><circle cx="49" cy="17" r="8.5" fill="black"/></mask></defs><rect x="1" y="1" width="62" height="62" rx="19" fill="url(#bg)"/><path d="M12 28c1-12 9-19 21-19 13 0 22 10 22 23 0 12-10 22-23 22C19 54 11 44 12 28Z" fill="url(#snack)" stroke="#FCE9F6" stroke-width="1.5" mask="url(#bite)"/><path d="M22 31q3-4 6 0m8 0q3-4 6 0" fill="none" stroke="#7B4D91" stroke-width="2.5" stroke-linecap="round"/><path d="M27 38q6 6 12 0" fill="none" stroke="#7B4D91" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="20.5" cy="37" rx="4.1" ry="2.7" fill="#F4A6C9"/><ellipse cx="44" cy="37" rx="4.1" ry="2.7" fill="#F4A6C9"/><circle cx="50" cy="14" r="10.2" fill="#fff9ed" stroke="#F0A000" stroke-width="2.2"/><path d="M50 7.6 52 12l4.4 2-4.4 2-2 4.4-2-4.4-4.4-2 4.4-2Z" fill="#F0A000" stroke="#F0A000" stroke-linejoin="round"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
const PANTRY = [
  ['egg','Eggs','🥚'],['bread','Bread','🍞'],['tortilla','Tortillas','🫓'],['banana','Bananas','🍌'],['yogurt','Yogurt','🥛'],['cheese','Cheese','🧀'],['beans','Beans','🫘'],['rice','Ready-made rice','🍚'],['tuna','Canned tuna','🐟'],['hummus','Hummus','🥣'],['tomato','Tomatoes','🍅'],['spinach','Spinach','🥬'],['cucumber','Cucumber','🥒'],['chickpeas','Chickpeas','🫘'],['peanut butter','Peanut butter','🥜'],['apple','Apples','🍎'],['avocado','Avocado','🥑'],['pasta','Pasta','🍝'],['white beans','White beans','🫘'],['tofu','Tofu','🥢'],['edamame','Edamame','🫛'],['chicken','Chicken','🍗'],
];
function migrateCheckins(){
  const old=saved('bb:v2:checkins',null);
  if(old&&Object.keys(old).length){const out={};for(const [key,value] of Object.entries(old)){const i=key.lastIndexOf(':');if(i<0)continue;const date=key.slice(0,i),meal=key.slice(i+1);if(!['Breakfast','Lunch','Dinner'].includes(meal))continue;out[date]??={};out[date][meal]=!!value;}return out;}
  return saved('breakbite-v1-completed',{});
}

function Icon({ name, size = 20, strokeWidth = 1.9, ...props }) {
  const common = { viewBox:'0 0 24 24', width:size, height:size, fill:'none', stroke:'currentColor', strokeWidth, strokeLinecap:'round', strokeLinejoin:'round', 'aria-hidden':true, ...props };
  const paths = {
    home: <g><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z" /></g>,
    book: <g><path d="M4 5.5C7 4.5 10 5 12 7c2-2 5-2.5 8-1.5v14c-3-1-6-.6-8 1.5-2-2.1-5-2.5-8-1.5Z"/><path d="M12 7v14" /></g>,
    buddy: <g><path d="M12 3c-5.8 0-9 4.5-9 10 0 4.6 3.3 8 9 8s9-3.4 9-8c0-5.5-3.2-10-9-10Z"/><path d="M8 12h.01M16 12h.01M9 16c1.7 1.5 4.3 1.5 6 0"/></g>,
    settings:<g><path d="M10 2h4l.7 2.5 2.2 1.2 2.5-.8 2 3.4-1.8 2 .1 2.5 1.7 1.9-2 3.5-2.5-.8-2.2 1.3L14 22h-4l-.7-2.5-2.2-1.3-2.5.8-2-3.5 1.7-1.9.1-2.5-1.8-2 2-3.4 2.5.8 2.2-1.2Z"/><circle cx="12" cy="12" r="3.3"/></g>,
    search:<g><circle cx="10.8" cy="10.8" r="7.2"/><path d="m16.5 16.5 4.4 4.4"/></g>,
    clock:<g><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></g>,
    check:<g><path d="m5 12 4.3 4.2L19 6.5"/></g>,
    arrowRight:<g><path d="M4 12h16m-7-7 7 7-7 7"/></g>,
    arrowLeft:<g><path d="M20 12H4m7-7-7 7 7 7"/></g>,
    plus:<g><path d="M12 5v14M5 12h14"/></g>,
    heart:<g><path d="M20.5 8.4c0 4.4-8.5 11-8.5 11s-8.5-6.6-8.5-11a4.5 4.5 0 0 1 8.5-1.9 4.5 4.5 0 0 1 8.5 1.9Z"/></g>,
    calendar:<g><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></g>,
    sun:<g><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></g>,
    sunrise:<g><path d="M2 20h20m-18-5h2m12 0h2M12 4v3M4.9 8l1.5 1.5M19 8l-1.5 1.5M7 17a5 5 0 0 1 10 0"/></g>,
    moon:<g><path d="M20.5 14A8.6 8.6 0 0 1 10 3.5 8.6 8.6 0 1 0 20.5 14Z"/></g>,
    sparkle:<g><path d="m12 2 2.2 6.5L21 11l-6.8 2.5L12 20l-2.2-6.5L3 11l6.8-2.5ZM19 18l1 2.5 2 1-2 1-1 2.5-1-2.5-2-1 2-1Z"/></g>,
    spark:<g><path d="M12 5v14M5 12h14"/></g>,
    bell:<g><path d="M18 8a6 6 0 0 0-12 0c0 6-2 7-3 9h18c-1-2-3-3-3-9Z"/><path d="M10 21a2.3 2.3 0 0 0 4 0"/></g>,
    utensils:<g><path d="M6 3v7a2.5 2.5 0 0 0 5 0V3M8.5 3v17"/><path d="M16.5 3v17"/><path d="M16.5 3c2.6 2.2 2.8 5.6 0 7.8"/></g>,
    leaf:<g><path d="M20.5 3.5c-9 0-15 3-15 11a6 6 0 0 0 6 6c8 0 11-9 9-17Z"/><path d="M4 21c2.7-5.6 6.5-9.5 12-12.5"/></g>,
    tune:<g><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.2" fill="var(--white)"/><circle cx="16" cy="17" r="2.2" fill="var(--white)"/></g>,
    close:<g><path d="M5 5 19 19M19 5 5 19"/></g>,
    chevron:<g><path d="m7 10 5 5 5-5"/></g>,
    chevronLeft:<g><path d="m14 5-7 7 7 7"/></g>,
    chevronRight:<g><path d="m10 5 7 7-7 7"/></g>,
    external:<g><path d="M13 4h7v7m0-7-9 9"/><path d="M20 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h6"/></g>,
    trash:<g><path d="M4 7h16m-2 0-.8 14H6.8L6 7m3-3h6m-5 7v6m4-6v6"/></g>,
    refresh:<g><path d="M3.8 11a8.2 8.2 0 0 1 14.4-5.3L21 8m0-5v5h-5m4.2 5A8.2 8.2 0 0 1 5.8 18.3L3 16m0 5v-5h5"/></g>,
    info:<g><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/></g>,
    volume:<g><path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="M16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/></g>,
    volumeMute:<g><path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="m16 9 5 6m0-6-5 6"/></g>,
    fork:<g><path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M19 3c-4 3-4 10 0 11v7"/></g>,
  };
  return <svg {...common}>{paths[name] || paths.sparkle}</svg>;
}
function Badge({ children, tone='neutral' }) { return <span className={`badge badge-${tone}`}>{children}</span>; }
function ReminderBadge({ label='Meal reminder', icon='utensils', className='' }) {
  return <span className={`b18-reminder-badge ${className}`.trim()} aria-label={label} title={label}><span className="b18-reminder-pulse" aria-hidden="true"/><span className="b18-reminder-core"><Icon name={icon} size={10} strokeWidth={2.1}/></span></span>;
}
function JellyFrame({ fullness, mode='mini', action=0, color='violet', accessories }) {
  const ref = React.useRef(null);
  const embedMode = mode === 'mini' || mode === 'stage' ? 'compact' : 'full';
  const src = `${ASSET_BASE}/jelly/index.html?embed=${embedMode}${mode==='stage'?'&quiet=1':''}`;
  const deliver = () => ref.current?.contentWindow?.postMessage({type:'breakbite-set-fullness',value:fullness,color,accessories},'*');
  React.useEffect(deliver,[fullness,color,accessories]);
  React.useEffect(()=>{ if (action > 0 && mode!=='stage') ref.current?.contentWindow?.postMessage({type:'breakbite-action',value:'dance'},'*'); },[action]);
  React.useEffect(()=>{
    if(mode!=='mini' && mode!=='stage') return;
    const sendPointer=(clientX,clientY)=>{
      const frame=ref.current;
      const win=frame?.contentWindow;
      if(!frame||!win) return;
      const rect=frame.getBoundingClientRect();
      win.postMessage({type:'breakbite-cursor',x:clientX-rect.left,y:clientY-rect.top},'*');
    };
    const onMove=e=>sendPointer(e.clientX,e.clientY);
    const clear=()=>ref.current?.contentWindow?.postMessage({type:'breakbite-cursor-clear'},'*');
    window.addEventListener('pointermove',onMove,{passive:true});
    window.addEventListener('blur',clear);
    document.addEventListener('mouseleave',clear);
    return ()=>{window.removeEventListener('pointermove',onMove);window.removeEventListener('blur',clear);document.removeEventListener('mouseleave',clear);};
  },[mode]);
  return <iframe ref={node=>{ref.current=node;}} className={`jelly-frame jelly-${mode}`} src={src} title={mode==='mini'?'Little interactive Jelly':'Interactive Jelly companion'} onLoad={deliver} loading={mode==='mini'?'eager':'lazy'} />;
}

function RecipeCard({ recipe, open, favorites, toggleFav, pantry=[] }) {
  const fav = favorites.includes(recipe.id);
  const pantryMatches = recipe.pantry.filter(ingredient=>pantry.includes(ingredient)).length;
  return <article className="recipe-card">
    <button className="recipe-photo-button" type="button" onClick={()=>open(recipe.id)} aria-label={`View ${recipe.name} recipe`}>
      <img src={imgOf(recipe)} alt={recipe.name} loading="lazy" />
      <span className="photo-time"><Icon name="clock" size={14}/>{recipe.minutes} min</span>
    </button>
    <button type="button" className={`fav-btn ${fav?'is-favorite':''}`} onClick={()=>toggleFav(recipe.id)} aria-label={fav?'Remove from favorites':'Add to favorites'} title={fav?'Remove favorite':'Add favorite'}><Icon name="heart" size={18}/></button>
    <div className="recipe-card-body">
      <div className="eyebrow tiny">{recipe.meal.join(' · ')}</div>
      <button type="button" className="recipe-title-link" onClick={()=>open(recipe.id)}>{recipe.name}</button>
      <p>{recipe.note}</p>
      <div className="card-bottom"><span>{recipe.ingredients.length} ingredients{pantryMatches>0?` · ${pantryMatches} at home`:""}</span><button type="button" className="mini-link" onClick={()=>open(recipe.id)}>View recipe <Icon name="arrowRight" size={16}/></button></div>
    </div>
  </article>;
}
function MealCard({ meal, recipe, isDone, toggle, pick, open, time, remove, reminderActive=false }) {
  return <article className={`meal-card ${meal.color} ${isDone?'is-done':''} ${reminderActive?'is-reminded':''}`}>
    <div className="meal-top"><span className="meal-icon"><Icon name={meal.icon} size={22}/></span><div className="meal-title"><strong>{meal.label}</strong><small>{time}</small></div><div className="meal-check-wrap">{reminderActive&&<div className="meal-reminder-corner"><ReminderBadge label={`${meal.label} reminder`} icon="utensils" /></div>}<button className={`meal-check ${isDone?'checked':''}`} onClick={toggle} aria-label={`Mark ${meal.label} ${isDone?'not eaten':'eaten'}`} aria-pressed={isDone} title={isDone?'Undo check-in':'Mark as eaten'}><Icon name="check" size={21}/></button></div></div>
    <div className="meal-food">{recipe?<><button type="button" className="selected-recipe" onClick={open}><img src={imgOf(recipe)} alt="" /><span><b>{recipe.name}</b><small>{recipe.minutes} min · View recipe</small></span><Icon name="chevronRight" size={19}/></button><button type="button" className="b15-remove-dish" onClick={remove} aria-label={`Remove ${recipe.name} from ${meal.label}`} title="Remove dish"><Icon name="close" size={14}/></button></>:<div className="empty-meal"><span>{isDone?'Meal checked in!':'No dish chosen yet'}</span></div>}</div>
    <button className="choose-dish" type="button" onClick={pick}>{recipe?'Change dish':'Choose a dish'}<Icon name="arrowRight" size={15}/></button>
  </article>;
}
function App() {
  const TODAY=dateKey(new Date());
  const [route,setRoute]=React.useState(routeNow);
  const [events,setEvents]=React.useState(storedEvents);
  const [timeFormat,setTimeFormat]=React.useState(()=>saved('bb:v14:time-format','12')==='24'?'24':'12');
  const [filterScrolled,setFilterScrolled]=React.useState(false);
  React.useEffect(()=>{localStorage.setItem('bb:v11:events',JSON.stringify(events));},[events]);
  React.useEffect(()=>{localStorage.setItem('bb:v14:time-format',JSON.stringify(timeFormat));},[timeFormat]);
  const [day,setDay]=React.useState(TODAY);
  const [plan,setPlan]=React.useState(()=>saved('bb:v3:plan',saved('bb:v2:dish-plan',saved('breakbite-v1-plan',{}))));
  const [completed,setCompleted]=React.useState(()=>saved('bb:v3:completed',migrateCheckins()));
  const [favorites,setFavorites]=React.useState(()=>saved('bb:v3:favorites',saved('bb:v2:favorites',saved('breakbite-v1-favorites',[]))));
  const [settings,setSettings]=React.useState(()=>{const prior=saved('bb:v3:settings',saved('bb:v2:meal-settings',saved('breakbite-v1-settings',DEFAULT_MEAL_TIMES)));return {...prior,Breakfast:normalizeMealTime(prior.Breakfast,'AM')||DEFAULT_MEAL_TIMES.Breakfast,Dinner:normalizeMealTime(prior.Dinner,'PM')||DEFAULT_MEAL_TIMES.Dinner};});
  const [calendarPrefs,setCalendarPrefs]=React.useState(()=>({...{commuteBefore:true,commuteAfter:true,commuteMinutes:30,getReady:true,readyMinutes:20,transition:false,transitionMinutes:10,breaks:false,breakMinutes:10,morningRoutine:false,morningMinutes:30,morningCustomTime:false,morningTime:'06:00',eveningRoutine:false,eveningMinutes:30,eveningCustomTime:false,eveningTime:'20:30',cleanUp:false,cleanUpMinutes:10,onlinePreparation:false,onlineMinutes:10,mealPreparation:true,mealPrepWithoutRecipe:false,mealPrepMinutes:15},...saved('bb:v6:calendar-prefs',{})}));
  const [reminderPrefs,setReminderPrefs]=React.useState(()=>normalizeReminderPrefs(saved('bb:v18:reminders',{})));
  const [soundUploading,setSoundUploading]=React.useState(false);
  const reminderPrefsRef=React.useRef(reminderPrefs);
  reminderPrefsRef.current=reminderPrefs;
  const [jellyColor,setJellyColor]=React.useState(()=>saved('bb:v6:jelly-color','violet'));
  const [filter,setFilter]=React.useState('All');
  const [search,setSearch]=React.useState('');
  const [onlyFavorites,setOnlyFavorites]=React.useState(false);
  const [maxTime,setMaxTime]=React.useState(0);
  const [prefs,setPrefs]=React.useState([]);
  const [pantry,setPantry]=React.useState([]);
  const [onlyMatches,setOnlyMatches]=React.useState(false);
  const [sortBy,setSortBy]=React.useState('default');
  const [advancedOpen,setAdvancedOpen]=React.useState(false);
  const [targetMeal,setTargetMeal]=React.useState('Lunch');
  const [ingredientChecks,setIngredientChecks]=React.useState({});
  const [notice,setNotice]=React.useState('');
  const [rewardsPanel,setRewardsPanel]=React.useState(null);
  const [jellyCloset,setJellyCloset]=React.useState(()=>saved('bb:v20:final-closet',{unlocked:[],equipped:{}}));
  const [celebrate,setCelebrate]=React.useState(0);
  const [lastCheckin,setLastCheckin]=React.useState(()=>saved('breakbite-v1-last-checkin',null));
  const [clockTick,setClockTick]=React.useState(0);
  const rewards=React.useMemo(()=>buildRewards(completed,TODAY),[completed,TODAY]);
  const crystalBalance=availableGems(rewards.crystals,jellyCloset);
  const displayRewards={...rewards,crystals:crystalBalance};
  const equippedAccessories=jellyCloset?.equipped||{};
  React.useEffect(()=>{localStorage.setItem('bb:v3:plan',JSON.stringify(plan));},[plan]);
  React.useEffect(()=>{localStorage.setItem('bb:v3:completed',JSON.stringify(completed));},[completed]);
  React.useEffect(()=>{localStorage.setItem('bb:v3:favorites',JSON.stringify(favorites));},[favorites]);
  React.useEffect(()=>{localStorage.setItem('bb:v3:settings',JSON.stringify(settings));},[settings]);
  React.useEffect(()=>{localStorage.setItem('bb:v6:calendar-prefs',JSON.stringify(calendarPrefs));},[calendarPrefs]);
  React.useEffect(()=>{try{localStorage.setItem('bb:v18:reminders',JSON.stringify(reminderPrefs));}catch{setNotice('Reminder settings could not be saved. Browser storage is full or unavailable.');}},[reminderPrefs]);
  React.useEffect(()=>{localStorage.setItem('bb:v6:jelly-color',JSON.stringify(jellyColor));},[jellyColor]);
  React.useEffect(()=>{localStorage.setItem('bb:v20:final-closet',JSON.stringify(jellyCloset));},[jellyCloset]);
  React.useEffect(()=>{if(lastCheckin)localStorage.setItem('breakbite-v1-last-checkin',JSON.stringify(lastCheckin));else localStorage.removeItem('breakbite-v1-last-checkin');},[lastCheckin]);
  React.useEffect(()=>{const timer=setInterval(()=>setClockTick(t=>t+1),60000);return()=>clearInterval(timer);},[]);
  React.useEffect(()=>{const handler=()=>{setRoute(routeNow());window.scrollTo({top:0,behavior:'instant'});};window.addEventListener('popstate',handler);window.addEventListener('hashchange',handler);return()=>{window.removeEventListener('popstate',handler);window.removeEventListener('hashchange',handler);};},[]);
  React.useEffect(()=>{if(!notice)return;const id=setTimeout(()=>setNotice(''),3800);return()=>clearTimeout(id);},[notice]);
  const go = path => {location.hash=path;setRoute(path);window.scrollTo({top:0,behavior:'smooth'});};
  const todayDone=completed[TODAY]||{};
  const todayCount=MEALS.filter(m=>todayDone[m.key]).length;
  const idleHours=lastCheckin?(Date.now()-new Date(lastCheckin).getTime())/3600000:0;
  const baseFullness=todayCount?([50,66,83,100][todayCount]):(lastCheckin&&idleHours>=48?0:50);
  const fullness=baseFullness;
  const toggleDone=key=>{const prev=!!(completed[day]||{})[key];setCompleted(s=>({...s,[day]:{...(s[day]||{}),[key]:!prev}}));if(!prev&&day===TODAY){setLastCheckin(new Date().toISOString());setCelebrate(n=>n+1);setNotice(`${key} checked in. Jelly says thank you! 💜`);}else setNotice(prev?'Check-in removed.':'Meal marked as eaten.');};
  const choose = key => {setTargetMeal(key);setFilter(key);setOnlyFavorites(false);setSearch('');go('/recipes');};
  const saveDish = (recipe,meal) => {setPlan(p=>({...p,[day]:{...(p[day]||{}),[meal]:recipe.id}}));setNotice(`${recipe.name} added to ${friendlyDate(day,{month:'short',day:'numeric'})} · ${meal}.`);go('/');};
  const removeDish = meal => {setPlan(p=>{const nextDay={...(p[day]||{})};delete nextDay[meal];return {...p,[day]:nextDay};});setNotice(`Dish removed from ${meal}.`);};
  const toggleFav = id => setFavorites(xs=>xs.includes(id)?xs.filter(x=>x!==id):[...xs,id]);
  const unlockAccessory=item=>{
    if(crystalBalance<item.price){setNotice('Not enough rose gems for that accessory yet.');return;}
    setJellyCloset(prev=>purchaseAccessory(prev,item.id,rewards.crystals));
    setNotice(`${item.title} unlocked for Jelly.`);
  };
  const toggleAccessory=item=>{
    if(!(jellyCloset?.unlocked||[]).includes(item.id)) return;
    setJellyCloset(prev=>{
      const equipped={...(prev?.equipped||{})};
      equipped[item.slot]=equipped[item.slot]===item.id?'':item.id;
      return {...prev,equipped};
    });
  };
  const selectedId=route.startsWith('/recipes/')?decodeURIComponent(route.substring('/recipes/'.length)):null;
  const selected=RECIPES.find(r=>r.id===selectedId);
  const firstDay=makeDate(day);firstDay.setDate(firstDay.getDate()-((firstDay.getDay()+6)%7));
  const dates=Array.from({length:7},(_,i)=>{const d=new Date(firstDay);d.setDate(d.getDate()+i);return dateKey(d);});
  const weekKey=dates.join(',');
  const dayPlans=React.useMemo(()=>Object.fromEntries(weekKey.split(',').map(date=>[date,buildDayPlan(events,date,settings,calendarPrefs,completed[date]||{},Object.fromEntries(MEALS.map(m=>[m.key,RECIPES.find(r=>r.id===plan[date]?.[m.key])?.minutes])))])),[weekKey,events,settings,calendarPrefs,completed,plan]);
  const filtered=RECIPES.filter(r=>(filter==='All'||r.meal.includes(filter))&&(!onlyFavorites||favorites.includes(r.id))&&(!maxTime||r.minutes<=maxTime)&&(!search||`${r.name} ${r.ingredients.join(' ')} ${r.tags.join(' ')}`.toLowerCase().includes(search.toLowerCase()))&&prefs.every(pref=>r.tags.includes(pref))&&(!onlyMatches||!pantry.length||r.pantry.some(item=>pantry.includes(item)))).sort((a,b)=>sortBy==='fastest'?a.minutes-b.minutes:sortBy==='fewest'?a.ingredients.length-b.ingredients.length:sortBy==='pantry'&&pantry.length?(b.pantry.filter(x=>pantry.includes(x)).length-a.pantry.filter(x=>pantry.includes(x)).length):sortBy==='default'&&pantry.length?(b.pantry.filter(x=>pantry.includes(x)).length-a.pantry.filter(x=>pantry.includes(x)).length):0);
  const clearFilters=()=>{setFilter('All');setMaxTime(0);setSearch('');setOnlyFavorites(false);setPrefs([]);setPantry([]);setOnlyMatches(false);setSortBy('default');};
  const toggleOne=(arr,setter,val)=>setter(prev=>prev.includes(val)?prev.filter(x=>x!==val):[...prev,val]);
  const menu=[{name:'Home',route:'/',icon:'home'},{name:'Recipes',route:'/recipes',icon:'book'},{name:'Buddy',route:'/companion',icon:'buddy'},{name:'Settings',route:'/settings',icon:'settings'}];
  const activeNav=route.startsWith('/recipes')?'/recipes':route;
  const statLabel=fullness<=8?'Melted':fullness<=36?'Sleepy':fullness<=62?'A little hungry':fullness<=87?'Feeling good':'Very happy';
  const displayTime=key=>formatTime(dayPlans[day]?.meals.find(m=>m.label===key)?.start,timeFormat);
  const liveReminder = React.useMemo(()=>{
    if(!reminderPrefs.enabled) return null;
    const todayPlan = dayPlans[TODAY] || buildDayPlan(events,TODAY,settings,calendarPrefs,completed[TODAY]||{},Object.fromEntries(MEALS.map(m=>[m.key,RECIPES.find(r=>r.id===plan[TODAY]?.[m.key])?.minutes])));
    if(!todayPlan) return null;
    const now = new Date();
    for(const meal of todayPlan.meals||[]){
      if(!meal.start || (completed[TODAY]||{})[meal.label]) continue;
      const startAt = new Date(`${TODAY}T${meal.start}:00`);
      const endAt = new Date(`${TODAY}T${meal.end||meal.start}:00`);
      if(Number.isNaN(startAt.getTime())||Number.isNaN(endAt.getTime())) continue;
      const leadMs = Number(reminderPrefs.leadMinutes||10) * 60000;
      if(now >= new Date(startAt.getTime()-leadMs) && now <= endAt){
        const minsUntil = Math.max(0, Math.ceil((startAt.getTime()-now.getTime())/60000));
        return { id:`${TODAY}:${meal.label}:${meal.start}`, mealKey:meal.label, message: minsUntil>0 ? `${meal.label} in ${minsUntil} minute${minsUntil===1?'':'s'}.` : `It's time for ${meal.label}.` };
      }
    }
    return null;
  },[clockTick,dayPlans,completed,reminderPrefs,TODAY,events,settings,calendarPrefs,plan]);
  const activeReminder = liveReminder;
  const reminderAnnouncedRef = React.useRef('');
  React.useEffect(()=>{
    if(!activeReminder){ reminderAnnouncedRef.current=''; return; }
    if(reminderAnnouncedRef.current === activeReminder.id) return;
    reminderAnnouncedRef.current = activeReminder.id;
    if(reminderPrefs.soundEnabled) playReminderSound(resolveSound(reminderPrefs),soundVolume(reminderPrefs)).catch(()=>{});
    setNotice(activeReminder.message);
  },[activeReminder, reminderPrefs]);
  React.useEffect(()=>{
    const link = document.querySelector("link[rel='icon']") || (()=>{ const el=document.createElement('link'); el.rel='icon'; document.head.appendChild(el); return el; })();
    link.setAttribute('type','image/svg+xml');
    link.setAttribute('href', buildReminderFavicon(!!activeReminder));
    document.title = activeReminder ? 'Break & Bite · Meal reminder' : 'Break & Bite · Your gentle food companion';
    return ()=>{ link.setAttribute('href','/favicon-v4.svg'); document.title='Break & Bite · Your gentle food companion'; };
  },[activeReminder]);
  const selectReminderSound=key=>{
    setReminderPrefs(p=>({...p,soundType:key}));
    playReminderSound(resolveSound(reminderPrefs,key),soundVolume(reminderPrefs,key)).catch(()=>setNotice('Sound could not be played.'));
  };
  const selectedSound=resolveSound(reminderPrefs);
  const selectedVolume=soundVolume(reminderPrefs,selectedSound.key);
  const changeReminderVolume=value=>{
    setReminderPrefs(p=>setSoundVolume(p,selectedSound.key,value));
    adjustPlayingVolume(selectedSound.key,value);
  };
  const previewReminderVolume=()=>playReminderSound(selectedSound,selectedVolume).catch(()=>setNotice('Sound could not be played.'));
  const targetSoundSlot=uploadSlot(reminderPrefs,reminderPrefs.soundType);
  const replacingSound=targetSoundSlot>=0&&!!reminderPrefs.customSounds[targetSoundSlot];
  const onUploadCustomSound=async (file,index=targetSoundSlot)=>{
    if(!file||soundUploading)return;
    if(!Number.isInteger(index)||index<0||index>=reminderPrefs.customSounds.length){setNotice('Select a custom sound to replace it.');return;}
    const wasOccupied=!!reminderPrefs.customSounds[index];
    setSoundUploading(true);
    try{
      const sound=await readCustomAudio(file);
      const next=storeCustomSound(reminderPrefsRef.current,index,sound);
      // Persist before changing the UI, so a quota error cannot erase a sound.
      try{localStorage.setItem('bb:v18:reminders',JSON.stringify(next));}catch{throw new Error('Not enough browser storage. Try a smaller audio file.');}
      setReminderPrefs(next);
      setNotice(`Custom #${index+1} ${wasOccupied?'replaced':'added'}: ${sound.name}`);
    }catch(error){setNotice(error.message||'Could not upload this sound.');}
    finally{setSoundUploading(false);}
  };
  const removeSelectedCustom=()=>{
    setReminderPrefs(p=>removeCustomSound(p,p.soundType));
  };
  const resetDemo=()=>{if(!window.confirm('Clear saved meal check-ins, rewards, dish plans, favorites, and Jelly accessories in this browser? Your calendar activities will stay.'))return;setPlan({});setCompleted({});setFavorites([]);setLastCheckin(null);setJellyCloset({unlocked:[],equipped:{}});setNotice('Meal data cleared.');};
  return <div className="app-container">
    <aside className="sidebar">
      <button type="button" className="sidebar-brand" onClick={()=>go('/')}><span className="brand-glyph" aria-hidden="true"><svg viewBox="0 0 48 48" width="33" height="33"><path d="M12 13c0-7 23-9 26 4 1 4 0 9-2 13-3 7-21 9-28 2-4-4-4-13 4-19Z" fill="#fff1fa" stroke="#fff" strokeWidth="2.2"/><circle cx="17" cy="23" r="2" fill="#724a95"/><circle cx="30" cy="23" r="2" fill="#724a95"/><path d="M20 28q4 5 8 0" fill="none" stroke="#724a95" strokeWidth="2.4" strokeLinecap="round"/><circle cx="12" cy="28" r="3" fill="#f5a0b8"/><circle cx="35" cy="28" r="3" fill="#f5a0b8"/></svg></span><span><strong>Break <em>&</em> Bite</strong><small>YOUR GENTLE FOOD COMPANION</small></span></button>
      <div className="sidebar-divider"/>
      <p className="nav-caption">EXPLORE</p>
      <nav className="nav-links" aria-label="Main navigation">{menu.map(item=><button type="button" className={`nav-link ${activeNav===item.route?'selected':''}`} key={item.route} onClick={()=>go(item.route)}><Icon name={item.icon} size={20}/><span>{item.name}</span>{item.name==='Recipes'&&<small>50</small>}{activeNav===item.route&&<span className="nav-active-dot"/>}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="side-buddy"><p className="side-buddy-heading">Your little buddy <span>✧</span></p><JellyFrame fullness={fullness} color={jellyColor} accessories={equippedAccessories}/><div className="side-buddy-bottom"><span className="buddy-live-dot"/>{statLabel}<span>{fullness}%</span></div><button className="side-buddy-cta" type="button" onClick={()=>go('/companion')}>Say hello <Icon name="arrowRight" size={15}/></button></div>
        <div className="sidebar-signoff">Made with care <span>♡</span></div>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="topbar-left"><span className="topbar-sparkle">✦</span> Good food, good mood.</div><div className="topbar-right b19-topbar-right"><RewardsPanel rewards={displayRewards} today={TODAY} panel={rewardsPanel} onPanelChange={setRewardsPanel} onSelectDay={date=>{setDay(date);go('/');}}/><button type="button" className="today-pill b19-today" title="Open streak calendar" aria-expanded={rewardsPanel==='streak'} onClick={()=>{setDay(TODAY);setRewardsPanel(p=>p==='streak'?null:'streak');}}><Icon name="calendar" size={16}/>{friendlyDate(TODAY,{month:'short',day:'numeric',year:'numeric'})}</button></div></header>
      <main id="main-content" className="main-content">
      {route==='/'&&<div className="route-fragment">
        <section className="section-head meal-section-head"><div><div className="section-kicker">ONE MEAL AT A TIME</div><h2>{day===TODAY?"Today's meals":'Meals for '+friendlyDate(day,{weekday:'short',month:'short',day:'numeric'})} <span className="hand-star">✳</span></h2><p>Three small check-ins. No calorie counting, no pressure.</p></div><div className="section-stat"><span className="stat-icon">♡</span><b>{MEALS.filter(m=>(completed[day]||{})[m.key]).length} of 3</b><small>meals checked in</small></div></section>
        <div className="week-strip"><button className="date-arrow" type="button" aria-label="Previous week" onClick={()=>setDay(shiftDay(day,-7))}><Icon name="chevronLeft" size={18}/></button>{dates.map(k=><button type="button" key={k} className={`day-pill ${day===k?'active':''} ${k===TODAY?'is-today':''}`} onClick={()=>setDay(k)}><span>{dayName(k)}</span><strong>{makeDate(k).getDate()}</strong>{(completed[k]&&MEALS.some(m=>completed[k][m.key]))?<span className="day-dot" title="At least one meal checked in" aria-label="At least one meal checked in"/>:null}</button>)}<button type="button" className="date-arrow" aria-label="Next week" onClick={()=>setDay(shiftDay(day,7))}><Icon name="chevronRight" size={18}/></button><button className="back-today" type="button" onClick={()=>setDay(TODAY)}>Today</button></div>
        <WeeklyCalendar dates={dates} selectedDate={day} onSelect={setDay} events={events} setEvents={setEvents} dayPlans={dayPlans} timeFormat={timeFormat} Icon={Icon} notify={setNotice}/>
        <div className="meals-grid">{MEALS.map(m=><MealCard key={m.key} meal={m} time={displayTime(m.key)} recipe={RECIPES.find(r=>r.id===(plan[day]||{})[m.key])} isDone={!!(completed[day]||{})[m.key]} reminderActive={!!(reminderPrefs.visualBadge && activeReminder && activeReminder.mealKey===m.key && day===TODAY)} toggle={()=>toggleDone(m.key)} pick={()=>choose(m.key)} remove={()=>removeDish(m.key)} open={()=>go(`/recipes/${(plan[day]||{})[m.key]}`)}/>)}</div>
        <div className="bottom-feature"><div><span className="bottom-icon"><Icon name="heart" size={22}/></span><div><h3>Little progress is still progress.</h3><p>Mark the meals you enjoyed and watch your buddy grow brighter.</p></div></div><button type="button" className="text-btn" onClick={()=>go('/companion')}>Meet your buddy <Icon name="arrowRight" size={17}/></button></div>
        <section className="recommendations"><div className="section-head"><div><div className="section-kicker">IN CASE YOU NEED IDEAS</div><h2>Quick bites to try <span className="hand-star">✳</span></h2></div><button type="button" className="text-btn" onClick={()=>go('/recipes')}>See all 50 <Icon name="arrowRight" size={17}/></button></div><div className="recipes-grid compact-grid">{[RECIPES[0],RECIPES[8],RECIPES.find(r=>r.id==='turkey-melt')].filter(Boolean).map(r=><RecipeCard key={r.id} recipe={r} favorites={favorites} toggleFav={toggleFav} open={id=>go(`/recipes/${id}`)}/>)}</div></section>
      </div>}
      {route==='/recipes'&&<div className="route-fragment b4-recipes-page">
        <div className="page-label"><Icon name="book" size={16}/> EXPLORE THE RECIPE BOOK</div>
        <div className="recipes-hero"><div><h1>Find your next <em>favorite bite.</em></h1><p>Simple, approachable food for real student schedules. Every recipe takes 15 minutes or less.</p></div><div className="recipes-hero-badge"><span>✳</span><b>50</b><small>quick recipes</small></div></div>
        <div className="filter-panel">
          <div className="search-wrap"><Icon name="search" size={20}/><input type="search" placeholder="Search recipes or ingredients..." value={search} onChange={e=>setSearch(e.target.value)} aria-label="Search recipes"/>{search&&<button type="button" onClick={()=>setSearch('')} aria-label="Clear search"><Icon name="close" size={17}/></button>}</div>
          <div className="filter-inner"><div className="meal-tabs">{['All','Breakfast','Lunch','Dinner','Snack'].map(key=><button type="button" key={key} className={`filter-chip ${filter===key?'active':''}`} onClick={()=>setFilter(key)} aria-pressed={filter===key}>{key==='All'?'All recipes':key}</button>)}</div><div className="filter-other"><button className={`favorites-filter ${onlyFavorites?'active':''}`} type="button" onClick={()=>setOnlyFavorites(v=>!v)} aria-pressed={onlyFavorites}><Icon name={onlyFavorites?'book':'heart'} size={16}/> <span>{onlyFavorites?'Show all recipes':'Favorites'}</span></button></div></div>
        </div>
        <div className="b4-filter-toolbar"><button type="button" aria-controls="recipe-advanced-filters" className={`b4-filter-toggle ${advancedOpen?'open':''}`} aria-expanded={advancedOpen} onClick={()=>{setAdvancedOpen(v=>!v);setFilterScrolled(false);}}><Icon name="tune" size={18}/> {advancedOpen?'Hide filters':'More filters'}<Icon name={advancedOpen?'chevronLeft':'chevronRight'} size={16}/></button><button type="button" className="b4-reset-filter" onClick={clearFilters}>Reset all</button></div>
        <div className={`b4-recipes-content ${advancedOpen?'has-sidebar':''}`}>
          {advancedOpen&&<aside id="recipe-advanced-filters" className="b4-filters-panel" aria-label="Advanced recipe filters"><div className={`b14-filter-scroll ${filterScrolled?'is-scrolled':''}`} onScroll={e=>setFilterScrolled(e.currentTarget.scrollTop>1)}>
            <div className="b4-panel-heading"><div><h2>Make it yours <span>✳</span></h2><p>Find something easy to make.</p></div><button type="button" className="b4-close-filter" aria-label="Close advanced filters" title="Close filters" onClick={()=>setAdvancedOpen(false)}><Icon name="close" size={17}/></button></div>
            <div className="b4-filter-block"><div className="b4-range-heading"><h3>I have this much time</h3><output htmlFor="b4-time-slider" aria-live="polite">{maxTime===0?'Any time':`Up to ${maxTime} min`}</output></div><div className="b13-range-control" style={{'--range-progress':`${(RECIPE_TIME_STOPS.indexOf(maxTime)/3)*100}%`}}><div className="b13-range-track" aria-hidden="true"/><input id="b4-time-slider" className="b4-time-range" type="range" min="0" max="3" step="1" value={RECIPE_TIME_STOPS.indexOf(maxTime)} onChange={e=>setMaxTime(RECIPE_TIME_STOPS[Number(e.target.value)])} aria-label="Maximum preparation time" aria-valuetext={maxTime===0?'Any time':`Up to ${maxTime} minutes`}/><div className="b4-range-markers">{['Any','5','10','15 min'].map((label,i)=><span key={label} style={{left:`${i/3*100}%`}}>{label}</span>)}</div></div><p className="b4-range-hint">Move the slider to update recipes instantly.</p></div>
            <div className="b4-filter-block"><h3>Preferences</h3><div className="b4-prefs-list">{['Vegetarian','No-cook','Protein-forward'].map(pref=><button key={pref} type="button" className={`b3-chip ${prefs.includes(pref)?'on':''}`} onClick={()=>toggleOne(prefs,setPrefs,pref)} aria-pressed={prefs.includes(pref)}>{pref}</button>)}</div></div>
            <div className="b4-filter-block"><label className="b4-sort-label" htmlFor="b4-sort-recipes">Sort recipes</label><select id="b4-sort-recipes" className="b3-select" value={sortBy} onChange={e=>setSortBy(e.target.value)}><option value="default">Original order</option><option value="fastest">Fastest first</option><option value="fewest">Fewest ingredients</option><option value="pantry">Best pantry match</option></select></div>
            <div className="b4-filter-block b4-pantry-filter"><div className="b3-between"><h3>What's in your kitchen?</h3><small>{pantry.length} selected</small></div><p>Choose ingredients you already have. Partial matches are welcome.</p><div className="b4-pantry-chips">{PANTRY.map(([id,label,icon])=><button key={id} type="button" className={`b3-chip ${pantry.includes(id)?'on':''}`} onClick={()=>toggleOne(pantry,setPantry,id)} aria-pressed={pantry.includes(id)}>{icon} {label}</button>)}</div><label className="b3-check-option"><input type="checkbox" checked={onlyMatches} onChange={e=>setOnlyMatches(e.target.checked)}/> Only show recipes using at least one selected ingredient</label></div>
          </div></aside>}
          <section className="b4-recipe-results" aria-label="Recipe results">
            <div className="list-head"><div><h2>{onlyFavorites?(filter==='All'?'Favorite recipes':`Favorite ${filter.toLowerCase()} ideas`):(filter==='All'?'All recipes':`${filter} ideas`)}</h2><p>{filtered.length} {filtered.length===1?'recipe':'recipes'} to explore{pantry.length?` · ${pantry.length} ingredients selected`:''}</p></div><span className="soft-note">Fresh ideas, zero overwhelm <span>✦</span></span></div>
            {filtered.length?<div className="recipes-grid">{filtered.map(r=><RecipeCard key={r.id} recipe={r} favorites={favorites} toggleFav={toggleFav} pantry={pantry} open={id=>go(`/recipes/${id}`)}/>)}</div>:<div className="empty-results b17-empty-recipes"><h3>No recipes found just yet.</h3><p>Try fewer filters or another ingredient to find an easy bite.</p><button className="btn btn-outline" type="button" onClick={clearFilters}>Clear filters</button></div>}
          </section>
        </div>
      </div>}
      {selected&&<div className="route-fragment">
        <div className="breadcrumb"><button type="button" onClick={()=>go('/recipes')}>Recipes</button><Icon name="chevronRight" size={16}/><span>{selected.name}</span></div>
        <button type="button" className="back-button" onClick={()=>go('/recipes')}><Icon name="arrowLeft" size={18}/> Back to recipes</button>
        <div className="detail-top"><div className="detail-picture"><img src={imgOf(selected)} alt={selected.name}/><div className="detail-image-label">MADE FOR BUSY DAYS ✳</div></div><div className="detail-overview"><div className="page-label">THE LITTLE RECIPE BOOK · #{String(selected.number).padStart(2,'0')}</div><h1>{selected.name}</h1><p className="detail-note">{selected.note}</p><div className="detail-tags"><Badge tone="peach"><Icon name="clock" size={15}/> {selected.minutes} min</Badge>{selected.meal.map(t=><Badge key={t} tone="lavender">{t}</Badge>)}{selected.tags.map(t=><Badge key={t} tone="neutral">{t}</Badge>)}</div><div className="detail-pick"><label htmlFor="meal-select">Add this recipe to your</label><div className="detail-pick-actions"><select id="meal-select" value={targetMeal} onChange={e=>setTargetMeal(e.target.value)}>{MEALS.map(m=><option key={m.key} value={m.key}>{m.label}</option>)}</select><button type="button" className="btn btn-deep" onClick={()=>saveDish(selected,targetMeal)}><Icon name="plus" size={18}/> Add to meal plan</button></div><small>For {friendlyDate(day)} · you can change this anytime.</small></div><button type="button" className={`detail-favorite ${favorites.includes(selected.id)?'is-favorite':''}`} onClick={()=>toggleFav(selected.id)}><Icon name="heart" size={18}/>{favorites.includes(selected.id)?'Saved to favorites':'Save to favorites'}</button></div></div>
        <div className="detail-lower"><section className="detail-box ingredients"><div className="section-kicker">GATHER YOUR INGREDIENTS</div><h2>What you'll need <span>✳</span></h2><p>Check things off as you prepare.</p><div className="ingredients-list">{selected.ingredients.map((ing,i)=><label key={i} className="ingredient-line"><input type="checkbox" checked={!!ingredientChecks[`${selected.id}-${i}`]} onChange={e=>setIngredientChecks(p=>({...p,[`${selected.id}-${i}`]:e.target.checked}))}/><span>{ing}</span></label>)}</div><div className="equipment"><Icon name="info" size={17}/><span><b>Equipment:</b> {selected.tools}</span></div></section><section className="detail-box steps"><div className="section-kicker">YOUR STEP-BY-STEP GUIDE</div><h2>Let's make it <span>♡</span></h2><ol className="steps-list">{selected.steps.map((step,i)=><li key={i}><span>{i+1}</span><p>{step}</p></li>)}</ol><div className="chef-tip"><span>✳</span><div><b>Little kitchen tip</b><p>{selected.tip}</p></div></div></section></div>
      </div>}
      {route.startsWith('/recipes/')&&!selected&&<div className="empty-results"><h1>We couldn't find that recipe.</h1><p>Try browsing all fifty quick bites instead.</p><button className="btn btn-deep" type="button" onClick={()=>go('/recipes')}>Back to recipes</button></div>}
      {route==='/companion'&&<div className="route-fragment b20-companion-page">
        <div className="page-label"><Icon name="buddy" size={16}/> YOUR JELLY SPACE</div>
        <div className="buddy-title-row"><div><h1>Meet your <em>Jelly.</em></h1></div><button className="btn btn-outline" type="button" onClick={()=>{setDay(TODAY);go('/');}}>Go to today's meals</button></div>
        <section className="buddy-stage-card">
          <div className="buddy-stage-shell"><JellyFrame fullness={fullness} mode="stage" action={celebrate} color={jellyColor} accessories={equippedAccessories}/></div>
        </section>
        <section className="buddy-accessory-card">
          <div className="buddy-accessory-head">
            <div><span className="section-kicker">CUSTOMIZATION</span><h2>Build Jelly's closet</h2><p>Unlock mystery accessories with rose gems and personalize Jelly.</p></div>
            <div className="buddy-gem-summary"><span className="bb20-gem-pill"><RewardsPanelIcon type="crystal" size={18}/>{crystalBalance}</span><small>Available rose gems</small></div>
          </div>
          <div className="bb20-equipped-strip">{Object.entries(jellyCloset?.equipped||{}).filter(([,value])=>value).length?Object.entries(jellyCloset.equipped).filter(([,value])=>value).map(([slot,id])=>{const item=ACCESSORY_SHOP.find(entry=>entry.id===id);return <span key={slot} className="bb20-equipped-chip">{item?.title||slot}</span>; }):<span className="bb20-equipped-chip muted">No accessories equipped yet</span>}</div>
          <div className="bb20-grid">{ACCESSORY_SHOP.map(item=>{const unlocked=(jellyCloset?.unlocked||[]).includes(item.id);const equipped=(jellyCloset?.equipped||{})[item.slot]===item.id;return <AccessoryCard key={item.id} item={item} unlocked={unlocked} equipped={equipped} canAfford={crystalBalance>=item.price} onUnlock={()=>unlockAccessory(item)} onToggle={()=>toggleAccessory(item)}/>;})}</div>
        </section>
      </div>}
      {route==='/settings'&&<div className="route-fragment">
        <div className="page-label"><Icon name="settings" size={16}/> MAKE IT YOURS</div><div className="settings-heading"><h1>A few little <em>preferences.</em></h1><p>Nothing complicated. Just set the times that fit your day.</p></div><div className="settings-card bb6-preferences"><div className="section-kicker">YOUR REAL-WORLD SCHEDULE</div><h2>Make room for the little things</h2><p>Choose which buffers should appear in your weekly calendar. Commitments stay unchanged; buffers only fill available time.</p><div className="bb6-preference-grid">{[
  ['commuteBefore','Travel to campus / work','Reserve time before your first in-person class, study session or work shift.','commuteMinutes'],
  ['commuteAfter','Travel home','Reserve time after your last in-person campus or work activity.','commuteMinutes'],
  ['getReady','Getting ready','A little time to prepare before leaving for an in-person activity.','readyMinutes'],
  ['transition','Between activities','Time to move between classes and reset.','transitionMinutes'],
  ['breaks','Break after commitments','Short breathing room after classes or work.','breakMinutes'],
  ['morningRoutine','Morning routine','Reserve time at the beginning of your day, before breakfast when possible.','morningMinutes'],
  ['eveningRoutine','Evening routine','Reserve time toward the end of your day, after dinner when possible.','eveningMinutes'],
  ['cleanUp','Clean up','Reserve time immediately after each meal.','cleanUpMinutes'],
  ['onlinePreparation','Online preparation','Get ready just before a remote class, work shift or study session.','onlineMinutes'],
  ['mealPreparation','Meal preparation','Reserve the chosen recipe’s cooking time immediately before eating.','mealPrepMinutes']
].map(([key,label,description,duration])=><div className="bb6-preference" key={key}><label><input type="checkbox" checked={!!calendarPrefs[key]} onChange={e=>setCalendarPrefs(p=>({...p,[key]:e.target.checked}))}/><span><strong>{label}</strong><small>{description}</small></span></label><div className="bb6-duration"><span>{key==='mealPreparation'?'Without a recipe':'Minutes'}</span><select aria-label={`${label} minutes`} value={calendarPrefs[duration]??30} onChange={e=>setCalendarPrefs(p=>({...p,[duration]:Number(e.target.value)}))}>{[5,10,15,20,30,45,60].map(n=><option key={n} value={n}>{n} min</option>)}</select></div>{(key==='morningRoutine'||key==='eveningRoutine')&&<RoutineTiming routine={key==='morningRoutine'?'morning':'evening'} preferences={calendarPrefs} setPreferences={setCalendarPrefs} format={timeFormat}/>}{key==='mealPreparation'&&<label className="b16-extra-prep"><input type="checkbox" checked={!!calendarPrefs.mealPrepWithoutRecipe} disabled={!calendarPrefs.mealPreparation} onChange={e=>setCalendarPrefs(p=>({...p,mealPrepWithoutRecipe:e.target.checked}))}/><span>Also reserve preparation time without a selected dish</span></label>}</div>)}</div><p className="bb6-note">Travel defaults to 30 minutes each way and applies only to in-person activities. Remote activities do not generate travel or getting-ready blocks. These are planning estimates, not GPS travel times.</p></div>
        <div className="settings-card b18-reminder-settings"><div className="section-kicker">MEAL REMINDERS</div><h2>A gentle heads-up</h2><p>Reminders can nudge you before breakfast, lunch or dinner. They stay local to this browser.</p><div className="b18-reminder-grid"><label className="b18-toggle-row"><span><strong>Enable reminders</strong><small>Show reminders before today's next meal.</small></span><input type="checkbox" checked={!!reminderPrefs.enabled} onChange={e=>setReminderPrefs(p=>({...p,enabled:e.target.checked}))}/></label><label className="b18-setting-row"><span><strong>Reminder timing</strong><small>How long before the meal the reminder should appear.</small></span><select value={reminderPrefs.leadMinutes} onChange={e=>setReminderPrefs(p=>({...p,leadMinutes:Number(e.target.value)}))}>{[5,10,15].map(n=><option key={n} value={n}>{n} min before</option>)}</select></label><label className="b18-toggle-row"><span><strong>Reminder sound</strong><small>Play a short sound when a reminder starts.</small></span><input type="checkbox" checked={!!reminderPrefs.soundEnabled} onChange={e=>setReminderPrefs(p=>({...p,soundEnabled:e.target.checked}))}/></label><label className="b18-toggle-row"><span><strong>Visual badge</strong><small>Show the red food badge on the active meal card.</small></span><input type="checkbox" checked={!!reminderPrefs.visualBadge} onChange={e=>setReminderPrefs(p=>({...p,visualBadge:e.target.checked}))}/></label></div><div className="b18-sound-lab"><div className="b18-sound-header"><span className="b18-sound-bell" aria-hidden="true"><Icon name="bell" size={30} strokeWidth={1.9}/></span><div><div className="section-kicker">DEFAULT SOUND</div><h3>Choose your reminder sound</h3><p>Tap a sound to select and hear it. The three built-in sounds cannot be replaced.</p></div></div><div className="b18-sound-buttons">{BUILTIN_SOUNDS.map(sound=><button key={sound.key} type="button" disabled={soundUploading} aria-pressed={reminderPrefs.soundType===sound.key} className={`b18-sound-btn ${reminderPrefs.soundType===sound.key?'picked':''}`} onClick={()=>selectReminderSound(sound.key)}><strong>{sound.label}</strong><small>{sound.note}</small></button>)}</div><div className="b182-custom-section"><div className="section-kicker">CUSTOM SOUNDS · {reminderPrefs.customSounds.filter(Boolean).length}/3</div><div className="b18-sound-buttons">{reminderPrefs.customSounds.map((sound,i)=>sound?<button key={i} type="button" disabled={soundUploading} aria-pressed={reminderPrefs.soundType===`custom-${i+1}`} className={`b18-sound-btn ${reminderPrefs.soundType===`custom-${i+1}`?'picked':''}`} onClick={()=>selectReminderSound(`custom-${i+1}`)}><strong>Custom #{i+1}</strong><small title={sound.name}>{sound.name}</small></button>:<label key={i} className={`b18-sound-btn b185-empty-slot b18-upload-btn ${soundUploading?'b182-disabled':''}`}><input type="file" aria-label={`Add Custom #${i+1}`} accept="audio/*,.wav,.mp3,.ogg,.m4a,.aac,.flac" disabled={soundUploading} onChange={e=>{const file=e.target.files?.[0];e.target.value='';onUploadCustomSound(file,i);}}/><svg className="b185-slot-outline" aria-hidden="true" focusable="false"><rect x="0" y="0" width="100%" height="100%" rx="14"/></svg><span className="b185-slot-title"><Icon name="plus" size={17}/><strong>Add Custom #{i+1}</strong></span><small>Upload a short sound</small></label>)}</div></div><div className="b184-volume-panel"><div className="b184-volume-label"><strong>Sound volume</strong><small>Adjust the volume for {selectedSound.label}. Each sound remembers its own level.</small></div><div className="b184-volume-controls"><Icon name={selectedVolume===0?'volumeMute':'volume'} size={20}/><input type="range" min="0" max="100" step="1" value={selectedVolume} onChange={e=>changeReminderVolume(Number(e.target.value))} aria-label={`Volume for ${selectedSound.label}`} aria-valuetext={`${selectedVolume}%`} style={{'--volume-progress':`${selectedVolume}%`}}/><output className="b184-volume-value" aria-live="off">{selectedVolume}%</output><button type="button" className="btn btn-outline b184-preview-sound" onClick={previewReminderVolume}><Icon name="volume" size={16}/> Preview sound</button></div></div>{replacingSound&&<div className="b18-upload-row"><label className={`btn btn-outline b18-upload-btn ${soundUploading?'b182-disabled':''}`}><input type="file" aria-label={`Replace Custom #${targetSoundSlot+1}`} accept="audio/*,.wav,.mp3,.ogg,.m4a,.aac,.flac" disabled={soundUploading} onChange={e=>{const file=e.target.files?.[0];e.target.value='';onUploadCustomSound(file,targetSoundSlot);}}/><Icon name="plus" size={16}/>{soundUploading?'Loading sound…':`Replace Custom #${targetSoundSlot+1}`}</label><button type="button" className="btn btn-outline" disabled={soundUploading} onClick={removeSelectedCustom}><Icon name="trash" size={15}/> Remove selected custom</button></div>}<small className="b18-upload-note">{soundUploading?'Loading sound… ':''}{reminderPrefs.customSounds.some(s=>!s)?'Click any empty custom slot to add a sound. ':'All three custom slots are filled. '}{replacingSound?`Replace Custom #${targetSoundSlot+1} updates only that slot. `:'Select a saved custom sound to replace or remove it. '}Audio files: up to 10 seconds and 512 KB each.</small></div></div><div className="settings-card bb6-color-settings"><div className="section-kicker">PERSONALIZE YOUR BUDDY</div><h2>Jelly's rainbow colors</h2><p>Choose one of seven starting colors. Fullness still changes its brightness and movement.</p><div className="bb6-rainbow">{[['red','#f27488'],['orange','#ffad63'],['yellow','#f2cf58'],['green','#77d3a0'],['blue','#7ab9f7'],['indigo','#8a8be8'],['violet','#b181ee']].map(([name,hex])=><button type="button" key={name} title={name} aria-label={`${name} jelly`} aria-pressed={jellyColor===name} className={jellyColor===name?'selected':''} style={{'--jelly-choice':hex}} onClick={()=>setJellyColor(name)}><span/>{name}</button>)}</div></div>
        <div className="settings-layout"><div className="settings-card"><div className="section-kicker">YOUR EVERYDAY ROUTINE</div><h2>Meal times</h2><p>Choose your preferred meal times. The calendar finds free slots near these times automatically, and the Home cards show the actual scheduled times.</p>{MEALS.map(m=><div className="settings-time-row" key={m.key}><span className={`settings-icon ${m.color}`}><Icon name={m.icon} size={19}/></span><strong>{m.label}</strong><TimeField label={m.label} period={m.key==='Breakfast'?'AM':m.key==='Dinner'?'PM':undefined} value={settings[m.key]||DEFAULT_MEAL_TIMES[m.key]} format={timeFormat} onChange={value=>setSettings(s=>({...s,[m.key]:value}))}/></div>)}<label className="settings-time-row b14-format-row"><span className="settings-icon monochrome"><Icon name="clock" size={19}/></span><strong>Time format</strong><select aria-label="Time format" value={timeFormat} onChange={e=>setTimeFormat(e.target.value)}><option value="12">12-hour (AM/PM)</option><option value="24">24-hour</option></select></label><div className="settings-saved"><Icon name="check" size={16}/> Saved automatically on this device</div></div><div className="settings-card settings-information"><div className="section-kicker">HOW YOUR DATA WORKS</div><h2>Made for everyday life <span>♡</span></h2><p>Your plans, check-ins, favorites, and meal times are stored in this browser using localStorage. There's no account or cloud sync in this app.</p><p>Jelly's mood is playful encouragement, not a judgment of your food choices or health.</p><button className="btn btn-outline" type="button" onClick={resetDemo}><Icon name="trash" size={17}/> Clear demo data</button></div></div>
      </div>}
      {!['/','/recipes','/companion','/settings'].includes(route)&&!route.startsWith('/recipes/')&&<div className="empty-results"><h1>Page not found</h1><p>Let's head somewhere a little more delicious.</p><button className="btn btn-deep" type="button" onClick={()=>go('/')}>Return Home</button></div>}
      </main><footer className="site-footer">Break & Bite <span>✳</span> Made to help you find time to eat, not count every bite.</footer>
    </div>
    {notice&&<div className="toast" role="status"><Icon name="check" size={18}/>{notice}</div>}
  </div>;
}

export default App;
