// Společný box a klientský náhled stavby. Geometrii i potvrzení ověřuje server.
import { DILY, PASTI, tvarDilu } from '/shared/games/racing/dily.js';
import { R } from '/shared/games/racing/const.js';
import { stavebniNahled } from '/shared/games/racing/sim.js';

export default class RacingBuild {
  constructor(game) {
    this.game=game; this.rot=0; this.pointer=null; this.volba=null; this.boxOpen=true; this.pastBok=0;
    this.panel=game.f.stavba;
    this.panel.innerHTML='<div class="rc-bhead" data-b="head"></div><div class="rc-build-tools" data-b="tools">' +
      '<button type="button" data-b="boxButton">📦 Změnit dílek</button>' +
      '<button type="button" data-b="left" aria-label="Otočit dílek doleva">↶ Q</button><span data-b="angle"></span>' +
      '<button type="button" data-b="right" aria-label="Otočit dílek doprava">E ↷</button><button type="button" data-b="snap">Ke spoji</button></div>' +
      '<div class="rc-past" data-b="past"></div><div class="rc-build-hint" data-b="hint" role="status"></div>' +
      '<button type="button" class="rc-polozit" data-b="place">Položit dílek</button>';
    this.box=document.createElement('div'); this.box.className='rc-box-overlay hidden';
    this.box.innerHTML='<section class="rc-piece-box" role="dialog" aria-label="Společný box s dílky">' +
      '<div class="rc-box-lid"><span>📦</span><div><small>STAVEBNÍ KOLO <b data-b="round"></b></small><h2>Box s dílky</h2></div><strong data-b="time"></strong></div>' +
      '<p>Vezmi si jeden dílek. Potom ho otoč a přicvakni k trati.</p><div class="rc-box-cards" data-b="cards"></div>' +
      '<div class="rc-box-footer"><span>Jeden dílek pro každého · kdo dřív vybere, ten staví.</span><button type="button" data-b="back">Zpět na trať</button></div></section>';
    game.ctx.hud.appendChild(this.box); this.f={};
    for(const el of [...this.panel.querySelectorAll('[data-b]'),...this.box.querySelectorAll('[data-b]')]) this.f[el.dataset.b]=el;
    this.f.left.onclick=()=>this.rotate(-1); this.f.right.onclick=()=>this.rotate(1);
    this.f.snap.onclick=()=>{this.pointer=null;this.drawState();};
    this.f.boxButton.onclick=()=>{this.boxOpen=true;this.update();};
    this.f.back.onclick=()=>{this.boxOpen=false;this.update();this.f.place.focus();};
    this.f.place.onclick=()=>this.place();
    this.f.cards.onclick=e=>{const b=e.target.closest('[data-card]');if(b&&!b.disabled)game.ctx.send('action',{a:'vyberDil',key:b.dataset.card});};
    this.f.past.onclick=e=>{const b=e.target.closest('[data-bok]');if(b){this.pastBok=Number(b.dataset.bok);this.updatePast();}};
    this.canvas=game.ctx.app.canvas;
    this.move=e=>{if(this.active()){this.pointer={x:e.clientX,y:e.clientY};this.drawState();}};
    this.click=e=>{if(!this.active()||e.button!==0)return;this.move(e);if(e.pointerType==='mouse')this.place();};
    this.canvas.addEventListener('pointermove',this.move);this.canvas.addEventListener('pointerdown',this.click);
  }
  active(){return this.game.view?.jaStavim&&!!this.volba&&!this.boxOpen;}
  rotate(delta){if(this.active()){this.rot=(this.rot+delta+8)%8;this.drawState();}}
  esc(){if(!this.active())return false;this.boxOpen=true;this.update();return true;}
  key(e){
    if(e.type!=='keydown'||e.repeat)return; const k=e.key.toLowerCase();
    if(k==='q'||k==='e'){e.preventDefault();this.rotate(k==='q'?-1:1);}
    if(k==='enter'&&e.target?.tagName!=='BUTTON'){e.preventDefault();this.place();}
  }
  point(){
    const g=this.game;if(!this.pointer)return g.view.kurzor;
    const rect=this.canvas.getBoundingClientRect();
    const sx=(this.pointer.x-rect.left)/rect.width*g.ctx.app.screen.width,sy=(this.pointer.y-rect.top)/rect.height*g.ctx.app.screen.height;
    return{x:(sx-g.world.x)/g.world.scale.x,y:(sy-g.world.y)/g.world.scale.y};
  }
  preview(){const v=this.game.view,k=v.box?.find(k=>k.key===this.volba);return k?stavebniNahled(v.trat,v.kurzor,k.dil,this.rot,this.point()):null;}
  place(){
    if(!this.active()||!this.preview()?.ok)return;
    const v=this.game.view,k=v.box.find(k=>k.key===this.volba),p=this.point();
    this.game.ctx.send('action',{a:'postav',dil:k.dil,rot:this.rot,rev:v.rev,x:p.x,y:p.y,past:v.mojePast,pastT:0.5,pastOff:this.pastBok});
  }
  updatePast(){
    const v=this.game.view,p=PASTI[v.mojePast],sign=v.mojePast+':'+this.pastBok+':'+v.jaStavim;
    if(sign===this.pastSign)return;this.pastSign=sign;this.f.past.replaceChildren();
    if(!p||!v.jaStavim)return;
    const label=document.createElement('span');label.textContent=p.emoji+' '+p.name+' na dílku:';this.f.past.append(label);
    for(const [off,name] of [[-0.45,'vlevo'],[0,'uprostřed'],[0.45,'vpravo']]){
      const b=document.createElement('button');b.type='button';b.dataset.bok=off;b.textContent=name;
      b.classList.toggle('sel',off===this.pastBok);b.setAttribute('aria-pressed',String(off===this.pastBok));this.f.past.append(b);
    }
  }
  update(){
    const v=this.game.view,stavi=v.faze==='stavba';
    const novaVolba = v.mojeVolba !== this.volba;
    const boxBylOtevren = !this.box.classList.contains('hidden');
    if(v.mojeVolba!==this.volba||this.kolo!==v.kolo){this.volba=v.mojeVolba;this.kolo=v.kolo;this.rot=0;this.pointer=null;this.boxOpen=!this.volba;}
    this.panel.classList.toggle('hidden',!stavi);
    this.box.classList.toggle('hidden',!(stavi&&v.jaStavim&&this.boxOpen));
    this.game.ctx.hud.classList.toggle('rc-building',stavi);
    this.f.head.textContent='Kolo '+v.kolo+'/'+v.kolCelkem+' · '+(v.jaStavim?Math.ceil(v.stavbaZbyva/1000)+' s na stavění':'Položeno ✓ · čekáš na ostatní')+' · '+(v.polozili?.length||0)+'/'+(v.cars?.length||0);
    this.f.round.textContent=v.kolo+'/'+v.kolCelkem;this.f.time.textContent=Math.ceil(v.stavbaZbyva/1000)+' s';
    this.f.back.classList.toggle('hidden',!this.volba);this.f.tools.classList.toggle('hidden',!v.jaStavim);this.f.place.classList.toggle('hidden',!v.jaStavim);
    const sign=JSON.stringify(v.box)+':'+this.volba;
    if(sign!==this.boxSign){
      this.boxSign=sign;const focused=document.activeElement?.dataset.card;this.f.cards.replaceChildren();
      for(const k of v.box||[]){
        const b=document.createElement('button'),mine=k.key===this.volba;
        b.type='button';b.dataset.card=k.key;b.disabled=!!k.kdo&&!mine;b.className='rc-piece-card'+(mine?' sel':'');b.innerHTML=dilIkona(k.dil);
        const title=document.createElement('strong'),owner=document.createElement('small');
        title.textContent=DILY[k.dil]?.name||k.dil;owner.textContent=mine?'Tvůj dílek':k.kdo?(k.polozeno?'✓ ':'• ')+k.jmeno:'Vzít z boxu';
        b.append(title,owner);b.setAttribute('aria-pressed',String(mine));this.f.cards.append(b);
        if(k.key===focused&&!b.disabled)b.focus();
      }
    }
    this.updatePast();this.canvas.style.cursor=this.active()?'crosshair':'';this.drawState();
    if (novaVolba && this.active()) this.f.left.focus({ preventScroll: true });
    else if (!boxBylOtevren && !this.box.classList.contains('hidden')) this.f.cards.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }
  drawState(){
    const p=this.preview();this.f.angle.textContent=this.rot*45+'°';this.f.place.disabled=!this.active()||!p?.ok;
    this.f.hint.textContent=!this.game.view.jaStavim?'Další box se otevře v příštím kole.':!this.volba?'Vyber si dílek ze společného boxu.':
      p?.ok?'Dílek sedí. Klikni do mapy nebo potvrď tlačítkem. Q/E otáčí.':p?.proc||'';
    this.f.hint.classList.toggle('invalid',!!this.volba&&!p?.ok);
  }
  draw(g){
    const v=this.game.view;if(v.faze!=='stavba'||!v.kurzor)return;
    const {x,y}=v.kurzor;
    for(let i=-8;i<=8;i++){g.moveTo(x+i*160,y-1280).lineTo(x+i*160,y+1280);g.moveTo(x-1280,y+i*160).lineTo(x+1280,y+i*160);}
    g.stroke({width:1.5,color:0xffffff,alpha:0.07});
    g.circle(x,y,170).stroke({width:5,color:0x6fe6b1,alpha:0.6});g.circle(x,y,28).fill({color:0x6fe6b1,alpha:0.9});
    if(!this.active())return;const p=this.preview();if(!p?.body.length)return;
    const color=p.ok?0x6fe6b1:0xff6666;g.moveTo(p.body[0].x,p.body[0].y);for(const b of p.body.slice(1))g.lineTo(b.x,b.y);
    g.stroke({width:R.HALF*2,color,alpha:0.42,cap:'round',join:'round'});
    g.circle(p.body[0].x,p.body[0].y,35).stroke({width:7,color});const end=p.body.at(-1);g.circle(end.x,end.y,22).fill({color});
    const past=PASTI[v.mojePast];
    if(past&&p.body.length>1){
      const n=p.body.length-1,i=Math.min(Math.floor(n*0.5),n-1),t=(n*0.5)%1;
      const a=p.body[i],b=p.body[i+1],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
      g.circle(a.x+dx*t-dy/len*this.pastBok*R.HALF,a.y+dy*t+dx/len*this.pastBok*R.HALF,past.r)
        .fill({color:parseInt(past.barva.slice(1),16),alpha:0.7}).stroke({width:3,color:0xffffff,alpha:0.7});
    }
    this.drawState();
  }
  destroy(){this.canvas.removeEventListener('pointermove',this.move);this.canvas.removeEventListener('pointerdown',this.click);this.canvas.style.cursor='';this.game.ctx.hud.classList.remove('rc-building');this.box.remove();}
}

function dilIkona(id){
  const pts=[{x:0,y:0},...tvarDilu(id).body],xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
  const x=Math.min(...xs)-90,y=Math.min(...ys)-90,w=Math.max(...xs)-x+90,h=Math.max(...ys)-y+90,points=pts.map(p=>p.x+','+p.y).join(' ');
  return '<svg viewBox="'+[x,y,w,h].join(' ')+'" aria-hidden="true"><polyline points="'+points+'" fill="none" stroke="#a6b4be" stroke-width="110" stroke-linecap="round" stroke-linejoin="round"/><polyline points="'+points+'" fill="none" stroke="#303946" stroke-width="86" stroke-linecap="round" stroke-linejoin="round"/><polyline points="'+points+'" fill="none" stroke="#f4d880" stroke-width="7" stroke-dasharray="25 22"/><circle cx="0" cy="0" r="23" fill="#6fe6b1"/></svg>';
}
