import { useEffect, useMemo, useRef, useState } from "react";
import { RECIPES, RecipeExplorer, RecipeDetail, MiniJelly, TodayMeals, Prefs, MEAL_TYPES } from './Features.jsx';

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAYS_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const START_HOUR = 7;
const END_HOUR = 21;
const PIXELS_PER_HOUR = 58;
const MEAL_WINDOWS = [
  { type: "breakfast", name: "Breakfast", description: "A bright start", icon: "sunrise", start: "07:00", end: "10:30", ideal: "08:15", duration: 30 },
  { type: "lunch", name: "Lunch", description: "Your midday reset", icon: "sun", start: "11:00", end: "15:00", ideal: "12:15", duration: 45 },
  { type: "dinner", name: "Dinner", description: "Time to wind down", icon: "moon", start: "17:00", end: "20:30", ideal: "18:15", duration: 45 },
];
const DEMO_EVENTS = [
  { id: "demo-1", day: 0, start: "09:00", end: "10:30", title: "Web development", type: "class" },
  { id: "demo-2", day: 0, start: "12:00", end: "15:30", title: "Work shift", type: "work" },
  { id: "demo-3", day: 1, start: "09:30", end: "11:30", title: "Programming class", type: "class" },
  { id: "demo-4", day: 1, start: "13:00", end: "15:00", title: "Study session", type: "study" },
  { id: "demo-5", day: 2, start: "08:30", end: "11:30", title: "Work shift", type: "work" },
  { id: "demo-6", day: 2, start: "13:00", end: "15:00", title: "Database class", type: "class" },
  { id: "demo-7", day: 3, start: "09:30", end: "11:30", title: "Programming class", type: "class" },
  { id: "demo-8", day: 3, start: "14:00", end: "16:30", title: "Project time", type: "study" },
  { id: "demo-9", day: 4, start: "09:00", end: "13:00", title: "Work shift", type: "work" },
  { id: "demo-10", day: 5, start: "10:00", end: "11:30", title: "Reading & notes", type: "study" },
];

function Icon({ name, size = 20, strokeWidth = 1.8, className = "" }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth, strokeLinecap: "round", strokeLinejoin: "round", className, "aria-hidden": true };
  const icons = {
    grid: <><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/><path d="M8 14h3v3H8z"/></>,
    utensils: <><path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M16 3v18M20 3v7h-4"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    chevronLeft: <path d="m15 18-6-6 6-6"/>,
    chevronRight: <path d="m9 18 6-6-6-6"/>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></>,
    close: <path d="M18 6 6 18M6 6l12 12"/>,
    check: <path d="m4 12 5 5L20 6"/>,
    sparkles: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="m19 17 .6 1.4L21 19l-1.4.6L19 21l-.6-1.4L17 19l1.4-.6z"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"/></>,
    briefcase: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12c5 3 13 3 18 0"/></>,
    book: <><path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Z"/><path d="M12 5v15"/></>,
    cup: <><path d="M5 9h12v5a6 6 0 0 1-12 0V9ZM17 10h2a2 2 0 0 1 0 4h-2M4 21h15"/><path d="M9 3v3M13 3v3"/></>,
    sunrise: <><path d="M12 3v2M4.5 6.5 6 8M19.5 6.5 18 8M2 15h20M4 20h16M6 15a6 6 0 0 1 12 0"/></>,
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,
    moon: <path d="M20 15.5A8.5 8.5 0 0 1 8.5 4a8.5 8.5 0 1 0 11.5 11.5Z"/>,
    arrow: <path d="M5 12h14m-6-6 6 6-6 6"/>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.5 8a7 7 0 0 1 12-1L20 12M4 12l1.5 5a7 7 0 0 0 12 0"/></>,
    menu: <path d="M4 7h16M4 12h16M4 17h16"/>,
    checkCircle: <><circle cx="12" cy="12" r="9"/><path d="m7.5 12 3 3 6-6"/></>,
    leaf: <><path d="M20 4C8 4 4 9 4 16a4 4 0 0 0 4 4C15 20 20 16 20 4Z"/><path d="M6 18c2-4 5-7 10-10"/></>,
  };
  return <svg {...common}>{icons[name] || icons.info}</svg>;
}

