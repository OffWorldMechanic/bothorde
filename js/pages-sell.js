/* sell.html page script (moved out of the inline <script> so script-src can drop 'unsafe-inline'). */
BH.layout('sell');
gate.innerHTML='<b>Selling your own bots is coming soon.</b> Join the list and we\'ll tell you when Designer sign-ups open. You can try the preview form below: it stays in this browser.<div id="gateForm" style="margin-top:12px"></div>';BH.earlyForm(document.getElementById('gateForm'),{source:'sell',cta:'Join the list',extra:()=>({interest:'seller'})});
let L=BH.LS.get('listings',null);
if(!L){L=[];}
let iconData='';
function money(x){return '$'+(Number(x)||0).toFixed(2);}
function split(){const p=Math.max(0,parseFloat(pr.value)||0);split_.innerHTML=`Buyer pays <b>${money(p)}</b> · You get <b>${money(p*.75)}</b> (75%) · BotHorde <b>${money(p*.25)}</b> (25%)`;}
const split_=document.getElementById('split');pr.oninput=split;split();
ds.oninput=()=>cnt.textContent=ds.value.length+'/140';
ic.onchange=()=>{const f=ic.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{iconData=r.result;prev.src=iconData;prev.style.display='block';};r.readAsDataURL(f);};
const esc=BH.esc, safeSrc=u=>esc(BH.safeImg(u||''));
function draw(){
  ls.innerHTML=L.length?L.map((x,i)=>`<div class="li"><div class="ic">${x.img&&safeSrc(x.img)?`<img src="${safeSrc(x.img)}" alt="">`:BH.robot({name:x.n,topic:x.topic||['home','work','creative'][i%3],rarity:'common',art:{c1:['#ff7a00','#1f8bff','#ff2d95'][i%3],c2:['#ffd400','#7a1fff','#19e3ff'][i%3],eye:'#19e3ff'}},'li'+i)}</div>
   <div><h3>${esc(x.n)}</h3><div class="meta">${esc((Object.prototype.hasOwnProperty.call(BH.CATS,x.cat)?BH.CATS[x.cat]:BH.CATS.bots).name)} · ${money(x.p)} · you earn ${money(x.p*.75)}${x.sample?' · sample':''}</div></div>
   <div><span class="state ${x.s==='live'?'live':'pending'}">${x.s==='live'?'Live':'Pending review'}</span> <button class="btn small ghost" data-rm="${i}" aria-label="Remove ${esc(x.n)}">Remove</button></div></div>`).join(''):'<div class="empty">No listings yet.</div>';
}
ls.onclick=e=>{const b=e.target.closest('[data-rm]');if(!b)return;L.splice(+b.dataset.rm,1);BH.LS.set('listings',L);draw();BH.toast('Listing removed');};
sf.onsubmit=e=>{e.preventDefault();
  if(!nm.value.trim()){BH.toast('Give your bot a name');nm.focus();return;}
  if(!(parseFloat(pr.value)>=1)){BH.toast('Minimum price is $1');return;}
  L.unshift({n:nm.value.trim(),p:parseFloat(pr.value),s:'pending',cat:cat.value,fig:fg.value,img:iconData.length<150000?iconData:''});
  BH.LS.set('listings',L);draw();sf.reset();prev.style.display='none';iconData='';split();cnt.textContent='0/140';BH.toast('Preview only: nothing was uploaded');};
draw();
