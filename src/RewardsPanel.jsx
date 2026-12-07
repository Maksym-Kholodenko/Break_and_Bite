import React from 'react';
import {REWARDS,dayStatus,weekDates,moveDate} from './rewards.js';

export function RewardIcon({type,size=24}){
  const flame='M12 1.8c1.4 4.7 8.7 7.5 8.7 14.1a8.7 8.7 0 0 1-17.4 0c0-3.7 2.2-6.4 4.8-8.8.1 2.7 1.3 3.7 2 3.9 1.8-2.7 2.3-5.5 1.9-9.2Z';
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className={`b19-icon b19-icon-${type}`}>
    {type==='crystal'?
      <g>
        <path d="M12 1.7 19.4 5.9 21.2 13.8 16 21.2H8L2.8 13.8 4.6 5.9Z" fill="#d66db4"/>
        <path d="M12 1.7 4.6 5.9 7.9 11.5 12 9.4Z" fill="#ffd9ee"/>
        <path d="M12 1.7 19.4 5.9 16.1 11.5 12 9.4Z" fill="#f6aed9"/>
        <path d="M7.9 11.5 12 9.4l4.1 2.1L16 21.2H8Z" fill="#be63a4"/>
        <path d="M4.6 5.9 2.8 13.8l5.1-2.3Z" fill="#fff1f9"/>
        <path d="M19.4 5.9 21.2 13.8l-5.1-2.3Z" fill="#b05597"/>
        <path d="M7.9 11.5 2.8 13.8 8 21.2 12 9.4Z" fill="#f4bfdf"/>
        <path d="M16.1 11.5 21.2 13.8 16 21.2 12 9.4Z" fill="#aa4f92"/>
        <path d="M7.2 6.9c1.3-2 4.4-2.5 6.6-1.4 1.5.8 2.4 2.2 2.7 3.9.2 1.2-.6 2.3-1.8 2.6-1.6.4-3.3.3-5.3-.2-1.7-.5-2.8-2.1-2.6-3.9.1-.4.2-.7.4-1Z" fill="#fff8fd" opacity=".95"/>
        <path d="M7.9 7.2c1.8-.3 3.5.3 4.5 1.7" fill="none" stroke="#fff" strokeWidth="1" strokeLinecap="round" opacity=".95"/>
      </g>:
     type==='ice'?
      <g><path d="M12 2.1 13.7 6.5 18.2 5.5 16.6 9.7 20.7 12 16.6 14.3 18.2 18.5 13.7 17.5 12 21.9 10.3 17.5 5.8 18.5 7.4 14.3 3.3 12 7.4 9.7 5.8 5.5 10.3 6.5Z" fill="#7dd6f4"/><path d="M12 5.2v13.6M8.7 8.5l6.6 7M15.3 8.5l-6.6 7M6.7 12h10.6" fill="none" stroke="#effcff" strokeWidth="1.3" strokeLinecap="round"/></g>:
      <g><path d={flame} fill="#f49b38"/><path d="M12 11.1c1.1 2.5 4.1 4.2 4.1 7a4.1 4.1 0 0 1-8.2 0c0-2.3 2.1-4.7 4.1-7Z" fill="#ffda73"/></g>}
  </svg>;
}
const dateText=(date,options)=>new Date(`${date}T12:00:00`).toLocaleDateString('en-US',options);
const STATUS={perfect:'All three meals checked in',active:'Day counted',frozen:'Protected by a streak save',missed:'No check-ins',today:'Today is still open',future:'Upcoming day'};

