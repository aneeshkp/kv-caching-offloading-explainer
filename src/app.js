const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const NS='http://www.w3.org/2000/svg';
const reduce=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let codeN=0;
function code(title,y){const id='code'+(++codeN);return '<div class="codehead"><span>'+title+'</span><button class="copy" type="button" data-copy="'+id+'">Copy</button></div><pre id="'+id+'">'+esc(y)+'</pre>';}
document.addEventListener('click',e=>{const b=e.target.closest('button.copy[data-copy]');if(!b)return;const pre=$(b.dataset.copy);if(!pre)return;
 const done=()=>{b.textContent='Copied';setTimeout(()=>b.textContent='Copy',1400);};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(pre.textContent).then(done,()=>{});});
function seg(id,fn){const g=$(id);const bs=[...g.querySelectorAll('button')];
 bs.forEach(b=>b.addEventListener('click',()=>{bs.forEach(x=>x.setAttribute('aria-checked',x===b?'true':'false'));fn(b.dataset.m);}));
 const on=bs.find(b=>b.getAttribute('aria-checked')==='true')||bs[0];fn(on.dataset.m);}
const COL={A:'#ff2e7e',B:'#7fb6c8',C:'#f5a623'};

/* theme */
(()=>{const b=$('theme'),r=document.documentElement;const set=t=>{r.dataset.theme=t;b.textContent=t==='dark'?'Light':'Dark';};
 b.addEventListener('click',()=>set(r.dataset.theme==='dark'?'light':'dark'));set(r.dataset.theme||'dark');})();

/* hero chunks */
(()=>{const g=$('hblk');const fill=[['A','A','B','C','A','B','C','A'],['A','B','C','A','B','C',null,null,'A','B','C',null],['A','B','C','A','B','C','A','B','C','A',null,'B','C','A','B',null]];
 const xs=[28,263,498];let h='';
 fill.forEach((arr,t)=>arr.forEach((k,i)=>{const x=xs[t]+(i%4)*40,y=104+Math.floor(i/4)*34;
  h+='<rect x="'+x+'" y="'+y+'" width="34" height="26" rx="5" fill="'+(k?COL[k]:'var(--line)')+'" opacity="'+(k?1:.5)+'"/>';}));
 g.innerHTML=h;})();

/* 1. building blocks */
(()=>{const box=$('blk'),d=$('blkd');
 BLOCKS.forEach((b,i)=>{const t=document.createElement('button');t.type='button';t.setAttribute('role','tab');t.id='blk'+i;t.className=b.layer;
  t.innerHTML='<i>'+(i+1)+'</i>'+b.name+'<small>'+b.sub+'</small><em>'+b.lt+'</em>';
  t.addEventListener('click',()=>show(i));box.appendChild(t);});
 function show(i){const b=BLOCKS[i];[...box.children].forEach((x,j)=>x.setAttribute('aria-selected',j===i?'true':'false'));
  d.setAttribute('aria-labelledby','blk'+i);
  d.innerHTML='<span class="tag '+b.layer+'">'+b.lt+'</span><span class="tag">block '+(i+1)+' of '+BLOCKS.length+'</span><h3 style="margin-top:8px">'+b.name+'</h3><p>'+b.what+'</p>'+
  '<div class="two"><div><h4>Upstream vLLM and llm-d</h4><p>'+b.up+'</p><h4>Downstream Open Data Hub</h4><p>'+b.dn+'</p>'+
  (i<BLOCKS.length-1?'<button class="btn" type="button" id="blknext" style="margin-top:8px">Next block: '+BLOCKS[i+1].name+'</button>':'<a class="btn p" href="#tiers" style="margin-top:8px">Now watch the tiers</a>')+
  '</div><div>'+code(b.yt,b.yaml)+'</div></div>';
  const n=$('blknext');if(n)n.addEventListener('click',()=>{show(i+1);box.children[i+1].focus();});}
 show(0);})();

