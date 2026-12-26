(() => {
  const canvas = document.getElementById("snow-canvas");
  const toggle = document.getElementById("snow-toggle");
  const hint = document.getElementById("snow-hint");
  const cubeWrap = document.querySelector(".hero-cube-wrap");
  if (!canvas || !toggle) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const flakes = [];
  const surfaces = [];
  const balls = [];
  const sparks = [];
  const pointer = { x: -1000, y: -1000, px: -1000, py: -1000, down: false, speed: 0 };
  const MAX_FLAKES = 820;
  const MAX_BALLS = 24;
  let width = innerWidth, height = innerHeight;
  let dpr = Math.min(devicePixelRatio || 1, 2);
  let enabled = !reducedMotion;
  let lastTime = 0, spawnBank = 0, scanTimer = 0, hintTimer = 0;
  let wind = 0, windTarget = 0, brush = null, cubeRect = null;
  const rand = (a,b) => a + Math.random() * (b-a);
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const showHint = (message, duration=6500) => {
    if (!hint) return;
    hint.textContent = message;
    hint.classList.add("is-visible");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hint.classList.remove("is-visible"), duration);
  };
  const resize = () => {
    width = innerWidth; height = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    canvas.style.width = width+"px";
    canvas.style.height = height+"px";
    ctx.setTransform(dpr,0,0,dpr,0,0);
    scanSurfaces();
  };
  const surfaceSelectors = "main img, main button, .value-card, .owner-card, .community-panel, .hero-image-frame, .hero-cube-wrap, .image-topline, .image-caption";
  function scanSurfaces() {
    const next = [];
    for (const el of document.querySelectorAll(surfaceSelectors)) {
      if (el.closest("#snow-canvas,.snow-toggle,.snow-hint")) continue;
      const rect = el.getBoundingClientRect(), style = getComputedStyle(el);
      if (rect.width < 42 || rect.height < 10 || rect.bottom < -30 || rect.top > height+30 || style.display==="none" || style.visibility==="hidden" || Number(style.opacity)<.08) continue;
      const bins = Math.max(5,Math.min(110,Math.ceil(rect.width/9)));
      let prior = surfaces.find(s => s.el===el);
      const values = prior ? Array.from({length:bins},(_,i)=>prior.mass[Math.min(prior.mass.length-1,Math.floor(i*prior.mass.length/bins))]||0) : Array(bins).fill(0);
      next.push({el,x:rect.left,y:rect.top,w:rect.width,h:rect.height,bins,mass:values,binW:rect.width/bins,kind:el.classList.contains("hero-cube-wrap")?"cube":"surface"});
    }
    surfaces.length=0; surfaces.push(...next);
    cubeRect = cubeWrap ? cubeWrap.getBoundingClientRect() : null;
  }
  const makeFlake = (x=rand(-10,width+10),y=rand(-height*.25,-8),burst=false) => ({
    x,y,r:burst?rand(1,3.5):rand(.65,2.7),vx:burst?rand(-150,150):rand(-12,12),vy:burst?rand(-140,65):rand(35,105),
    phase:rand(0,6.28),sway:rand(.5,2.4),rot:rand(0,6.28),spin:rand(-2,2),alpha:rand(.36,.88),crystal:Math.random()<.1
  });
  const surfaceTop = (s,i) => s.y - Math.min(54,s.mass[i]*.72);
  const addMass = (s,index,amount) => {
    const spread = Math.max(1,Math.round(amount>3?2:1));
    for(let k=-spread;k<=spread;k++){
      const at=index+k;
      if(at<0||at>=s.bins)return;
      const weight=k===0?1:Math.pow(.48,Math.abs(k));
      s.mass[at]=Math.min(78,s.mass[at]+amount*weight);
    }
  };
  const findSurfaceAt = (x,y,margin=20) => {
    let best=null;
    for(const s of surfaces){
      if(x<s.x-4||x>s.x+s.w+4)continue;
      const i=clamp(Math.floor((x-s.x)/s.binW),0,s.bins-1);
      const top=surfaceTop(s,i);
      if(y>=top-margin&&y<=s.y+s.h*.15+margin && (!best||top<best.top))best={s,i,top};
    }
    return best;
  };
  const collideFlake = f => {
    let hit=null;
    for(const s of surfaces){
      if(f.x<s.x||f.x>s.x+s.w)continue;
      const i=clamp(Math.floor((f.x-s.x)/s.binW),0,s.bins-1);
      const top=surfaceTop(s,i);
      if(f.y+f.r>=top&&f.y-f.r<s.y+4&&(!hit||top<hit.top))hit={s,i,top};
    }
    return hit;
  };
  const puff = (x,y,count=8,power=1) => {
    for(let i=0;i<count&&sparks.length<180;i++){
      const a=rand(0,Math.PI*2),v=rand(35,150)*power;
      sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-rand(10,55),life:rand(.35,.8),max:.8,r:rand(.8,2.2)});
    }
  };
  const drawFlake = f => {
    ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.rot);ctx.globalAlpha=f.alpha;ctx.fillStyle="#fff";
    if(f.crystal&&f.r>1.5){ctx.strokeStyle="rgba(255,255,255,.9)";ctx.lineWidth=.65;ctx.beginPath();for(let k=0;k<3;k++){const a=k*Math.PI/3;ctx.moveTo(-Math.cos(a)*f.r,-Math.sin(a)*f.r);ctx.lineTo(Math.cos(a)*f.r,Math.sin(a)*f.r);}ctx.stroke();}
    else{ctx.shadowColor="rgba(255,255,255,.8)";ctx.shadowBlur=f.r*2;ctx.beginPath();ctx.arc(0,0,f.r,0,Math.PI*2);ctx.fill();}
    ctx.restore();
  };
  const drawSnowOnSurface = s => {
    if(Math.max(...s.mass)<.8||s.y < -70||s.y>height+30)return;
    const left=s.x,right=s.x+s.w;
    ctx.save();ctx.beginPath();ctx.moveTo(left,s.y+2);
    for(let i=0;i<s.bins;i++){const x=left+i*s.binW,h=Math.min(54,s.mass[i]*.72);ctx.lineTo(x,s.y-h);ctx.lineTo(x+s.binW,s.y-h+Math.sin(i*2.17)*.45);}
    ctx.lineTo(right,s.y+2);ctx.closePath();
    const g=ctx.createLinearGradient(0,s.y-48,0,s.y+5);g.addColorStop(0,"#fff");g.addColorStop(.42,"#edf4f8");g.addColorStop(1,"#9eafbb");
    ctx.fillStyle=g;ctx.shadowColor="rgba(230,244,255,.28)";ctx.shadowBlur=7;ctx.fill();ctx.shadowBlur=0;
    ctx.strokeStyle="rgba(255,255,255,.86)";ctx.lineWidth=1;ctx.stroke();ctx.restore();
  };
  const drawBall = b => {
    const r=b.r,g=ctx.createRadialGradient(b.x-r*.34,b.y-r*.4,1,b.x,b.y,r*1.12);
    g.addColorStop(0,"#fff");g.addColorStop(.45,"#f1f7fa");g.addColorStop(.82,"#c4d1d9");g.addColorStop(1,"#758895");
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.rot);ctx.fillStyle=g;ctx.shadowColor="rgba(0,0,0,.45)";ctx.shadowBlur=10;
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    ctx.strokeStyle="rgba(255,255,255,.72)";ctx.lineWidth=Math.max(1,r*.07);ctx.beginPath();ctx.arc(-r*.12,-r*.12,r*.72,-.9,.85);ctx.stroke();
    for(let i=0;i<Math.min(9,Math.floor(b.mass/8));i++){const a=i*2.4;ctx.fillStyle="rgba(255,255,255,.35)";ctx.beginPath();ctx.arc(Math.cos(a)*r*.56,Math.sin(a)*r*.56,1,0,6.28);ctx.fill();}
    ctx.restore();
  };
  const gatherAlong = (x1,y1,x2,y2,force=1) => {
    const dist=Math.hypot(x2-x1,y2-y1),steps=Math.max(1,Math.ceil(dist/5));
    let gathered=0;
    for(let n=0;n<=steps;n++){
      const t=n/steps,x=x1+(x2-x1)*t,y=y1+(y2-y1)*t;
      for(const s of surfaces){
        if(x<s.x-14||x>s.x+s.w+14)continue;
        const center=clamp(Math.floor((x-s.x)/s.binW),0,s.bins-1);
        for(let off=-2;off<=2;off++){
          const i=center+off;if(i<0||i>=s.bins)continue;
          const top=surfaceTop(s,i),distY=Math.abs(y-top);
          if(distY<18&&s.mass[i]>.12){
            const take=Math.min(s.mass[i],(.42+force*.36)*(1-distY/22));
            s.mass[i]-=take;gathered+=take;
          }
        }
      }
    }
    return gathered;
  };
  const createBall = (x,y,mass=3) => ({x,y,r:clamp(5+Math.sqrt(mass)*2.4,7,29),mass,vx:0,vy:0,rot:0,spin:0,rest:0,bounces:0});
  const settleBall = b => {
    let landing=null;
    for(const s of surfaces){
      if(b.x<s.x||b.x>s.x+s.w)continue;
      const i=clamp(Math.floor((b.x-s.x)/s.binW),0,s.bins-1);
      const top=surfaceTop(s,i);
      if(b.y+b.r>=top-1&&b.y-b.r<s.y+s.h*.3&&(!landing||top<landing.top))landing={s,i,top};
    }
    if(landing){
      b.y=landing.top-b.r;
      const impact=Math.abs(b.vy);
      b.vy=-Math.min(impact*.22,42);
      b.vx*=.82;b.spin*=.72;
      addMass(landing.s,landing.i,Math.min(2.8,b.mass*.018));
      if(impact>100){puff(b.x,b.y+b.r*.7,5,.55);b.mass*=.985;b.r=clamp(5+Math.sqrt(b.mass)*2.4,7,29);}
      if(Math.abs(b.vy)<13){b.vy=0;b.rest+=1/60;}
    }else b.rest=0;
  };
  const update = dt => {
    if(!enabled)return;
    wind+=(windTarget-wind)*dt*.16;if(Math.random()<dt*.035)windTarget=rand(-18,18);
    spawnBank+=dt;
    while(spawnBank>.012&&flakes.length<MAX_FLAKES){flakes.push(makeFlake());spawnBank-=.012;}
    for(let i=flakes.length-1;i>=0;i--){
      const f=flakes[i];f.phase+=dt*f.sway;f.x+=(f.vx+wind+Math.sin(f.phase)*9)*dt;f.y+=f.vy*dt;f.rot+=f.spin*dt;
      const hit=collideFlake(f);if(hit){addMass(hit.s,hit.i,.09+f.r*.12);flakes.splice(i,1);}
      else if(f.y>height+20||f.x<-50||f.x>width+50)flakes.splice(i,1);
    }
    for(let i=balls.length-1;i>=0;i--){
      const b=balls[i];b.vy+=680*dt;b.vx*=Math.pow(.992,dt*60);b.vy*=Math.pow(.999,dt*60);
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.rot+=b.spin*dt;
      settleBall(b);
      if(b.y>height+100||b.x<-100||b.x>width+100){balls.splice(i,1);continue;}
      if(b.rest>1.4&&Math.abs(b.vx)<5){const s=findSurfaceAt(b.x,b.y+b.r,20);if(s){addMass(s.s,s.i,Math.min(7,b.mass*.12));balls.splice(i,1);puff(b.x,b.y+b.r,5,.45);}}
    }
    for(let i=sparks.length-1;i>=0;i--){const p=sparks[i];p.vy+=250*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.98;p.life-=dt;if(p.life<=0)sparks.splice(i,1);}
    if(brush){
      brush.x=pointer.x;brush.y=pointer.y-9;
      const dx=pointer.x-pointer.px,dy=pointer.y-pointer.py,dist=Math.hypot(dx,dy);
      if(dist>1){
        const collected=gatherAlong(pointer.px,pointer.py,pointer.x,pointer.y,clamp(dist/8,.3,2));
        brush.mass+=collected;
        brush.r=clamp(5+Math.sqrt(brush.mass)*2.4,7,29);
        brush.spin+=dx*.006;
        if(collected>.8&&Math.random()<.25)puff(pointer.x,pointer.y,2,.3);
      }
    }
  };
  const render = () => {
    ctx.clearRect(0,0,width,height);if(!enabled)return;
    for(const s of surfaces)drawSnowOnSurface(s);
    for(const f of flakes)drawFlake(f);
    for(const b of balls)drawBall(b);
    for(const p of sparks){ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,6.28);ctx.fill();}ctx.globalAlpha=1;
    if(brush){drawBall({x:brush.x,y:brush.y,r:brush.r,mass:brush.mass,rot:brush.spin});}
  };
  const updateCubeFollow = () => {
    if(!cubeWrap||reducedMotion)return;
    const nx=(pointer.x/Math.max(1,width)-.5),ny=(pointer.y/Math.max(1,height)-.5);
    cubeWrap.style.setProperty("--cube-follow-x",(nx*15).toFixed(2)+"px");
    cubeWrap.style.setProperty("--cube-follow-y",(ny*12).toFixed(2)+"px");
    cubeWrap.style.setProperty("--cube-follow-rx",(ny*-4).toFixed(2)+"deg");
    cubeWrap.style.setProperty("--cube-follow-ry",(nx*5).toFixed(2)+"deg");
  };
  const frame = time => {
    const dt=Math.min(.032,(time-(lastTime||time))/1000);lastTime=time;scanTimer+=dt;
    if(scanTimer>.22){scanSurfaces();scanTimer=0;}
    update(dt);render();requestAnimationFrame(frame);
  };
  const setEnabled = value => {
    enabled=value;toggle.setAttribute("aria-pressed",String(enabled));toggle.setAttribute("aria-label",enabled?"Pause snowfall":"Start snowfall");
    const label=toggle.querySelector(".snow-toggle-label");if(label)label.textContent=enabled?"SNOW ON":"SNOW OFF";
    if(!enabled){flakes.length=0;balls.length=0;sparks.length=0;surfaces.forEach(s=>s.mass.fill(0));brush=null;document.body.classList.remove("snow-dragging");}
  };
  toggle.addEventListener("click",()=>setEnabled(!enabled));
  addEventListener("resize",resize,{passive:true});
  addEventListener("scroll",scanSurfaces,{passive:true});
  addEventListener("pointermove",e=>{
    pointer.px=pointer.x;pointer.py=pointer.y;pointer.x=e.clientX;pointer.y=e.clientY;
    pointer.speed=Math.hypot(pointer.x-pointer.px,pointer.y-pointer.py);
    updateCubeFollow();
  },{passive:true});
  addEventListener("pointerdown",e=>{
    if(!enabled||e.button!==0||e.target.closest(".snow-toggle,.snow-hint,input,textarea,select,button,a"))return;
    const nearby=findSurfaceAt(e.clientX,e.clientY,28);
    if(!nearby||nearby.s.mass[nearby.i]<.6)return;
    e.preventDefault();e.stopPropagation();
    brush=createBall(e.clientX,e.clientY,1);
    brush.mass+=gatherAlong(e.clientX-5,e.clientY,e.clientX+5,e.clientY,1);
    brush.startX=e.clientX;brush.startY=e.clientY;
    pointer.px=e.clientX;pointer.py=e.clientY;
    document.body.classList.add("snow-dragging");
  },true);
  addEventListener("pointerup",e=>{
    if(!brush)return;
    e.preventDefault();e.stopPropagation();
    const b=brush;brush=null;document.body.classList.remove("snow-dragging");
    if(b.mass>1.5){
      const dx=e.clientX-b.startX,dy=e.clientY-b.startY;
      b.vx=clamp(dx*4.5,-950,950);b.vy=clamp(dy*4.5-110,-950,650);b.spin=dx*.035;
      balls.push(b);if(balls.length>MAX_BALLS)balls.shift();
      puff(e.clientX,e.clientY,12,.65);
      showHint("Nice snowball. Roll it through fresh snow to grow it, then stack it on a ledge or throw it.",4200);
    }
  },true);
  addEventListener("pointercancel",()=>{if(brush){brush=null;document.body.classList.remove("snow-dragging");}},true);
  resize();
  if(reducedMotion){enabled=false;toggle.setAttribute("aria-pressed","false");toggle.disabled=true;const label=toggle.querySelector(".snow-toggle-label");if(label)label.textContent="SNOW OFF";}
  else{setTimeout(()=>showHint("Drag across a snowy ledge to roll a snowball. Sweep back and forth to pack it tighter, then release to roll, throw, or stack it."),1800);requestAnimationFrame(frame);}
})();