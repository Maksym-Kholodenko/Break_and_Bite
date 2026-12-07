// Stable sound IDs preserve previously saved choices when built-in audio changes.
export const BUILTIN_SOUNDS = [
  {key:'softChime', label:'Jelly Spark', note:'A soft, playful chime · Default', file:'jelly-reminder-test.wav'},
  {key:'gentlePop', label:'Velvet Marimba', note:'Warm, playful wooden notes', file:'jelly-marimba.wav'},
  {key:'twoNoteBell', label:'Starlight Duo', note:'A bright two-note bell'}
];
export const MAX_CUSTOM_SOUNDS=3;
export const MAX_SOUND_BYTES=512*1024;
export const MAX_SOUND_SECONDS=10;
const slotKey=n=>`custom-${n}`;
export const DEFAULT_SOUND_VOLUME=80;
const soundKeys=[...BUILTIN_SOUNDS.map(s=>s.key),...Array.from({length:MAX_CUSTOM_SOUNDS},(_,i)=>slotKey(i+1))];
export function normalizeVolume(value){
  return typeof value==='number'&&Number.isFinite(value)?Math.round(Math.max(0,Math.min(100,value))):DEFAULT_SOUND_VOLUME;
}
// Calibrate the louder Marimba without altering the original audio file or slider values.
export function playbackGain(key,volume){return normalizeVolume(volume)/100*(key==='gentlePop'?.5:1);}
export function soundVolume(prefs,key=prefs.soundType){return normalizeVolume(prefs.soundVolumes?.[key]);}
export function setSoundVolume(prefs,key,value){
  if(!soundKeys.includes(key))return prefs;
  return {...prefs,soundVolumes:{...prefs.soundVolumes,[key]:normalizeVolume(value)}};
}
export function normalizeReminderPrefs(prior={}){
  const {customSoundData,customSoundName,testMeal, ...rest}=prior||{};
  const customSounds=Array.from({length:MAX_CUSTOM_SOUNDS},(_,i)=>{
    const item=rest.customSounds?.[i];
    return item&&typeof item.data==='string'&&item.data.startsWith('data:')?{name:String(item.name||'Custom sound'),data:item.data}:null;
  });
  if(!customSounds.some(Boolean)&&typeof customSoundData==='string'&&customSoundData.startsWith('data:'))customSounds[0]={name:customSoundName||'Custom sound',data:customSoundData};
  let soundType=rest.soundType==='custom'?'custom-1':rest.soundType;
  if(!BUILTIN_SOUNDS.some(s=>s.key===soundType)&&!customSounds.some((s,i)=>s&&slotKey(i+1)===soundType))soundType='softChime';
  return {...{enabled:true,leadMinutes:10,soundEnabled:true,visualBadge:true},...rest,soundType,customSounds,soundVolumes:Object.fromEntries(soundKeys.map(key=>[key,normalizeVolume(rest.soundVolumes?.[key])]))};
}
export function uploadSlot(prefs,replaceKey=null){
  const slots=prefs.customSounds;
  const selected=slots.findIndex((s,i)=>s&&slotKey(i+1)===replaceKey);
  return selected>=0?selected:slots.findIndex(s=>!s);
}
export function storeCustomSound(prefs,index,sound){
  if(!Number.isInteger(index)||index<0||index>=MAX_CUSTOM_SOUNDS||!sound?.data||!sound?.name)throw new Error('Invalid custom sound slot.');
  const customSounds=[...prefs.customSounds];customSounds[index]=sound;
  return {...prefs,customSounds,soundType:slotKey(index+1)};
}
export function removeCustomSound(prefs,key){
  const customSounds=prefs.customSounds.map((s,i)=>slotKey(i+1)===key?null:s);
  return {...prefs,customSounds,soundVolumes:{...prefs.soundVolumes,...(soundKeys.includes(key)&&key.startsWith('custom-')?{[key]:DEFAULT_SOUND_VOLUME}:{})},soundType:prefs.soundType===key?'softChime':prefs.soundType};
}
export function resolveSound(prefs,key=prefs.soundType){
  return BUILTIN_SOUNDS.find(s=>s.key===key)||prefs.customSounds.map((s,i)=>s&&({...s,key:slotKey(i+1),label:`Custom #${i+1}`})).find(s=>s?.key===key)||BUILTIN_SOUNDS[0];
}