/* 2. tier animation */
const TIERSIM=(()=>{
 const CAP={gpu:8,cpu:12,fs:18};
 const ids=(r,a,b)=>{const o=[];for(let i=a;i<=b;i++)o.push(r+i);return o;};
 const req=id=>id[0],idx=id=>+id.slice(1);
 function evict(slots,need,keep,age){
  const free=slots.filter(x=>!x).length;let n=need-free;const out=[];if(n<=0)return out;
  const cand=slots.filter(x=>x&&req(x)!==keep).sort((a,b)=>(age.indexOf(req(a))-age.indexOf(req(b)))||(idx(b)-idx(a)));
  for(const x of cand){if(n<=0)break;slots[slots.indexOf(x)]=null;out.push(x);n--;}
  return out;}
 function add(slots,list){list.forEach(x=>{if(slots.includes(x))return;const i=slots.indexOf(null);if(i>=0)slots[i]=x;else slots.push(x);});}
 function snap(s){return{gpu:s.gpu.slice(),cpu:s.cpu.slice(),fs:s.fs.slice()};}
 function run(cpuOn,fsOn){
  fsOn=cpuOn&&fsOn;
  const s={gpu:Array(CAP.gpu).fill(null),cpu:Array(CAP.cpu).fill(null),fs:Array(CAP.fs).fill(null)};
  const steps=[];
  const push=(o)=>steps.push(Object.assign(snap(s),o));
  const ev=(parts)=>parts.filter(Boolean).join(' · ');
  push({name:'Layout',active:null,hits:[],stat:'',
   title:cpuOn?(fsOn?'Three tiers on one pod':'GPU plus a CPU tier'):'Offloading off',
   text:cpuOn?(fsOn?'This pod runs <code>TieringOffloadingSpec</code>: the CPU tier is primary and the only one that touches the GPU; the fs tier sits behind it. Turn off the storage tier to get the default <code>CPUOffloadingSpec</code>.':'This pod runs the default <code>CPUOffloadingSpec</code>: one CPU tier in pinned host memory.'):'This is plain vLLM prefix caching. Cached blocks live only in GPU memory, and once they are evicted they are gone.',
   ev:''});
  // A prefills
  const A6=ids('A',1,6);add(s.gpu,A6);if(cpuOn)add(s.cpu,A6);if(fsOn)add(s.fs,A6);
  push({name:'A prefills',active:'A',hits:[],stat:'Computed 6 chunks on the GPU',
   title:'Conversation A sends a 6-chunk prompt',
   text:'The GPU computes all six chunks. '+(cpuOn?'With the default <code>store_trigger: on_compute</code>, each finished chunk is queued for a copy to CPU memory, and the copies start at the beginning of the next step, overlapping with compute. Nothing waits for the GPU to run out of room. ':'')+(fsOn?'When a chunk lands in CPU, the tiering manager cascades it to the fs tier, where background threads write it as <code>&lt;hash&gt;.bin</code> under <code>root_dir</code>.':''),
   ev:ev(['BlockStored ×6 medium=GPU',cpuOn&&'BlockStored ×6 medium=CPU',fsOn&&'BlockStored ×6 medium=STORAGE (with enable_kv_events)'])});
  // B
  let age=['A'];const B5=ids('B',1,5);
  const gB=evict(s.gpu,5,'B',age);add(s.gpu,B5);let cB=[];if(cpuOn){cB=evict(s.cpu,5,'B',age);add(s.cpu,B5);}if(fsOn)add(s.fs,B5);
  push({name:'B arrives',active:'B',hits:[],stat:'Computed 5 chunks · GPU freed '+gB.join(', '),
   title:'B needs room, so the GPU frees A, tail first',
   text:'A has finished, so its blocks are cached but free. B\'s 5-chunk prompt needs space, and vLLM frees a finished request\'s blocks from the tail: '+gB.join(', ')+'. '+(cpuOn?'Nothing is lost: copies are already in the CPU tier, and B is copied there too ('+s.cpu.filter(Boolean).length+' of '+CAP.cpu+' slots).':'Those chunks are gone. If A comes back, they have to be computed again.'),
   ev:ev(['BlockRemoved ×'+gB.length+' medium=GPU','BlockStored ×5 medium=GPU',cpuOn&&'BlockStored ×5 medium=CPU',fsOn&&'BlockStored ×5 medium=STORAGE'])});
  // C
  age=['A','B'];const C5=ids('C',1,5);
  const gC=evict(s.gpu,5,'C',age);add(s.gpu,C5);let cC=[];if(cpuOn){cC=evict(s.cpu,5,'C',age);add(s.cpu,C5);}if(fsOn)add(s.fs,C5);
  push({name:'C arrives',active:'C',hits:[],stat:'Computed 5 chunks · GPU freed '+gC.join(', ')+(cC.length?' · CPU evicted '+cC.join(', '):''),
   title:cpuOn?'C arrives and the CPU tier fills up too':'C arrives and pushes out the rest of A',
   text:'The GPU frees A\'s last chunks and then B\'s tail: '+gC.join(', ')+'. '+(cpuOn?'The CPU tier is full as well. Its LRU policy evicts chunks that no running request holds, oldest request first and tail before head: '+cC.join(', ')+'. '+(fsOn?'They are still on storage.':'Without a storage tier, '+cC.join(', ')+' now exist nowhere.'):''),
   ev:ev(['BlockRemoved ×'+gC.length+' medium=GPU','BlockStored ×5 medium=GPU',cpuOn&&('BlockRemoved ×'+cC.length+' medium=CPU'),cpuOn&&'BlockStored ×5 medium=CPU',fsOn&&'BlockStored ×5 medium=STORAGE'])});
  // A returns: lookup and promotion
  age=['B','C','A'];const A8=ids('A',1,8);
  let gpuHit=0;while(gpuHit<8&&s.gpu.includes(A8[gpuHit]))gpuHit++;
  const cpuHits=[],stHits=[];
  for(let i=gpuHit;i<6;i++){const k=A8[i];if(cpuOn&&s.cpu.includes(k))cpuHits.push(k);else if(fsOn&&s.fs.includes(k))stHits.push(k);else break;}
  let prom=[],cP=[],promFail=false;
  if(stHits.length){const free=s.cpu.filter(x=>!x).length+s.cpu.filter(x=>x&&req(x)!=='A').length;
   if(free>=stHits.length){cP=evict(s.cpu,stHits.length,'A',age);add(s.cpu,stHits);prom=stHits.slice();}else promFail=true;}
  const hitAll=cpuHits.concat(prom);
  push({name:'A comes back',active:'A',hits:hitAll,stat:'GPU prefix hits: '+gpuHit+' · CPU hits: '+cpuHits.length+' · promoted from storage: '+prom.length+(cP.length?' · CPU evicted '+cP.join(', '):''),
   title:'A returns with its next turn: the same 6 chunks plus 2 new ones',
   text:'vLLM checks its GPU prefix cache first: nothing of A is left. '+(cpuOn?'Then the connector looks up the following chunks one at a time. ':'')+
    (!cpuOn?'With no offload tier, every chunk of A has to be computed again.':
     fsOn?cpuHits.join(' and ')+' are hits in CPU. '+stHits.join(', ')+' are only on storage, so the lookup reports them as pending and the request waits while they are promoted into CPU. To make room, the CPU evicts '+cP.join(', ')+', which no running request holds. Promotion is all or nothing: had the CPU been unable to take all '+stHits.length+', A would recompute them.':
     cpuHits.join(' and ')+' are hits in CPU. A3 is a miss, and the lookup stops at the first miss, so only '+cpuHits.length+' chunks can be loaded.'),
   ev:ev([fsOn&&'BlockStored ×'+prom.length+' medium=CPU (promotion)',cP.length&&('BlockRemoved ×'+cP.length+' medium=CPU')])||'No events yet: lookups do not publish anything.'});
  // load and compute
  const loaded=hitAll.slice();const computed=A8.filter(k=>!loaded.includes(k));
  const gA=evict(s.gpu,8,'A',age);add(s.gpu,A8);
  let cA=[];const toStore=cpuOn?computed.filter(k=>!s.cpu.includes(k)):[];if(cpuOn){cA=evict(s.cpu,toStore.length,'A',age);add(s.cpu,toStore);}
  if(fsOn)add(s.fs,toStore);
  const summary=cpuOn?(fsOn?'With CPU and storage: '+computed.length+' of 8 chunks computed.':'With CPU only: '+computed.length+' of 8 chunks computed. Turn on the storage tier to compare.'):'No offload: all 8 chunks computed. Turn on the CPU tier to compare.';
  push({name:'Load and finish',active:'A',hits:loaded,stat:'Loaded '+loaded.length+' chunks from CPU · computed '+computed.length+' of 8 on the GPU',
   title:loaded.length?'Load the hits, compute only the rest':'Compute everything again',
   text:'The GPU frees B\'s and C\'s cached blocks to fit A. '+(loaded.length?'The '+loaded.length+' hit chunks are copied from CPU to GPU by DMA, and only '+computed.join(', ')+' are computed. ':'')+(cpuOn?'The newly computed chunks are stored to CPU'+(cA.length?' (evicting '+cA.join(', ')+')':'')+(fsOn?' and cascaded to storage':'')+'. ':'')+'<b>'+summary+'</b>',
   ev:ev(['BlockRemoved ×'+gA.length+' medium=GPU','BlockStored ×8 medium=GPU',cpuOn&&toStore.length&&('BlockStored ×'+toStore.length+' medium=CPU'),cA.length&&('BlockRemoved ×'+cA.length+' medium=CPU'),fsOn&&toStore.length&&('BlockStored ×'+toStore.length+' medium=STORAGE')])});
  return steps;}
 return{run,CAP};})();

