// Calendar dates use UTC arithmetic to avoid daylight-saving gaps in local days.
export const REWARDS = Object.freeze({meal:5, perfectDay:10, week:50, startingIce:2, maxIce:3});
const MEALS=['Breakfast','Lunch','Dinner'];
const DAY=86400000;
function dayNumber(date){
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return NaN;
  const ms=Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===date?ms/DAY:NaN;
}
export function moveDate(date,offset){return new Date((dayNumber(date)+offset)*DAY).toISOString().slice(0,10);}
export function weekDates(date){const n=dayNumber(date),weekday=new Date(n*DAY).getUTCDay();return Array.from({length:7},(_,i)=>moveDate(date,i-(weekday+6)%7));}
export function countMeals(entry){return MEALS.filter(key=>entry?.[key]===true).length;}
// Derived from saved check-ins, not clicks. Editing an entry corrects its rewards;
// repeated uncheck/recheck and page reloads never duplicate rewards.
export function buildRewards(completed={},today){
  const end=dayNumber(today);
  if(!Number.isFinite(end))throw new Error('Invalid current date.');
  const active=Object.entries(completed||{}).map(([date,entry])=>({date,n:dayNumber(date),count:countMeals(entry)})).filter(x=>Number.isFinite(x.n)&&x.n<=end&&x.count>0).sort((a,b)=>a.n-b.n);
  let crystals=0,streak=0,best=0,ice=REWARDS.startingIce,weeklyBonuses=0,perfectDays=0,totalMeals=0;
  const days={};
  let last=null;
  // Missing days can only consume a finite number of ice tokens. Never loop over years of empty history.
  function gap(until){
    if(last===null||!streak)return;
    let n=last+1;
    while(n<until&&ice>0){const date=new Date(n*DAY).toISOString().slice(0,10);days[date]={status:'frozen',count:0,earned:0};ice--;n++;}
    if(n<until)streak=0;
  }
  for(const {date,n,count} of active){
    gap(n);
    streak++;best=Math.max(best,streak);totalMeals+=count;
    let earned=count*REWARDS.meal;
    if(count===3){earned+=REWARDS.perfectDay;perfectDays++;}
    const weekly=streak%7===0;
    if(weekly){earned+=REWARDS.week;weeklyBonuses++;ice=Math.min(REWARDS.maxIce,ice+1);}
    crystals+=earned;
    days[date]={status:count===3?'perfect':'active',count,earned,weekly};
    last=n;
  }
  // Today is still open; only fully elapsed days consume ice or break a streak.
  gap(end);
  return {crystals,streak,best,ice,weeklyBonuses,perfectDays,totalMeals,days,nextWeekly:7-streak%7,todayCount:countMeals(completed?.[today])};
}
export function dayStatus(rewards,date,today){return rewards.days[date]??{status:date>today?'future':date===today?'today':'missed',count:0,earned:0};}
