const bannerStyles=document.createElement('link');bannerStyles.rel='stylesheet';bannerStyles.href='admin-banners.css?v=4';document.head.appendChild(bannerStyles);
const defaultEvents=[{id:1,type:'clase',label:'CLASE',day:'30',month:'OCT',time:'19:00',title:'DJ Inicial · Clase abierta',place:'Musik Studio',capacity:8,booked:3,enabled:true},{id:2,type:'practica',label:'PRÁCTICA',day:'02',month:'NOV',time:'18:30',title:'Open Decks + feedback',place:'Cabina principal',capacity:6,booked:4,enabled:true},{id:3,type:'evento',label:'EVENTO',day:'08',month:'NOV',time:'23:30',title:'Musik Club Night',place:'Ubicación a confirmar',capacity:30,booked:24,enabled:true}];
const defaultBanners=[{id:20261022,section:'news',eyebrow:'MUSIK MASTERCLASS',title:'Técnicas profesionales de mezcla',text:'Una experiencia exclusiva junto a Hernán Paredes, DJ, productor y director de MUSIK, con más de 30 años de trayectoria profesional.',meta:'3 h 30 min · Solo 20 participantes',details:'Técnicas profesionales de mezcla y secretos de cabina\nDemostraciones en vivo\nHANDS-ON: práctica en 4 islas con setups profesionales\nSupervisión y correcciones personalizadas\nCoffee break, networking y certificado MUSIK',prices:['General · $75.000','Preventa · $60.000','Alumnos MUSIK · $50.000'],cta:'Reservá tu lugar',url:'https://wa.me/5491154190480',color:'#cf00ff',image:'',enabled:true},{id:1,section:'home',eyebrow:'INSCRIPCIONES',title:'Inscripciones abiertas',text:'Nuevos grupos de DJ y Producción Musical.',meta:'Vacantes disponibles',details:'',prices:[],cta:'Conocer cursos',url:'#academia',color:'#00eaf2',image:'',enabled:true}];
let events=JSON.parse(localStorage.getItem('musik-events')||'null')||defaultEvents;
let banners=JSON.parse(localStorage.getItem('musik-banners')||'null')||defaultBanners;banners=banners.map(b=>({...b,section:b.section||(b.id===20261022?'news':'home')}));try{if(!localStorage.getItem('musik-masterclass-seed-v1')){if(!banners.some(b=>b.id===20261022))banners.unshift(defaultBanners[0]);localStorage.setItem('musik-banners',JSON.stringify(banners));localStorage.setItem('musik-masterclass-seed-v1','1')}}catch{}
const eventList=document.querySelector('#admin-events'),bannerList=document.querySelector('#admin-banners');
const exportBannersButton = document.createElement('button');
exportBannersButton.className = 'edit-banner';
exportBannersButton.type = 'button';
exportBannersButton.textContent = 'Exportar banners';
document.querySelector('#new-banner')?.before(exportBannersButton);
exportBannersButton.addEventListener('click', () => {
  const file = new Blob([JSON.stringify(banners, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'musik-banners.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
function saveEvents(){localStorage.setItem('musik-events',JSON.stringify(events));renderEvents()}
function renderEvents(){eventList.innerHTML=events.map(e=>`<article class="admin-event"><div class="admin-date">${e.day}<small>${e.month}</small></div><div><h3>${e.title}</h3><p>${e.time} h · ${e.place}</p></div><div class="capacity-control"><b>${e.booked}/${e.capacity}</b> reservas</div><button class="toggle ${e.enabled?'on':''}" data-event-toggle="${e.id}" aria-label="${e.enabled?'Pausar':'Publicar'}"></button></article>`).join('');document.querySelector('#total-bookings').textContent=events.reduce((a,e)=>a+e.booked,0);document.querySelector('#total-events').textContent=events.filter(e=>e.enabled).length;document.querySelector('#total-spots').textContent=events.filter(e=>e.enabled).reduce((a,e)=>a+Math.max(0,e.capacity-e.booked),0);eventList.querySelectorAll('[data-event-toggle]').forEach(b=>b.onclick=()=>{const e=events.find(x=>x.id===Number(b.dataset.eventToggle));e.enabled=!e.enabled;saveEvents()})}
function saveBanners(){try{localStorage.setItem('musik-banners',JSON.stringify(banners));renderBanners()}catch{showToast('La imagen es demasiado pesada. Probá con una menor a 1 MB.')}}
const bannerSectionNames={home:'Inicio',news:'Novedades',club:'Club',downloads:'Descargas'};let activeBannerSection='all';
function renderBanners(){const visible=activeBannerSection==='all'?banners:banners.filter(b=>(b.section||'home')===activeBannerSection);bannerList.innerHTML=visible.map(b=>`<article class="admin-banner"><div class="banner-thumb" style="--accent:${b.color};${b.image?`background-image:linear-gradient(90deg,rgba(5,5,7,.85),rgba(5,5,7,.15)),url('${b.image}')`:''}"><span>${bannerSectionNames[b.section||'home'].toUpperCase()}</span><strong>${b.title}</strong><small>${b.text}</small></div><div class="banner-info"><small>${bannerSectionNames[b.section||'home']}</small><h3>${b.title}</h3><p>${b.cta} · ${b.url}</p></div><button class="edit-banner" data-edit-banner="${b.id}">Editar imagen y datos</button><button class="delete-banner" data-delete-banner="${b.id}" aria-label="Eliminar">×</button><button class="toggle ${b.enabled?'on':''}" data-banner-toggle="${b.id}" aria-label="${b.enabled?'Pausar':'Publicar'}"></button></article>`).join('')||'<p class="empty-admin">No hay banners en esta sección.</p>';document.querySelector('#active-banners').textContent=banners.filter(b=>b.enabled).length;document.querySelector('#total-banners').textContent=banners.length;bannerList.querySelectorAll('[data-banner-toggle]').forEach(btn=>btn.onclick=()=>{const b=banners.find(x=>String(x.id)===String(btn.dataset.bannerToggle));b.enabled=!b.enabled;saveBanners()});bannerList.querySelectorAll('[data-delete-banner]').forEach(btn=>btn.onclick=()=>{banners=banners.filter(x=>String(x.id)!==String(btn.dataset.deleteBanner));saveBanners()});bannerList.querySelectorAll('[data-edit-banner]').forEach(btn=>btn.onclick=()=>openBannerEditor(banners.find(x=>String(x.id)===String(btn.dataset.editBanner))))}
const adminTitles={agenda:'Agenda y reservas',banners:'Banners y promociones',content:'Contenidos para alumnos',members:'Miembros del Club',memberships:'Planes de membresía'};
document.querySelectorAll('[data-admin-tab]').forEach(btn=>btn.onclick=()=>{document.querySelectorAll('[data-admin-tab]').forEach(b=>b.classList.remove('active'));document.querySelectorAll('[data-admin-view]').forEach(v=>v.classList.remove('active'));btn.classList.add('active');document.querySelector(`[data-admin-view="${btn.dataset.adminTab}"]`).classList.add('active');document.querySelector('#admin-title').textContent=adminTitles[btn.dataset.adminTab]||'Agenda y reservas'});
const eventDialog=document.querySelector('#event-dialog');document.querySelector('#new-event').onclick=()=>eventDialog.showModal();document.querySelector('.event-close').onclick=()=>eventDialog.close();document.querySelector('#event-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),date=new Date(`${f.get('date')}T12:00:00`);events.push({id:Date.now(),type:f.get('type'),label:f.get('type').toUpperCase(),day:String(date.getDate()).padStart(2,'0'),month:date.toLocaleString('es-AR',{month:'short'}).toUpperCase().replace('.',''),time:f.get('time'),title:f.get('title'),place:f.get('place'),capacity:Number(f.get('capacity')),booked:0,enabled:true});saveEvents();eventDialog.close();e.target.reset()};
const bannerDialog=document.querySelector('#banner-dialog'),bannerForm=document.querySelector('#banner-form'),preview=document.querySelector('#banner-preview'),bannerImageHelp=document.querySelector('#banner-image-help');let bannerImage='';
document.querySelectorAll('[data-banner-section]').forEach(button=>button.onclick=()=>{document.querySelectorAll('[data-banner-section]').forEach(item=>item.classList.remove('active'));button.classList.add('active');activeBannerSection=button.dataset.bannerSection;renderBanners()});
function bannerOutput(section){return section==='home'?{width:1600,height:500,label:'Inicio: salida panorámica 1600 × 500 px'}:{width:1200,height:675,label:`${bannerSectionNames[section]}: salida 16:9 · 1200 × 675 px`}}
function updateBannerFormatHelp(){bannerImageHelp.textContent=bannerOutput(bannerForm.elements.section.value).label;preview.dataset.section=bannerForm.elements.section.value}
function normalizeBannerImage(file,section){return new Promise((resolve,reject)=>{if(!['image/jpeg','image/png','image/webp'].includes(file.type))return reject(new Error('Usá una imagen JPG, PNG o WEBP.'));if(file.size>8*1024*1024)return reject(new Error('La imagen supera los 8 MB.'));const image=new Image(),url=URL.createObjectURL(file);image.onload=()=>{const output=bannerOutput(section),canvas=document.createElement('canvas'),context=canvas.getContext('2d'),sourceRatio=image.width/image.height,targetRatio=output.width/output.height;canvas.width=output.width;canvas.height=output.height;let sx=0,sy=0,sw=image.width,sh=image.height;if(sourceRatio>targetRatio){sw=image.height*targetRatio;sx=(image.width-sw)/2}else{sh=image.width/targetRatio;sy=(image.height-sh)/2}context.drawImage(image,sx,sy,sw,sh,0,0,output.width,output.height);URL.revokeObjectURL(url);resolve(canvas.toDataURL('image/webp',.82))};image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('No pudimos leer esa imagen.'))};image.src=url})}
function openBannerEditor(item=null){const fields=bannerForm.elements;bannerForm.reset();bannerImage=item?.image||'';fields.id.value=item?.id||'';fields.section.value=item?.section||(activeBannerSection!=='all'?activeBannerSection:'home');fields.eyebrow.value=item?.eyebrow||'NOVEDAD / MUSIK';fields.meta.value=item?.meta||'';fields.title.value=item?.title||'';fields.text.value=item?.text||'';fields.details.value=Array.isArray(item?.details)?item.details.join('\n'):item?.details||'';fields.cta.value=item?.cta||'Ver más';fields.url.value=item?.url||'#academia';fields.color.value=item?.color||'#00eaf2';document.querySelector('#banner-dialog-title').textContent=item?'Editar banner':'Crear promoción';document.querySelector('#banner-submit').textContent=item?'Guardar cambios →':'Publicar banner →';preview.style.backgroundImage=bannerImage?`linear-gradient(90deg,rgba(5,5,7,.82),rgba(5,5,7,.2)),url('${bannerImage}')`:'';preview.querySelector('strong').textContent=item?.title||'Tu promoción';updateBannerFormatHelp();bannerDialog.showModal()}
document.querySelector('#new-banner').onclick=()=>openBannerEditor();document.querySelector('.banner-close').onclick=()=>bannerDialog.close();bannerForm.elements.section.onchange=updateBannerFormatHelp;bannerForm.elements.image.onchange=async event=>{const file=event.target.files[0];if(!file)return;try{event.target.disabled=true;bannerImage=await normalizeBannerImage(file,bannerForm.elements.section.value);preview.style.backgroundImage=`linear-gradient(90deg,rgba(5,5,7,.82),rgba(5,5,7,.2)),url('${bannerImage}')`;showToast('Imagen ajustada al formato de la sección ✓')}catch(error){showToast(error.message);event.target.value=''}finally{event.target.disabled=false}};bannerForm.oninput=()=>{preview.style.setProperty('--accent',bannerForm.elements.color.value);preview.querySelector('strong').textContent=bannerForm.elements.title.value||'Tu promoción'};bannerForm.onsubmit=event=>{event.preventDefault();const form=new FormData(event.target),id=String(form.get('id')||''),existing=banners.find(item=>String(item.id)===id),entry={id:existing?.id||Date.now(),section:String(form.get('section')),eyebrow:String(form.get('eyebrow')),meta:String(form.get('meta')),title:String(form.get('title')),text:String(form.get('text')),details:String(form.get('details')),prices:existing?.prices||[],cta:String(form.get('cta')),url:String(form.get('url')),color:String(form.get('color')),image:bannerImage,enabled:existing?.enabled??true};if(existing)Object.assign(existing,entry);else banners.unshift(entry);saveBanners();bannerDialog.close();bannerImage='';preview.style.backgroundImage='';showToast(existing?'Banner actualizado ✓':'Banner publicado ✓')};
const toast=document.querySelector('.toast');let toastTimer;function showToast(m){toast.textContent=m;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2800)}renderEvents();renderBanners();

const defaultContent=[{id:1,type:'clase',access_scope:'course',label:'CLASE',title:'Fundamentos de mezcla',text:'Ecualización, ganancia y transiciones limpias para construir un set sólido.',duration:'24 min',color:'#00eaf2',url:'#',enabled:true},{id:2,type:'video',access_scope:'club',label:'MASTERCLASS',title:'Secretos de cabina',text:'Hernán Paredes comparte decisiones y recursos de una sesión profesional.',duration:'38 min',color:'#cf00ff',url:'#',enabled:true},{id:3,type:'material',access_scope:'course',label:'DESCARGABLE',title:'Guía de preparación de set',text:'Checklist Musik para organizar música, cues y energía antes de tocar.',duration:'PDF · 12 págs.',color:'#008cff',url:'#',enabled:true}];
let content=JSON.parse(localStorage.getItem('musik-content')||'null')||defaultContent;
const contentList=document.querySelector('#admin-content');
function saveContent(){try{localStorage.setItem('musik-content',JSON.stringify(content));renderContent()}catch{showToast('No pudimos guardar la vista previa. Probá con una imagen más liviana.')}}
async function openAdminContent(item){if(item.file_path){const client=window.MusikAuth?.client;if(!client){showToast('Conectá Supabase para abrir el archivo.');return}const{data,error}=await client.storage.from('member-downloads').createSignedUrl(item.file_path,300);if(error){showToast(error.message);return}open(data.signedUrl,'_blank','noopener')}else if(item.url&&item.url!=='#')open(item.url,'_blank','noopener');else showToast('Este contenido todavía no tiene archivo o enlace.')}
function renderContent(){const labels={clase:'CLASE',video:'MASTERCLASS',material:'DESCARGABLE'};contentList.innerHTML=content.map(c=>`<article class="admin-content-item"><div class="content-icon content-file-icon" style="--accent:${c.color};${c.preview?`background-image:url('${c.preview}')`:''}">${c.preview?'':c.file_kind==='pdf'?'PDF':c.type==='video'?'▶':c.type==='material'?'↓':'♫'}</div><div class="content-info"><small>${labels[c.type]||c.label} · ${(c.access_scope||'course')==='club'?'CLUB CON VIGENCIA':`CURSO · ${c.course_title||'ASIGNADO'}`}${c.file_name?` · ${c.file_name}`:''}</small><h3>${c.title}</h3><p>${c.duration} · ${c.text}</p></div><button class="open-content-admin" data-open-admin-content="${c.id}">Ver</button><button class="delete-banner" data-delete-content="${c.id}" aria-label="Eliminar">×</button><button class="toggle ${c.enabled?'on':''}" data-content-toggle="${c.id}" aria-label="${c.enabled?'Pausar':'Publicar'}"></button></article>`).join('')||'<p class="empty-admin">Todavía no publicaste contenidos.</p>';document.querySelector('#active-content').textContent=content.filter(c=>c.enabled).length;document.querySelector('#total-content').textContent=content.length;document.querySelector('#content-types').textContent=new Set(content.map(c=>c.type)).size;contentList.querySelectorAll('[data-open-admin-content]').forEach(btn=>btn.onclick=()=>openAdminContent(content.find(x=>String(x.id)===String(btn.dataset.openAdminContent))));contentList.querySelectorAll('[data-content-toggle]').forEach(btn=>btn.onclick=()=>{const item=content.find(x=>String(x.id)===String(btn.dataset.contentToggle));item.enabled=!item.enabled;saveContent()});contentList.querySelectorAll('[data-delete-content]').forEach(btn=>btn.onclick=()=>{content=content.filter(x=>String(x.id)!==String(btn.dataset.deleteContent));saveContent()})}
document.querySelector('[data-admin-tab="content"]').addEventListener('click',()=>{document.querySelector('#admin-title').textContent='Contenidos para alumnos'});

const defaultMembers=[{id:1,name:'Lucía Martínez',email:'lucia.martinez@email.com',plan:'Pro Club',status:'activo'},{id:2,name:'Nicolás Fernández',email:'nico.fer@email.com',plan:'Starter',status:'activo'},{id:3,name:'Valentina Rojas',email:'valen.rojas@email.com',plan:'Pro Club',status:'pendiente'}];
let members=JSON.parse(localStorage.getItem('musik-members')||'null')||defaultMembers;
const memberList=document.querySelector('#admin-members');
function saveMembers(){localStorage.setItem('musik-members',JSON.stringify(members));renderMembers()}
function renderMembers(){memberList.innerHTML=members.map(m=>`<article class="admin-content-item"><div class="content-icon" style="--accent:${m.status==='activo'?'#00eaf2':'#ffb020'}">${m.name.charAt(0).toUpperCase()}</div><div class="content-info"><small>${m.plan}${m.artist_name?` · ${m.artist_name}`:''}</small><h3>${m.name}</h3><p>${m.email} · ${m.status==='activo'?'Activo':'Pendiente'}</p></div><button class="delete-banner" data-delete-member="${m.id}" aria-label="Eliminar">×</button><button class="toggle ${m.status==='activo'?'on':''}" data-member-toggle="${m.id}" aria-label="${m.status==='activo'?'Pausar':'Activar'}"></button></article>`).join('')||'<p class="empty-admin">Todavía no agregaste miembros.</p>';document.querySelector('#active-members').textContent=members.filter(m=>m.status==='activo').length;document.querySelector('#total-members').textContent=members.length;document.querySelector('#pending-members').textContent=members.filter(m=>m.status==='pendiente').length;memberList.querySelectorAll('[data-member-toggle]').forEach(btn=>btn.onclick=async()=>{const m=members.find(x=>String(x.id)===String(btn.dataset.memberToggle));if(!m)return;const next=m.status==='activo'?'pendiente':'activo';m.status=next;saveMembers();if(m.real){const client=window.MusikAuth?.client;if(client){try{await client.from('profiles').update({account_status:next}).eq('id',m.id);const{data:rows}=await client.from('memberships').select('id').eq('user_id',m.id).order('created_at',{ascending:false}).limit(1);if(rows&&rows[0]){await client.from('memberships').update(next==='activo'?{status:'active',ends_at:null}:{status:'cancelled',ends_at:new Date().toISOString()}).eq('id',rows[0].id);typeof showToast==='function'&&showToast(next==='activo'?'Membresía reactivada en Supabase ✓':'Membresía cancelada: el alumno pierde el acceso al Club ✓')}else if(next!=='activo'){typeof showToast==='function'&&showToast('Perfil pausado. Este alumno no tiene una fila de membresía para cancelar (revisá si el acceso viene de un curso).')}}catch(err){typeof showToast==='function'&&showToast('No se sincronizó con Supabase: '+(err.message||err))}}}});memberList.querySelectorAll('[data-delete-member]').forEach(btn=>btn.onclick=()=>{members=members.filter(x=>String(x.id)!==String(btn.dataset.deleteMember));saveMembers()})}
async function loadMembers(){const client=window.MusikAuth?.client;if(!client)return renderMembers();const fields='id,email,full_name,artist_name,role,phone,document_number,birth_date,address,emergency_contact,current_course,membership_label,account_status,admin_notes,access_mode,access_ends_at,content_enabled,created_at',profileFields='id,email,full_name,artist_name,role,phone,document_number,birth_date,address,emergency_contact,current_course,membership_label,account_status,admin_notes,created_at';let result=await client.from('profiles').select(fields).order('created_at',{ascending:false});if(result.error)result=await client.from('profiles').select(profileFields).order('created_at',{ascending:false});if(result.error)result=await client.from('profiles').select('id,email,full_name,role,phone,created_at').order('created_at',{ascending:false});const{data,error}=result;if(error||!data?.length)return renderMembers();const savedDetails=JSON.parse(localStorage.getItem('musik-member-profiles')||'{}');const real=data.map(profile=>{const cached=savedDetails[profile.id]||{};const isAdmin=profile.role==='admin';return{id:profile.id,name:profile.full_name||profile.email?.split('@')[0]||'Usuario MUSIK',artist_name:profile.artist_name||cached.artist_name||'',email:profile.email,phone:profile.phone||cached.phone||'',document_number:profile.document_number||cached.document_number||'',birth_date:profile.birth_date||cached.birth_date||'',address:profile.address||cached.address||'',emergency_contact:profile.emergency_contact||cached.emergency_contact||'',course:profile.current_course||cached.course||'',plan:profile.membership_label||cached.plan||(isAdmin?'Administrador':'Cuenta registrada'),status:profile.account_status||cached.status||(isAdmin?'activo':'pendiente'),notes:profile.admin_notes||cached.notes||'',access_mode:profile.access_mode||cached.access_mode||'automatic',access_ends_at:profile.access_ends_at||cached.access_ends_at||'',content_enabled:profile.content_enabled??cached.content_enabled??true,real:true}});const realEmails=new Set(real.map(item=>item.email?.toLowerCase()));members=[...real,...members.filter(item=>!realEmails.has(item.email?.toLowerCase()))];renderMembers()}
const memberDialog = document.querySelector('#new-member-dialog');
const inviteStudentForm = document.querySelector('#member-form');
document.querySelector('#new-member').textContent = '+ Invitar alumno';
document.querySelector('#new-member').onclick = () => memberDialog.showModal();
document.querySelector('.member-close').onclick = () => memberDialog.close();
memberDialog.querySelector('.kicker').textContent = 'ALTA DE ALUMNO';
memberDialog.querySelector('h2').textContent = 'Invitar alumno';
inviteStudentForm.innerHTML = `
  <div class="form-row">
    <label>Nombre completo<input name="name" required maxlength="100" autocomplete="name"></label>
    <label>Email<input name="email" type="email" required maxlength="254" autocomplete="email"></label>
  </div>
  <div class="form-row">
    <label>DNI / documento<input name="document_number" required maxlength="30"></label>
    <label>Teléfono<input name="phone" type="tel" required maxlength="40" autocomplete="tel"></label>
  </div>
  <label>Domicilio<input name="address" required maxlength="180" autocomplete="street-address"></label>
  <div class="form-row">
    <label>Fecha de nacimiento <small>Opcional</small><input name="birth_date" type="date"></label>
    <label>Nombre artístico <small>Opcional</small><input name="artist_name" maxlength="80"></label>
  </div>
  <label>Contacto de emergencia <small>Opcional</small><input name="emergency_contact" maxlength="120"></label>
  <p>El alumno recibe un enlace para elegir su contraseña. El curso se asigna desde Cursos y alumnos.</p>
  <p role="status"></p>
  <button type="submit" class="btn primary">Enviar invitación</button>`;
inviteStudentForm.onsubmit = async (event) => {
  event.preventDefault();
  const client = window.MusikAuth?.client;
  const feedback = inviteStudentForm.querySelector('[role="status"]');
  if (!client) {
    feedback.textContent = 'La conexión con Supabase no está disponible.';
    return;
  }
  const button = inviteStudentForm.querySelector('[type="submit"]');
  button.disabled = true;
  feedback.textContent = 'Enviando invitación…';
  try {
    const body = Object.fromEntries(new FormData(inviteStudentForm));
    const { data, error } = await client.functions.invoke('invite-student', { body });
    if (error || !data?.invited) {
      let detail;
      try { detail = (await error?.context?.json())?.error; } catch {}
      feedback.textContent = detail || 'No pudimos confirmar el envío. Revisá si la cuenta aparece en Miembros antes de reintentar.';
      return;
    }
    inviteStudentForm.reset();
    feedback.textContent = '';
    memberDialog.close();
    showToast(data.profile_saved
      ? 'Invitación enviada. Ya podés asignar el curso.'
      : 'Invitación enviada. Revisá los datos de la ficha en Miembros.');
    loadMembers();
  } catch {
    feedback.textContent = 'No pudimos confirmar el envío. Revisá Miembros antes de reintentar.';
  } finally {
    button.disabled = false;
  }
};
renderMembers();setTimeout(loadMembers,700);

const defaultPlans=[{id:1,name:'Starter',price:12000,tagline:'Lo esencial para arrancar en el Club.',benefits:['Acceso a contenidos base','Descuentos en eventos'],enabled:true},{id:2,name:'Pro Club',price:22000,tagline:'La experiencia completa de Musik.',benefits:['Todo el contenido','Clases en vivo seleccionadas','Eventos exclusivos incluidos'],enabled:true}];
let plans=JSON.parse(localStorage.getItem('musik-plans')||'null')||defaultPlans;
const planList=document.querySelector('#admin-plans');
function savePlans(){localStorage.setItem('musik-plans',JSON.stringify(plans));renderPlans()}
function renderPlans(){planList.innerHTML=plans.map(p=>`<article class="admin-content-item"><div class="content-icon" style="--accent:#cf00ff">$</div><div class="content-info"><small>$${p.price.toLocaleString('es-AR')}/mes</small><h3>${p.name}</h3><p>${p.tagline}</p></div><button class="delete-banner" data-delete-plan="${p.id}" aria-label="Eliminar">×</button><button class="toggle ${p.enabled?'on':''}" data-plan-toggle="${p.id}" aria-label="${p.enabled?'Pausar':'Publicar'}"></button></article>`).join('')||'<p class="empty-admin">Todavía no creaste planes.</p>';document.querySelector('#active-plans').textContent=plans.filter(p=>p.enabled).length;document.querySelector('#total-plans').textContent=plans.length;document.querySelector('#avg-price').textContent=plans.length?`$${Math.round(plans.reduce((a,p)=>a+p.price,0)/plans.length).toLocaleString('es-AR')}`:'—';planList.querySelectorAll('[data-plan-toggle]').forEach(btn=>btn.onclick=()=>{const p=plans.find(x=>x.id===Number(btn.dataset.planToggle));p.enabled=!p.enabled;savePlans()});planList.querySelectorAll('[data-delete-plan]').forEach(btn=>btn.onclick=()=>{plans=plans.filter(x=>x.id!==Number(btn.dataset.deletePlan));savePlans()})}
const planDialog=document.querySelector('#plan-dialog');document.querySelector('#new-plan').onclick=()=>planDialog.showModal();document.querySelector('.plan-close').onclick=()=>planDialog.close();document.querySelector('#plan-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);plans.push({id:Date.now(),name:f.get('name'),price:Number(f.get('price')),tagline:f.get('tagline'),benefits:(f.get('benefits')||'').split('\n').map(s=>s.trim()).filter(Boolean),enabled:true});savePlans();planDialog.close();e.target.reset();showToast('Plan publicado ✓')};
renderPlans();
const contentDialog=document.querySelector('#content-dialog'),contentForm=document.querySelector('#content-form'),contentFilePreview=document.querySelector('#content-file-preview');
const fallbackCourses=[['dj-profesional-1','DJ Profesional 1'],['dj-profesional-2','DJ Profesional 2'],['produccion-musical-1','Producción Musical 1'],['produccion-musical-2','Producción Musical 2'],['carrera-dj-profesional','Carrera DJ Profesional'],['carrera-dj-productor','Carrera DJ Productor'],['musico-electronico','Músico Electrónico'],['cdjs-pioneer','CDJs Pioneer']];const contentCourseField=document.createElement('label');contentCourseField.className='content-course-field';contentCourseField.innerHTML='Curso destinatario <small>Solo lo verán alumnos inscriptos en este curso</small><select name="course_id" required></select>';contentForm.querySelector('.form-row')?.after(contentCourseField);async function loadContentCourses(){let courses=fallbackCourses.map(([id,title])=>({id,title}));const client=window.MusikAuth?.client;if(client){const{data,error}=await client.from('courses').select('id,title').eq('active',true).order('title');if(!error&&data?.length)courses=data}contentCourseField.querySelector('select').innerHTML='<option value="">Elegí un curso</option>'+courses.map(course=>`<option value="${course.id}">${course.title}</option>`).join('')}const lessonField = document.createElement('label');
lessonField.className = 'content-course-field';
lessonField.innerHTML = 'Número de clase <small>Opcional. Si indicás una clase, el material aparece cuando el grupo la tiene liberada.</small><input type="number" name="lesson_number" min="1" max="300" step="1">';
contentCourseField.after(lessonField);
function syncContentScope(){const isCourse=contentForm.elements.access_scope.value==='course';contentCourseField.hidden=!isCourse;lessonField.hidden=!isCourse;contentCourseField.querySelector('select').required=isCourse}contentForm.elements.access_scope.addEventListener('change',syncContentScope);
let preparedContentFile=null;
function normalizeContentImage(file){return new Promise((resolve,reject)=>{if(!['image/jpeg','image/png','image/webp'].includes(file.type))return reject(new Error('Usá una imagen JPG, PNG o WEBP.'));if(file.size>8*1024*1024)return reject(new Error('La imagen supera los 8 MB.'));const image=new Image(),url=URL.createObjectURL(file);image.onload=()=>{const canvas=document.createElement('canvas'),context=canvas.getContext('2d'),targetWidth=1200,targetHeight=675,sourceRatio=image.width/image.height,targetRatio=targetWidth/targetHeight;canvas.width=targetWidth;canvas.height=targetHeight;let sx=0,sy=0,sw=image.width,sh=image.height;if(sourceRatio>targetRatio){sw=image.height*targetRatio;sx=(image.width-sw)/2}else{sh=image.width/targetRatio;sy=(image.height-sh)/2}context.drawImage(image,sx,sy,sw,sh,0,0,targetWidth,targetHeight);URL.revokeObjectURL(url);canvas.toBlob(blob=>{if(!blob)return reject(new Error('No pudimos procesar la imagen.'));resolve({file:new File([blob],`${file.name.replace(/\.[^.]+$/,'')}.webp`,{type:'image/webp'}),preview:canvas.toDataURL('image/webp',.58),kind:'image'})},'image/webp',.84)};image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('No pudimos leer esa imagen.'))};image.src=url})}
function resetContentFilePreview(){preparedContentFile=null;contentFilePreview.classList.remove('has-image','is-pdf');contentFilePreview.style.backgroundImage='';contentFilePreview.querySelector('span').textContent='ARCHIVO';contentFilePreview.querySelector('strong').textContent='Elegí un PDF o una imagen';contentFilePreview.querySelector('small').textContent='La vista se adaptará al formato de las tarjetas.'}
document.querySelector('#new-content').onclick=async()=>{contentForm.reset();resetContentFilePreview();await loadContentCourses();syncContentScope();contentDialog.showModal()};document.querySelector('.content-close').onclick=()=>contentDialog.close();
contentForm.elements.content_file.onchange=async event=>{const file=event.target.files[0];resetContentFilePreview();if(!file)return;try{event.target.disabled=true;if(file.type==='application/pdf'){if(file.size>20*1024*1024)throw new Error('El PDF supera los 20 MB.');preparedContentFile={file,preview:'',kind:'pdf'};contentFilePreview.classList.add('is-pdf');contentFilePreview.querySelector('span').textContent='PDF';contentFilePreview.querySelector('strong').textContent=file.name;contentFilePreview.querySelector('small').textContent=`${(file.size/1024/1024).toFixed(1)} MB · listo para publicar`}else{preparedContentFile=await normalizeContentImage(file);contentFilePreview.classList.add('has-image');contentFilePreview.style.backgroundImage=`linear-gradient(0deg,rgba(5,5,8,.8),rgba(5,5,8,.08)),url('${preparedContentFile.preview}')`;contentFilePreview.querySelector('span').textContent='IMAGEN 16:9';contentFilePreview.querySelector('strong').textContent=file.name;contentFilePreview.querySelector('small').textContent='Ajustada a 1200 × 675 px'}showToast('Archivo preparado ✓')}catch(error){event.target.value='';resetContentFilePreview();showToast(error.message)}finally{event.target.disabled=false}};
contentForm.onsubmit = async event => {
  event.preventDefault();
  const form = new FormData(contentForm);
  const type = String(form.get('type'));
  const scope = String(form.get('access_scope') || 'course');
  const isCourse = scope === 'course';
  const courseId = isCourse ? String(form.get('course_id') || '') : null;
  const lesson = isCourse && form.get('lesson_number') ? Number(form.get('lesson_number')) : null;
  const courseTitle = isCourse ? contentForm.elements.course_id.selectedOptions[0]?.textContent : 'Club MUSIK';
  const externalUrl = String(form.get('url') || '').trim();
  const client = window.MusikAuth?.client;
  const submit = contentForm.querySelector('[type="submit"]');
  if (isCourse && !courseId) return showToast('Elegí el curso que recibirá este material.');
  if (!preparedContentFile && !externalUrl) return showToast('Subí un PDF, una imagen o agregá un enlace.');
  if (lesson && !client) return showToast('Conectá Supabase para publicar material por clase.');

  submit.disabled = true;
  submit.textContent = 'Publicando…';
  let uploadedPath = '';
  let remoteSaved = false;
  try {
    const asset = preparedContentFile;
    if (asset) {
      if (!client) throw new Error('Falta conectar Supabase para guardar el archivo.');
      const cleanName = asset.file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
      const path = `content/${crypto.randomUUID()}-${cleanName}`;
      const { error } = await client.storage.from('member-downloads').upload(path, asset.file, { contentType: asset.file.type });
      if (error) throw error;
      uploadedPath = path;
    }

    const labels = { clase: 'CLASE', video: 'MASTERCLASS', material: 'DESCARGABLE' };
    const entry = {
      id: crypto.randomUUID(), type, access_scope: scope, course_id: courseId,
      course_title: courseTitle, lesson_number: lesson, label: labels[type],
      title: String(form.get('title')), text: String(form.get('text')), duration: String(form.get('duration')),
      url: externalUrl || '#', file_path: uploadedPath, file_name: asset?.file.name || '',
      file_kind: asset?.kind || '', preview: asset?.preview || '', color: String(form.get('color')), enabled: true,
    };
    if (client) {
      const payload = {
        id: entry.id, title: entry.title, description: entry.text, content_type: type === 'clase' ? 'class' : type,
        duration_label: entry.duration, content_url: externalUrl || null, accent_color: entry.color, published: true,
        access_scope: scope, course_id: courseId, file_path: uploadedPath || null,
        file_name: entry.file_name || null, file_kind: entry.file_kind || null,
      };
      if (lesson) payload.lesson_number = lesson;
      const { error } = await client.from('club_content').insert(payload);
      if (error) throw error;
      remoteSaved = true;
    }
    content.unshift(entry);
    saveContent();
    contentDialog.close();
    contentForm.reset();
    resetContentFilePreview();
    showToast(lesson ? `Material de clase ${lesson} guardado. Se verá en los grupos que la tengan liberada.`
      : remoteSaved ? 'Contenido publicado ✓' : 'Contenido guardado en la demo.');
  } catch (error) {
    if (uploadedPath && !remoteSaved) {
      try { await client.storage.from('member-downloads').remove([uploadedPath]); } catch {}
    }
    showToast(error.message || 'No pudimos publicar el contenido.');
  } finally {
    submit.disabled = false;
    submit.textContent = 'Publicar contenido →';
  }
};
renderContent();

/* Agrupación de alumnos y contenidos por curso. */
const courseTab=document.createElement('button');courseTab.dataset.adminTab='course-groups';courseTab.textContent='▦ Cursos y alumnos';document.querySelector('[data-admin-tab="content"]')?.after(courseTab);const courseGroupView=document.createElement('section');courseGroupView.className='admin-view';courseGroupView.dataset.adminView='course-groups';courseGroupView.innerHTML=`<div class="admin-stats"><article><span>Cursos activos</span><b id="group-course-count">—</b></article><article><span>Alumnos inscriptos</span><b id="group-student-count">—</b></article><article><span>Asignación</span><b>Por curso</b></article></div><section class="admin-card"><div class="admin-card-head"><div><h2>Cursos y alumnos</h2><p>Los pagos generan la inscripción. El material asignado a un curso solo aparece para sus alumnos.</p></div><button class="btn primary" id="group-new-content">＋ Publicar material</button></div><div id="course-group-list"></div></section>`;document.querySelector('.admin-page main')?.appendChild(courseGroupView);async function loadCourseGroups(){const list=document.querySelector('#course-group-list'),client=window.MusikAuth?.client;if(!client){const groups=new Map();members.forEach(member=>{const key=member.course||'Sin curso asignado';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(member)});list.innerHTML=[...groups].map(([title,students])=>`<article class="course-group"><div><small>CURSO</small><h3>${title}</h3><p>${students.length} alumno${students.length===1?'':'s'}</p></div><ul>${students.map(student=>`<li><strong>${student.name}</strong><span>${student.email}</span></li>`).join('')}</ul></article>`).join('');document.querySelector('#group-course-count').textContent=groups.size;document.querySelector('#group-student-count').textContent=members.length;return}const[coursesResult,enrollmentsResult,profilesResult]=await Promise.all([client.from('courses').select('id,title,active').order('title'),client.from('enrollments').select('id,user_id,course_id,status').in('status',['active','completed']),client.from('profiles').select('id,full_name,email,artist_name')]);if(coursesResult.error||enrollmentsResult.error||profilesResult.error){list.innerHTML='<p class="empty-admin">No pudimos cargar los grupos. Revisá las migraciones de Supabase.</p>';return}const enrollments=enrollmentsResult.data||[],profiles=new Map((profilesResult.data||[]).map(profile=>[profile.id,profile])),courses=coursesResult.data||[];list.innerHTML=courses.map(course=>{const students=enrollments.filter(row=>row.course_id===course.id).map(row=>({...row,profile:profiles.get(row.user_id)}));return `<article class="course-group"><div><small>${course.active?'CURSO ACTIVO':'CURSO PAUSADO'}</small><h3>${course.title}</h3><p>${students.length} alumno${students.length===1?'':'s'}</p></div><ul>${students.length?students.map(student=>`<li><strong>${student.profile?.full_name||student.profile?.email||'Alumno'}</strong><span>${student.profile?.artist_name||student.profile?.email||''} · ${student.status}</span></li>`).join(''):'<li><span>Todavía no hay alumnos inscriptos.</span></li>'}</ul></article>`}).join('')||'<p class="empty-admin">Todavía no hay cursos creados.</p>';document.querySelector('#group-course-count').textContent=courses.filter(course=>course.active).length;document.querySelector('#group-student-count').textContent=new Set(enrollments.map(row=>row.user_id)).size}courseTab.addEventListener('click',()=>{document.querySelectorAll('[data-admin-tab]').forEach(x=>x.classList.remove('active'));document.querySelectorAll('[data-admin-view]').forEach(x=>x.classList.remove('active'));courseTab.classList.add('active');courseGroupView.classList.add('active');document.querySelector('#admin-title').textContent='Cursos, alumnos y materiales';loadCourseGroups()});courseGroupView.querySelector('#group-new-content').onclick=()=>document.querySelector('#new-content').click();

/* Moderación de tracks enviados por alumnos. */
const adminNav=document.querySelector('.admin-page aside nav');
const trackTab=document.createElement('button');trackTab.dataset.adminTab='tracks';trackTab.textContent='♫ Sello · Tracks';adminNav?.appendChild(trackTab);
const trackAdminView=document.createElement('section');trackAdminView.className='admin-view';trackAdminView.dataset.adminView='tracks';trackAdminView.innerHTML=`<div class="admin-stats track-stats"><article><span>Pendientes</span><b id="pending-tracks">—</b></article><article><span>Aprobados por el sello</span><b id="approved-tracks">—</b></article><article><span>Publicados en el sitio</span><b id="published-tracks">—</b></article><article><span>Rechazados</span><b id="rejected-tracks">—</b></article></div><section class="admin-card"><div class="admin-card-head"><div><h2>Discográfica MUSIK</h2><p>Primero aprobá el material para el sello. Después decidí, por separado, si también se publica en el sitio.</p></div></div><div id="admin-track-list"></div></section>`;
document.querySelector('.admin-page main')?.appendChild(trackAdminView);
trackTab.addEventListener('click',()=>{document.querySelectorAll('[data-admin-tab]').forEach(x=>x.classList.remove('active'));document.querySelectorAll('[data-admin-view]').forEach(x=>x.classList.remove('active'));trackTab.classList.add('active');trackAdminView.classList.add('active');document.querySelector('#admin-title').textContent='Tracks para aprobar';loadAdminTracks()});
const adminTrackList=document.querySelector('#admin-track-list');
function renderAdminTracks(items){document.querySelector('#pending-tracks').textContent=items.filter(x=>x.status==='pending').length;document.querySelector('#approved-tracks').textContent=items.filter(x=>x.status==='approved'&&!x.site_published).length;document.querySelector('#published-tracks').textContent=items.filter(x=>x.site_published).length;document.querySelector('#rejected-tracks').textContent=items.filter(x=>x.status==='rejected').length;adminTrackList.innerHTML=items.length?items.map(item=>{const label=item.site_published?'PUBLICADO EN EL SITIO':item.status==='pending'?'PENDIENTE':item.status==='approved'?'APROBADO POR EL SELLO':'RECHAZADO',statusClass=item.site_published?'published':item.status;return `<article class="admin-track"><span class="track-review-status ${statusClass}">${label}</span><div><small>${item.genre||'MUSIK'} · ${item.user_email||'ALUMNO'}</small><h3>${item.title}</h3><p>${item.artist_name}${item.message?` · ${item.message}`:''}</p></div><audio controls preload="none" src="${item.audio_url}"></audio><div class="track-review-actions">${item.status==='pending'||item.status==='rejected'?`<button class="approve-track" data-track-status="approved" data-track-id="${item.id}">Aprobar para el sello</button>`:''}${item.status==='approved'&&!item.site_published?`<button class="publish-track" data-track-status="publish" data-track-id="${item.id}">Publicar en el sitio</button>`:''}${item.site_published?`<button data-track-status="unpublish" data-track-id="${item.id}">Retirar del sitio</button>`:''}${item.status!=='rejected'?`<button class="reject-track" data-track-status="rejected" data-track-id="${item.id}">Rechazar</button>`:''}</div></article>`}).join(''):'<p class="empty-admin">No hay tracks enviados todavía.</p>';adminTrackList.querySelectorAll('[data-track-status]').forEach(button=>button.onclick=()=>reviewTrack(button.dataset.trackId,button.dataset.trackStatus))}
async function loadAdminTracks(){let items=JSON.parse(localStorage.getItem('musik-track-submissions')||'[]');const client=window.MusikAuth?.client;if(client){const{data,error}=await client.from('track_submissions').select('*').order('created_at',{ascending:false});if(!error)items=data}renderAdminTracks(items)}
async function reviewTrack(id,action){const now=new Date().toISOString(),payload=action==='publish'?{site_published:true,published_at:now}:action==='unpublish'?{site_published:false,published_at:null}:action==='approved'?{status:'approved',site_published:false,reviewed_at:now}:{status:'rejected',site_published:false,reviewed_at:now},client=window.MusikAuth?.client;let saved=false;if(client){const{error}=await client.from('track_submissions').update(payload).eq('id',id);saved=!error}if(!saved){const items=JSON.parse(localStorage.getItem('musik-track-submissions')||'[]');const item=items.find(x=>String(x.id)===String(id));if(item){Object.assign(item,payload);localStorage.setItem('musik-track-submissions',JSON.stringify(items))}}const feedback={approved:'Track aprobado para el sello MUSIK ✓',publish:'Track publicado en el sitio ✓',unpublish:'Track retirado del sitio; continúa aprobado por el sello',rejected:'Track rechazado'};showToast(feedback[action]||'Estado actualizado');loadAdminTracks()}

/* Ficha individual y envíos privados o masivos a miembros. */
const memberDeliveryDialog=document.createElement('dialog');memberDeliveryDialog.id='member-delivery-dialog';memberDeliveryDialog.innerHTML=`<button class="modal-close delivery-close" aria-label="Cerrar">×</button><span class="kicker" id="delivery-scope">MIEMBRO</span><h2 id="delivery-heading">Enviar a miembro</h2><div class="member-profile-summary" id="member-profile-summary"></div><form id="member-delivery-form"><input type="hidden" name="recipient_email"><label>Tipo de envío<select name="kind"><option value="message">Mensaje</option><option value="content">Contenido exclusivo</option></select></label><label>Título<input name="title" required maxlength="100" placeholder="Título del mensaje o contenido"></label><label>Mensaje / descripción<textarea name="body" required rows="4" maxlength="800" placeholder="Escribí el contenido para el alumno"></textarea></label><label>Enlace opcional<input name="url" type="url" placeholder="https://..."></label><button class="btn primary" type="submit">Enviar ahora →</button></form>`;document.body.appendChild(memberDeliveryDialog);
const deliveryForm=memberDeliveryDialog.querySelector('form'),deliverySummary=document.querySelector('#member-profile-summary');
function openMemberDelivery(member=null){const all=!member;document.querySelector('#delivery-scope').textContent=all?'ENVÍO MASIVO':'FICHA DEL MIEMBRO';document.querySelector('#delivery-heading').textContent=all?'Enviar a todos los miembros':`Enviar a ${member.name}`;deliveryForm.recipient_email.value=all?'':member.email;deliverySummary.innerHTML=all?'<strong>Toda la comunidad</strong><span>El envío aparecerá en el panel de cada miembro.</span>':`<div class="content-icon" style="--accent:${member.status==='activo'?'#00eaf2':'#ffb020'}">${member.name[0]}</div><div><strong>${member.name}</strong><span>${member.email}</span><small>${member.plan} · ${member.status}</small></div>`;memberDeliveryDialog.showModal()}
memberDeliveryDialog.querySelector('.delivery-close').onclick=()=>memberDeliveryDialog.close();
const memberProfileDialog=document.createElement('dialog');memberProfileDialog.id='member-profile-dialog';memberProfileDialog.innerHTML=`<button class="modal-close profile-close" aria-label="Cerrar">×</button><span class="kicker">FICHA ADMINISTRATIVA</span><h2 id="profile-heading">Datos del alumno</h2><p class="profile-help">La ficha se completa durante la compra. El administrador puede actualizar los datos y controlar la vigencia.</p><form id="member-profile-form"><input type="hidden" name="id"><div class="form-row"><label>Nombre completo<input name="full_name" required maxlength="100"></label><label>Nombre artístico / de fantasía<input name="artist_name" maxlength="80" placeholder="Alias como DJ o productor"></label></div><label>Email de acceso<input name="email" type="email" readonly></label><div class="form-row"><label>Teléfono<input name="phone" type="tel" maxlength="40" placeholder="Ej. 11 5419-0480"></label><label>DNI / documento<input name="document_number" maxlength="30"></label></div><div class="form-row"><label>Fecha de nacimiento<input name="birth_date" type="date"></label><label>Contacto de emergencia<input name="emergency_contact" maxlength="120" placeholder="Nombre y teléfono"></label></div><label>Domicilio<input name="address" maxlength="180"></label><div class="form-row"><label>Curso actual<input name="current_course" maxlength="100" placeholder="Ej. DJ Profesional"></label><label>Plan o acceso<input name="membership_label" maxlength="80" placeholder="Ej. Pro Club"></label></div><div class="access-control-box"><span class="kicker">VIGENCIA Y CONTENIDO</span><div class="form-row"><label>Control del acceso<select name="access_mode"><option value="automatic">Automático según pago</option><option value="manual_on">Habilitado manualmente</option><option value="manual_off">Deshabilitado manualmente</option></select></label><label>Vigente hasta <small>vacío = sin vencimiento manual</small><input name="access_ends_at" type="date"></label></div><label class="admin-check"><input name="content_enabled" type="checkbox" checked> Mantener visible el contenido asignado al alumno</label></div><label>Estado de la cuenta<select name="account_status"><option value="activo">Activo</option><option value="pendiente">Pendiente</option><option value="pausado">Pausado</option><option value="finalizado">Curso finalizado</option></select></label><label>Observaciones internas<textarea name="admin_notes" rows="4" maxlength="1200" placeholder="Seguimiento, preferencias, pagos pendientes u otra información útil"></textarea></label><div class="profile-actions"><button class="btn ghost" type="button" id="profile-send-message">Enviar mensaje</button><button class="btn primary" type="submit">Guardar ficha →</button></div></form>`;document.body.appendChild(memberProfileDialog);
const memberProfileForm=memberProfileDialog.querySelector('form');let activeProfileMember=null;
function openMemberProfile(member){activeProfileMember=member;document.querySelector('#profile-heading').textContent=member.name||'Datos del alumno';memberProfileForm.elements.id.value=member.id;memberProfileForm.elements.full_name.value=member.name||'';memberProfileForm.elements.artist_name.value=member.artist_name||'';memberProfileForm.elements.email.value=member.email||'';memberProfileForm.elements.phone.value=member.phone||'';memberProfileForm.elements.document_number.value=member.document_number||'';memberProfileForm.elements.birth_date.value=member.birth_date||'';memberProfileForm.elements.address.value=member.address||'';memberProfileForm.elements.emergency_contact.value=member.emergency_contact||'';memberProfileForm.elements.current_course.value=member.course||'';memberProfileForm.elements.membership_label.value=member.plan||'';memberProfileForm.elements.access_mode.value=member.access_mode||'automatic';memberProfileForm.elements.access_ends_at.value=member.access_ends_at?String(member.access_ends_at).slice(0,10):'';memberProfileForm.elements.content_enabled.checked=member.content_enabled!==false;memberProfileForm.elements.account_status.value=['activo','pendiente','pausado','finalizado'].includes(member.status)?member.status:'pendiente';memberProfileForm.elements.admin_notes.value=member.notes||'';memberProfileDialog.showModal()}
memberProfileDialog.querySelector('.profile-close').onclick=()=>memberProfileDialog.close();document.querySelector('#profile-send-message').onclick=()=>{if(!activeProfileMember)return;memberProfileDialog.close();openMemberDelivery(activeProfileMember)};
memberProfileForm.onsubmit=async event=>{event.preventDefault();const form=new FormData(memberProfileForm),id=String(form.get('id')),member=members.find(item=>String(item.id)===id);if(!member)return;const details={name:String(form.get('full_name')).trim(),artist_name:String(form.get('artist_name')).trim(),phone:String(form.get('phone')).trim(),document_number:String(form.get('document_number')).trim(),birth_date:String(form.get('birth_date')),address:String(form.get('address')).trim(),emergency_contact:String(form.get('emergency_contact')).trim(),course:String(form.get('current_course')).trim(),plan:String(form.get('membership_label')).trim()||'Cuenta registrada',access_mode:String(form.get('access_mode')||'automatic'),access_ends_at:String(form.get('access_ends_at')||''),content_enabled:form.get('content_enabled')==='on',status:String(form.get('account_status')),notes:String(form.get('admin_notes')).trim()};Object.assign(member,details);const cached=JSON.parse(localStorage.getItem('musik-member-profiles')||'{}');cached[id]=details;localStorage.setItem('musik-member-profiles',JSON.stringify(cached));let remoteSaved=!member.real;const client=window.MusikAuth?.client;if(client&&member.real){const payload={full_name:details.name,artist_name:details.artist_name||null,phone:details.phone||null,document_number:details.document_number||null,birth_date:details.birth_date||null,address:details.address||null,emergency_contact:details.emergency_contact||null,current_course:details.course||null,membership_label:details.plan||null,access_mode:details.access_mode,access_ends_at:details.access_ends_at?`${details.access_ends_at}T23:59:59-03:00`:null,content_enabled:details.content_enabled,account_status:details.status,admin_notes:details.notes||null,updated_at:new Date().toISOString()};const{error}=await client.from('profiles').update(payload).eq('id',id);remoteSaved=!error}localStorage.setItem('musik-members',JSON.stringify(members.filter(item=>!item.real)));renderMembers();memberProfileDialog.close();showToast(remoteSaved?'Ficha y vigencia actualizadas ✓':'Ficha guardada en la demo · falta ejecutar la migración de Supabase')};
const membersHead=document.querySelector('[data-admin-view="members"] .admin-card-head');const newMemberButton=document.querySelector('#new-member');const memberHeadActions=document.createElement('div');memberHeadActions.className='member-head-actions';const bulkDelivery=document.createElement('button');bulkDelivery.className='btn ghost bulk-delivery';bulkDelivery.textContent='✦ Envío masivo';bulkDelivery.onclick=()=>openMemberDelivery();if(membersHead&&newMemberButton){memberHeadActions.append(newMemberButton,bulkDelivery);membersHead.appendChild(memberHeadActions)}
const originalRenderMembers=renderMembers;renderMembers=function(){originalRenderMembers();[...memberList.querySelectorAll('.admin-content-item')].forEach((row,index)=>{const member=members[index];if(!member)return;row.classList.add('member-row');row.setAttribute('tabindex','0');row.setAttribute('role','button');row.setAttribute('aria-label',`Abrir ficha de ${member.name}`);row.onclick=event=>{if(event.target.closest('button'))return;openMemberProfile(member)};row.onkeydown=event=>{if(event.key==='Enter')openMemberProfile(member)};const openButton=document.createElement('button');openButton.className='open-member';openButton.textContent='Abrir ficha →';openButton.onclick=event=>{event.stopPropagation();openMemberProfile(member)};row.querySelector('.delete-banner')?.before(openButton)})};renderMembers();
deliveryForm.onsubmit=async event=>{event.preventDefault();const form=new FormData(deliveryForm),entry={id:crypto.randomUUID(),recipient_email:String(form.get('recipient_email')||'')||null,kind:String(form.get('kind')),title:String(form.get('title')),body:String(form.get('body')),url:String(form.get('url')||''),created_at:new Date().toISOString()};let saved=false;const client=window.MusikAuth?.client;if(client){const{error}=await client.from('member_deliveries').insert(entry);saved=!error}if(!saved){const items=JSON.parse(localStorage.getItem('musik-member-deliveries')||'[]');items.unshift(entry);localStorage.setItem('musik-member-deliveries',JSON.stringify(items))}memberDeliveryDialog.close();deliveryForm.reset();showToast(entry.recipient_email?'Envío entregado al miembro ✓':'Envío masivo entregado ✓')};

/* Biblioteca de descargas administrable y protegida para miembros. */
const downloadTab=document.createElement('button');downloadTab.dataset.adminTab='downloads';downloadTab.textContent='↓ Descargas';adminNav?.appendChild(downloadTab);
const downloadAdminView=document.createElement('section');downloadAdminView.className='admin-view';downloadAdminView.dataset.adminView='downloads';downloadAdminView.innerHTML=`<div class="admin-stats"><article><span>Publicados</span><b id="active-downloads">—</b></article><article><span>Total de recursos</span><b id="total-downloads">—</b></article><article><span>Acceso</span><b>Club</b></article></div><section class="admin-card"><div class="admin-card-head"><div><h2>Biblioteca de descargas</h2><p>Publicá tips, tracks y materiales. Solo los miembros pueden descargar.</p></div><button class="btn primary" id="new-download">＋ Nuevo recurso</button></div><div id="admin-download-list"></div></section>`;document.querySelector('.admin-page main')?.appendChild(downloadAdminView);
const downloadDialog=document.createElement('dialog');downloadDialog.id='download-dialog';downloadDialog.innerHTML=`<button class="modal-close download-close" aria-label="Cerrar">×</button><span class="kicker">NUEVO RECURSO</span><h2>Publicar descarga</h2><form id="download-form"><div class="form-row"><label>Categoría<select name="category"><option value="tip">Tip</option><option value="track">Track</option><option value="material">Material</option></select></label><label>Título<input name="title" required maxlength="90"></label></div><label>Descripción<textarea name="description" required rows="3" maxlength="350"></textarea></label><label>Archivo privado <small>PDF, ZIP, MP3, WAV o imagen · máximo 50 MB</small><input name="file" type="file"></label><label>O enlace externo<input name="external_url" type="url" placeholder="https://..."></label><button class="btn primary" type="submit">Publicar para miembros →</button></form>`;document.body.appendChild(downloadDialog);
const downloadList=document.querySelector('#admin-download-list'),downloadForm=document.querySelector('#download-form');let adminDownloads=[];
function renderAdminDownloads(){document.querySelector('#active-downloads').textContent=adminDownloads.filter(x=>x.enabled!==false).length;document.querySelector('#total-downloads').textContent=adminDownloads.length;downloadList.innerHTML=adminDownloads.length?adminDownloads.map(item=>`<article class="admin-download"><span>${item.category.toUpperCase()}</span><div><h3>${item.title}</h3><p>${item.description}</p><small>${item.file_name||item.external_url||'Recurso Musik'}</small></div><button class="delete-banner" data-delete-download="${item.id}" aria-label="Eliminar">×</button><button class="toggle ${item.enabled!==false?'on':''}" data-toggle-download="${item.id}"></button></article>`).join(''):'<p class="empty-admin">Todavía no publicaste descargas.</p>';downloadList.querySelectorAll('[data-toggle-download]').forEach(button=>button.onclick=()=>toggleDownload(button.dataset.toggleDownload));downloadList.querySelectorAll('[data-delete-download]').forEach(button=>button.onclick=()=>deleteDownload(button.dataset.deleteDownload))}
async function loadAdminDownloads(){adminDownloads=JSON.parse(localStorage.getItem('musik-downloads')||'[]');const client=window.MusikAuth?.client;if(client){const{data,error}=await client.from('member_downloads').select('*').order('created_at',{ascending:false});if(!error)adminDownloads=data}renderAdminDownloads()}
async function toggleDownload(id){const item=adminDownloads.find(x=>String(x.id)===String(id));if(!item)return;item.enabled=item.enabled===false;const client=window.MusikAuth?.client;let saved=false;if(client){const{error}=await client.from('member_downloads').update({enabled:item.enabled}).eq('id',id);saved=!error}if(!saved)localStorage.setItem('musik-downloads',JSON.stringify(adminDownloads));renderAdminDownloads()}
async function deleteDownload(id){const client=window.MusikAuth?.client;let saved=false;if(client){const{error}=await client.from('member_downloads').delete().eq('id',id);saved=!error}adminDownloads=adminDownloads.filter(x=>String(x.id)!==String(id));if(!saved)localStorage.setItem('musik-downloads',JSON.stringify(adminDownloads));renderAdminDownloads()}
downloadTab.onclick=()=>{document.querySelectorAll('[data-admin-tab]').forEach(x=>x.classList.remove('active'));document.querySelectorAll('[data-admin-view]').forEach(x=>x.classList.remove('active'));downloadTab.classList.add('active');downloadAdminView.classList.add('active');document.querySelector('#admin-title').textContent='Descargas para miembros';loadAdminDownloads()};document.querySelector('#new-download').onclick=()=>downloadDialog.showModal();downloadDialog.querySelector('.download-close').onclick=()=>downloadDialog.close();
downloadForm.onsubmit=async event=>{event.preventDefault();const form=new FormData(downloadForm),file=form.get('file'),client=window.MusikAuth?.client;let filePath='',fileName=file?.size?file.name:'',externalUrl=String(form.get('external_url')||'');const submit=downloadForm.querySelector('button[type="submit"]');if(!file?.size&&!externalUrl){showToast('Subí un archivo o agregá un enlace.');return}if(file?.size>50*1024*1024){showToast('El archivo supera los 50 MB.');return}submit.disabled=true;submit.textContent='Publicando…';try{if(file?.size){if(!client)throw new Error('Falta conectar Supabase.');filePath=`${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,'-')}`;const{error}=await client.storage.from('member-downloads').upload(filePath,file,{contentType:file.type,upsert:false});if(error)throw error}const entry={id:crypto.randomUUID(),category:String(form.get('category')),title:String(form.get('title')),description:String(form.get('description')),file_path:filePath,file_name:fileName,external_url:externalUrl,enabled:true,created_at:new Date().toISOString()};let saved=false;if(client){const{error}=await client.from('member_downloads').insert(entry);saved=!error}if(!saved){adminDownloads.unshift(entry);localStorage.setItem('musik-downloads',JSON.stringify(adminDownloads))}downloadDialog.close();downloadForm.reset();showToast('Recurso publicado para miembros ✓');loadAdminDownloads()}catch(error){showToast(error.message||'No pudimos publicar el recurso.')}finally{submit.disabled=false;submit.textContent='Publicar para miembros →'}};

/* Reservas reales de alumnos: detalle de miembro, actividad, fecha y horario. */
const agendaView=document.querySelector('[data-admin-view="agenda"]');const bookingAdminCard=document.createElement('section');bookingAdminCard.className='admin-card admin-bookings-card';bookingAdminCard.innerHTML=`<div class="admin-card-head"><div><h2>Reservas de alumnos</h2><p>Salas, cursos y clases confirmadas desde el Club.</p></div><button class="preview-link" id="refresh-bookings">Actualizar ↻</button></div><div id="admin-booking-list"><p class="empty-admin">Cargando reservas…</p></div>`;agendaView?.appendChild(bookingAdminCard);const adminBookingList=document.querySelector('#admin-booking-list');
function renderAdminBookings(items){const active=items.filter(item=>item.status==='confirmed');adminBookingList.innerHTML=items.length?items.map(item=>`<article class="admin-booking ${item.status}"><div class="admin-date">${item.day}<small>${item.month}</small></div><div><small>${String(item.booking_type).toUpperCase()}</small><h3>${item.title}</h3><p>${item.time_label} h · ${item.place}</p></div><div class="admin-booking-member"><strong>${item.member_artist_name||item.member_name||'Miembro MUSIK'}</strong>${item.member_artist_name?`<small>${item.member_name}</small>`:''}<span>${item.member_email}</span></div><span class="admin-booking-status">${item.status==='confirmed'?'CONFIRMADA':'CANCELADA'}</span></article>`).join(''):'<p class="empty-admin">Todavía no hay reservas registradas.</p>';document.querySelector('#total-bookings').textContent=active.length||events.reduce((a,e)=>a+e.booked,0)}
async function loadAdminBookings(){let items=JSON.parse(localStorage.getItem('musik-club-bookings')||'[]');const client=window.MusikAuth?.client;if(client){const{data,error}=await client.from('club_bookings').select('*').order('created_at',{ascending:false});if(!error)items=data}renderAdminBookings(items)}
document.querySelector('#refresh-bookings').onclick=loadAdminBookings;document.querySelector('[data-admin-tab="agenda"]')?.addEventListener('click',loadAdminBookings);setTimeout(loadAdminBookings,900);
const adminThemeKey='musik-admin-theme';
function applyAdminTheme(theme){document.body.classList.toggle('theme-light',theme==='light');const button=document.querySelector('#admin-theme-toggle');if(button){button.textContent=theme==='light'?'☾ Modo oscuro':'☀ Modo claro';button.setAttribute('aria-pressed',String(theme==='light'))}}
let adminTheme='dark';try{adminTheme=localStorage.getItem(adminThemeKey)||'dark'}catch{}applyAdminTheme(adminTheme);
const adminThemeButton=document.createElement('button');adminThemeButton.id='admin-theme-toggle';adminThemeButton.className='theme-toggle';adminThemeButton.type='button';adminThemeButton.setAttribute('aria-label','Cambiar fondo del panel');document.querySelector('.admin-header-actions')?.prepend(adminThemeButton);applyAdminTheme(adminTheme);adminThemeButton.onclick=()=>{adminTheme=document.body.classList.contains('theme-light')?'dark':'light';try{localStorage.setItem(adminThemeKey,adminTheme)}catch{}applyAdminTheme(adminTheme)};

// Manual enrollment leaves payment records and existing course progress intact.
const manualEnrollmentButton = document.createElement('button');
manualEnrollmentButton.type = 'button';
manualEnrollmentButton.className = 'preview-link';
manualEnrollmentButton.textContent = 'Asignar alumno';
courseGroupView.querySelector('#group-new-content').before(manualEnrollmentButton);

const manualEnrollmentDialog = document.createElement('dialog');
manualEnrollmentDialog.innerHTML = `
  <h2>Asignar alumno a un curso</h2>
  <p>Esta inscripción habilita el material del curso. La aprobación del Club se gestiona por separado.</p>
  <form>
    <label>Alumno<select name="student" required></select></label>
    <label>Curso<select name="course" required></select></label>
    <button type="submit" class="btn primary">Guardar inscripción</button>
    <button type="button" data-close>Cancelar</button>
  </form>`;
document.body.append(manualEnrollmentDialog);
const manualEnrollmentForm = manualEnrollmentDialog.querySelector('form');
const manualEnrollmentSubmit = manualEnrollmentForm.querySelector('[type="submit"]');
manualEnrollmentDialog.querySelector('[data-close]').onclick = () => manualEnrollmentDialog.close();

manualEnrollmentButton.onclick = async () => {
  const client = window.MusikAuth?.client;
  if (!client) return showToast('Conectá Supabase para asignar un curso.');
  manualEnrollmentButton.disabled = true;
  try {
    const [students, courses] = await Promise.all([
      client.from('profiles').select('id,full_name,email').eq('role', 'student').order('full_name'),
      client.from('courses').select('id,title').eq('active', true).order('title'),
    ]);
    if (students.error || courses.error) throw students.error || courses.error;
    manualEnrollmentForm.elements.student.replaceChildren(
      new Option('Seleccioná un alumno', ''),
      ...students.data.map(student => new Option(
        student.full_name ? `${student.full_name} · ${student.email}` : student.email, student.id,
      )),
    );
    manualEnrollmentForm.elements.course.replaceChildren(
      new Option('Seleccioná un curso', ''),
      ...courses.data.map(course => new Option(course.title, course.id)),
    );
    manualEnrollmentDialog.showModal();
  } catch {
    showToast('No pudimos cargar los alumnos y cursos.');
  } finally {
    manualEnrollmentButton.disabled = false;
  }
};

manualEnrollmentForm.onsubmit = async event => {
  event.preventDefault();
  manualEnrollmentSubmit.disabled = true;
  try {
    const client = window.MusikAuth?.client;
    if (!client) throw new Error('Supabase no está conectado.');
    const { error } = await client.from('enrollments').insert({
      user_id: manualEnrollmentForm.elements.student.value,
      course_id: manualEnrollmentForm.elements.course.value,
      status: 'active',
      access_granted_by_admin: true,
    });
    if (error) throw error;
    manualEnrollmentDialog.close();
    showToast('Inscripción guardada.');
    loadCourseGroups();
  } catch (error) {
    showToast(error.code === '23505'
      ? 'Ya existe una inscripción de ese alumno en el curso.'
      : 'No pudimos guardar la inscripción.');
  } finally {
    manualEnrollmentSubmit.disabled = false;
  }
};

const admissions = document.createElement('section');
admissions.className = 'admin-card';
admissions.innerHTML = `<div class="admin-card-head"><div><h2>Solicitudes al Club</h2>
  <p>La aprobación habilita el Club. Las inscripciones se gestionan desde Cursos y alumnos.</p></div></div>
  <div aria-live="polite" data-admissions></div>`;
document.querySelector('[data-admin-view="members"]').append(admissions);
const admissionList = admissions.querySelector('[data-admissions]');
const admissionLabels = { pending: 'Pendiente', approved: 'Aprobada', denied: 'Rechazada' };

async function loadAdmissions() {
  const client = window.MusikAuth?.client;
  if (!client) return;
  admissionList.textContent = 'Cargando solicitudes…';
  const { data, error } = await client.from('profiles')
    .select('id,full_name,email,club_admission')
    .in('club_admission', ['pending', 'approved', 'denied'])
    .order('created_at', { ascending: false });
  if (error) {
    admissionList.textContent = 'No pudimos cargar las solicitudes al Club.';
    return;
  }
  admissionList.textContent = data.length ? '' : 'Todavía no hay solicitudes.';
  for (const item of data) {
    const row = document.createElement('article');
    row.className = 'admin-member';
    const detail = document.createElement('p');
    detail.textContent = `${item.full_name || item.email} · ${item.email} · ${admissionLabels[item.club_admission]}`;
    row.append(detail);
    for (const status of ['approved', 'denied']) {
      if (item.club_admission === status) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'preview-link';
      button.textContent = status === 'approved' ? 'Aprobar'
        : item.club_admission === 'approved' ? 'Revocar Club' : 'Rechazar';
      button.onclick = async () => {
        row.querySelectorAll('button').forEach(control => { control.disabled = true; });
        const { data: updated, error: saveError } = await client.from('profiles')
          .update({ club_admission: status }).eq('id', item.id)
          .eq('club_admission', item.club_admission).select('id').maybeSingle();
        showToast(saveError || !updated ? 'No pudimos actualizar la solicitud.' : 'Solicitud actualizada.');
        loadAdmissions();
      };
      row.append(button);
    }
    admissionList.append(row);
  }
}

document.querySelector('[data-admin-tab="members"]').addEventListener('click', loadAdmissions);
