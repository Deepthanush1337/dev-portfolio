const $ = id => document.getElementById(id);
const icon = name => '<svg aria-hidden="true"><use href="/leetcode/icons.svg#'+name+'"></use></svg>';
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML=icon(el.dataset.icon));
const modules=roadmap.modules, baseline=roadmap.baseline;
const all=[...modules.flatMap(m=>m.items),...baseline];
const byId=new Map(all.map(p=>[p.id,p]));
const key='algo-atlas-roadmap-v1';
const cloud=window.studyCloud;
const solved=new Set(), bookmarks=new Set(), initial=new Set(baseline.map(p=>p.id));
const pending=[];
let ready=false, queue=Promise.resolve(), snapshot=[];
function showProgress(){
  solved.clear();bookmarks.clear();
  if(ready)initial.forEach(id=>solved.add(id));
  for(const {id,field,value} of [...snapshot,...pending]){
    if(!byId.has(id))continue;
    const set=field==='solved'?solved:bookmarks;
    if(value)set.add(id);else set.delete(id);
  }
  const focused=document.activeElement;
  const id=focused?.closest('.row')?.dataset.id;
  render();
  if(id)$('rows').querySelector('[data-id="'+id+'"] '+focused.localName)?.focus({preventScroll:true});
}
function sync(action,changes=[]){
  queue=queue.then(async()=>{
    try{
      await cloud.task(async()=>{
        const result=await cloud.request({page:'atlas',action,changes});
        snapshot=result.progress;ready=true;
        $('storage').textContent='Private study database';
      });
    }catch(err){
      $('storage').textContent=err.message;
      if(action==='toggle')alert('Could not confirm this change. Reload and check the problem before trying again.');
    }finally{
      if(action==='toggle')pending.splice(pending.indexOf(changes[0]),1);
      showProgress();
    }
  });
  return queue;
}
function importLegacy(state){
  const changes=[];
  for(const field of ['solved','bookmarks']){
    if(!Array.isArray(state?.[field]))continue;
    const ids=new Set(state[field]);
    for(const id of byId.keys()){
      const value=ids.has(id);
      if(value!==(field==='solved'&&initial.has(id)))changes.push({id,field,value});
    }
  }
  return sync(changes.length?'import':'read',changes);
}
let selected=0, status='all';
const groups=[{key:'all',label:'All problems',icon:'library',items:all},...modules.map((m,i)=>({key:String(i),label:m.title,code:m.code,items:m.items})),{key:'base',label:'Starting record',icon:'book-open',items:baseline}];
const escapeHtml = text => String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function switchGroup(key){
  selected=key; status='all'; $('search').value=''; $('level').value=''; render();
}
function render(){
  const query=$('search').value.trim().toLowerCase();
  const saved=selected==='saved', searching=!!query&&!saved;
  const group=groups.find(g=>g.key===String(selected));
  const module=modules[selected];
  const activeKey=searching?'all':String(selected);
  const total=solved.size, pct=Math.round(total/2);
  $('percent').textContent=ready?pct+'%':'—'; $('bar').style.width=pct+'%';
  $('bar').parentElement.setAttribute('aria-valuenow',total);
  $('solved').textContent=ready?total:'—';$('finished').textContent=!ready?'—':modules.filter(m=>m.items.every(p=>solved.has(p.id))).length;
  $('module-list').innerHTML=groups.map(g=>'<button class="topic '+(activeKey===g.key?'active':'')+'" data-group="'+g.key+'" aria-pressed="'+(activeKey===g.key)+'">'+(g.icon?icon(g.icon):'<code>'+g.code.padStart(2,'0')+'</code>')+'<span>'+escapeHtml(g.label)+'</span><span class="qty">'+g.items.length+'</span></button>').join('');
  $('module-pick').innerHTML=[...groups,{key:'saved',label:'Bookmarks'}].map(g=>'<option value="'+g.key+'">'+escapeHtml(g.label)+'</option>').join('');
  $('module-pick').value=activeKey;
  $('roadnav').classList.toggle('current',!saved);$('savednav').classList.toggle('current',saved);
  const source=saved?all.filter(p=>bookmarks.has(p.id)):searching?all:group.items;
  $('section-meta').textContent=searching?'PROBLEM LIBRARY':saved?'PERSONAL COLLECTION':module?'MODULE '+module.code.padStart(2,'0'):'PROBLEM LIBRARY';
  $('section-title').textContent=searching?'Search results':saved?'Bookmarks':group.label;
  $('desc').textContent=searching?'Searching across all 200 problems.':saved?'Problems you saved for another practice session.':module?module.description:selected==='base'?'The 44 accepted problems from your starting record.':'Every module and your starting record in one checklist.';
  const matches=source.filter(p=>(!query||p.title.toLowerCase().includes(query)||String(p.id).includes(query.replace(/^#/,'')))&&(!$('level').value||p.level===$('level').value)&&(status==='all'||(status==='done')===solved.has(p.id)));
  $('count').textContent=matches.length+' '+(matches.length===1?'problem':'problems');
  document.querySelectorAll('[data-status]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.status===status));
  $('rows').innerHTML=matches.map(p=>{
    const done=solved.has(p.id),starred=bookmarks.has(p.id),title=escapeHtml(p.title);
    return '<div class="row '+(done?'done':'')+'" data-id="'+p.id+'"><input type="checkbox" aria-label="Solved: '+title+'" '+(done?'checked':'')+'><span class="id">#'+p.id+'</span><a class="problem" href="'+p.url+'" target="_blank" rel="noopener">'+title+'</a><span class="pill '+(p.level||'record')+'">'+(p.level||'Baseline')+'</span><button class="iconbutton '+(starred?'on':'')+'" aria-label="Bookmark '+title+'" aria-pressed="'+starred+'">'+icon('bookmark')+'</button></div>';
  }).join('')||'<p class="empty">'+(saved&&!source.length?'Use the bookmark beside a problem to save it here.':'No matching problems. Try another filter or search.')+'</p>';
  $('review').innerHTML=module&&!searching?'<div class="review">'+icon('lightbulb')+'<div><b>Module review</b><br>'+escapeHtml(module.review)+'</div></div>':'';
}
$('module-list').onclick=e=>{const btn=e.target.closest('[data-group]');if(btn){switchGroup(btn.dataset.group);$('module-list').querySelector('.active')?.focus({preventScroll:true});}};
$('module-pick').onchange=e=>switchGroup(e.target.value);
$('savednav').onclick=()=>switchGroup('saved');
$('roadnav').onclick=()=>switchGroup(0);
$('resume').onclick=()=>{
  const i=modules.findIndex(m=>m.items.some(p=>!solved.has(p.id)));
  switchGroup(i<0?'all':i);
  const row=$('rows').querySelector('.row:not(.done) .problem')||$('rows').querySelector('.problem');
  row?.focus({preventScroll:true}); row?.scrollIntoView({block:'center'});
};
$('search').oninput=render; $('level').onchange=render;
document.querySelector('.tabs').onclick=e=>{if(e.target.dataset.status){status=e.target.dataset.status;render();}};
function toggleRow(e,collection,selector){
  const target=e.target.closest(selector);
  if(!target)return;
  const row=target.closest('.row'),id=Number(row.dataset.id);
  const previous=[...$('rows').children].indexOf(row);
  if(!cloud.require()||!ready){render();return}
  const change={id,field:collection===solved?'solved':'bookmarks',value:!collection.has(id)};
  pending.push(change);
  showProgress();
  sync('toggle',[change]);
  const next=$('rows').querySelector('[data-id="'+id+'"] '+selector)||$('rows').children[Math.min(previous,$('rows').children.length-1)]?.querySelector(selector);
  (next||$('search')).focus({preventScroll:true});
  $('announcement').textContent=byId.get(id).title+' · '+(collection===solved?(collection.has(id)?'marked solved':'marked to do'):(collection.has(id)?'bookmarked':'bookmark removed'));
}
$('rows').onchange=e=>toggleRow(e,solved,'input');
$('rows').onclick=e=>toggleRow(e,bookmarks,'.iconbutton');
render();
cloud.ready.then(async owner=>{
  if(!owner)return;
  let legacy;
  try{legacy=JSON.parse(localStorage.getItem(key))}catch{}
  await importLegacy(legacy);
  if(!legacy)importPreviousProgress();
}).catch(()=>{$('storage').textContent='Sign-in unavailable. Retry sync.'});
window.addEventListener('focus',()=>{if(ready)sync('read')});
window.addEventListener('beforeunload',event=>{if(pending.length)event.preventDefault()});

// Import this browser's saved checklist once when the roadmap moves origins.
function importPreviousProgress(){
  if(location.origin!=='https://study.deepthanush.io')return;
  try {if(localStorage.getItem(key)!==null)return;} catch {return;}
  const previousOrigin='https://dsa.deepthanush.io';
  const frame=document.createElement('iframe');
  frame.hidden=true;
  frame.title='Previous roadmap progress';
  frame.src=previousOrigin+'/_roadmap-progress';
  function cleanup(){
    window.removeEventListener('message',receive);
    frame.remove();
    clearTimeout(timer);
  }
  function receive(event){
    if(event.origin!==previousOrigin||event.source!==frame.contentWindow||event.data?.type!=='atlas-progress')return;
    try {
      const state=event.data.state;
      if(localStorage.getItem(key)===null&&Array.isArray(state?.solved)&&Array.isArray(state?.bookmarks)){
        localStorage.setItem(key,JSON.stringify({solved:state.solved.filter(id=>byId.has(id)),bookmarks:state.bookmarks.filter(id=>byId.has(id))}));
        importLegacy(state);
      }
    } catch {} finally {cleanup();}
  }
  const timer=setTimeout(cleanup,10000);
  window.addEventListener('message',receive);
  document.body.append(frame);
}

// Draw the altitude mesh in normalized terrain coordinates so it scales with the card.
function drawTerrain(){
  const canvas=$('terrain'),w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(devicePixelRatio,2);
  canvas.width=w*scale;canvas.height=h*scale;
  const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
  const mobile=w<560, left=mobile?-.07*w:.34*w, span=w-left, peakX=left+span*.67, sky=mobile?.47*h:0;
  const scene=h-sky;
  const glow=ctx.createRadialGradient(peakX,sky+.37*scene,0,peakX,sky+.37*scene,.8*span);
  glow.addColorStop(0,'#543223');glow.addColorStop(.56,'#29211c');glow.addColorStop(1,'#1c1b19');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#edb28255';
  for(let i=0;i<110;i++){let x=((i*173.381)%997)/997*w,y=((i*131.28)%523)/523*h;ctx.fillRect(x,y,1,1);}
  const sunR=scene*.18;ctx.fillStyle='#ffb27e';ctx.beginPath();ctx.arc(peakX,sky+scene*.32,sunR,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#edaa7030';ctx.beginPath();ctx.arc(peakX,sky+scene*.32,sunR+6,0,Math.PI*2);ctx.stroke();
  const cols=78,depth=31;
  function point(i,j){
    const x=i/cols*1.2-.1,z=j/depth;
    const ridge=Math.exp(-Math.pow((x-.66+.13*z)/(.109+.06*z),2))*.49+Math.exp(-Math.pow((x-.91-.06*z)/.18,2))*.38+Math.exp(-Math.pow((x-.28+.08*z)/.17,2))*.28;
    const noise=Math.sin(x*51+z*12)*.029+Math.sin(x*26-z*8)*.035+Math.cos(x*82-z*17)*.014;
    return [left+span*x,sky+scene*(.80+.52*z-(ridge+noise)*(1-.63*z)+Math.sin(x*12-z*9)*.052)];
  }
  for(let j=0;j<depth;j++){
    const a=Array.from({length:cols+1},(_,i)=>point(i,j)),b=a.map((_,i)=>point(i,j+1)),z=j/depth;
    ctx.beginPath();a.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));[...b].reverse().forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath();ctx.fillStyle='rgb('+Math.round(75-48*z)+','+Math.round(46-21*z)+','+Math.round(31-7*z)+')';ctx.fill();
    ctx.strokeStyle='rgba(241,145,81,'+(.67-.34*z)+')';ctx.lineWidth=.75;ctx.beginPath();
    a.forEach(([x,y],i)=>{if(i){ctx.moveTo(...a[i-1]);ctx.lineTo(x,y);}ctx.moveTo(x,y);ctx.lineTo(...b[i]);});ctx.stroke();
  }
}
new ResizeObserver(drawTerrain).observe($('terrain'));