(()=>{const svg=$('tsvg');if(!svg)return;const CAP=TIERSIM.CAP;
 const P={gpu:{x:20,w:210,cols:4,t:'GPU HBM',s:'8 chunks'},cpu:{x:270,w:320,cols:6,t:'CPU DRAM',s:'primary tier, 12 chunks'},fs:{x:630,w:330,cols:6,t:'Storage (fs)',s:'secondary tier, shared PVC or NVMe'}};
 const CW=44,CH=30,GAP=6,Y0=78;
 const pos=(t,i)=>[P[t].x+14+(i%P[t].cols)*(CW+GAP),Y0+58+Math.floor(i/P[t].cols)*(CH+GAP)];
 let h='';
 ['A','B','C'].forEach((r,i)=>{h+='<rect class="req" id="rq'+r+'" x="'+(20+i*150)+'" y="14" width="136" height="40" rx="10"/><text class="th" x="'+(36+i*150)+'" y="39">Conversation '+r+'</text>';});
 h+='<text class="ts" x="480" y="32">active request</text><text class="ts" x="480" y="48">lights up here</text>';
 Object.keys(P).forEach(t=>{const p=P[t];h+='<rect class="pan" id="pan'+t+'" x="'+p.x+'" y="'+Y0+'" width="'+p.w+'" height="'+(t==='gpu'?150:200)+'" rx="14"/><text class="th" x="'+(p.x+14)+'" y="'+(Y0+24)+'">'+p.t+'</text><text class="ts" x="'+(p.x+14)+'" y="'+(Y0+42)+'">'+p.s+'</text>';
  for(let i=0;i<CAP[t];i++){const [x,y]=pos(t,i);h+='<rect class="slot" x="'+x+'" y="'+y+'" width="'+CW+'" height="'+CH+'" rx="6"/>';}});
 h+='<path class="ar" d="M230 150 H270"/><path class="ar" d="M590 150 H630"/>';
 h+='<g id="tch"></g><text class="stat" id="tstat" x="20" y="320"></text><text class="ts" x="20" y="344">Pink A, blue B, amber C. An outlined chunk is a cache hit for the current request.</text>';
 h+='<text class="ts" x="20" y="268">GPU eviction: finished requests, tail first</text><text class="ts" x="270" y="300">CPU eviction: LRU, unheld chunks first</text>';
 svg.innerHTML=h;
 const layer=$('tch');const els={};
 let cur=0,steps=[],timer=null;
 const cpuB=$('tcpu'),fsB=$('tfs');
 function compute(){fsB.disabled=!cpuB.checked;steps=TIERSIM.run(cpuB.checked,fsB.checked);}
 const where=(st,id)=>{for(const t of ['gpu','cpu','fs']){const i=st[t].indexOf(id);if(i>=0)return[t,i];}return null;};
 function render(i,prevI){cur=i;const st=steps[i],prev=prevI!=null?steps[prevI]:null;
  ['A','B','C'].forEach(r=>$('rq'+r).classList.toggle('on',st.active===r));
  $('panfs').classList.toggle('off',!(cpuB.checked&&fsB.checked));$('pancpu').classList.toggle('off',!cpuB.checked);
  const seen=new Set();
  ['gpu','cpu','fs'].forEach(t=>st[t].forEach((id,k)=>{if(!id)return;const key=t+':'+id;seen.add(key);const [x,y]=pos(t,k);
   let g=els[key];
   if(!g){g=document.createElementNS(NS,'g');g.setAttribute('class','ch '+id[0]);
    g.innerHTML='<rect width="'+CW+'" height="'+CH+'" rx="6" fill="'+COL[id[0]]+'"/><text x="'+CW/2+'" y="'+(CH/2+4)+'" text-anchor="middle">'+id+'</text>';
    let o=null;
    if(prev){if(t==='cpu'){const a=prev.gpu.indexOf(id),b=prev.fs.indexOf(id);if(st.gpu.includes(id)&&a>=0)o=pos('gpu',a);else if(a>=0)o=pos('gpu',a);else if(b>=0)o=pos('fs',b);else{const c=st.gpu.indexOf(id);if(c>=0)o=pos('gpu',c);}}
     else if(t==='fs'){const a=st.cpu.indexOf(id);if(a>=0)o=pos('cpu',a);}
     else if(t==='gpu'){const a=prev.cpu.indexOf(id);if(a>=0&&st.hits.includes(id))o=pos('cpu',a);}}
    if(!o&&t!=='gpu'){const w2=where(st,id);if(w2&&w2[0]!==t)o=pos(w2[0],w2[1]);}
    if(!o)o=[x,y-24];
    g.style.transform='translate('+o[0]+'px,'+o[1]+'px)';g.style.opacity=reduce?'1':'0';
    layer.appendChild(g);els[key]=g;g.getBoundingClientRect();}
   g.classList.remove('gone');g.style.opacity='1';g.style.transform='translate('+x+'px,'+y+'px)';
   g.classList.toggle('hit',t!=='fs'&&st.hits.includes(id)&&(t==='cpu'||i===steps.length-1));}));
  Object.keys(els).forEach(k=>{if(seen.has(k))return;const g=els[k];delete els[k];g.classList.add('gone');setTimeout(()=>g.remove(),reduce?0:600);});
  $('tstat').textContent=st.stat;
  [...$('tsteps').children].forEach((b,j)=>b.setAttribute('aria-selected',j===i?'true':'false'));
  $('tnarr').innerHTML='<h3>'+(i)+'. '+st.title+'</h3><p>'+st.text+'</p>'+(st.ev?'<div class="ev">KV events: '+esc(st.ev)+'</div>':'');}
 function buildSteps(){const box=$('tsteps');box.innerHTML='';steps.forEach((s,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.textContent=i+'. '+s.name;b.addEventListener('click',()=>{stop();go(i);});box.appendChild(b);});}
 function go(i){const p=cur;render(i,Math.abs(i-p)===1?p:(i>0?i-1:null));}
 function stop(){if(timer){clearInterval(timer);timer=null;}$('tplay').textContent='Play';}
 function play(){if(timer){stop();return;}if(cur>=steps.length-1){Object.keys(els).forEach(k=>{els[k].remove();delete els[k];});render(0,null);}
  $('tplay').textContent='Pause';timer=setInterval(()=>{if(cur>=steps.length-1){stop();return;}go(cur+1);},reduce?2500:3400);}
 $('tplay').addEventListener('click',play);
 $('tnext').addEventListener('click',()=>{stop();if(cur<steps.length-1)go(cur+1);});
 $('tprev').addEventListener('click',()=>{stop();if(cur>0)go(cur-1);});
 const re=()=>{stop();compute();Object.keys(els).forEach(k=>{els[k].remove();delete els[k];});buildSteps();render(Math.min(cur,steps.length-1),null);};
 cpuB.addEventListener('change',re);fsB.addEventListener('change',re);
 compute();buildSteps();render(0,null);
 if(location.hash==='#tiers'&&!reduce)setTimeout(play,700);
 window.addEventListener('hashchange',()=>{if(location.hash==='#tiers'&&!timer&&!reduce)play();});
})();

