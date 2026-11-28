import React, { useEffect, useMemo, useRef, useState } from 'react';
import {recipes as rawRecipes} from './recipes.js';

export const RECIPES=rawRecipes.map((r,i)=>({...r,number:i+1}));
export const MEAL_TYPES=['Breakfast','Lunch','Dinner'];
const ALL_MEALS=['All',...MEAL_TYPES,'Snack'];
const PANTRY=[['egg','Eggs','🥚'],['bread','Bread','🍞'],['tortilla','Tortillas','🫓'],['banana','Bananas','🍌'],['yogurt','Yogurt','🥛'],['cheese','Cheese','🧀'],['beans','Black beans','🫘'],['rice','Ready-made rice','🍚'],['tuna','Canned tuna','🐟'],['hummus','Hummus','🥣'],['tomato','Tomatoes','🍅'],['spinach','Spinach','🥬'],['cucumber','Cucumber','🥒'],['chickpeas','Chickpeas','🫘'],['peanut butter','Peanut butter','🥜'],['apple','Apples','🍎'],['avocado','Avocado','🥑'],['pasta','Pasta','🍝'],['white beans','White beans','🫘'],['tofu','Tofu','🥢'],['edamame','Edamame','🫛'],['potato','Sweet potatoes','🍠']];
const PREFS=['Vegetarian','No-cook','Protein-forward'];
export function recipeImg(recipe){return `/images/recipes/${String(recipe.number).padStart(2,'0')}.webp`;}
export function niceDate(value){return new Date(`${value}T12:00:00`).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'});}

function ToggleChip({selected,children,onClick}){return <button type="button" aria-pressed={selected} className={`bb-chip ${selected?'bb-chip--active':''}`} onClick={onClick}>{children}</button>;}
function RecipeTile({r,pantry,favorites,onNavigate,onFavorite}){
  const score=r.pantry.filter(k=>pantry.includes(k)).length;
  return <article className="bb-recipe-card">
    <button className="bb-recipe-cover" type="button" onClick={()=>onNavigate(r.id)} aria-label={`Open ${r.name}`}><img src={recipeImg(r)} alt={r.name} loading="lazy"/><span className="bb-time-chip">◷ {r.minutes} min</span></button>
    <button className={`bb-fave ${favorites.includes(r.id)?'bb-fave--on':''}`} aria-label={`${favorites.includes(r.id)?'Remove':'Add'} ${r.name} ${favorites.includes(r.id)?'from':'to'} favorites`} type="button" onClick={()=>onFavorite(r.id)}>{favorites.includes(r.id)?'♥':'♡'}</button>
    <div className="bb-recipe-content"><small className="bb-kicker">{r.meal.join(' · ')}</small><button className="bb-recipe-name" onClick={()=>onNavigate(r.id)}>{r.name}</button><p>{r.note}</p>
    <div className="bb-tag-list">{r.tags.slice(0,2).map(t=><span key={t}>{t}</span>)}</div>
    {pantry.length>0&&<span className="bb-pantry-hint">✓ {score}/{r.pantry.length} ingredients matched</span>}
    <div className="bb-recipe-foot"><span>{r.ingredients.length} ingredients</span><button onClick={()=>onNavigate(r.id)}>View recipe ↗</button></div></div>
  </article>;
}
export function RecipeExplorer({navigate, favorites,onFavorite,initialMeal='All'}){
  const [search,setSearch]=useState('');const [time,setTime]=useState(0);const [meal,setMeal]=useState(initialMeal);
  const [preferences,setPreferences]=useState([]);const [pantry,setPantry]=useState([]);const [onlyMatches,setOnlyMatches]=useState(false);
  const [favoritesOnly,setFavoritesOnly]=useState(false);const [sort,setSort]=useState('fastest');
  useEffect(()=>setMeal(initialMeal),[initialMeal]);
  const filtered=useMemo(()=>RECIPES.filter(r=>{
    if(time && r.minutes>time)return false;
    if(meal!=='All'&&!r.meal.includes(meal))return false;
    if(preferences.some(p=>!r.tags.includes(p)))return false;
    if(favoritesOnly&&!favorites.includes(r.id))return false;
    if(onlyMatches&&pantry.length&&!r.pantry.some(p=>pantry.includes(p)))return false;
    const haystack=[r.name,r.note,...r.meal,...r.tags,...r.ingredients,...r.pantry].join(' ').toLowerCase();
    return haystack.includes(search.toLowerCase().trim());
  }).sort((a,b)=>{
    if(sort==='fewest')return a.ingredients.length-b.ingredients.length||a.minutes-b.minutes;
    if(sort==='pantry'&&pantry.length)return b.pantry.filter(p=>pantry.includes(p)).length-a.pantry.filter(p=>pantry.includes(p)).length||a.minutes-b.minutes;
    return a.minutes-b.minutes||a.name.localeCompare(b.name);
  }),[search,time,meal,preferences,pantry,onlyMatches,favoritesOnly,favorites,sort]);
  function reset(){setSearch('');setTime(0);setMeal('All');setPreferences([]);setPantry([]);setOnlyMatches(false);setFavoritesOnly(false);setSort('fastest');}
  function multi(items,set,value){set(s=>s.includes(value)?s.filter(k=>k!==value):[...s,value]);}
  return <div className="bb-route">
    <div className="bb-page-heading"><div><div className="bb-kicker">THE LITTLE RECIPE BOOK ✳</div><h1>Find your next <em>good bite.</em></h1><p>50 approachable dishes for busy days. Pick a time, a meal, or ingredients you already have.</p></div><div className="bb-number-stamp"><strong>50</strong><span>little meal ideas</span></div></div>
    <div className="bb-catalog-layout">
      <aside className="bb-filter-panel" aria-label="Recipe filters"><div className="bb-filter-heading"><h2>Make it yours</h2><button onClick={reset}>Reset all</button></div>
        <div className="bb-filter-group"><label htmlFor="bb-search">Search recipes</label><input id="bb-search" type="search" placeholder="Try tuna, wrap, tomato..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <div className="bb-filter-group"><h3>I have this much time</h3><div className="bb-chips">{[0,5,10,15,20].map(t=><ToggleChip key={t} selected={time===t} onClick={()=>setTime(t)}>{t?`${t} min`:'Any'}</ToggleChip>)}</div></div>
        <div className="bb-filter-group"><h3>Meal type</h3><div className="bb-chips">{ALL_MEALS.map(m=><ToggleChip key={m} selected={meal===m} onClick={()=>setMeal(m)}>{m}</ToggleChip>)}</div></div>
        <div className="bb-filter-group"><h3>Preferences</h3><div className="bb-chips">{PREFS.map(t=><ToggleChip key={t} selected={preferences.includes(t)} onClick={()=>multi(preferences,setPreferences,t)}>{t}</ToggleChip>)}</div></div>
        <div className="bb-filter-group"><div className="bb-between"><h3>What is in your kitchen?</h3><small>{pantry.length} selected</small></div><p>Pick ingredients you already have. Partial matches still appear; we won't assume you have everything.</p>
          <div className="bb-pantry-list">{PANTRY.map(([id,name,emoji])=><ToggleChip key={id} selected={pantry.includes(id)} onClick={()=>multi(pantry,setPantry,id)}>{emoji} {name}</ToggleChip>)}</div>
          <label className="bb-checkbox-line"><input type="checkbox" checked={onlyMatches} onChange={e=>setOnlyMatches(e.target.checked)}/> Only recipes matching at least one selected item</label>
        </div>
      </aside>
      <section className="bb-results"><div className="bb-results-head"><div><h2>What sounds good?</h2><p>{filtered.length} recipes found</p></div><div className="bb-results-actions"><button className={favoritesOnly?'is-active':''} onClick={()=>setFavoritesOnly(v=>!v)}>{favoritesOnly?'♥ Favorites':'♡ Favorites'}</button><button onClick={()=>{if(filtered.length)navigate(`recipes/${filtered[Math.floor(Math.random()*filtered.length)].id}`)}} disabled={!filtered.length}>✳ Surprise me</button></div></div>
        <div className="bb-sort-line"><span>Recipes for real schedules, not perfect diets.</span><label>Sort <select value={sort} onChange={e=>setSort(e.target.value)}><option value="fastest">Fastest first</option><option value="fewest">Fewest ingredients</option><option value="pantry">Best pantry match</option></select></label></div>
        {filtered.length?<div className="bb-recipes-grid">{filtered.map(r=><RecipeTile key={r.id} r={r} favorites={favorites} onFavorite={onFavorite} pantry={pantry} onNavigate={id=>navigate(`recipes/${id}`)}/>)}</div>:<div className="bb-empty"><span>🥣</span><h2>No bites found yet</h2><p>Try more time, fewer filters or another ingredient.</p><button onClick={reset}>Clear filters</button></div>}
      </section>
    </div>
  </div>;
}
export function RecipeDetail({id,navigate,onAssign,selectedDate,favorites,onFavorite}){
  const recipe=RECIPES.find(r=>r.id===id);
  const [meal,setMeal]=useState('Lunch');const [date,setDate]=useState(selectedDate);
  const [checked,setChecked]=useState([]);
  useEffect(()=>{setChecked([]);setDate(selectedDate);if(recipe)setMeal(recipe.meal.find(m=>MEAL_TYPES.includes(m))||'Lunch')},[id,selectedDate]);
  if(!recipe)return <div className="bb-empty"><h2>Recipe not found</h2><button onClick={()=>navigate('recipes')}>Back to recipes</button></div>;
  return <div className="bb-route"><button className="bb-back" onClick={()=>navigate('recipes')}>← Back to recipes</button><div className="bb-detail-top">
    <div className="bb-detail-image"><img src={recipeImg(recipe)} alt={recipe.name}/></div>
    <div className="bb-detail-summary"><span className="bb-kicker">RECIPE #{String(recipe.number).padStart(2,'0')} · QUICK BITES</span><h1>{recipe.name}</h1><p>{recipe.note}</p><div className="bb-tag-list bb-tag-list--large"><span>◷ {recipe.minutes} min</span>{recipe.meal.map(m=><span key={m}>{m}</span>)}{recipe.tags.map(t=><span key={t}>{t}</span>)}</div>
      <div className="bb-assign"><h3>Add to your meal plan</h3><div className="bb-assign-fields"><label>Day<input aria-label="Meal date" type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Meal<select aria-label="Meal type" value={meal} onChange={e=>setMeal(e.target.value)}>{MEAL_TYPES.map(m=><option key={m}>{m}</option>)}</select></label></div><button className="bb-primary" onClick={()=>onAssign(recipe.id,meal,date)} disabled={!date}>＋ Add to {meal}</button></div>
      <button className={`bb-detail-fav ${favorites.includes(recipe.id)?'on':''}`} onClick={()=>onFavorite(recipe.id)}>{favorites.includes(recipe.id)?'♥ Saved to favorites':'♡ Save to favorites'}</button>
    </div></div>
    <div className="bb-detail-grid"><section className="bb-detail-card"><span className="bb-kicker">GATHER YOUR INGREDIENTS</span><h2>What you'll need</h2><p>Check items off while you prepare.</p><div className="bb-ingredient-list">{recipe.ingredients.map((ing,i)=><label key={i} className={checked.includes(i)?'checked':''}><input type="checkbox" checked={checked.includes(i)} onChange={()=>setChecked(c=>c.includes(i)?c.filter(v=>v!==i):[...c,i])}/><span>{ing}</span></label>)}</div><div className="bb-tools">✳ Equipment: {recipe.tools}</div></section><section className="bb-detail-card"><span className="bb-kicker">STEP BY STEP</span><h2>Let's make it ♡</h2><ol className="bb-steps">{recipe.steps.map((s,i)=><li key={i}><b>{i+1}</b><span>{s}</span></li>)}</ol><div className="bb-tip"><b>Little kitchen tip</b><p>{recipe.tip}</p></div></section></div>
  </div>;
}
export function MiniJelly({fullness,celebrate,openHome}){
  const ref=useRef(null);
  useEffect(()=>{ref.current?.contentWindow?.postMessage({type:'breakbite-set-fullness',value:fullness},'*')},[fullness]);
  useEffect(()=>{if(celebrate)ref.current?.contentWindow?.postMessage({type:'breakbite-action',value:'love'},'*')},[celebrate]);
  return <section className="bb-mini-jelly"><div className="bb-jelly-title"><span>✦ YOUR LITTLE BUDDY</span><strong>{fullness>=85?'Feeling great!':fullness>=50?'Doing alright':'Needs a little love'}</strong></div><iframe title="Interactive slime companion — click or pet" ref={ref} src="/jelly/index.html?embed=compact" onLoad={()=>ref.current?.contentWindow?.postMessage({type:'breakbite-set-fullness',value:fullness},'*')}/><div className="bb-jelly-meter"><span style={{width:`${fullness}%`}}/></div><small>Pet Jelly or check in after a meal ♡</small><button onClick={openHome}>Your meal check-ins ↗</button></section>;
}
export function TodayMeals({date,assignments,completed,onToggle,onChoose,onOpen}){
  return <section className="bb-today-section"><div className="bb-section-head"><div><span className="bb-kicker">A LITTLE MOMENT TO EAT ✳</span><h2>Your three daily meals</h2><p>{niceDate(date)} · Simply having a meal counts. No calories or protein goals.</p></div><span className="bb-checkin-counter">{MEAL_TYPES.filter(m=>completed[`${date}:${m}`]).length}/3 checked in</span></div><div className="bb-today-grid">{MEAL_TYPES.map((meal,i)=>{
    const recipe=RECIPES.find(r=>r.id===assignments?.[date]?.[meal]);const done=!!completed[`${date}:${meal}`];
    return <article className={`bb-today-card bb-today-${i} ${done?'bb-today-done':''}`} key={meal}><div className="bb-today-top"><span className="bb-meal-symbol">{['☀','♨','☾'][i]}</span><strong>{meal}</strong><label className="bb-done-control"><input type="checkbox" checked={done} onChange={()=>onToggle(date,meal)}/><span>{done?'Done':'Ate'}</span></label></div><div className="bb-today-dish">{recipe?<button onClick={()=>onOpen(recipe.id)}><img src={recipeImg(recipe)} alt=""/><span><b>{recipe.name}</b><small>{recipe.minutes} min · View recipe</small></span></button>:<div className="bb-today-empty">{done?'Nice! You checked in.':'No dish selected yet — any meal counts.'}</div>}</div><button className="bb-choose" onClick={()=>onChoose(meal)}>{recipe?'Change dish':'Find a recipe'} →</button></article>;
  })}</div></section>;
}
export function Prefs({settings,onChange,onReset}){
  return <div className="bb-route bb-settings"><div className="bb-page-heading"><div><span className="bb-kicker">JUST THE WAY YOU LIKE IT</span><h1>A few little <em>preferences.</em></h1><p>Set typical meal times for your schedule. Your data stays in this browser.</p></div></div><div className="bb-settings-cards"><section><h2>Meal times</h2><p>Used when you add a dish to your schedule.</p>{MEAL_TYPES.map(m=><label key={m} className="bb-settings-row"><strong>{m}</strong><input type="time" value={settings[m]} onChange={e=>onChange({...settings,[m]:e.target.value})}/></label>)}</section><section><h2>About Break & Bite</h2><p>Everyday meals, not perfect nutrition. Recipes and calendar entries are stored locally on your device.</p><p>Jelly responds to check-ins. It is a playful companion, not a medical or nutrition score.</p><button className="bb-reset" onClick={onReset}>Reset demo data</button></section></div></div>;
}