export default function RewardsPanel({rewards,today,onSelectDay,panel:controlledPanel,onPanelChange}){
  const [localPanel,setLocalPanel]=React.useState(null);
  const panel=controlledPanel===undefined?localPanel:controlledPanel;
  const setPanel=onPanelChange||setLocalPanel;
  const [week,setWeek]=React.useState(today);
  const root=React.useRef(null),trigger=React.useRef(null);
  React.useEffect(()=>{if(!panel)return;const outside=e=>{if(!root.current?.contains(e.target))setPanel(null);};const key=e=>{if(e.key==='Escape'){setPanel(null);trigger.current?.focus();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};},[panel,setPanel]);
  const toggle=(name,e)=>{trigger.current=e.currentTarget;setWeek(today);setPanel(p=>p===name?null:name);};
  const dates=weekDates(week);
  return <div className="b19-rewards" ref={root}>
    <div className="b19-counter b19-counter-flame" aria-label={`Current streak: ${rewards.streak}`} title="Current streak"><RewardIcon type="flame"/><span>{rewards.streak.toLocaleString('en-US')}</span></div>
    <button key="crystal" type="button" className={`b19-counter b19-counter-crystal`} aria-label={`Rose gems: ${rewards.crystals}`} aria-expanded={panel==='crystal'} title="Rose gems" onClick={e=>toggle('crystal',e)}><RewardIcon type="crystal"/><span>{rewards.crystals.toLocaleString('en-US')}</span></button>
    {panel&&<section className={`b19-popover b19-${panel}-panel`} aria-label={panel==='streak'?'Streak progress':'Rose gem balance'}>
      <button type="button" className="b19-close" aria-label="Close progress" onClick={()=>{setPanel(null);trigger.current?.focus();}}>×</button>
      {panel==='streak'?<><div className="b19-streak-hero"><div><div className="b19-kicker">YOUR STREAK</div><h2>{rewards.streak} {rewards.streak===1?'day':'days'} strong</h2><p>{rewards.todayCount?'You checked in today. Little steps count!':'A new day, a fresh chance to check in.'}</p></div><RewardIcon type="flame" size={58}/></div><div className="b19-panel-body"><div className="b19-week-head"><button type="button" aria-label="Previous progress week" onClick={()=>setWeek(w=>moveDate(w,-7))}>‹</button><strong>{dateText(dates[0],{month:'short',day:'numeric'})} – {dateText(dates[6],{month:'short',day:'numeric'})}</strong><button type="button" aria-label="Next progress week" disabled={dates[6]>=today} onClick={()=>setWeek(w=>moveDate(w,7))}>›</button></div><div className="b19-week">{dates.map(date=>{const info=dayStatus(rewards,date,today);return <button type="button" key={date} className={`b19-week-day ${date===today?'current':''}`} title={`${date}: ${STATUS[info.status]}`} aria-label={`${date}: ${STATUS[info.status]}`} onClick={()=>{onSelectDay(date);setPanel(null);}}><span>{dateText(date,{weekday:'short'})}</span><span className={`b19-day-mark ${info.status}`}>{info.status==='frozen'?<RewardIcon type="ice" size={18}/>:['active','perfect'].includes(info.status)?<span>✓</span>:new Date(`${date}T12:00:00`).getDate()}</span></button>;})}</div><div className="b19-legend"><span><i className="b19-dot active"/> Check-in</span><span><i className="b19-dot perfect"/> All meals</span><span><i className="b19-dot frozen"/> Frozen</span></div><div className="b19-ice-row"><RewardIcon type="ice" size={31}/><div><strong>{rewards.ice}/{REWARDS.maxIce} streak saves <button type="button" className="b19-info" aria-label="How streak saves work" title={`You start with 2 streak saves. Every 7 active streak days give +1 streak save, up to ${REWARDS.maxIce}. A streak save protects one missed day without extending your streak.`}>i</button></strong><small>Protects one missed day without adding to your streak.</small></div></div><div className="b19-milestone"><div><strong>Next weekly bonus</strong><span>{rewards.nextWeekly} {rewards.nextWeekly===1?'day':'days'} to go</span></div><div className="b19-progress"><span style={{width:`${(7-rewards.nextWeekly)/7*100}%`}}/></div><small>+{REWARDS.week} rose gems and 1 streak save (up to {REWARDS.maxIce}). Best streak: {rewards.best} days.</small></div></div></>:<div className="b19-panel-body b19-crystal-body"><div className="b19-kicker">YOUR ROSE GEMS</div><div className="b19-balance"><RewardIcon type="crystal" size={48}/><h2>{rewards.crystals.toLocaleString('en-US')}</h2></div><p>Earn rose gems from meal check-ins and streak milestones. Spend them on Jelly accessories.</p><div className="b19-reward-line"><span>Each meal check-in</span><strong>+{REWARDS.meal}</strong></div><div className="b19-reward-line"><span>All three meals in a day</span><strong>+{REWARDS.perfectDay}</strong></div><div className="b19-reward-line"><span>Every 7 active streak days</span><strong>+{REWARDS.week}</strong></div><p className="b19-footnote">Purchased accessories reduce your available gems.</p></div>}
    </section>}
  </div>;
}