/* 3. sizing */
(()=>{const m=$('szm'),c=$('szc'),s=$('szs');if(!m)return;
 MODELS.forEach(x=>{const o=document.createElement('option');o.value=x.id;o.textContent=x.name;m.appendChild(o);});
 const fmt=n=>n>=1e6?(n/1e6).toFixed(n>=1e7?0:1)+' M':n>=1e3?Math.round(n/1e3).toLocaleString('en-US')+' K':String(Math.round(n));
 function upd(){const x=MODELS.find(y=>y.id===m.value);const kvb=2*x.l*x.h*x.d*2;const gib=+c.value,tib=+s.value;
  const bytes=gib*2**30,tok=bytes/kvb,conv=tok/50600,lru=Math.floor(bytes/(64*kvb)),stok=tib*2**40/kvb;
  $('szcv').textContent=gib+' GiB';$('szsv').textContent=tib?tib+' TiB':'none';
  $('szout').innerHTML='<h4>'+esc(x.name)+': '+(kvb/1024)+' KiB of KV per token</h4><p class="note">2 × '+x.l+' layers × '+x.h+' KV heads × '+x.d+' head dim × 2 bytes</p>'+
  '<div class="out" style="margin-top:12px"><div><b>'+fmt(tok)+'</b><span>tokens fit in the CPU tier</span></div>'+
  '<div><b>'+Math.floor(conv).toLocaleString('en-US')+'</b><span>50,600-token conversations kept in CPU</span></div>'+
  '<div><b>'+lru.toLocaleString('en-US')+'</b><span><code>lruCapacityPerServer</code> for the router\'s CPU index (64-token blocks)</span></div>'+
  '<div><b>'+(tib?fmt(stok):'0')+'</b><span>tokens on '+(tib?tib+' TiB of':'no')+' storage</span></div></div>'+
  '<h4 style="margin-top:14px">What the pod needs</h4><p><b>Upstream:</b> <code>cpu_bytes_to_use: '+bytes.toLocaleString('en-US').replace(/,/g,'')+'</code>. The tier sits in <code>/dev/shm</code>, so the memory limit must be above '+gib+' GiB plus vLLM\'s own use (the llm-d guide pairs 300 GiB with a 400Gi limit).</p>'+
  '<p><b>Open Data Hub:</b> <code>kvCacheOffloading.cpu: "'+gib+'Gi"</code>. The controller adds '+(Math.round(gib*1.2*10)/10)+' GiB (120%) to <code>/dev/shm</code>; you raise the memory limit.</p>';}
 [m,c,s].forEach(e=>e.addEventListener('input',upd));upd();})();

