import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BUILTIN_SOUNDS,normalizeReminderPrefs,uploadSlot,storeCustomSound,removeCustomSound,resolveSound} from '../src/reminderSounds.js';
const sound=n=>({name:`sound-${n}.wav`,data:`data:audio/wav;base64,${n}`});
test('V18.3 defaults to Jelly Spark; Velvet Marimba replaces the second sound; third sound retained',()=>{
 const p=normalizeReminderPrefs();assert.equal(p.enabled,true);assert.equal(resolveSound(p).label,'Jelly Spark');assert.equal(BUILTIN_SOUNDS[1].label,'Velvet Marimba');assert.equal(BUILTIN_SOUNDS[2].key,'twoNoteBell');assert.equal(BUILTIN_SOUNDS[2].label,'Starlight Duo');assert.equal(BUILTIN_SOUNDS[1].file,'jelly-marimba.wav');assert.equal(BUILTIN_SOUNDS.length,3);
 for(const s of BUILTIN_SOUNDS.filter(s=>s.file))assert.equal(readFileSync(new URL(`../public/sounds/${s.file}`,import.meta.url)).toString('ascii',0,4),'RIFF');
});
test('V18.2 legacy custom sound migrates to slot one and stays selected',()=>{
 const p=normalizeReminderPrefs({soundType:'custom',customSoundData:sound(1).data,customSoundName:sound(1).name,leadMinutes:15});assert.deepEqual(p.customSounds,[sound(1),null,null]);assert.equal(p.soundType,'custom-1');assert.equal(p.leadMinutes,15);assert.equal(resolveSound(p).name,sound(1).name);assert.ok(!('customSoundData' in p));
});
test('Sequential uploads fill three slots even after an uploaded sound is selected',()=>{
 let p=normalizeReminderPrefs();for(let n=1;n<=3;n++){assert.equal(uploadSlot(p),n-1);p=storeCustomSound(p,n-1,sound(n));assert.equal(p.soundType,`custom-${n}`);}assert.equal(uploadSlot(p),-1);assert.deepEqual(p.customSounds,[sound(1),sound(2),sound(3)]);
});
test('Explicitly selecting a custom slot replaces only that slot',()=>{
 let p=normalizeReminderPrefs({customSounds:[sound(1),sound(2),sound(3)]});const i=uploadSlot(p,'custom-2');assert.equal(i,1);p=storeCustomSound(p,i,sound(4));assert.deepEqual(p.customSounds,[sound(1),sound(4),sound(3)]);assert.equal(p.soundType,'custom-2');
});
test('A built-in choice never becomes a replacement slot; fourth upload blocked',()=>{
 let p=normalizeReminderPrefs({customSounds:[sound(1),sound(2),sound(3)]});for(const b of BUILTIN_SOUNDS)assert.equal(uploadSlot(p,b.key),-1);assert.throws(()=>storeCustomSound(p,3,sound(4)));assert.equal(BUILTIN_SOUNDS.length,3);
});
test('Removing selected custom sound resets to default and frees the same slot',()=>{
 let p=normalizeReminderPrefs({customSounds:[sound(1),sound(2),sound(3)],soundType:'custom-2'});p=removeCustomSound(p,'custom-2');assert.equal(p.soundType,'softChime');assert.equal(uploadSlot(p),1);assert.deepEqual(p.customSounds,[sound(1),null,sound(3)]);
});
test('All three custom sounds and selection survive saving and reloading',()=>{
 const p=normalizeReminderPrefs({customSounds:[sound(1),sound(2),sound(3)],soundType:'custom-3'});assert.deepEqual(normalizeReminderPrefs(JSON.parse(JSON.stringify(p))),p);assert.equal(resolveSound(p).data,sound(3).data);
});

test('Existing built-in preferences retain their stable IDs after renaming',()=>{
 for(const [key,label] of [['softChime','Jelly Spark'],['gentlePop','Velvet Marimba'],['twoNoteBell','Starlight Duo']]){const p=normalizeReminderPrefs({soundType:key});assert.equal(p.soundType,key);assert.equal(resolveSound(p).label,label);}
});
