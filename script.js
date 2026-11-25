(() => {
  const loader = document.getElementById('loader');
  const progress = document.getElementById('progress');
  const percent = document.getElementById('percent');
  const canvas = document.getElementById('network');
  const ctx = canvas.getContext('2d');
  let width = 0, height = 0, points = [];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = width * dpr; canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    points = Array.from({length: Math.max(28, Math.floor(width * height / 26000))}, () => ({x:Math.random()*width,y:Math.random()*height,vx:(Math.random()-.5)*.22,vy:(Math.random()-.5)*.22}));
  }
  function draw() {
    ctx.clearRect(0,0,width,height);
    for (let i=0;i<points.length;i++) {
      const p=points[i];
      if (!reduceMotion) { p.x+=p.vx; p.y+=p.vy; if(p.x<0||p.x>width)p.vx*=-1; if(p.y<0||p.y>height)p.vy*=-1; }
      for(let j=i+1;j<points.length;j++){
        const q=points[j], dx=p.x-q.x, dy=p.y-q.y, d=Math.hypot(dx,dy);
        if(d<125){ctx.strokeStyle=`rgba(105,177,207,${(1-d/125)*.2})`;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();}
      }
      ctx.fillStyle='rgba(124,190,220,.35)';ctx.beginPath();ctx.arc(p.x,p.y,1.7,0,Math.PI*2);ctx.fill();
    }
    if(!reduceMotion && !loader.classList.contains('done')) requestAnimationFrame(draw);
  }
  resize(); draw(); window.addEventListener('resize',resize);
  let value=0; const start=performance.now();
  function tick(now){
    const elapsed=now-start; value=Math.min(100,Math.floor((elapsed/1250)*100));
    progress.style.width=value+'%';percent.textContent=String(value).padStart(2,'0')+'%';
    if(value<100) requestAnimationFrame(tick);
    else setTimeout(()=>loader.classList.add('done'),250);
  }
  requestAnimationFrame(tick);
  const root=document.documentElement;
  const toggle=document.getElementById('theme-toggle');
  const themeMeta=document.querySelector('meta[name="theme-color"]');
  function applyTheme(theme){
    root.dataset.theme=theme;
    const dark=theme==='dark';
    toggle.querySelector('.theme-icon').textContent=dark?'☀':'☾';
    toggle.querySelector('.theme-label').textContent=dark?'LIGHT':'DARK';
    toggle.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');
    if(themeMeta) themeMeta.setAttribute('content',dark?'#171b22':'#292e39');
  }
  applyTheme(root.dataset.theme==='dark'?'dark':'light');
  toggle.addEventListener('click',()=>{
    const next=root.dataset.theme==='dark'?'light':'dark';
    applyTheme(next);
    try{localStorage.setItem('theme',next);}catch(e){}
  });
  document.getElementById('year').textContent=new Date().getFullYear();
  const links=[...document.querySelectorAll('.nav-link')];
  const sections=links.map(a=>document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const sectionName=document.getElementById('current-section');
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        const id=entry.target.id;
        links.forEach(a=>a.classList.toggle('active',a.getAttribute('href')==='#'+id));
        sectionName.textContent=id.toUpperCase();
      }
    });
  },{rootMargin:'-25% 0px -60% 0px',threshold:0});
  sections.forEach(section=>observer.observe(section));
  links.forEach(link=>link.addEventListener('click',()=>{
    const target=document.querySelector(link.getAttribute('href'));
    if(target){target.scrollIntoView({behavior:reduceMotion?'auto':'smooth'});}
  }));
})();
