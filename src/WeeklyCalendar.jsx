import React from 'react';
import {CALENDAR_START as START,CALENDAR_END as END} from './calendarRange.js';
import {isManagedMeal,schedulesConflict} from './mealSuggestions.js';
import TimeField,{formatTime} from './TimeField.jsx';
import {hasAttendance,defaultAttendance,attendanceOf} from './timeBuffers.js';

// Calendar entries repeat each week unless a particular date was selected.
const PERSONAL_SCHEDULE = [
  {id:'personal-work-mon',day:0,start:'09:00',end:'13:30',title:'Tutoring · LCC',type:'work'},
  {id:'personal-ai-tue',day:1,start:'10:00',end:'11:50',title:'AI Programming I',type:'class'},
  {id:'personal-work-tue',day:1,start:'12:00',end:'14:00',title:'Tutoring · LCC',type:'work'},
  {id:'personal-ds-tue',day:1,start:'14:00',end:'15:50',title:'Data Structures I',type:'class'},
  {id:'personal-work-wed',day:2,start:'09:00',end:'13:30',title:'Tutoring · LCC',type:'work'},
  {id:'personal-work-fri',day:4,start:'09:00',end:'13:00',title:'Tutoring · LCC',type:'work'},
];
const EVENTS_KEY='bb:v11:events';
const HOUR_HEIGHT=54;
const DEFAULT_FORM={title:'',type:'class',start:'09:00',end:'10:00',repeat:false,attendance:'in-person'};
function read(key,backup){try{let v=localStorage.getItem(key);return v===null?backup:JSON.parse(v)}catch{return backup}}
function iso(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function weekDay(d){return (d.getDay()+6)%7}
function min(t){const [h,m]=t.split(':').map(Number);return h*60+m}
export function storedEvents(){
  const stored=read(EVENTS_KEY,null);
  if(Array.isArray(stored)){
    const oldMeals=stored.filter(isManagedMeal);
    // Keep a recovery copy of old manually added meals; the live plan is derived.
    if(oldMeals.length){try{const key='bb:v14:legacy-meals-backup';if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify(oldMeals));}catch{}}
    return stored.filter(e=>!isManagedMeal(e));
  }
  return [...PERSONAL_SCHEDULE];
}
function itemAt(e,d,now){return new Date(`${iso(d)}T${e.end}:00`).getTime()<now || !!e.done}

