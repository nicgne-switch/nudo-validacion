/* ============================================================
   Nudo · Motor de encuestas (compartido)
   Renderiza una encuesta desde un objeto NUDO_SURVEY y exporta
   las respuestas como JSON (descarga) + las guarda localmente.
   Sin dependencias, sin backend. Mismo estilo en las 3 encuestas.
   ============================================================ */
(function(){
  const S = window.NUDO_SURVEY;
  if(!S){document.body.innerHTML='<p style="padding:2rem">Falta NUDO_SURVEY.</p>';return}

  const root = document.getElementById('survey');
  const answers = {};
  let idx = 0;                       // intro = -1 step shown first via 0 index logic
  const steps = S.questions;
  const totalSteps = steps.length;

  // ---- shells ----
  const elIntro = document.getElementById('intro');
  const elDone  = document.getElementById('done');
  const elProg  = document.getElementById('prog');
  const elCount = document.getElementById('count');

  // tag header text
  document.getElementById('s-title').textContent = S.title;
  document.getElementById('s-sub').textContent = S.subtitle;
  document.getElementById('i-title').innerHTML = S.intro.title;
  document.getElementById('i-body').innerHTML = S.intro.body;
  document.getElementById('i-time').textContent = S.intro.time;
  if(S.accent){document.documentElement.style.setProperty('--accent', S.accent)}

  document.getElementById('btnStart').onclick = ()=>{
    elIntro.style.display='none';
    root.style.display='block';
    render();
  };

  function setProgress(){
    elProg.style.width = ((idx)/(totalSteps))*100 + '%';
    elCount.textContent = `${Math.min(idx+1,totalSteps)} / ${totalSteps}`;
  }

  function answered(q){
    const a = answers[q.id];
    if(q.type==='multi') return Array.isArray(a) && a.length>0;
    if(q.optional) return true;
    return a!==undefined && a!==null && a!=='';
  }

  function render(){
    const q = steps[idx];
    setProgress();
    let body = '';

    if(q.context) body += `<div class="qcontext">${q.context}</div>`;
    body += `<div class="qtitle">${q.title}${q.optional?' <span class="opt">(opcional)</span>':''}</div>`;
    if(q.help) body += `<div class="qhelp">${q.help}</div>`;

    if(q.type==='scale'){
      body += `<div class="scale">`;
      for(let i=q.min;i<=q.max;i++){
        const sel = answers[q.id]===i ? ' sel':'';
        body += `<button class="scale-btn${sel}" data-v="${i}">${i}</button>`;
      }
      body += `</div><div class="scale-ends"><span>${q.minLabel||''}</span><span>${q.maxLabel||''}</span></div>`;
    }
    else if(q.type==='single' || q.type==='multi'){
      body += `<div class="opts">`;
      q.options.forEach((o,i)=>{
        const v = typeof o==='string'?o:o.value;
        const lbl = typeof o==='string'?o:o.label;
        const cur = answers[q.id];
        const sel = q.type==='multi' ? (Array.isArray(cur)&&cur.includes(v)) : cur===v;
        body += `<button class="opt-btn${sel?' sel':''}" data-v="${v}">
          <span class="dot ${q.type==='multi'?'sq':''}"></span><span>${lbl}</span></button>`;
      });
      body += `</div>`;
      if(q.type==='multi') body += `<div class="qhelp">Puedes marcar varias.</div>`;
    }
    else if(q.type==='text'){
      const v = answers[q.id]||'';
      body += `<textarea class="qtext" placeholder="${q.placeholder||'Escribe aquí…'}">${v}</textarea>`;
    }

    // nav
    body += `<div class="qnav">
      <button class="btn ghost" id="qBack" ${idx===0?'disabled':''}>‹ Atrás</button>
      <button class="btn accent" id="qNext">${idx===totalSteps-1?'Finalizar':'Siguiente ›'}</button>
    </div>`;

    root.innerHTML = `<div class="qcard">${body}</div>`;
    wire(q);
  }

  function wire(q){
    root.querySelectorAll('.scale-btn').forEach(b=> b.onclick=()=>{
      answers[q.id]=+b.dataset.v; render();
    });
    root.querySelectorAll('.opt-btn').forEach(b=> b.onclick=()=>{
      const v=b.dataset.v;
      if(q.type==='multi'){
        const cur = Array.isArray(answers[q.id])?answers[q.id]:[];
        answers[q.id] = cur.includes(v)?cur.filter(x=>x!==v):[...cur,v];
      } else { answers[q.id]=v; }
      render();
    });
    const ta = root.querySelector('.qtext');
    if(ta) ta.oninput=()=> answers[q.id]=ta.value;

    root.querySelector('#qBack').onclick=()=>{ if(idx>0){idx--;render()} };
    root.querySelector('#qNext').onclick=()=>{
      if(!answered(q)){ flash(); return; }
      if(idx<totalSteps-1){ idx++; render(); }
      else finish();
    };
  }

  function flash(){
    const c = root.querySelector('.qcard');
    c.style.transition='none'; c.style.boxShadow='0 0 0 3px var(--accent)';
    setTimeout(()=>{c.style.transition='box-shadow .4s';c.style.boxShadow=''},60);
    const t=document.createElement('div');t.className='need';t.textContent='Elige una respuesta para seguir 🙂';
    c.appendChild(t);setTimeout(()=>t.remove(),1800);
  }

  function finish(){
    const payload = {
      survey: S.id,
      submittedAt: new Date().toISOString(),
      answers
    };
    try{
      const store = JSON.parse(localStorage.getItem('nudo_responses_'+S.id)||'[]');
      store.push(payload);
      localStorage.setItem('nudo_responses_'+S.id, JSON.stringify(store));
    }catch(e){}
    // auto-download single response
    const blob = new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download=`nudo-${S.id}-${Date.now()}.json`;a.click();

    root.style.display='none';
    document.getElementById('topbar').style.display='none';
    elDone.style.display='flex';
  }

  // export-all (collected on this device) — wired from the done screen
  window.exportAll = function(){
    const store = JSON.parse(localStorage.getItem('nudo_responses_'+S.id)||'[]');
    if(!store.length){alert('No hay respuestas guardadas en este dispositivo.');return}
    const blob = new Blob([JSON.stringify({survey:S.id,count:store.length,responses:store},null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download=`nudo-${S.id}-TODAS-${store.length}.json`;a.click();
  };
  window.newResponse = function(){ location.reload(); };
})();
