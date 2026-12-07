import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDayPlan,suggestMealSlots,isManagedMeal,overlaps,schedulesConflict,minute} from '../src/mealSuggestions.js';
import {formatTime,normalizeMealTime} from '../src/timeFormat.js';
const date='2026-12-08';
const pref={commuteBefore:true,commuteAfter:true,getReady:true,commuteMinutes:30,readyMinutes:20};
const ev=(title,start,end,type='class',attendance='in-person')=>({id:title,title,start,end,type,attendance,date});
function noOverlaps(entries){for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++)assert.equal(overlaps(entries[i],entries[j]),false,`${entries[i].title} overlaps ${entries[j].title}`);}
test('Free day uses exact preferred times, including non-five-minute values',()=>{
  const p=buildDayPlan([],date,{Breakfast:'08:07',Lunch:'12:30',Dinner:'18:30'},pref);
  assert.deepEqual(p.meals.map(m=>m.start),['08:07','12:30','18:30']);noOverlaps(p.entries);
});
test('Busy Tuesday reschedules lunch and fits breakfast before preparation',()=>{
  const p=buildDayPlan([ev('AI','10:00','11:50'),ev('Tutoring','12:00','14:00','work'),ev('Data structures','14:00','15:50')],date,{},pref);
  assert.equal(p.meals.length,3);assert.ok(p.meals.every(m=>m.start));assert.ok(minute(p.meals[0].end)<=minute(p.buffers.find(e=>e.title==='Get ready').start));
  assert.ok(minute(p.meals[1].start)>=minute(p.buffers.find(e=>e.title==='Travel home').end));assert.ok(minute(p.meals[2].start)-minute(p.meals[1].start)>=120);noOverlaps(p.entries);
});
test('Duplicate legacy breakfasts and lunch are replaced by one generated slot per meal',()=>{
  const p=buildDayPlan([ev('Breakfast','07:30','08:00','meal'),ev('Breakfast','08:00','08:30','meal'),ev('Lunch','12:00','12:30','meal')],date,{},pref);
  assert.equal(p.entries.length,3);assert.equal(p.entries.filter(e=>e.title==='Breakfast').length,1);assert.ok(isManagedMeal({type:'meal',title:'Afternoon snack'}));
});
test('A chosen recipe is not required to schedule meals; completed status is linked to the same entry',()=>{
  const p=buildDayPlan([],date,{},pref,{Breakfast:true});assert.equal(p.entries.length,3);assert.equal(p.entries.find(e=>e.title==='Breakfast').done,true);
});
test('Short gaps are used if normal meal slots cannot fit',()=>{
  const p=buildDayPlan([ev('a','06:00','08:00','study','remote'),ev('b','08:15','12:00','study','remote'),ev('c','12:15','18:00','study','remote'),ev('d','18:15','23:00','study','remote')],date,{},{});
  assert.deepEqual(p.meals.map(m=>m.start),['08:00','12:00','18:00']);noOverlaps(p.entries);
});
test('Fully occupied day is reported without fake or overlapping meals',()=>{
  const p=buildDayPlan([ev('Busy','06:00','23:00')],date,{},pref);assert.equal(p.meals.filter(m=>m.start).length,0);assert.equal(p.entries.length,1);
});
test('Remote events do not create commute blocks; ordinary custom meal breaks remain',()=>{
  const p=buildDayPlan([ev('Online','09:00','12:00','class','remote'),ev('Coffee','14:00','14:15','meal')],date,{},pref);assert.equal(p.buffers.length,0);assert.ok(p.activities.some(e=>e.title==='Coffee'));noOverlaps(p.entries);
});
test('Recurring overlap detection extends beyond the displayed week; adjacent entries allowed',()=>{
 const weekly={day:1,startsOn:'2027-01-05',start:'09:00',end:'10:00'};assert.ok(schedulesConflict(weekly,{date:'2027-02-02',start:'09:30',end:'10:30'}));assert.equal(schedulesConflict(weekly,{date:'2026-12-08',start:'09:30',end:'10:30'}),false);assert.equal(schedulesConflict(weekly,{day:1,start:'10:00',end:'11:00'}),false);
});
test('Clock formats preserve the same time, including noon and midnight',()=>{
 assert.equal(formatTime('00:00'),'12:00 AM');assert.equal(formatTime('12:00'),'12:00 PM');assert.equal(formatTime('18:30','24'),'18:30');assert.equal(formatTime('18:30','12'),'6:30 PM');assert.equal(formatTime(null),'No free slot');
});

