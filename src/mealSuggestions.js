import {isInPerson,buildTimeBuffers} from './timeBuffers.js';
import {CALENDAR_START,CALENDAR_END} from './calendarRange.js';
const DAY_START=CALENDAR_START*60, DAY_END=CALENDAR_END*60;

export const MEAL_KEYS=['Breakfast','Lunch','Dinner'];
export const DEFAULT_MEAL_TIMES={Breakfast:'08:00',Lunch:'12:30',Dinner:'18:30'};
export const minute=t=>{const [h,m]=String(t).split(':').map(Number);return h*60+m};
export const clock=n=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
export const isManagedMeal=e=>e.type==='meal' && /^(breakfast|lunch|dinner|afternoon snack|late lunch|lunch \/ afternoon snack)(\s*·\s*planned)?$/i.test(String(e.title).trim());
export const entryAtDate=(e,date)=>e.date===date||(!e.date&&(!e.startsOn||date>=e.startsOn)&&e.day===(new Date(date+'T12:00:00').getDay()+6)%7);
export const overlaps=(a,b)=>minute(a.start)<minute(b.end)&&minute(a.end)>minute(b.start);
// Weekly series intersect on the same weekday, including occurrences beyond the visible week.
export function schedulesConflict(a,b){
  if(!overlaps(a,b))return false;
  if(a.date)return entryAtDate(b,a.date);
  if(b.date)return entryAtDate(a,b.date);
  return a.day===b.day;
}

// Search the three meals together, rather than greedily allocating breakfast first.
// A complete schedule is preferred; two-hour start gaps and 30-minute slots
// are preferred whenever feasible. A shorter slot is better than omitting a meal.
export function suggestMealSlots(entries,settings={},mealExtras={}){
  const busy=entries.map(e=>[minute(e.start),minute(e.end)]).filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&b>a);
  const morningLimit=Math.min(11*60+30,...entries.filter(e=>isInPerson(e)||(e.type==='buffer'&&/^(Get ready|Travel to (campus|work))$/.test(e.title))).map(e=>minute(e.start)));
  const windows=[[DAY_START,690],[660,1050],[960,DAY_END]];
  const free=(a,b)=>a>=DAY_START&&b<=DAY_END&&!busy.some(([x,y])=>a<y&&b>x);
  const candidates=MEAL_KEYS.map((label,i)=>{
    const prep=mealExtras[label]?.prep||0,clean=mealExtras[label]?.clean||0;
    const raw=minute(settings[label]);
    const preferred=Number.isFinite(raw)?raw:minute(DEFAULT_MEAL_TIMES[label]);
    const [lo,hi]=windows[i];
    const starts=new Set([preferred,lo,...busy.map(x=>x[1]),...busy.flatMap(([a])=>[30,20,15,10].map(d=>a-d)),...([30,20,15,10].map(d=>morningLimit-d))]);
    for(let a=DAY_START;a<DAY_END;a+=5)starts.add(a);
    for(const [a,b] of busy){if(prep)starts.add(b+prep);if(clean)for(const duration of [30,20,15,10])starts.add(a-clean-duration);}
    if(prep)starts.add(DAY_START+prep);
    const slots=[];
    for(const a of starts)for(const duration of [30,20,15,10]){
      const b=a+duration;
      if(!free(a,b))continue;
      const outside=Math.max(0,lo-a,a-hi+duration);
      const lateBreakfast=i===0?Math.max(0,b-morningLimit):0;
      // Optional buffers are part of the candidate's reserved interval. Prefer
      // keeping them, but never sacrifice a meal to fit a buffer.
      for(const before of prep?[prep,0]:[0])for(const after of clean?[clean,0]:[0]){
        if(!free(a-before,b+after))continue;
        const cost=Math.abs(a-preferred)+outside*4+lateBreakfast*5+(30-duration)*18+(prep-before+clean-after)*65;
        slots.push({label,a,b,from:a-before,to:b+after,prep:before,clean:after,start:clock(a),end:clock(b),cost});
      }
    }
    return slots;
  });
  const memo=new Map();
  function search(i,prevStart,prevEnd){
    if(i===3)return {cost:0,slots:[]};
    const k=`${i}:${prevStart}:${prevEnd}`;
    if(memo.has(k))return memo.get(k);
    const skipped=search(i+1,prevStart,prevEnd);
    let best={cost:1e6+skipped.cost,slots:[{label:MEAL_KEYS[i]},...skipped.slots]};
    for(const slot of candidates[i]){
      if(slot.from<prevEnd)continue;
      const gapPenalty=prevStart<0?0:Math.max(0,120-(slot.a-prevStart))*100;
      const tail=search(i+1,slot.a,slot.to);
      const cost=slot.cost+gapPenalty+tail.cost;
      if(cost<best.cost)best={cost,slots:[slot,...tail.slots]};
    }
    memo.set(k,best);return best;
  }
  return search(0,-1,DAY_START).slots.map(({label,start,end,prep,clean})=>({label,start,end,...(prep?{prep}:{}),...(clean?{clean}:{})}));
}

// The calendar and the check-in cards share this derived day plan.
export function buildDayPlan(events,date,settings,preferences={},completed={},recipeMinutes={}){
  const activities=events.filter(e=>entryAtDate(e,date)&&!isManagedMeal(e));
  let buffers=buildTimeBuffers(activities,date,preferences,CALENDAR_START,CALENDAR_END);
  const extras=Object.fromEntries(MEAL_KEYS.map(label=>[label,{
    prep:preferences.mealPreparation!==false?(Number(recipeMinutes[label])>0?Number(recipeMinutes[label]):preferences.mealPrepWithoutRecipe?Number(preferences.mealPrepMinutes||15):0):0,
    clean:preferences.cleanUp?Number(preferences.cleanUpMinutes||10):0
  }]));
  let meals=suggestMealSlots([...activities,...buffers],settings,extras);
  // Optional morning/evening routines must not consume the only available meal slot.
  if(meals.some(m=>!m.start)&&buffers.some(b=>['Morning routine','Evening routine'].includes(b.title))){
    const reduced=buffers.filter(b=>!['Morning routine','Evening routine'].includes(b.title));
    const alternative=suggestMealSlots([...activities,...reduced],settings,extras);
    if(alternative.filter(m=>m.start).length>meals.filter(m=>m.start).length){buffers=reduced;meals=alternative;}
  }
  for(const m of meals){
    if(!m.start)continue;
    if(m.prep)buffers.push({id:`buffer-${date}-prep-${m.label}`,type:'buffer',title:'Meal preparation',start:clock(minute(m.start)-m.prep),end:m.start,readonly:true});
    if(m.clean)buffers.push({id:`buffer-${date}-clean-${m.label}`,type:'buffer',title:'Clean up',start:m.end,end:clock(minute(m.end)+m.clean),readonly:true});
  }
  const mealEvents=meals.filter(m=>m.start).map(m=>({id:`auto-meal-${date}-${m.label}`,type:'meal',title:m.label,start:m.start,end:m.end,done:!!completed[m.label],readonly:true}));
  return {activities,buffers,meals,entries:[...activities,...buffers,...mealEvents]};
}
