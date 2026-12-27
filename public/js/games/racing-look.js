// Prostorové vrstvy jsou pouze vizuální. Fyzika a kontrolní body zůstávají 2D.
import { R, CAR_COLORS } from '/shared/games/racing/const.js';
import { finishBand, nearestSeg, useku } from '/shared/games/racing/sim.js';

function shade(color, factor) {
  const r=Math.min(255,Math.round(((color>>16)&255)*factor));
  const g=Math.min(255,Math.round(((color>>8)&255)*factor));
  const b=Math.min(255,Math.round((color&255)*factor));
  return (r<<16)|(g<<8)|b;
}

export function drawRaceCar(g, x, y, a, colorIdx, own, info={}) {
  const color=parseInt(CAR_COLORS[colorIdx%CAR_COLORS.length].slice(1),16);
  const cs=Math.cos(a),sn=Math.sin(a);
  // Výška je jen projekce: polohu auta a kolizní kruh drží simulace.
  const point=(fx,fy,z=0)=>({x:x+fx*cs-fy*sn,y:y+fx*sn+fy*cs-z});
  const poly=(points,color,z=0,alpha=1,dx=0,dy=0)=>{
    const p=points.map(([fx,fy])=>point(fx,fy,z));
    g.poly(p.flatMap(v=>[v.x+dx,v.y+dy])).fill({color,alpha});
  };
  const hull=[[-23,-10],[-18,-14],[14,-14],[24,-9],[26,-5],[26,5],[24,9],[14,14],[-18,14],[-23,10]];
  // Měkký stín, světlo přichází z levého horního rohu.
  poly(hull,0x071019,0,0.13,9,12);
  poly(hull,0x071019,0,0.27,5,7);
  if(own) g.ellipse(x,y+2,34,24).stroke({width:1.6,color:0xffffff,alpha:0.38});
  if(info.boost) {
    const rear=point(-28,0,2);
    g.circle(rear.x,rear.y,16).fill({color:0x3ddcff,alpha:0.18});
    poly([[-23,-6],[-47,0],[-23,6]],0x39bbff,2,0.85);
    poly([[-23,-3],[-36,0],[-23,3]],0xe8fbff,2);
  }
  // Čtyři pneumatiky; přední kola ukazují natočení volantu.
  for(const fx of [-14,15]) for(const fy of [-15,15]) {
    const center=point(fx,fy,1),turn=a+(fx>0?(info.steer||0)*0.3:0);
    const c=Math.cos(turn),s=Math.sin(turn);
    const rect=(l,w,z,color)=>g.poly([[-l,-w],[l,-w],[l,w],[-l,w]].flatMap(([u,v])=>[center.x+u*c-v*s,center.y+u*s+v*c-z])).fill({color});
    rect(7.5,4,0,0x0b1016);rect(5.5,2.5,1.5,0x303944);rect(3,1,2,0x8d99a5);
  }
  // Tmavé boky karoserie a horní lak.
  poly(hull,shade(color,0.48),1);
  for(let i=0;i<hull.length;i++) {
    const j=(i+1)%hull.length,b1=point(...hull[i],1),b2=point(...hull[j],1);
    const t1=point(...hull[i],6),t2=point(...hull[j],6);
    g.poly([b1.x,b1.y,b2.x,b2.y,t2.x,t2.y,t1.x,t1.y]).fill({color:shade(color,0.65)});
  }
  poly(hull,color,6);
  // Nárazníky, kapota a podélné závodní pruhy.
  poly([[23,-8],[26,-5],[26,5],[23,8]],0x28323b,6);
  poly([[-24,-9],[-20,-9],[-20,9],[-24,9]],0x222b34,5);
  for(const fy of [-4,2]) poly([[-19,fy],[23,fy],[23,fy+2],[-19,fy+2]],0xf7f3dc,6,0.85);
  poly([[9,-11],[21,-8],[22,8],[9,11]],shade(color,1.13),6,0.45);
  // Kabina vystupuje nad kapotu: boční skla, čelní sklo, střecha.
  poly([[-13,-10],[7,-10],[12,-7],[12,7],[7,10],[-13,10],[-16,6],[-16,-6]],0x182c3d,7);
  poly([[-11,-8],[4,-8],[7,-5],[7,5],[4,8],[-11,8]],shade(color,0.72),10);
  poly([[4,-8],[11,-6],[11,6],[4,8]],0x79b9cb,8);
  poly([[5,-7],[9,-5],[9,0],[5,-1]],0xc5eff1,8,0.75);
  poly([[-15,-6],[-11,-8],[-11,8],[-15,6]],0x548294,8);
  poly([[-10,-7],[3,-7],[4,7],[-10,7]],shade(color,1.2),11);
  for(const fy of [-4,2]) poly([[-10,fy],[3,fy],[3,fy+2],[-10,fy+2]],0xfff8e3,11,0.92);
  // Hrana střechy a drobný odlesk laku pomáhají číst objem i v zatáčce.
  const edge=[point(-10,-7,11),point(3,-7,11)];
  g.moveTo(edge[0].x,edge[0].y).lineTo(edge[1].x,edge[1].y).stroke({width:1,color:0xffffff,alpha:0.65});
  // Světlomety vpředu, červená zadní světla a spoiler.
  for(const fy of [-9,6]) {
    poly([[20,fy],[24,fy+1],[24,fy+3],[20,fy+3]],0xe4f6ff,6);
    poly([[-23,fy],[-20,fy],[-20,fy+3],[-23,fy+3]],info.brake?0xff7062:0xa32d34,5);
  }
  poly([[-21,-16],[-18,-16],[-18,16],[-21,16]],0x202b35,9);
  poly([[-21,-16],[-20,-16],[-20,16],[-21,16]],0x7d8c99,10);
  if(info.drift||info.offTrack) {
    const rear=point(-28,0);
    g.circle(rear.x,rear.y,10).fill({color:info.offTrack?0xb29a62:0xd6e0e5,alpha:0.16});
  }
}

