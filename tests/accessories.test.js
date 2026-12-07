import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

// Exercise the actual iframe renderer and its message bridge without a DOM.
const source=readFileSync(new URL('../public/jelly/src/main.js',import.meta.url),'utf8');
function loadJelly(){
  let root;
  const parent={};
  const document={body:{classList:{add(){}}},getElementById(){return null;},addEventListener(){},removeEventListener(){}};
  const window={parent,innerWidth:800,addEventListener(){},removeEventListener(){}};
  function Component(){}
  Component.prototype.setState=function(next){this.state={...this.state,...next};};
  const React={Component,createElement:(type,props,...children)=>({type,props:props||{},children})};
  vm.runInNewContext(source,{React,ReactDOM:{render(node){root=node;}},document,window,location:{search:'?embed=compact&quiet=1'},URLSearchParams,performance:{now:()=>1000},requestAnimationFrame:()=>1,cancelAnimationFrame(){}});
  const app=new root.type({});app.componentDidMount();
  function send(accessories,fullness=50){app.bridgeMessage({source:parent,data:{type:'breakbite-set-fullness',value:fullness,color:'violet',accessories}});app.state.pose={...app.state.pose,fullness,hunger:fullness===0?'faint':fullness===25?'hungry':'peckish'};}
  function find(node,predicate){if(!node)return null;if(Array.isArray(node)){for(const child of node){const match=find(child,predicate);if(match)return match;}return null;}if(typeof node!=='object')return null;if(predicate(node))return node;if(typeof node.type==='function')return find(node.type({...node.props,children:node.children}),predicate);return find(node.children,predicate);}
  function body(){return find(app.render(),n=>n.props?.id==='jelly-body-group');}
  function has(id){return !!find(body(),n=>n.props?.['data-accessory']===id);}
  return {send,has,app};
}
const all={mouth:'pearly-smile',eyes:'star-lashes',face:'round-glasses',head:'cozy-beanie'};
test('equipping all four items renders them within the moving Jelly body',()=>{const j=loadJelly();j.send(all);for(const id of Object.values(all))assert.equal(j.has(id),true,id);});
test('removing a single item removes only its SVG layer',()=>{const j=loadJelly();j.send(all);j.send({...all,face:''});assert.equal(j.has('round-glasses'),false);for(const id of [all.mouth,all.eyes,all.head])assert.equal(j.has(id),true,id);});
test('melted Jelly retains its original appearance without accessories',()=>{const j=loadJelly();j.send(all,0);for(const id of Object.values(all))assert.equal(j.has(id),false,id);j.send(all,50);for(const id of Object.values(all))assert.equal(j.has(id),true,id);});