/* 4. benchmark */
(()=>{const body=$('bbody');if(!body)return;
 $('xover').innerHTML=XOVER.map(r=>'<tr><td data-l="Model">'+r[0]+'</td><td data-l="Prefill">'+r[1]+'</td><td data-l="NVMe">'+r[2]+'</td><td data-l="CephFS">'+r[3]+'</td></tr>').join('');
 seg('bmodel',k=>{const b=BENCH[k];const mx=Math.max(...b.rows.map(r=>r[1]));const best=b.rows.reduce((a,r)=>r[1]>a?r[1]:a,0);
  body.innerHTML='<p class="note" style="margin-top:14px">'+esc(b.name)+' · '+esc(b.hw)+' · requests per second</p><div class="bars">'+
  b.rows.map((r,i)=>'<div class="bar'+(i===0?' base':r[1]===best?' best':'')+'"><span>'+r[0]+'</span><div class="tr"><div class="fl" style="width:'+Math.max(4,r[1]/mx*100)+'%"></div><span class="v">'+r[1].toFixed(2)+' req/s'+(r[2]?' · '+r[2]:'')+'</span></div></div>').join('')+
  '</div><div class="two" style="margin-top:16px"><div class="panel"><h4>Time to first token</h4><p>'+b.ttft+'</p></div><div class="panel"><h4>What it means</h4><p>'+b.note+'</p></div></div>';});})();