export function drawRaceTrack(g,t,pal) {
  g.clear();
  const light=(pal.bg&255)>150;
  g.rect(0,0,R.W,R.H).fill({color:light?0x729c6b:0x274b39});
  // Pevný vzor, bez náhodných změn při každém přidání dílku.
  for(let y=0;y<R.H;y+=240) for(let x=0;x<R.W;x+=240) {
    if(((x/240+y/240)%2)===0)g.rect(x,y,240,240).fill({color:0xc7db85,alpha:0.035});
  }
  const body=t.uzavrena?[...t.body,t.body[0]]:t.body;
  const road=(width,color,alpha=1,dx=0,dy=0)=>{
    g.moveTo(body[0].x+dx,body[0].y+dy);
    for(const p of body.slice(1))g.lineTo(p.x+dx,p.y+dy);
    g.stroke({width,color,alpha,cap:'round',join:'round'});
  };
  // Stín pod základnou, svislý tmavý bok a vyvýšený okraj autodráhy.
  road((R.HALF+30)*2,0x0b1a15,0.12,15,23);
  road((R.HALF+20)*2,0x0b1a15,0.28,9,15);
  road((R.HALF+13)*2,0x586164,1,0,11);
  road((R.HALF+13)*2,0xd0d2c7);
  road(R.HALF*2,0x343f47);
  road(R.HALF*2-9,0x3e4b53);
  // Krajnice jsou dekorace, nikoli nové kolizní mantinely.
  for(const side of [-1,1]) {
    // Spojená krajnice: sousední úseky sdílejí stejný bod i v zatáčce.
    const edge=t.body.map((p,i)=>{
      const before=t.body[i>0?i-1:t.uzavrena?t.body.length-1:0];
      const after=t.body[i<t.body.length-1?i+1:t.uzavrena?0:i];
      let dx=p.x-before.x,dy=p.y-before.y,ex=after.x-p.x,ey=after.y-p.y;
      if(!dx&&!dy){dx=ex;dy=ey;} if(!ex&&!ey){ex=dx;ey=dy;}
      const l=Math.hypot(dx,dy)||1,m=Math.hypot(ex,ey)||1;
      const nx=-dy/l-ey/m,ny=dx/l+ex/m,n=Math.hypot(nx,ny)||1;
      const dot=(nx/n)*(-ey/m)+(ny/n)*(ex/m);
      const dist=R.HALF*0.975/Math.max(0.87,dot);
      return {x:p.x+nx/n*dist*side,y:p.y+ny/n*dist*side};
    });
    for(let i=0;i<useku(t);i++) {
      const a=t.body[i],b=t.body[(i+1)%t.body.length],len=Math.hypot(b.x-a.x,b.y-a.y);
      const steps=Math.max(1,Math.ceil(len/62));
      for(let k=0;k<steps;k++) {
        const u=edge[i],v=edge[(i+1)%edge.length];
        const p={x:u.x+(v.x-u.x)*k/steps,y:u.y+(v.y-u.y)*k/steps};
        const q={x:u.x+(v.x-u.x)*(k+1)/steps,y:u.y+(v.y-u.y)*(k+1)/steps};
        g.moveTo(p.x,p.y).lineTo(q.x,q.y).stroke({width:13,color:(k+i)%2?0xe8e4d9:0xc66558,alpha:0.94});
      }
    }
  }
  // Přerušovaná středová čára a malé značky povrchu.
  let distance=0;
  for(let i=0;i<body.length-1;i++) {
    const a=body[i],b=body[i+1],len=Math.hypot(b.x-a.x,b.y-a.y);
    if(!len)continue;
    for(let d=0;d<len;) {
      const phase=(distance+d)%110,step=Math.min(len-d,phase<55?55-phase:110-phase);
      if(phase<55) {
        g.moveTo(a.x+(b.x-a.x)*d/len,a.y+(b.y-a.y)*d/len)
          .lineTo(a.x+(b.x-a.x)*(d+step)/len,a.y+(b.y-a.y)*(d+step)/len)
          .stroke({width:4,color:0xf7edc9,alpha:0.48});
      }
      d+=Math.max(0.001,step);
    }
    distance+=len;
  }
  // Nízké stromy za krajnicí mají vlastní stín a osvětlenou korunu.
  for(let i=0;i<85;i++) {
    const x=180+(i*947%5900),y=180+(i*631%3800);
    if(nearestSeg(t,x,y).d<R.HALF+165)continue;
    const r=25+i%18;
    g.ellipse(x+14,y+20,r*1.1,r*0.65).fill({color:0x10261c,alpha:0.27});
    g.roundRect(x-4,y-8,8,26,3).fill({color:0x6f6146});
    g.circle(x,y-12,r).fill({color:0x244f3c});
    g.circle(x-5,y-19,r*0.82).fill({color:0x3d7550});
    g.circle(x-12,y-26,r*0.43).fill({color:0x75965b,alpha:0.7});
  }
  for(const q of finishBand(t))g.poly(q.rohy).fill({color:q.svetly?0xfbf5e5:0x18252d,alpha:0.96});
}
