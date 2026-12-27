(() => {
'use strict';
const topics=window.VETLEARN_TOPICS, config=window.VETLEARN_CONFIG??{}, apiBase=String(config.API_URL??'').replace(/\/$/,'');
const app=document.querySelector('#app');
const storage={get(){try{return sessionStorage.getItem('vetlearn.token')||'';}catch{return '';}},set(token){try{sessionStorage.setItem('vetlearn.token',token);}catch{}},clear(){try{sessionStorage.removeItem('vetlearn.token');}catch{}}};
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state={user:null,token:storage.get(),demo:false,view:'home',topic:null,remaining:null,limit:null,grounded:false,progress:[],messages:[],quiz:null,busy:false,students:[],globalUsed:0,globalLimit:0,error:''};
const brand='<div class="brand"><span class="brand-mark">VL</span><span>VetLearn AI<small>Histologi Veteriner</small></span></div>';
const menu=[['home','⌂','Beranda'],['materials','▤','Materi'],['tutor','✦','AI Tutor'],['quiz','✓','Latihan Soal'],['progress','↗','Progres']];
const welcome='Halo! Saya tutor Histologi Veteriner Anda. Pilih topik atau ajukan pertanyaan. Saya akan membantu Anda memahami konsep, bukan sekadar menghafal.';
const demoNotice='Mode pratinjau: konten dan kuis contoh, tanpa koneksi OpenAI. Data sesi ini tidak dikirim ke server.';
const contentNotice='Materi contoh untuk pengujian. Bukan modul resmi; dosen perlu meninjau sebelum digunakan dalam pembelajaran.';
const titleMap={home:'Beranda',materials:'Materi Pembelajaran',tutor:'AI Tutor',quiz:'Latihan Soal',progress:'Progres Belajar',admin:'Dashboard Dosen',settings:'Pengaturan Akun',lesson:'Materi Pembelajaran'};
function toast(msg){document.querySelector('.toast')?.remove();const el=document.createElement('div');el.className='toast';el.setAttribute('role','status');el.textContent=msg;document.body.append(el);setTimeout(()=>el.remove(),3600);}
function status(msg,type='error'){const x=document.querySelector('#page-status');if(x){x.className='notice '+type;x.textContent=msg;}else toast(msg);}
async function api(path,method='GET',data){
  if(!apiBase)throw new Error('Backend belum dikonfigurasi. Gunakan mode pratinjau.');
  const headers={'Content-Type':'application/json'};
  if(state.token)headers.Authorization='Bearer '+state.token;
  const res=await fetch(apiBase+'/api'+path,{method,headers,...(data===undefined?{}:{body:JSON.stringify(data)})});
  const result=await res.json().catch(()=>({error:'Respons server tidak valid.'}));
  if(!res.ok){if(res.status===401&&path!=='/login'){clearSession();renderLogin('Sesi berakhir. Silakan masuk kembali.');}throw new Error(result.error||'Permintaan gagal.');}
  return result;
}
function clearSession(){
  storage.clear();
  Object.assign(state,{token:'',user:null,demo:false,view:'home',topic:null,remaining:null,limit:null,grounded:false,progress:[],messages:[],quiz:null,busy:false,students:[]});
}
function renderLogin(error=''){
  app.innerHTML=`<main class="signin"><section class="signin-story">${brand}<div class="intro"><div class="eyebrow" style="color:#b8dfcc">Ruang belajar kedokteran hewan</div><h1>Pelajari jaringan.<br>Pahami kehidupan.</h1><p>Temukan materi Histologi Veteriner, diskusi konsep melalui tutor AI, dan evaluasi pemahaman Anda secara mandiri.</p><div class="story-list"><div>Modul terstruktur</div><div>Latihan mandiri</div><div>Tutor sesuai materi</div></div></div><div class="foot small muted" style="color:#c4d8cd">Portal pembelajaran · Histologi Veteriner</div></section><section class="signin-form"><div class="form-wrap"><div><div class="eyebrow">Portal mahasiswa dan dosen</div><h2>Masuk ke ruang belajar</h2><p class="muted">Gunakan NIM/ID yang telah didaftarkan oleh dosen.</p></div><form class="form" id="login-form"><label>NIM / ID dosen<input name="nim" placeholder="Contoh: O11123001" autocomplete="username" maxlength="32" required></label><label>Kata sandi<input name="password" type="password" placeholder="Kata sandi akun" autocomplete="current-password" maxlength="128" required></label><div id="page-status" class="notice error" role="alert">${escape(error)}</div><button class="btn" type="submit" ${apiBase?'':'disabled'}>Masuk</button></form>${apiBase?'':'<div class="notice warn">Backend belum terhubung. Login asli baru tersedia setelah konfigurasi dan deploy Worker.</div>'}<div class="spaced"><button class="btn outline" data-action="demo-student">Lihat pratinjau mahasiswa</button><button class="btn outline" data-action="demo-admin">Lihat pratinjau dosen</button></div><p class="small muted">Akses diberikan oleh pengelola. Jika lupa kata sandi, hubungi dosen/admin.</p></div></section></main>`;
}
function menuFor(){return state.user.role==='admin'?[...menu,['admin','▦','Dashboard Dosen'],['settings','⚙','Pengaturan']]:[...menu,['settings','⚙','Pengaturan']];}
function shell(){
  const nav=menuFor().map(([id,icon,label])=>`<button class="${state.view===id||(state.view==='lesson'&&id==='materials')?'active':''}" data-nav="${id}"><span class="nav-icon" aria-hidden="true">${icon}</span>${label}</button>`).join('');
  const mobile=menuFor().map(([id,,label])=>`<button class="${state.view===id||(state.view==='lesson'&&id==='materials')?'active':''}" data-nav="${id}">${label}</button>`).join('');
  app.innerHTML=`<div class="layout"><aside class="sidebar">${brand}<nav class="nav" aria-label="Navigasi">${nav}</nav><div class="bottom"><div class="profile"><p><strong>${escape(state.user.name)}</strong></p><p class="small">${escape(state.user.nim)} · ${state.user.role==='admin'?'Dosen':'Mahasiswa'}</p></div><button data-action="logout">Keluar</button></div></aside><main class="main"><nav class="mobile-nav" aria-label="Navigasi seluler">${mobile}<button data-action="logout">Keluar</button></nav><header class="topbar"><div class="crumb">${escape(titleMap[state.view]||'VetLearn')}</div><span class="status-pill">${state.demo?'Mode pratinjau':state.grounded?'Basis materi terhubung':'AI · Materi umum'}</span></header><div class="content"><div id="page-status" class="notice error" role="status"></div><div id="view"></div></div></main></div>`;
  const view=document.querySelector('#view');view.style.display='grid';view.style.gap='22px';
  if(state.demo){const n=document.createElement('div');n.className='notice warn';n.textContent=demoNotice;view.append(n);}
  const section=document.createElement('section');section.style.display='grid';section.style.gap='22px';view.append(section);renderView(section);
}
function topicCards(forQuiz=false){return `<div class="topic-grid">${topics.map(t=>{const p=state.progress.find(x=>x.topic===t.id);return `<article class="topic-card"><div class="topic-tile tile-${t.color}"><span>${t.number}</span><span>${forQuiz?t.quiz.length+' soal':t.time}</span></div><div><h3>${t.name}</h3><p class="muted small">${t.sub}</p></div><div class="card-footer"><span class="small muted">${forQuiz?(p?.score!=null?'Terbaik: '+p.score+'%':'Belum dikerjakan'):(p?.completed?'Selesai':'Belum selesai')}</span><button class="btn secondary compact" data-action="${forQuiz?'start-quiz':'open-lesson'}" data-topic="${t.id}">${forQuiz?'Mulai kuis':'Buka materi'} →</button></div></article>`;}).join('')}</div>`;}
function renderView(el){
 const v=state.view,t=topics.find(x=>x.id===state.topic);
 if(v==='home'){
   const complete=state.progress.filter(x=>x.completed).length, scores=state.progress.filter(x=>x.score!==null&&x.score!==undefined).map(x=>x.score);
   const avg=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length)+'%':'—';
   el.innerHTML=`<div class="hero"><div class="eyebrow" style="color:#cbe6d8">Histologi Veteriner</div><h1>Selamat datang, ${escape(state.user.name.split(' ')[0])}.</h1><p>Mulai memahami struktur mikroskopis tubuh hewan melalui materi, diskusi, dan latihan mandiri.</p><button class="btn" data-nav="tutor">Mulai diskusi dengan AI →</button></div><div class="summary-grid"><div class="metric"><strong>${complete}/${topics.length}</strong><p>Materi selesai</p></div><div class="metric"><strong>${avg}</strong><p>Rerata skor terbaik</p></div><div class="metric"><strong>${state.demo?'—':state.remaining??'—'}</strong><p>Sisa kuota AI hari ini</p></div></div><div class="section-head"><h2>Topik pembelajaran</h2><button class="btn outline compact" data-nav="materials">Lihat semua</button></div>${topicCards()}`;
 }else if(v==='materials'){
   el.innerHTML=`<div><h1>Materi pembelajaran</h1><p class="muted">Pelajari konsep dasar secara berurutan atau pilih topik yang dibutuhkan.</p></div><div class="notice">${contentNotice}</div>${topicCards()}`;
 }else if(v==='lesson'&&t){
   el.innerHTML=`<button class="btn outline compact" style="justify-self:start" data-nav="materials">← Semua materi</button><article class="card lesson"><div class="eyebrow">Modul ${t.number} · ${t.time}</div><h1>${t.name}</h1><p>${t.sub}</p><div class="notice">${contentNotice}</div><h3>Tujuan pembelajaran</h3><ul>${t.outcomes.map(x=>'<li>'+escape(x)+'</li>').join('')}</ul>${t.sections.map(([h,p])=>`<div class="lesson-section"><h3>${escape(h)}</h3><p>${escape(p)}</p></div>`).join('')}<div class="actions"><button class="btn" data-action="complete-lesson" data-topic="${t.id}">Tandai selesai</button><button class="btn secondary" data-action="start-quiz" data-topic="${t.id}">Latihan soal</button><button class="btn outline" data-action="ask-topic" data-topic="${t.id}">Diskusi dengan AI</button></div></article>`;
 }else if(v==='tutor'){
   el.innerHTML=`<div><h1>AI Tutor</h1><p class="muted">Diskusikan konsep Histologi Veteriner dan uji pemahaman Anda.</p></div><div class="chat-shell"><section class="chat-panel" aria-label="Percakapan tutor"><header class="chat-header"><div><strong>Tutor Histologi</strong><p class="small muted">${state.demo?'Pratinjau tanpa API':state.grounded?'Knowledge base dosen tersedia':'Pengetahuan umum; materi dosen belum tersedia'}</p></div><button class="btn outline compact" data-action="clear-chat" ${state.busy?'disabled':''}>Percakapan baru</button></header><div class="chat-messages" id="chat-messages" role="log" aria-live="polite"></div><form class="chat-form" id="chat-form"><label style="flex:1"><span class="small muted">Pertanyaan Anda</span><textarea id="chat-input" name="question" placeholder="Misalnya: apa perbedaan epitel selapis dan berlapis?" maxlength="1600" rows="2" required ${state.busy?'disabled':''}></textarea></label><button class="btn" ${state.busy?'disabled':''}>${state.busy?'Menunggu…':'Kirim'}</button></form></section><aside class="card side-card"><h3>Mulai dari pertanyaan ini</h3>${['Bagaimana cara mengenali epitel pipih selapis?','Apa perbedaan oligodendrosit dan sel Schwann?','Jelaskan fungsi retikulum endoplasma kasar.','Bantu saya memahami jaringan ikat padat dan longgar.'].map(q=>`<button class="prompt" data-prompt="${escape(q)}">${escape(q)}</button>`).join('')}<p class="small muted">Jangan memasukkan identitas atau rekam medis. Periksa kembali jawaban AI dengan materi resmi.</p></aside></div><p class="small muted">Percakapan tidak disimpan oleh aplikasi. Beberapa pesan terakhir dikirim ke layanan API untuk konteks. Jawaban AI dapat keliru.</p>`;
   renderMessages();
 }else if(v==='quiz'){
   if(!state.quiz){el.innerHTML=`<div><h1>Latihan soal</h1><p class="muted">Latihan formatif dengan umpan balik setiap jawaban. Skor bukan nilai resmi.</p></div>${topicCards(true)}`;return;}
   const qz=state.quiz, topic=topics.find(x=>x.id===qz.topic);
   if(qz.done){const score=Math.round(qz.correct/topic.quiz.length*100);el.innerHTML=`<article class="card question-card"><div class="eyebrow">Hasil latihan · ${topic.name}</div><h1>${score}%</h1><p>${qz.correct} dari ${topic.quiz.length} jawaban benar.</p><div class="bar"><div style="width:${score}%"></div></div><p class="muted">${score===100?'Bagus! Selanjutnya, coba jelaskan konsep dengan kata-kata sendiri.':'Tinjau lagi materi, kemudian ulangi latihan atau diskusikan konsep dengan tutor.'}</p><div class="actions"><button class="btn" data-action="start-quiz" data-topic="${topic.id}">Ulangi kuis</button><button class="btn outline" data-action="open-lesson" data-topic="${topic.id}">Pelajari materi</button><button class="btn secondary" data-action="quiz-list">Semua kuis</button></div></article>`;return;}
   const q=topic.quiz[qz.index],answered=qz.chosen!==null;
   el.innerHTML=`<article class="card question-card"><div class="section-head"><div><div class="eyebrow">${topic.name}</div><h2>Soal ${qz.index+1} dari ${topic.quiz.length}</h2></div><button class="btn outline compact" data-action="quiz-list">Kembali</button></div><div class="bar"><div style="width:${((qz.index+1)/topic.quiz.length)*100}%"></div></div><h3>${escape(q.q)}</h3>${q.o.map((opt,i)=>`<button class="option ${answered?(i===q.a?'correct':i===qz.chosen?'wrong':''):''}" data-option="${i}" ${answered?'disabled':''}><span class="letter">${'ABCD'[i]}</span><span>${escape(opt)}</span></button>`).join('')}${answered?`<div class="notice ${qz.chosen===q.a?'':'warn'}"><strong>${qz.chosen===q.a?'Jawaban benar.':'Belum tepat.'}</strong> ${escape(q.e)}</div><button class="btn" data-action="next-question">${qz.index+1===topic.quiz.length?'Lihat hasil':'Soal berikutnya →'}</button>`:''}</article>`;
 }else if(v==='progress'){
   el.innerHTML=`<div><h1>Progres belajar</h1><p class="muted">Pantau penyelesaian modul dan hasil latihan terbaik Anda.</p></div><div class="card">${topics.map(t=>{const p=state.progress.find(x=>x.topic===t.id);return `<div class="spaced"><div class="section-head"><strong>${t.name}</strong><span class="small muted">${p?.completed?'Materi selesai':'Belum selesai'}</span></div><div class="bar"><div style="width:${p?.score??0}%"></div></div><div class="small muted">${p?.score!=null?'Skor terbaik: '+p.score+'%':'Belum ada skor latihan'}</div></div>`;}).join('')}</div><p class="small muted">Progres bersifat formatif dan bukan nilai resmi. Hasil latihan dihitung pada browser.</p>`;
 }else if(v==='admin'&&state.user.role==='admin'){
   el.innerHTML=`<div><h1>Dashboard dosen</h1><p class="muted">Kelola akses mahasiswa dan pantau progres formatif.</p></div><div class="summary-grid"><div class="metric"><strong>${state.students.length}</strong><p>Akun mahasiswa</p></div><div class="metric"><strong>${state.students.filter(s=>s.active).length}</strong><p>Akun aktif</p></div><div class="metric"><strong>${state.globalUsed}/${state.globalLimit||'—'}</strong><p>Permintaan AI hari ini</p></div></div><article class="card"><h2>Daftarkan mahasiswa</h2><form class="form" id="student-form"><div class="form-row"><label>NIM<input name="nim" required maxlength="32" placeholder="O11123001"></label><label>Nama<input name="name" required maxlength="100" placeholder="Nama mahasiswa"></label><label>Kata sandi sementara<input name="password" required type="password" minlength="12" maxlength="128" autocomplete="new-password" placeholder="Minimal 12 karakter"></label></div><button class="btn" style="justify-self:start">Tambah mahasiswa</button></form><p class="small muted">Berikan kata sandi unik secara privat. Minta mahasiswa menggantinya setelah login.</p></article><article class="card"><div class="section-head"><h2>Daftar mahasiswa</h2><button class="btn outline compact" data-action="refresh-admin">Segarkan</button></div><div class="table-scroll"><table class="table"><thead><tr><th>NIM</th><th>Nama</th><th>Materi</th><th>Skor</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${state.students.length?state.students.map(s=>`<tr><td>${escape(s.nim)}</td><td>${escape(s.name)}</td><td>${Number(s.completed)||0}/4</td><td>${s.average_score==null?'—':Number(s.average_score)+'%'}</td><td>${s.active?'Aktif':'Nonaktif'}</td><td><button class="btn compact ${s.active?'danger':'secondary'}" data-action="toggle-student" data-nim="${escape(s.nim)}">${s.active?'Nonaktifkan':'Aktifkan'}</button> <button class="btn outline compact" data-action="reset-password" data-nim="${escape(s.nim)}">Reset sandi</button></td></tr>`).join(''):'<tr><td colspan="6">Belum ada mahasiswa terdaftar.</td></tr>'}</tbody></table></div><div id="reset-area"></div></article><article class="card"><h2>Materi AI</h2><p class="muted">${state.grounded?'Vector store telah dikonfigurasi. Validasi jawaban dan kutipan sumber sebelum peluncuran.':'Vector store belum terhubung. Unggah materi yang diizinkan melalui OpenAI Platform, kemudian pasang ID vector store pada konfigurasi Worker.'}</p><p class="small muted">Untuk versi awal, modul dan bank soal contoh diedit pada file docs/content.js. Jangan masukkan materi privat ke GitHub Pages.</p></article>`;
 }else if(v==='settings'){
   el.innerHTML=`<div><h1>Pengaturan akun</h1><p class="muted">${escape(state.user.name)} · ${escape(state.user.nim)}</p></div><article class="card lesson"><h2>Ganti kata sandi</h2><form class="form" id="password-form"><label>Kata sandi saat ini<input type="password" name="current" autocomplete="current-password" required></label><label>Kata sandi baru<input type="password" name="password" autocomplete="new-password" minlength="12" maxlength="128" required></label><button class="btn" style="justify-self:start">Simpan kata sandi</button></form></article>`;
 }
}
function renderMessages(){
  const box=document.querySelector('#chat-messages');if(!box)return;
  box.replaceChildren();
  const msgs=[{role:'assistant',text:welcome},...state.messages];
  if(state.busy)msgs.push({role:'assistant',text:'Menyiapkan jawaban…'});
  for(const m of msgs){const e=document.createElement('div');e.className='message '+m.role;e.textContent=m.text;if(m.sources?.length){const s=document.createElement('div');s.className='source-list';s.textContent='File sumber: '+m.sources.join(', ');e.append(s);}box.append(e);}
  box.scrollTop=box.scrollHeight;
}
async function refreshProgress(){if(!state.demo){const r=await api('/progress');state.progress=r.items??[];}}
async function refreshAdmin(){if(!state.demo){const r=await api('/admin/students');Object.assign(state,{students:r.items,globalUsed:r.globalUsed,globalLimit:r.globalLimit});}}
async function navigate(view){
  if(!menuFor().some(m=>m[0]===view))return;state.view=view;
  if(view==='quiz')state.quiz=null;
  shell();
  try {if(view==='admin')await refreshAdmin();else if(['home','progress','materials','quiz'].includes(view))await refreshProgress();if(state.user&&state.view===view&&view!=='tutor')shell();}catch(e){status(e.message);}
}
async function markProgress(topic,completed,score){
  if(state.demo){let p=state.progress.find(x=>x.topic===topic);if(!p){p={topic,completed:0,score:null};state.progress.push(p);}if(completed)p.completed=1;if(score!=null)p.score=Math.max(p.score??0,score);return;}
  await api('/progress','POST',{topic,completed,...(score===undefined?{}:{score})});await refreshProgress();
}
function beginDemo(role){
  clearSession();state.demo=true;state.user={role,nim:role==='admin'?'DEMO-DOSEN':'DEMO-MHS',name:role==='admin'?'Dosen Demo':'Mahasiswa Demo'};state.view=role==='admin'?'admin':'home';
  state.students=role==='admin'?[{nim:'DEMO-001',name:'Mahasiswa Contoh',active:true,completed:2,average_score:75}]:[];state.globalLimit=300;shell();
}
async function load(){
  if(!apiBase||!state.token){renderLogin();return;}
  try {const r=await api('/me');Object.assign(state,{user:r.user,remaining:r.remaining,limit:r.limit,grounded:r.grounded});await refreshProgress();if(state.user.role==='admin'){state.view='admin';await refreshAdmin();}shell();}
  catch(e){clearSession();renderLogin(e.message);}
}
app.addEventListener('click',async ev=>{
 const b=ev.target.closest('button');if(!b)return;
 try{
 if(b.dataset.nav&&state.user){await navigate(b.dataset.nav);return;}
 if(b.dataset.prompt!==undefined){const a=document.querySelector('#chat-input');if(a&&!state.busy){a.value=b.dataset.prompt;a.focus();}return;}
 if(b.dataset.option!==undefined){const qz=state.quiz;if(!qz||qz.chosen!==null)return;const t=topics.find(x=>x.id===qz.topic),q=t.quiz[qz.index];qz.chosen=Number(b.dataset.option);if(qz.chosen===q.a)qz.correct++;shell();return;}
 const a=b.dataset.action,t=topics.find(x=>x.id===b.dataset.topic);
 if(a==='demo-student'||a==='demo-admin'){beginDemo(a==='demo-admin'?'admin':'student');return;}
 if(!state.user)return;
 if(a==='logout'){try{if(!state.demo)await api('/logout','POST');}finally{clearSession();renderLogin();}return;}
 if(a==='open-lesson'&&t){state.view='lesson';state.topic=t.id;shell();}
 if(a==='complete-lesson'&&t){b.disabled=true;await markProgress(t.id,true);toast('Materi ditandai selesai.');shell();}
 if(a==='ask-topic'&&t){await navigate('tutor');const input=document.querySelector('#chat-input');if(input){input.value='Bantu saya memahami '+t.name.toLowerCase()+' dan ajukan satu pertanyaan latihan.';input.focus();}}
 if(a==='start-quiz'&&t){state.view='quiz';state.quiz={topic:t.id,index:0,correct:0,chosen:null,done:false};shell();}
 if(a==='quiz-list'){state.quiz=null;state.view='quiz';shell();}
 if(a==='next-question'&&state.quiz){const qz=state.quiz,topic=topics.find(x=>x.id===qz.topic);if(qz.chosen===null||qz.done)return;b.disabled=true;if(qz.index+1===topic.quiz.length){await markProgress(qz.topic,false,Math.round(qz.correct/topic.quiz.length*100));qz.done=true;}else{qz.index++;qz.chosen=null;}shell();}
 if(a==='clear-chat'&&!state.busy){state.messages=[];shell();}
 if(a==='refresh-admin'){await refreshAdmin();shell();toast('Dashboard diperbarui.');}
 if(a==='toggle-student'){const s=state.students.find(x=>x.nim===b.dataset.nim);if(!s)return;if(state.demo)s.active=!s.active;else await api('/admin/student-status','POST',{nim:s.nim,active:!s.active});await refreshAdmin();shell();}
 if(a==='reset-password'){const area=document.querySelector('#reset-area');if(!area)return;area.innerHTML=`<form class="card form" id="reset-form"><h3>Reset kata sandi ${escape(b.dataset.nim)}</h3><input type="hidden" name="nim" value="${escape(b.dataset.nim)}"><label>Kata sandi baru<input type="password" name="password" minlength="12" maxlength="128" required autocomplete="new-password"></label><button class="btn">Reset kata sandi</button><p class="small muted">Sesi mahasiswa akan berakhir.</p></form>`;}
 }catch(e){status(e.message);b.disabled=false;}
});
app.addEventListener('submit',async ev=>{
 const form=ev.target;if(!form.id)return;ev.preventDefault();
 const data=Object.fromEntries(new FormData(form)),submit=form.querySelector('button[type="submit"],button:not([type])');
 try{
  if(form.id==='login-form'){
   if(submit)submit.disabled=true;
   const result=await api('/login','POST',data);state.token=result.token;storage.set(state.token);await load();return;
  }
  if(!state.user)return;
  if(form.id==='chat-form'){
   const question=String(data.question??'').trim();if(!question||state.busy)return;
   const history=state.messages.slice(-6).map(({role,text})=>({role,text}));
   state.messages.push({role:'user',text:question});state.busy=true;shell();
   const session=state.token,account=state.user.nim;
   let output;
   try {
    if(state.demo){await new Promise(r=>setTimeout(r,500));output={answer:'Ini adalah mode pratinjau, bukan jawaban AI. Setelah backend dan OpenAI API dikonfigurasi, tutor akan merespons pertanyaan ini secara langsung. Sementara itu, pelajari modul contoh atau coba kuis yang sudah berfungsi.',sources:[]};}
    else output=await api('/chat','POST',{question,history});
    if(state.user?.nim!==account||state.token!==session)return;
    state.messages.push({role:'assistant',text:output.answer+(output.partial?'\n\n[Jawaban mencapai batas keluaran.]':''),sources:output.sources});if(output.remaining!==undefined)state.remaining=output.remaining;
   }catch(e){if(state.user?.nim===account&&state.token===session)state.messages.push({role:'assistant',text:'Tutor tidak dapat menjawab: '+e.message});}
   finally{if(state.user?.nim===account&&state.token===session){state.busy=false;if(state.view==='tutor')shell();}}
   return;
  }
  if(submit)submit.disabled=true;
  if(form.id==='student-form'){
   const nim=String(data.nim).trim().toUpperCase();
   if(state.demo){if(state.students.some(s=>s.nim===nim))throw new Error('NIM sudah terdaftar.');state.students.push({nim,name:data.name,active:true,completed:0,average_score:null});}
   else await api('/admin/students','POST',data);
   await refreshAdmin();shell();toast('Mahasiswa berhasil ditambahkan.');
  }else if(form.id==='reset-form'){
   if(!state.demo)await api('/admin/reset-password','POST',data);document.querySelector('#reset-area').replaceChildren();toast(state.demo?'Simulasi reset selesai.':'Kata sandi baru disimpan.');
  }else if(form.id==='password-form'){
   if(state.demo){toast('Pratinjau: kata sandi tidak diubah.');form.reset();}
   else {await api('/password','POST',data);clearSession();renderLogin('Kata sandi diubah. Silakan masuk kembali.');}
  }
 }catch(e){status(e.message);}finally{if(submit)submit.disabled=false;}
});
load();
})();