/* 5. router scorer */
(()=>{const grid=$('rgrid'),out=$('rout'),pre=$('rpre');if(!grid)return;
 let pods=RPRESETS[0].pods.map(p=>p.slice());
 RPRESETS.forEach((p,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',i===0?'true':'false');
  b.innerHTML=p.name+'<small>'+p.sub+'</small>';b.addEventListener('click',()=>{[...pre.children].forEach(x=>x.setAttribute('aria-checked',x===b?'true':'false'));pods=p.pods.map(q=>q.slice());draw();});pre.appendChild(b);});
 function score(p){let sum=0,n=0;for(const t of p){if(!t)break;sum+=TIERS[t].w;n++;}return{sum:Math.round(sum*1000)/1000,n,s:sum/p.length};}
 function draw(){let h='<div class="rg"><span></span>'+[1,2,3,4,5,6,7,8].map(i=>'<span class="hd">block '+i+'</span>').join('')+'</div>';
  pods.forEach((p,pi)=>{const sc=score(p);h+='<div class="rg"><b>pod '+'ABC'[pi]+'</b>'+p.map((t,bi)=>'<button type="button" class="t'+t+(t&&bi>=sc.n?' dead':'')+'" style="background:'+(t?TIERS[t].c:'')+'" data-p="'+pi+'" data-b="'+bi+'" aria-label="pod '+'ABC'[pi]+' block '+(bi+1)+': '+TIERS[t].n+'. Click to change">'+(t?TIERS[t].n:'none')+'</button>').join('')+'</div>';});
  grid.innerHTML=h;
  const res=pods.map((p,i)=>Object.assign(score(p),{pod:'ABC'[i]})).sort((a,b)=>b.s-a.s);const top=res[0].s;
  out.innerHTML='<h4>Ranking</h4><div class="rk">'+res.map(r=>'<div class="row'+(r.s===top&&top>0?' win':'')+'"><b>pod '+r.pod+': '+r.s.toFixed(2)+'</b><span>'+r.n+' blocks in an unbroken run, weighted '+r.sum+' ÷ 8 blocks</span><div class="tr"><div class="fl" style="width:'+(r.s*100)+'%"></div></div></div>').join('')+'</div>'+
  '<p class="note" style="margin-top:10px">Faded blocks are cached but come after a gap, so they do not count. This scorer is one input: the profile adds queue and KV utilization scores before the picker chooses.</p>';}
 grid.addEventListener('click',e=>{const b=e.target.closest('button[data-p]');if(!b)return;const p=+b.dataset.p,i=+b.dataset.b;pods[p][i]=(pods[p][i]+1)%4;
  [...pre.children].forEach(x=>x.setAttribute('aria-checked','false'));draw();const nb=grid.querySelector('button[data-p="'+p+'"][data-b="'+i+'"]');if(nb)nb.focus();});
 draw();})();

