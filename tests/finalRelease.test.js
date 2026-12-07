import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRewards,REWARDS} from '../src/rewards.js';
import {ACCESSORY_SHOP,availableGems,purchaseAccessory} from '../src/accessoryShop.js';
import {buildDayPlan,overlaps} from '../src/mealSuggestions.js';
import {CALENDAR_START,CALENDAR_END} from '../src/calendarRange.js';
const date='2026-12-06',empty={unlocked:[],equipped:{}};
test('Fresh final release earns exactly one pair of lashes after three meals, not before',()=>{
 const lashes=ACCESSORY_SHOP.find(i=>i.id==='star-lashes');
 for(const checkins of [{},{Breakfast:true},{Breakfast:true,Lunch:true}]){
  const earned=buildRewards({[date]:checkins},date).crystals;
  assert.ok(availableGems(earned,empty)<lashes.price);
  assert.equal(purchaseAccessory(empty,lashes.id,earned),empty);
 }
 const earned=buildRewards({[date]:{Breakfast:true,Lunch:true,Dinner:true}},date).crystals;
 assert.equal(earned,lashes.price);const bought=purchaseAccessory(empty,lashes.id,earned);
 assert.deepEqual(bought.unlocked,[lashes.id]);assert.equal(availableGems(earned,bought),0);
 assert.equal(purchaseAccessory(bought,lashes.id,earned),bought);
});
test('Two initial freezes protect two missed days; third earned at a weekly milestone',()=>{
 assert.equal(REWARDS.startingIce,2);assert.equal(REWARDS.maxIce,3);
 const r=buildRewards({'2026-12-01':{Breakfast:true},'2026-12-04':{Breakfast:true}},'2026-12-04');
 assert.equal(r.ice,0);assert.equal(r.streak,2);assert.equal(r.days['2026-12-02'].status,'frozen');assert.equal(r.days['2026-12-03'].status,'frozen');
});
test('Calendar and planner share 06:00–23:00 and reserve late dinner, cleanup and evening routine',()=>{
 assert.equal(CALENDAR_START,6);assert.equal(CALENDAR_END,23);
 const p=buildDayPlan([],date,{Dinner:'22:00'},{cleanUp:true,eveningRoutine:true,eveningCustomTime:true,eveningTime:'22:40',eveningMinutes:20});
 assert.equal(p.meals[2].start,'22:00');assert.equal(p.buffers.find(b=>b.title==='Evening routine').end,'23:00');
 for(let i=0;i<p.entries.length;i++)for(let j=i+1;j<p.entries.length;j++)assert.equal(overlaps(p.entries[i],p.entries[j]),false);
});