function mondayOf(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
function addDays(date, number) {
  const d = new Date(date);
  d.setDate(d.getDate() + number);
  return d;
}
function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function minutes(time) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}
function hhmm(total) {
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
function prettyTime(time) {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
function intervalDuration(item) { return minutes(item.end) - minutes(item.start); }
function loadStored(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch { return fallback; }
}
function overlap(a, b) {
  return minutes(a.start) < minutes(b.end) && minutes(a.end) > minutes(b.start);
}
function formatRange(start, end) {
  const a = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const b = end.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${a} – ${b}`;
}
function findSuggestion(window, dayEntries) {
  const length = window.duration;
  const options = [];
  for (let time = minutes(window.start); time + length <= minutes(window.end); time += 15) {
    const candidate = { start: hhmm(time), end: hhmm(time + length) };
    if (dayEntries.every((item) => !overlap(candidate, item))) options.push(time);
  }
  if (!options.length) return null;
  options.sort((a, b) => Math.abs(a - minutes(window.ideal)) - Math.abs(b - minutes(window.ideal)) || a - b);
  return { start: hhmm(options[0]), end: hhmm(options[0] + length) };
}
function getFreeMinutes(entries) {
  const from = 8 * 60; const to = 20 * 60;
  const spans = entries.map((x) => [Math.max(from, minutes(x.start)), Math.min(to, minutes(x.end))]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  let busy = 0; let last = from;
  for (const [a, b] of spans) { if (b > last) { busy += b - Math.max(last, a); last = b; } }
  return Math.max(0, to - from - busy);
}
function EventDialog({ item, onClose, onDelete }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card modal-card--small" role="dialog" aria-modal="true" aria-label="Schedule item details">
        <div className="modal-top"><span className="eyebrow">SCHEDULE DETAILS</span><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></div>
        <div className={`detail-type detail-type--${item.type}`}>{item.type === "meal" ? "Meal break" : item.type}</div>
        <h2>{item.title}</h2>
        <p className="detail-time"><Icon name="clock" size={18}/> {prettyTime(item.start)} – {prettyTime(item.end)}</p>
        <p className="modal-muted">{item.type === "meal" ? "Planned for this date" : "Repeats every week"}</p>
        <button className="delete-button" onClick={() => onDelete(item)}><Icon name="trash" size={17}/> Remove from planner</button>
      </div>
    </div>
  );
}
function AddDialog({ kind, selectedDay, onClose, onAdd, onToast }) {
  const [title, setTitle] = useState(kind === "meal" ? "Meal break" : "");
  const [type, setType] = useState(kind === "meal" ? "lunch" : "class");
  const [day, setDay] = useState(selectedDay);
  const [start, setStart] = useState(kind === "meal" ? "12:00" : "10:00");
  const [end, setEnd] = useState(kind === "meal" ? "12:45" : "11:00");
  function submit(e) {
    e.preventDefault();
    if (!title.trim()) { onToast("Please give your activity a name."); return; }
    if (minutes(end) <= minutes(start)) { onToast("End time must be after start time."); return; }
    if (minutes(start) < START_HOUR * 60 || minutes(end) > END_HOUR * 60) { onToast("Choose a time between 7 AM and 9 PM."); return; }
    onAdd({ title: title.trim(), type, day, start, end });
  }
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-label={kind === "meal" ? "Plan a meal" : "Add an activity"}>
        <div className="modal-top"><span className="eyebrow">YOUR WEEK, YOUR WAY</span><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close"/></button></div>
        <h2>{kind === "meal" ? "Plan a meal break" : "Add to your schedule"}</h2>
        <p className="modal-muted">{kind === "meal" ? "Make a little time to refuel." : "Classes, shifts and study sessions repeat each week."}</p>
        <form onSubmit={submit} className="modal-form">
          <label>Activity name <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Chemistry lab" required maxLength={46}/></label>
          <div className="form-two">
            <label>Type <select value={type} onChange={(e) => { setType(e.target.value); if (kind === "meal") setTitle(e.target.value[0].toUpperCase() + e.target.value.slice(1)); }}>
              {kind === "meal" ? <><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option></> : <><option value="class">Class</option><option value="work">Work</option><option value="study">Study</option></>}
            </select></label>
            <label>Day <select value={day} onChange={(e) => setDay(Number(e.target.value))}>{WEEKDAYS_LONG.map((x, i) => <option key={x} value={i}>{x}</option>)}</select></label>
          </div>
          <div className="form-two"><label>Start <input type="time" value={start} onChange={(e) => setStart(e.target.value)} required/></label><label>End <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} required/></label></div>
          <button className="primary-button modal-submit" type="submit"><Icon name="plus" size={18}/> {kind === "meal" ? "Save meal break" : "Add activity"}</button>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const [events, setEvents] = useState(() => loadStored("break-bite-events-v1", DEMO_EVENTS));
  const [page, setPage] = useState(() => decodeURI(window.location.hash.slice(2) || 'home'));
  const [dishPlan,setDishPlan] = useState(() => loadStored('bb:v2:dish-plan',{}));
  const [checkins,setCheckins] = useState(() => loadStored('bb:v2:checkins',{}));
  const [favorites,setFavorites] = useState(() => loadStored('bb:v2:favorites',[]));
  const [mealSettings,setMealSettings] = useState(() => loadStored('bb:v2:meal-settings',{Breakfast:'08:15',Lunch:'12:15',Dinner:'18:15'}));
  const [requestedMeal,setRequestedMeal] = useState('All');
  const [jellyHappy,setJellyHappy] = useState(0);
  const [clock,setClock] = useState(() => Date.now());
  const [meals, setMeals] = useState(() => loadStored("break-bite-meals-v1", []));
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState(() => (new Date().getDay() + 6) % 7);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [notificationsAllowed, setNotificationsAllowed] = useState(() => typeof Notification !== "undefined" && Notification.permission === "granted");
  const notified = useRef(new Set());
  const scheduleRef = useRef(null);
  const suggestionsRef = useRef(null);

  const weekStart = useMemo(() => addDays(mondayOf(new Date()), weekOffset * 7), [weekOffset]);
  const weekDays = useMemo(() => WEEKDAYS.map((_, i) => addDays(weekStart, i)), [weekStart]);
  const currentDate = weekDays[selectedDay];
  const selectedDateKey = dateKey(currentDate);
  const todayKey = dateKey(new Date());
  const dayEvents = useMemo(() => events.filter((x) => x.day === selectedDay), [events, selectedDay]);
  const dayMeals = useMemo(() => meals.filter((x) => x.date === selectedDateKey), [meals, selectedDateKey]);
  const dayEntries = useMemo(() => [...dayEvents, ...dayMeals], [dayEvents, dayMeals]);
  const freeMinutes = useMemo(() => getFreeMinutes(dayEntries), [dayEntries]);
  const suggestions = useMemo(() => MEAL_WINDOWS.map((w) => ({ ...w, planned: dayMeals.find((x) => x.type === w.type), suggestion: findSuggestion(w, dayEntries) })), [dayMeals, dayEntries]);
  const todayMealsCount = meals.filter((x) => x.date === todayKey).length;
  const plannedThisWeek = meals.filter((x) => weekDays.some((d) => dateKey(d) === x.date)).length;
  const freeHours = Math.floor(freeMinutes / 60);
  const freeRemainder = freeMinutes % 60;

  useEffect(() => { localStorage.setItem("break-bite-events-v1", JSON.stringify(events)); }, [events]);
  useEffect(() => { localStorage.setItem('bb:v2:dish-plan',JSON.stringify(dishPlan)); },[dishPlan]);
  useEffect(() => { localStorage.setItem('bb:v2:checkins',JSON.stringify(checkins)); },[checkins]);
  useEffect(() => { localStorage.setItem('bb:v2:favorites',JSON.stringify(favorites)); },[favorites]);
  useEffect(() => { localStorage.setItem('bb:v2:meal-settings',JSON.stringify(mealSettings)); },[mealSettings]);
  useEffect(() => {
    const handler = () => { setPage(decodeURI(window.location.hash.slice(2) || 'home')); window.scrollTo({top:0,behavior:'instant'}); };
    window.addEventListener('hashchange',handler);
    return () => window.removeEventListener('hashchange',handler);
  },[]);
  useEffect(() => { const t=setInterval(()=>setClock(Date.now()),30000); return()=>clearInterval(t); },[]);
  useEffect(() => { localStorage.setItem("break-bite-meals-v1", JSON.stringify(meals)); }, [meals]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(""), 3800); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => {
    if (!notificationsAllowed || typeof Notification === "undefined") return;
    const checkReminders = () => {
      if (Notification.permission !== "granted") return;
      const now = new Date(); const nowMinutes = now.getHours() * 60 + now.getMinutes();
      for (const meal of meals.filter((m) => m.date === dateKey(now))) {
        const diff = minutes(meal.start) - nowMinutes;
        const key = `${meal.id}:${meal.date}`;
        if (diff >= 0 && diff <= 10 && !notified.current.has(key)) {
          notified.current.add(key);
          new Notification("Break & Bite", { body: `${meal.title} starts at ${prettyTime(meal.start)}. You've got this!` });
        }
      }
    };
    checkReminders(); const timer = setInterval(checkReminders, 30000); return () => clearInterval(timer);
  }, [meals, notificationsAllowed]);
  useEffect(() => { if (!modal) return; const handleEsc = (e) => { if (e.key === "Escape") setModal(null); }; window.addEventListener("keydown", handleEsc); return () => window.removeEventListener("keydown", handleEsc); }, [modal]);

  function navigate(to){setPage(to);window.location.hash='/'+to;window.scrollTo({top:0,behavior:'smooth'});setMobileNav(false);}
  function jumpTo(ref) { navigate('home'); window.setTimeout(()=>ref.current?.scrollIntoView({behavior:'smooth',block:'start'}),50); setMobileNav(false); }
  function onChoose(meal){setRequestedMeal(meal);navigate('recipes');}
  function toggleFavorite(id){setFavorites(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);}
  function toggleCheckin(date,meal){
    const key=`${date}:${meal}`;
    setCheckins(old=>({...old,[key]:!old[key]}));
    if(!checkins[key]){setJellyHappy(x=>x+1);setToast(`${meal} checked in. Jelly says thank you! ♡`);}
    else setToast(`${meal} check-in removed.`);
  }
  function assignRecipe(recipeId,meal,date){
    if(!date){setToast('Choose a day first.');return;}
    setDishPlan(old=>({...old,[date]:{...(old[date]||{}),[meal]:recipeId}}));
    const dayNum=(new Date(`${date}T12:00:00`).getDay()+6)%7;
    const mealWindow=MEAL_WINDOWS.find(w=>w.type===meal.toLowerCase());
    const time=mealSettings[meal]||mealWindow?.ideal||'12:15';
    setMeals(prev=>{
      if(prev.some(m=>m.date===date&&m.type===meal.toLowerCase()))return prev;
      const entries=[...prev.filter(m=>m.date===date),...events.filter(e=>e.day===dayNum)];
      let candidate={start:time,end:hhmm(minutes(time)+(mealWindow?.duration||30))};
      if(entries.some(e=>overlap(e,candidate))){candidate=findSuggestion(mealWindow,entries);}
      if(!candidate)return prev;
      return [...prev,{id:crypto?.randomUUID?.()||`meal-${Date.now()}`,date,type:meal.toLowerCase(),title:meal,start:candidate.start,end:candidate.end}];
    });
    const recipe=RECIPES.find(r=>r.id===recipeId);
    setToast(`${recipe?.name||'Recipe'} added to ${meal} on ${date}.`);
    navigate('home');
  }
  const todayCheckins = MEAL_TYPES.filter(m=>checkins[`${todayKey}:${m}`]).length;
  const missedToday = MEAL_WINDOWS.filter(w => clock > new Date(`${todayKey}T${w.end}:00`).getTime() && !checkins[`${todayKey}:${w.name}`]).length;
  const jellyFullness = Math.max(15,Math.min(100,69 + todayCheckins*12 - missedToday*12));
  function resetDemo() { if (!window.confirm("Reset your schedule, meal plans, and check-ins?")) return; setEvents(DEMO_EVENTS); setMeals([]); setDishPlan({});setCheckins({});setFavorites([]);setMealSettings({Breakfast:"08:15",Lunch:"12:15",Dinner:"18:15"}); setWeekOffset(0); setSelectedDay((new Date().getDay() + 6) % 7); setToast("Your sample week has been restored."); }
  function handleAdd(entry) {
    const id = globalThis.crypto?.randomUUID?.() ?? `entry-${Date.now()}`;
    if (modal === "meal") { setMeals((prev) => [...prev, { ...entry, id, date: dateKey(weekDays[entry.day]), type: entry.type, title: entry.title }]); setToast("Meal break added to your planner."); }
    else { setEvents((prev) => [...prev, { ...entry, id }]); setToast("Weekly activity added."); }
    setSelectedDay(entry.day); setModal(null);
  }
  function scheduleSuggestion(slot) {
    if (!slot.suggestion) return;
    const id = globalThis.crypto?.randomUUID?.() ?? `meal-${Date.now()}`;
    setMeals((prev) => [...prev, { id, type: slot.type, title: slot.name, date: selectedDateKey, start: slot.suggestion.start, end: slot.suggestion.end }]);
    setToast(`${slot.name} added for ${prettyTime(slot.suggestion.start)}.`);
  }
  function deleteEntry(item) {
    if (item.type === "meal" || ["breakfast", "lunch", "dinner"].includes(item.type)) setMeals((prev) => prev.filter((x) => x.id !== item.id));
    else setEvents((prev) => prev.filter((x) => x.id !== item.id));
    setModal(null); setToast("Removed from your planner.");
  }
  async function enableReminders() {
    if (typeof Notification === "undefined") { setToast("Browser notifications are not available here."); return; }
    if (Notification.permission === "denied") { setToast("Enable notifications for this site in browser settings."); return; }
    try { const permission = await Notification.requestPermission(); setNotificationsAllowed(permission === "granted"); setToast(permission === "granted" ? "Reminders enabled while this tab is open." : "You can still view all meal breaks here."); }
    catch { setToast("Your browser couldn't enable notifications."); }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar--open" : ""}`}>
        <div className="brand"><div className="brand-mark"><span className="brand-mark-ring"/></div><span className="brand-name">break<span>&</span>bite<span className="brand-dot">.</span></span></div>
        <div className="nav-kicker">YOUR WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <button className={`nav-item ${page==='home'?'nav-item--active':''}`} onClick={()=>navigate('home')}><Icon name="grid" size={19}/> Overview {page==='home'&&<span className="nav-active-dot"/>}</button>
          <button className="nav-item" onClick={()=>jumpTo(scheduleRef)}><Icon name="calendar" size={19}/> Weekly schedule</button>
          <button className={`nav-item ${page.startsWith('recipes')?'nav-item--active':''}`} onClick={()=>{setRequestedMeal('All');navigate('recipes')}}><Icon name="book" size={19}/> Find recipes {page.startsWith('recipes')&&<span className="nav-active-dot"/>}</button>
          <button className="nav-item" onClick={()=>jumpTo(suggestionsRef)}><Icon name="utensils" size={19}/> Meal windows</button>
          <button className={`nav-item ${page==='settings'?'nav-item--active':''}`} onClick={()=>navigate('settings')}><Icon name="leaf" size={19}/> Settings {page==='settings'&&<span className="nav-active-dot"/>}</button>
        </nav>
        <div className="side-divider"/>
        <div className="sidebar-mini-label">QUICK ACTIONS</div>
        <button className="nav-item nav-item--sub" onClick={() => { setModal("activity"); setMobileNav(false); }}><Icon name="plus" size={19}/> Add activity</button>
        <button className="nav-item nav-item--sub" onClick={() => { setModal("meal"); setMobileNav(false); }}><Icon name="cup" size={19}/> Book a meal time</button>
        <div className="sidebar-spacer"/>
        <MiniJelly fullness={jellyFullness} celebrate={jellyHappy} openHome={()=>navigate('home')}/>
        <button className="reset-link" onClick={resetDemo}><Icon name="refresh" size={16}/> Reset sample data</button>
        <div className="sidebar-footer">Made for the everyday hustle <span>✳</span></div>
      </aside>
      {mobileNav && <div className="mobile-nav-dim" onClick={() => setMobileNav(false)}/>}
      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left"><button className="mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Icon name="menu"/></button><span className="breadcrumb-muted">Workspace</span><Icon name="chevronRight" size={14}/><span className="breadcrumb-current">{page==='home'?'Overview':page==='settings'?'Settings':'Recipes'}</span></div>
          <div className="topbar-right"><span className="today-pill"><span className="today-pulse"/> {new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</span><div className="user-bubble" aria-label="Student workspace">S</div></div>
        </header>
        <div className="main-content">
          {page==='recipes'&&<RecipeExplorer navigate={navigate} favorites={favorites} onFavorite={toggleFavorite} initialMeal={requestedMeal}/>}
          {page.startsWith('recipes/')&&<RecipeDetail id={page.slice('recipes/'.length)} navigate={navigate} onAssign={assignRecipe} selectedDate={selectedDateKey} favorites={favorites} onFavorite={toggleFavorite}/>}
          {page==='settings'&&<Prefs settings={mealSettings} onChange={setMealSettings} onReset={resetDemo}/>}
          {page==='home'&&<>
          <div className="page-title-block"><div><p className="eyebrow eyebrow--green">YOUR DAILY RHYTHM <span>✳</span></p><h1>Make room to <span>refuel.</span></h1><p className="page-subtitle">A little planning goes a long way. Find space for meals between classes, shifts, and everything else.</p></div><button className="primary-button hero-add" onClick={() => setModal("activity")}><Icon name="plus" size={20}/> Add activity</button></div>
          <div className="hero-banner"><div className="hero-banner-copy"><span className="banner-overline"><Icon name="sparkles" size={17}/> A GENTLER WAY TO PLAN</span><h2>Your schedule can<br/>make space for <em>you.</em></h2><p>See your week at a glance and let us spot the perfect time to take a bite.</p><button onClick={() => jumpTo(suggestionsRef)} className="banner-link">Find my meal breaks <Icon name="arrow" size={16}/></button></div><div className="hero-art" aria-hidden="true"><div className="hero-circle hero-circle--one"/><div className="hero-circle hero-circle--two"/><div className="hero-food-emoji">🥗</div><div className="hero-float-label"><span>☀</span> Break time!</div><div className="hero-tiny-star">✳</div></div></div>
          <TodayMeals date={selectedDateKey} assignments={dishPlan} completed={checkins} onToggle={toggleCheckin} onChoose={onChoose} onOpen={id=>navigate(`recipes/${id}`)}/>
          <div className="metrics-row">
            <div className="metric-card"><div className="metric-icon metric-icon--peach"><Icon name="calendar" size={21}/></div><div><p>Weekly activities</p><strong>{events.length}</strong><span>things on your calendar</span></div></div>
            <div className="metric-card"><div className="metric-icon metric-icon--green"><Icon name="clock" size={21}/></div><div><p>Free time on {WEEKDAYS[selectedDay]}</p><strong>{freeHours}<small>h</small> {freeRemainder ? <>{freeRemainder}<small>m</small></> : null}</strong><span>between 8 AM and 8 PM</span></div></div>
            <div className="metric-card"><div className="metric-icon metric-icon--violet"><Icon name="cup" size={21}/></div><div><p>Meals planned this week</p><strong>{plannedThisWeek}</strong><span>{todayMealsCount} planned for today</span></div></div>
          </div>
          <div className="dashboard-grid">
            <section className="schedule-card" ref={scheduleRef} aria-label="Weekly schedule">
              <div className="section-card-head"><div><div className="title-row"><h2>Your weekly rhythm</h2><span className="soft-badge">Sample schedule</span></div><p>Busy moments and breathing room, all in one view.</p></div><div className="week-controls"><button aria-label="Previous week" onClick={() => setWeekOffset((v) => v - 1)}><Icon name="chevronLeft" size={18}/></button><span>{formatRange(weekDays[0], weekDays[6])}</span><button aria-label="Next week" onClick={() => setWeekOffset((v) => v + 1)}><Icon name="chevronRight" size={18}/></button></div></div>
              <div className="schedule-legend"><span><i className="legend-dot legend-dot--class"/> Classes</span><span><i className="legend-dot legend-dot--work"/> Work</span><span><i className="legend-dot legend-dot--study"/> Study</span><span><i className="legend-dot legend-dot--meal"/> Meals</span><span className="bb-legend-hatch">Scheduled</span><span className="bb-legend-strike">Past / done</span><button onClick={() => { setWeekOffset(0); setSelectedDay((new Date().getDay() + 6) % 7); }}>Today</button></div>
              <div className="schedule-scroll"><div className="calendar-inner">
                <div className="calendar-week-header"><span className="header-axis">TIME</span>{weekDays.map((date, i) => <button key={dateKey(date)} onClick={() => setSelectedDay(i)} className={`day-header ${selectedDay === i ? "day-header--selected" : ""} ${dateKey(date) === todayKey ? "day-header--today" : ""}`} aria-pressed={selectedDay === i}><span>{WEEKDAYS[i]}</span><b>{date.getDate()}</b></button>)}</div>
                <div className="calendar-body"><div className="time-labels">{Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => <span key={i} style={{ top: i * PIXELS_PER_HOUR - 8 }}>{prettyTime(hhmm((START_HOUR + i) * 60)).replace(":00", "")}</span>)}</div><div className="calendar-days">{weekDays.map((date, day) => {
                  const entries = [...events.filter((e) => e.day === day), ...meals.filter((m) => m.date === dateKey(date))];
                  return <div key={dateKey(date)} className={`calendar-day ${selectedDay === day ? "calendar-day--selected" : ""}`} onClick={() => setSelectedDay(day)}>{entries.map((item) => {
                    const top = ((minutes(item.start) - START_HOUR * 60) / 60) * PIXELS_PER_HOUR + 3;
                    const h = Math.max(29, ((minutes(item.end) - minutes(item.start)) / 60) * PIXELS_PER_HOUR - 5);
                    const displayType = ["breakfast", "lunch", "dinner"].includes(item.type) ? "meal" : item.type;
                    const elapsed=new Date(`${dateKey(date)}T${item.end}:00`).getTime()<clock;
                    const checked=displayType==='meal'&&checkins[`${dateKey(date)}:${item.type.charAt(0).toUpperCase()+item.type.slice(1)}`];
                    const isFinished=elapsed||checked;
                    return <button key={item.id} className={`calendar-block block--${displayType} bb-calendar-booked ${isFinished?'bb-calendar-finished':''}`} style={{ top: `${top}px`, height: `${h}px` }} onClick={(e) => { e.stopPropagation(); setSelectedDay(day); setModal({ ...item, type: displayType, originalType: item.type }); }} title={`${item.title} • ${prettyTime(item.start)}–${prettyTime(item.end)} • ${isFinished?'Past or completed':'Reserved'}`}><strong>{item.title}</strong><small>{prettyTime(item.start).replace(" ", "")}</small></button>;
                  })}</div>;
                })}</div></div>
              </div></div>
              <div className="schedule-foot"><span><Icon name="info" size={16}/> Diagonal stripes = booked. A horizontal line = already passed or checked in. Activities repeat weekly.</span><button onClick={() => setModal("activity")}><Icon name="plus" size={16}/> Add activity</button></div>
            </section>
            <div className="right-stack" ref={suggestionsRef}>
              <section className="suggestions-card"><div className="suggestions-top"><span className="magic-icon"><Icon name="sparkles" size={19}/></span><span className="eyebrow">SMART SUGGESTIONS</span></div><h2>There's always time<br/>for a little <em>break.</em></h2><p className="suggestions-description">Here are meal-friendly openings for <strong>{WEEKDAYS_LONG[selectedDay]}</strong>, based on your schedule.</p>
                <div className="meal-list">{suggestions.map((slot) => <div className={`meal-option ${slot.planned ? "meal-option--planned" : ""}`} key={slot.type}><span className={`meal-mini-icon meal-mini-icon--${slot.type}`}><Icon name={slot.icon} size={20}/></span><div className="meal-option-text"><strong>{slot.name}</strong><small>{slot.planned ? `${prettyTime(slot.planned.start)} • already planned` : slot.suggestion ? `${prettyTime(slot.suggestion.start)} – ${prettyTime(slot.suggestion.end)}` : "No free opening in this window"}</small></div>{slot.planned ? <span className="check-bubble" title="Planned"><Icon name="check" size={16}/></span> : <button className="meal-plus" onClick={() => scheduleSuggestion(slot)} disabled={!slot.suggestion} aria-label={`Plan ${slot.name.toLowerCase()}`}><Icon name="plus" size={18}/></button>}</div>)}</div>
                <p className="suggestion-disclaimer"><Icon name="info" size={15}/> Suggestions avoid conflicts with saved activities. Meal times are flexible.</p>
              </section>
              <section className="reminder-card"><div className="reminder-icon"><Icon name="bell" size={23}/></div><div><h3>{notificationsAllowed ? "Reminders are on" : "A gentle nudge?"}</h3><p>{notificationsAllowed ? "We'll notify you 10 minutes before a meal while this tab is open." : "Get a friendly reminder before your next planned meal. Works while this tab is open."}</p><button onClick={notificationsAllowed ? () => setToast("Reminders are already enabled.") : enableReminders}>{notificationsAllowed ? "Notifications enabled" : "Enable reminders"} <Icon name={notificationsAllowed ? "check" : "arrow"} size={16}/></button></div></section>
            </div>
          </div>
          <div className="bottom-note"><span className="bottom-note-icon"><Icon name="leaf" size={20}/></span><div><strong>Start small. Stay balanced.</strong><span>Plan just one meal break today. Good routines grow one day at a time.</span></div><button onClick={() => setModal("meal")}>Plan a meal <Icon name="arrow" size={17}/></button></div>
          </>}
          <footer className="page-footer"><span>Break & Bite · Student project prototype v2</span><span>Good food, no calorie counting <span className="footer-heart">♥</span></span></footer>
        </div>
      </main>
      {modal === "activity" || modal === "meal" ? <AddDialog kind={modal} selectedDay={selectedDay} onClose={() => setModal(null)} onAdd={handleAdd} onToast={setToast}/> : modal && typeof modal === "object" ? <EventDialog item={modal} onClose={() => setModal(null)} onDelete={deleteEntry}/> : null}
      {toast && <div className="toast" role="status"><Icon name="checkCircle" size={19}/>{toast}<button onClick={() => setToast("")} aria-label="Dismiss notification"><Icon name="close" size={17}/></button></div>}
    </div>
  );
}
