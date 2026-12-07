import {CALENDAR_START,CALENDAR_END} from './calendarRange.js';
// Older class and work entries were treated as in-person; study was local/remote.
export const hasAttendance=type=>['class','work','study'].includes(type);
export const defaultAttendance=type=>type==='study'?'remote':'in-person';
export const attendanceOf=e=>e.attendance||defaultAttendance(e.type);
export const isInPerson=e=>hasAttendance(e.type)&&attendanceOf(e)==='in-person';
const min=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};

export function buildTimeBuffers(entries,date,preferences={},START=CALENDAR_START,END=CALENDAR_END){
    const extraMinutes=Number(preferences.commuteMinutes||30);
    const regular=entries.filter(e=>e.type!=='buffer').sort((a,b)=>min(a.start)-min(b.start));
    const result=[];
    const travelEligible=isInPerson;
    const commitment=e=>hasAttendance(e.type);
    const toTime=n=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
    const push=(id,title,from,to)=>{
      // Prevent optional buffers from covering any commitment or other buffer.
      // End-to-start neighbours may touch; their heights retain the exact duration.
      if(to<=from||from<START*60||to>END*60)return;
      const unavailable=[...regular,...result].map(e=>[min(e.start),min(e.end)]);
      let available=[[from,to]];
      for(const [busyStart,busyEnd] of unavailable){
        available=available.flatMap(([a,b])=>busyEnd<=a||busyStart>=b?[[a,b]]:[[a,Math.min(b,busyStart)],[Math.max(a,busyEnd),b]].filter(([x,y])=>y-x>=8));
      }
      available.filter(([a,b])=>b-a>=8).forEach(([a,b],i)=>result.push({id:`buffer-${date}-${id}-${i}`,title,type:'buffer',start:toTime(a),end:toTime(b),readonly:true}));
    };
    if(preferences.commuteBefore){
      const first=regular.find(travelEligible);
      if(first){const ending=min(first.start);const previous=regular.filter(e=>min(e.end)<=ending).reduce((m,e)=>Math.max(m,min(e.end)),START*60);push('commute-before',first.type==='work'?'Travel to work':'Travel to campus',Math.max(previous,ending-extraMinutes),ending);}
    }
    if(preferences.commuteAfter){
      const last=[...regular].reverse().find(travelEligible);
      if(last){const begin=min(last.end);const next=regular.filter(e=>min(e.start)>=begin).reduce((m,e)=>Math.min(m,min(e.start)),END*60);push('commute-after','Travel home',begin,Math.min(next,begin+extraMinutes));}
    }
    if(preferences.getReady){const first=regular.find(travelEligible);if(first){const ending=min(first.start)-(preferences.commuteBefore?extraMinutes:0);push('get-ready','Get ready',Math.max(START*60,ending-Number(preferences.readyMinutes||20)),ending);}}
    // Reserve an intact routine or online setup block, never split it across commitments.
    const exact=(id,title,from,to)=>{
      if(from<START*60||to>END*60||to<=from||[...regular,...result].some(e=>from<min(e.end)&&to>min(e.start)))return false;
      result.push({id:`buffer-${date}-${id}-0`,title,type:'buffer',start:toTime(from),end:toTime(to),readonly:true});return true;
    };
    if(preferences.onlinePreparation){
      const duration=Number(preferences.onlineMinutes||10);
      for(const e of regular.filter(e=>commitment(e)&&!isInPerson(e))){const end=min(e.start);exact('online-'+e.id,'Online preparation',end-duration,end);}
    }
    if(preferences.transition){for(let i=0;i<regular.length-1;i++){const end=min(regular[i].end),next=min(regular[i+1].start);if(next>end)push('transition-'+i,'Transition / reset',end,Math.min(next,end+Number(preferences.transitionMinutes||10)));}}
    if(preferences.breaks){for(const e of regular.filter(commitment)){const start=min(e.end);const next=regular.filter(a=>min(a.start)>=start&&a!==e).reduce((m,a)=>Math.min(m,min(a.start)),END*60);if(next>start)push('break-'+e.id,'Short break',start,Math.min(next,start+Number(preferences.breakMinutes||10)));}}
    // Preferred starts are optional; automatic mode behaves as before.
    // An occupied preferred time moves to the nearest intact free interval.
    function routine(id,title,duration,custom,preferred,lo,hi,reverse){
      if(custom&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(preferred||'')){
        const target=min(preferred), candidates=[];
        for(let start=lo;start+duration<=hi;start++)candidates.push(start);
        candidates.sort((a,b)=>Math.abs(a-target)-Math.abs(b-target)||(reverse?b-a:a-b));
        for(const start of candidates)if(exact(id,title,start,start+duration))return;
      }else if(reverse){
        for(let end=hi;end-duration>=Math.max(lo,17*60);end-=5)if(exact(id,title,end-duration,end))return;
      }else{
        for(let start=lo;start+duration<=hi;start+=5)if(exact(id,title,start,start+duration))return;
      }
    }
    if(preferences.morningRoutine)routine('morning','Morning routine',Number(preferences.morningMinutes||30),preferences.morningCustomTime,preferences.morningTime,START*60,Math.min(12*60,END*60),false);
    if(preferences.eveningRoutine)routine('evening','Evening routine',Number(preferences.eveningMinutes||30),preferences.eveningCustomTime,preferences.eveningTime,Math.max(12*60,START*60),END*60,true);
    // Only paint free time: fixed commitments always take priority.
    return result;
  }