export default function WeeklyCalendar({dates,selectedDate,onSelect,events,setEvents,dayPlans,timeFormat,Icon,notify}) {
  const time=t=>formatTime(t,timeFormat);
  const [modal,setModal]=React.useState(null);
  const [form,setForm]=React.useState(DEFAULT_FORM);
  const [error,setError]=React.useState('');
  const [now,setNow]=React.useState(Date.now());
  const weeks=dates.map(d=>new Date(d+'T12:00:00'));
  const isSample=events.some(e=>String(e.id).startsWith('sample-'));
  React.useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(timer)},[]);
  React.useEffect(()=>{if(!modal)return;const escape=e=>{if(e.key==='Escape')setModal(null)};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape)},[modal]);
  function openNew(){setForm({...DEFAULT_FORM,date:selectedDate});setError('');setModal('new')}
  function edit(e,viewDate){setForm({...e,attendance:attendanceOf(e),date:e.date||viewDate,originalDate:e.date||viewDate,repeat:!e.date});setError('');setModal(e.id)}
  function submit(e){e.preventDefault();if(!form.title.trim()){setError('Enter an activity name.');return}if(min(form.end)<=min(form.start)){setError('The end time must be later than the start time.');return}if(min(form.start)<START*60||min(form.end)>END*60){setError(`Please choose times between ${time('06:00')} and ${time(`${String(END).padStart(2,'0')}:00`)}.`);return}
    const next={id:modal==='new'?`entry-${Date.now()}-${Math.random().toString(36).slice(2,7)}`:modal,title:form.title.trim(),type:form.type,start:form.start,end:form.end};
    if(hasAttendance(next.type))next.attendance=form.attendance||defaultAttendance(next.type);
    if(form.repeat){next.day=weekDay(new Date(form.date+'T12:00:00'));if(modal==='new'||form.date!==form.originalDate)next.startsOn=form.date;else if(form.startsOn)next.startsOn=form.startsOn;}else next.date=form.date;
    if(isManagedMeal(next)){setError('Breakfast, lunch and dinner are scheduled automatically. Change your preferred meal times in Settings.');return}
    const conflicting=events.find(existing=>existing.id!==next.id && existing.type!=='buffer' && schedulesConflict(next,existing));
    if(conflicting){setError(`This time overlaps with "${conflicting.title}" (${time(conflicting.start)}–${time(conflicting.end)}). Please choose another time.`);return}
    setEvents(prev=>modal==='new'?[...prev,next]:prev.map(x=>x.id===modal?next:x));onSelect(form.date);setModal(null);notify?.('Schedule saved.');
  }
  function remove(){setEvents(prev=>prev.filter(e=>e.id!==modal));setModal(null);notify?.('Activity removed.');}
  function clearSamples(){setEvents(prev=>prev.filter(e=>!String(e.id).startsWith('sample-')));notify?.('Sample activities removed.');}
  const height=(END-START)*HOUR_HEIGHT;
  return <section className="b3-calendar-card" aria-label="Weekly calendar">
    <div className="b3-calendar-title"><div><span className="section-kicker">A LITTLE ROOM IN YOUR DAY</span><h2>Your weekly rhythm <span className="hand-star">✳</span></h2><p>Your LCC classes, tutoring shifts and realistic time buffers — all in one place.</p></div><div className="b3-calendar-actions">{isSample&&<span className="b3-sample">Sample schedule</span>}<button type="button" className="b3-add" onClick={openNew}><Icon name="plus" size={16}/> Add activity</button></div></div>
    <div className="b3-legend"><span><i className="b3-dot class"/> Classes</span><span><i className="b3-dot work"/> Work</span><span><i className="b3-dot study"/> Study</span><span><i className="b3-dot meal"/> Meals</span><span><i className="b3-dot buffer"/> Time buffers</span><span className="b3-swatch"><i className="b3-cross"/> Past / done</span>{isSample&&<button type="button" className="b3-clear-sample" onClick={clearSamples}>Clear examples</button>}</div>
    <div className="b3-calendar-scroll"><div className="b3-calendar-inner"><div className="b3-cal-head"><div className="b3-time-heading">TIME</div>{weeks.map(d=><button key={iso(d)} type="button" className={`b3-cal-dayname ${selectedDate===iso(d)?'selected':''}`} onClick={()=>onSelect(iso(d))}><span>{d.toLocaleDateString('en-US',{weekday:'short'})}</span><b>{d.getDate()}</b></button>)}</div>
      <div className="b3-cal-body"><div className="b3-hours" style={{height}}>{Array.from({length:END-START+1},(_,i)=><span key={i} style={{top:Math.max(0,i*HOUR_HEIGHT-6)}}>{timeFormat==='24'?`${String(START+i).padStart(2,'0')}:00`:`${(START+i)%12||12} ${(START+i)<12?'AM':'PM'}`}</span>)}</div><div className="b3-days">{weeks.map(d=>{
        const date=iso(d);
        return <div key={date} className={`b3-daycol ${selectedDate===date?'active':''}`} style={{height}} onClick={()=>onSelect(date)}>{dayPlans[date].entries.map(e=>{const inset=0;const top=Math.max(0,(min(e.start)-START*60)/60*HOUR_HEIGHT+inset),bottom=Math.min(height,(min(e.end)-START*60)/60*HOUR_HEIGHT-inset),h=Math.max(1,bottom-top);const isPast=itemAt(e,d,now);const unlabeled=min(e.end)-min(e.start)<=5;return <button key={e.id} type="button" className={`b3-event ${e.type} ${isPast?'past':''} ${h<25?'b16-compact-event':''} ${h<13?'b16-tiny-event':''} ${unlabeled?'b17-unlabeled':''}`} aria-label={`${e.title} · ${time(e.start)}–${time(e.end)}`} style={{top,height:h,paddingBlock:h<25?0:undefined}} title={`${e.title}${hasAttendance(e.type)?` · ${attendanceOf(e)==='remote'?'Remote':'In person'}`:''} · ${time(e.start)}–${time(e.end)}${e.readonly?'':' · Click to edit'}`} onClick={evt=>{evt.stopPropagation();onSelect(date);if(e.readonly)notify?.(`${e.title} · ${time(e.start)} to ${time(e.end)}`);else edit(e,date);}}>{!unlabeled&&<><strong>{e.title}{hasAttendance(e.type)&&attendanceOf(e)==='remote'?' · Remote':''}</strong>{h>40&&<small>{time(e.start)}</small>}</>}</button>})}</div>
      })}</div></div></div></div>
    {dayPlans[selectedDate]?.meals.some(m=>!m.start)&&<p className="b14-meal-warning" role="status">No free time found for {dayPlans[selectedDate].meals.filter(m=>!m.start).map(m=>m.label.toLowerCase()).join(', ')}. Adjust your activities to make room.</p>}
    {modal&&<div className="b3-modal-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(null)}}><form className="b3-modal" onSubmit={submit} role="dialog" aria-modal="true" aria-label="Schedule activity"><div className="b3-modal-head"><div><span className="section-kicker">YOUR SCHEDULE</span><h2>{modal==='new'?'Add an activity':'Edit activity'}</h2></div><button type="button" onClick={()=>setModal(null)} aria-label="Close dialog"><Icon name="close"/></button></div><label>Activity name<input required maxLength={48} value={form.title} placeholder="e.g. Computer science class" onChange={e=>setForm(s=>({...s,title:e.target.value}))}/></label><div className="b3-modal-grid"><label>Type<select value={form.type} onChange={e=>setForm(s=>({...s,type:e.target.value,attendance:defaultAttendance(e.target.value)}))}><option value="class">Class</option><option value="work">Work</option><option value="study">Study</option><option value="meal">Meal break</option></select></label><label>Date<input type="date" required value={form.date} onChange={e=>setForm(s=>({...s,date:e.target.value}))}/></label></div><div className="b3-modal-grid"><div className="b16-modal-time-label">Start<TimeField label="Start" value={form.start} format={timeFormat} onChange={value=>setForm(s=>({...s,start:value}))}/></div><div className="b16-modal-time-label">End<TimeField label="End" value={form.end} format={timeFormat} onChange={value=>setForm(s=>({...s,end:value}))}/></div></div>{hasAttendance(form.type)&&<label>Attendance<select value={form.attendance||defaultAttendance(form.type)} onChange={e=>setForm(s=>({...s,attendance:e.target.value}))}><option value="in-person">In person</option><option value="remote">Remote / online</option></select><small className="b13-attendance-hint">Remote activities do not require travel.</small></label>}<label>Repeat<select value={form.repeat?'weekly':'once'} onChange={e=>setForm(s=>({...s,repeat:e.target.value==='weekly'}))}><option value="once">Does not repeat (one time)</option><option value="weekly">Every week on this weekday</option></select></label>{modal!=='new'&&form.repeat&&<p className="b9-repeat-note">Changes apply to the weekly series.</p>}{error&&<p className="b3-modal-error" role="alert">{error}</p>}<div className="b3-modal-buttons">{modal!=='new'&&<button type="button" className="b3-danger" onClick={remove}>Remove</button>}<button type="button" className="b3-muted" onClick={()=>setModal(null)}>Cancel</button><button type="submit" className="btn btn-deep">Save activity</button></div></form></div>}
  </section>;
}