test('Breakfast and dinner retain valid periods; lunch is unrestricted',()=>{
 assert.equal(normalizeMealTime('18:15','AM'),'06:15');
 assert.equal(normalizeMealTime('06:15','PM'),'18:15');
 assert.equal(normalizeMealTime('12:00','AM'),'00:00');
 assert.equal(normalizeMealTime('00:00','PM'),'12:00');
 assert.equal(normalizeMealTime('11:30'),'11:30');
 assert.equal(normalizeMealTime('25:00','AM'),null);
});
test('Calendar extension makes early breakfast and travel possible',()=>{
 const p=buildDayPlan([ev('Early class','07:20','08:30')],date,{Breakfast:'06:00'},pref);
 assert.equal(p.meals[0].start,'06:00');
 assert.equal(p.buffers.find(e=>e.title==='Get ready').start,'06:30');
 assert.equal(p.buffers.find(e=>e.title==='Travel to campus').start,'06:50');
 noOverlaps(p.entries);
});

test('Selected recipes reserve their exact preparation time immediately before the meal',()=>{
 const p=buildDayPlan([],date,{},pref,{}, {Breakfast:5,Dinner:15});
 const prep=p.buffers.filter(e=>e.title==='Meal preparation');assert.equal(prep.length,2);
 for(const e of prep){const meal=p.meals.find(m=>m.start===e.end);assert.ok(meal);assert.equal(minute(e.end)-minute(e.start),meal.label==='Breakfast'?5:15);}
 noOverlaps(p.entries);
 const removed=buildDayPlan([],date,{},pref,{},{});assert.equal(removed.buffers.length,0);
});
test('Optional preparation without a dish and cleanup are adjacent to meals',()=>{
 const p=buildDayPlan([],date,{}, {...pref,mealPrepWithoutRecipe:true,mealPrepMinutes:15,cleanUp:true,cleanUpMinutes:10},{},{Lunch:5});
 assert.equal(p.buffers.length,6);for(const m of p.meals){assert.ok(m.start);const a=p.buffers.find(e=>e.title==='Meal preparation'&&e.end===m.start);const b=p.buffers.find(e=>e.title==='Clean up'&&e.start===m.end);assert.ok(a&&b);assert.equal(minute(a.end)-minute(a.start),m.label==='Lunch'?5:15);assert.equal(minute(b.end)-minute(b.start),10);}
 noOverlaps(p.entries);
});
test('Disabling meal preparation prevents both recipe and generic preparation',()=>{
 const p=buildDayPlan([],date,{}, {mealPreparation:false,mealPrepWithoutRecipe:true},{},{Breakfast:15});assert.equal(p.buffers.length,0);
});
test('Morning, evening and online preparation use configured lengths without travel for remote commitments',()=>{
 const p=buildDayPlan([ev('Online','09:00','10:00','class','remote')],date,{}, {...pref,morningRoutine:true,eveningRoutine:true,onlinePreparation:true});
 for(const [title,duration] of [['Morning routine',30],['Evening routine',30],['Online preparation',10]]){const e=p.buffers.find(e=>e.title===title);assert.ok(e);assert.equal(minute(e.end)-minute(e.start),duration);}
 assert.equal(p.buffers.find(e=>e.title==='Online preparation').end,'09:00');assert.equal(p.buffers.some(e=>e.title.startsWith('Travel')),false);noOverlaps(p.entries);
});
test('Optional cooking and cleanup do not displace meals in tight gaps',()=>{
 const p=buildDayPlan([ev('a','06:00','08:00','study','remote'),ev('b','08:15','12:00','study','remote'),ev('c','12:15','18:00','study','remote'),ev('d','18:15','23:00','study','remote')],date,{}, {mealPrepWithoutRecipe:true,cleanUp:true});
 assert.equal(p.meals.filter(m=>m.start).length,3);assert.equal(p.buffers.length,0);noOverlaps(p.entries);
});
test('Recipe and clean-up buffers reflow on a busy campus day',()=>{
 const p=buildDayPlan([ev('AI','10:00','11:50'),ev('Tutoring','12:00','14:00','work'),ev('Data structures','14:00','15:50')],date,{}, {...pref,mealPreparation:true,cleanUp:true,morningRoutine:true,eveningRoutine:true},{},{Breakfast:10,Lunch:15,Dinner:5});
 assert.equal(p.meals.filter(m=>m.start).length,3);assert.equal(p.buffers.filter(e=>e.title==='Meal preparation').length,3);assert.equal(p.buffers.filter(e=>e.title==='Clean up').length,3);noOverlaps(p.entries);
});
test('Routines yield if they would consume the only available meal slots',()=>{
 const p=buildDayPlan([ev('a','06:30','12:00','study','remote'),ev('b','12:30','22:30','study','remote')],date,{}, {morningRoutine:true,eveningRoutine:true});
 assert.equal(p.meals.filter(m=>m.start).length,3);noOverlaps(p.entries);
});

