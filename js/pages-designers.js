/* designers.html page script (moved out of the inline <script> so script-src can drop 'unsafe-inline'). */
BH.layout('designers');
const st=document.getElementById('dstate');
function draw(){const d=BH.LS.get('designer',null);
 st.innerHTML=d?`<h3 style="margin-top:0">You're on the Designer list ✅</h3><p><b>${BH.esc(d.name||'')}</b></p><p class="fine">${d.icon?'Icon Bot (free) will be waiting in your deck when designer accounts open.':'You can add Icon Bot any time. It is free for designers.'}</p><a class="btn" href="index.html#explore">Browse the horde</a>`
 :`<h3 style="margin-top:0">Why design for BotHorde?</h3><ul class="incl"><li>You keep 75% of every sale</li><li>Founding Designer badge for early approved designers</li><li>A weekly Designer Pick spot on the 3D ring</li><li>Icon Bot is free with your designer account</li><li>Every bot is reviewed, so buyers trust the shop</li></ul>`;}
draw();
document.getElementById('df').onsubmit=e=>{e.preventDefault();
 const em=document.getElementById('de').value.trim(),n=document.getElementById('dn').value.trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em))return BH.toast('Please enter a valid email');
 if(!n)return BH.toast('Add a designer name');
 BH.waitlistAdd({email:em,source:'designers',interest:'designer',designer_name:n,kinds:document.getElementById('dsp').value.slice(0,200)});
 BH.LS.set('designer',{name:n,icon:document.getElementById('dicon').checked});BH.toast("You're on the Designer list");draw();};