/* 6. config tabs */
(()=>{const t=$('cfgt'),d=$('cfgd');if(!t)return;
 CONFIGS.forEach((c,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.id='cfg'+i;b.textContent=c.name;b.addEventListener('click',()=>show(i));t.appendChild(b);});
 function show(i){const c=CONFIGS[i];[...t.children].forEach((x,j)=>x.setAttribute('aria-selected',j===i?'true':'false'));d.setAttribute('aria-labelledby','cfg'+i);
  d.innerHTML='<p>'+c.text+'</p>'+code(c.name,c.code)+'<p class="note" style="margin-top:8px">Source: '+esc(c.src)+'</p>';}
 show(0);})();

/* 7. tables */
(()=>{const m=$('mtab');if(m)m.innerHTML=METRICS.map(r=>'<tr><td data-l="Metric"><code>'+esc(r[0])+'</code></td><td data-l="Means">'+r[1]+'</td></tr>').join('');
 const g=$('gotchas');if(g)g.innerHTML=GOTCHAS.map(r=>'<div class="card"><h3>'+r[0]+'</h3><p>'+r[1]+'</p></div>').join('');
 const u=$('udtab');if(u)u.innerHTML=UD.map(r=>'<tr><td data-l="Topic"><b>'+r[0]+'</b></td><td data-l="Upstream">'+r[1]+'</td><td data-l="Downstream">'+r[2]+'</td></tr>').join('');})();