test('V17 automatic routines retain the original edge-of-day placement',()=>{
 const p=buildDayPlan([],date,{}, {morningRoutine:true,eveningRoutine:true});
 assert.equal(p.buffers.find(e=>e.title==='Morning routine').start,'06:00');
 assert.equal(p.buffers.find(e=>e.title==='Evening routine').start,'22:30');noOverlaps(p.entries);
});
test('V17 preferred routine times are honored when free and meals move around them',()=>{
 const p=buildDayPlan([],date,{}, {morningRoutine:true,morningCustomTime:true,morningTime:'08:10',eveningRoutine:true,eveningCustomTime:true,eveningTime:'19:00'});
 assert.equal(p.buffers.find(e=>e.title==='Morning routine').start,'08:10');
 assert.equal(p.buffers.find(e=>e.title==='Evening routine').start,'19:00');assert.equal(p.meals.filter(m=>m.start).length,3);noOverlaps(p.entries);
});
test('V17 preferred routines move to a nearby free interval without overlapping',()=>{
 const p=buildDayPlan([ev('Morning meeting','08:00','08:30','study','remote'),ev('Evening meeting','19:00','19:30','study','remote')],date,{}, {morningRoutine:true,morningCustomTime:true,morningTime:'08:10',eveningRoutine:true,eveningCustomTime:true,eveningTime:'19:10'});
 assert.equal(p.buffers.find(e=>e.title==='Morning routine').start,'08:30');
 assert.equal(p.buffers.find(e=>e.title==='Evening routine').start,'19:30');noOverlaps(p.entries);
});
test('V17 custom time remains saved but inactive in automatic mode',()=>{
 const p=buildDayPlan([],date,{}, {morningRoutine:true,morningCustomTime:false,morningTime:'08:10',eveningRoutine:true,eveningCustomTime:false,eveningTime:'19:00'});
 assert.equal(p.buffers.find(e=>e.title==='Morning routine').start,'06:00');assert.equal(p.buffers.find(e=>e.title==='Evening routine').start,'22:30');noOverlaps(p.entries);
});
test('V17 five-minute routines can reserve a valid intact slot',()=>{
 const p=buildDayPlan([],date,{}, {morningRoutine:true,morningMinutes:5,morningCustomTime:true,morningTime:'07:00'});
 const b=p.buffers.find(e=>e.title==='Morning routine');assert.equal(b.start,'07:00');assert.equal(b.end,'07:05');noOverlaps(p.entries);
});
