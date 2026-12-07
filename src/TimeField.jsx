import React from 'react';
import {createPortal} from 'react-dom';
import {normalizeMealTime} from './timeFormat.js';
const pad=n=>String(n).padStart(2,'0');
export {formatTime} from './timeFormat.js';

// Keep the popup below its trigger, independent of native select placement.
function TimeMenu({label,value,options,onChange}){
  const trigger=React.useRef(null),popup=React.useRef(null);
  const [position,setPosition]=React.useState(null);
  const open=!!position;
  function place(){
    const rect=trigger.current?.getBoundingClientRect();
    if(!rect)return;
    setPosition({left:Math.max(4,Math.min(rect.left,window.innerWidth-Math.max(rect.width,66)-8)),top:rect.bottom+5,width:Math.max(rect.width,66),maxHeight:Math.min(210,Math.max(48,window.innerHeight-rect.bottom-13))});
  }
  function show(){
    const rect=trigger.current.getBoundingClientRect();
    if(window.innerHeight-rect.bottom<120)trigger.current.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    place();
  }
  function close(focus=false){setPosition(null);if(focus)trigger.current?.focus();}
  React.useEffect(()=>{
    if(!open)return;
    const outside=e=>{if(!trigger.current?.contains(e.target)&&!popup.current?.contains(e.target))close();};
    const reposition=e=>{if(!popup.current?.contains(e.target))place();};
    document.addEventListener('pointerdown',outside,true);
    window.addEventListener('resize',place);window.addEventListener('scroll',reposition,true);
    popup.current?.querySelector('[aria-selected="true"]')?.focus({preventScroll:true});
    popup.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({block:'nearest'});
    return ()=>{document.removeEventListener('pointerdown',outside,true);window.removeEventListener('resize',place);window.removeEventListener('scroll',reposition,true);};
  },[open]);
  const id=React.useId();
  return <><button ref={trigger} type="button" className="b16-time-trigger" aria-label={`${label}: ${options.find(o=>o.value===value)?.label??value}`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open?id:undefined} onClick={()=>open?close():show()} onKeyDown={e=>{if(!open&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();show();}}}><span>{options.find(o=>o.value===value)?.label??value}</span><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg></button>
    {open&&createPortal(<div ref={popup} id={id} className="b16-time-popup" role="listbox" aria-label={label} style={position} onKeyDown={e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
      if(e.key==='Tab'){close();return;}
      const items=[...popup.current.querySelectorAll('[role="option"]')],i=items.indexOf(document.activeElement);
      const next=e.key==='ArrowDown'?Math.min(i+1,items.length-1):e.key==='ArrowUp'?Math.max(0,i-1):e.key==='Home'?0:e.key==='End'?items.length-1:null;
      if(next!==null){e.preventDefault();items[next]?.focus();}
    }}>{options.map(o=><button key={o.value} type="button" role="option" aria-selected={o.value===value} tabIndex={o.value===value?0:-1} onClick={()=>{onChange(o.value);close(true);}}>{o.label}</button>)}</div>,document.body)}</>;
}
export default function TimeField({value='08:00',onChange,format='12',label,period,minHour=0,maxHour=23}){
  const [h,m]=(normalizeMealTime(value,period)||'08:00').split(':').map(Number);
  const set=(hour,minutes)=>onChange(`${pad(hour)}:${pad(minutes)}`);
  const twelve=format!=='24';
  const hours=(twelve?Array.from({length:12},(_,n)=>(n+1)%12):Array.from({length:24},(_,n)=>n)).filter(n=>{const hour=twelve?n+(h>=12?12:0):n;return hour>=minHour&&hour<=maxHour&&(!period||(period==='AM'?hour<12:hour>=12));});
  const minutes=[0,10,20,30,40,50];
  // Preserve a previously stored off-grid value until the user changes it.
  const minuteOptions=[...new Set([...minutes,m])].sort((a,b)=>a-b);
  return <span className="b14-time-field" role="group" aria-label={label}>
    <TimeMenu label={`${label} hour`} value={twelve?h%12:h} options={hours.map(n=>({value:n,label:twelve?String(n||12):pad(n)}))} onChange={n=>set(n+(twelve&&h>=12?12:0),m)}/>
    <span aria-hidden="true">:</span>
    <TimeMenu label={`${label} minute`} value={m} options={minuteOptions.map(n=>({value:n,label:pad(n)}))} onChange={n=>set(h,n)}/>
    {twelve&&period&&<span className="b15-fixed-period" aria-label={period}>{period}</span>}
    {twelve&&!period&&<TimeMenu label={`${label} AM or PM`} value={h>=12?'PM':'AM'} options={['AM','PM'].map(n=>({value:n,label:n}))} onChange={n=>set(h%12+(n==='PM'?12:0),m)}/>}
  </span>;
}
