let step=1,phone='',application={documents:{}},draftTimer=null;
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
async function api(path,opt={}){const r=await fetch(path,{...opt,headers:{'Content-Type':'application/json',...(opt.headers||{})}}),d=await r.json();if(!r.ok)throw new Error(d.error||'Request failed');return d}
async function sendPartnerOtp(){phone=$('#otpPhone').value.trim();if(!/^[6-9]\d{9}$/.test(phone))return toast('Enter a valid 10-digit mobile number');
 try{const r=await api('/api/delivery/otp/send',{method:'POST',body:JSON.stringify({phone})});$('#otpBox').classList.remove('hidden');$('#otpMessage').textContent=r.demoOtp?`Demo OTP: ${r.demoOtp}`:'OTP sent. It expires in 5 minutes.'}catch(e){$('#otpMessage').textContent=e.message}}
async function verifyPartnerOtp(){const otp=$('#otpCode').value.trim();try{await api('/api/delivery/otp/verify',{method:'POST',body:JSON.stringify({phone,otp})});phone=$('#otpPhone').value.trim();$('#otpScreen').classList.add('hidden');$('#onboarding').classList.remove('hidden');$('#partnerPhone').value=phone;loadDraft();showStep(1)}catch(e){$('#otpMessage').textContent=e.message}}
function collectForm(){const data={};new FormData($('#partnerForm')).forEach((v,k)=>data[k]=v);return data}
function loadDraft(){try{const saved=JSON.parse(localStorage.getItem('delivery_draft_'+phone)||'{}');if(saved.data){application={...saved.data,documents:saved.documents||{}};Object.entries(application).forEach(([k,v])=>{const el=$('#partnerForm [name="'+k+'"]');if(el&&typeof v==='string')el.value=v});showStep(saved.step||1)}}catch{}}
function saveDraft(){const data=collectForm();application={...application,...data,phone,documents:application.documents||{}};localStorage.setItem('delivery_draft_'+phone,JSON.stringify({data:application,documents:application.documents,step}));
 api('/api/delivery/application',{method:'POST',body:JSON.stringify({draft:true,application})}).catch(()=>{});toast('Draft saved')}
function showStep(n){step=n;document.querySelectorAll('.step').forEach(x=>x.classList.toggle('hidden',+x.dataset.step!==n));$('#progressBar').style.width=(n/7*100)+'%';$('#stepLabels').innerHTML=[1,2,3,4,5,6,7].map(i=>`<span>${i===n?'●':'○'} ${['Personal','KYC','Address','Vehicle','Bank','Work','Review'][i-1]}</span>`).join('');$('#nextBtn').textContent=n===7?'Submit application':'Continue';if(n===7)renderReview()}
function nextStep(){if(step<7){if(!validateStep(step))return;saveDraft();showStep(step+1)}else submitApplication()}
function previousStep(){if(step>1)showStep(step-1)}
function validateStep(n){const inputs=[...document.querySelectorAll('.step[data-step="'+n+'"] input,.step[data-step="'+n+'"] select,.step[data-step="'+n+'"] textarea')].filter(x=>x.required);for(const x of inputs){if(!x.checkValidity()){x.reportValidity();return false}}
 if(n===5){const f=$('#partnerForm [name="accountNumber"]').value,c=$('#partnerForm [name="confirmAccount"]').value;if(f!==c){toast('Account numbers do not match');return false}}
 if(n===2&&!application.documents.identityFront){toast('Upload the identity document front');return false}
 if(n===5&&!application.documents.bankProof){toast('Upload bank proof');return false}return true}
function readOne(input,key){const file=input.files&&input.files[0];if(!file)return;if(file.size>5*1024*1024)return toast('File must be under 5 MB');
 if(!['image/jpeg','image/png','application/pdf'].includes(file.type))return toast('Use JPG, PNG or PDF');
 const reader=new FileReader();reader.onload=()=>{application.documents[key]=reader.result;toast('File ready');if(key==='profilePhoto')$('#profilePhotoPreview').innerHTML='<img src="'+reader.result+'" alt="Profile">'};
 reader.onerror=()=>toast('Could not read file');reader.readAsDataURL(file)}
function renderReview(){const d=collectForm();$('#reviewSummary').innerHTML=`<div class="review-grid">
 <div class="review-item"><b>Personal</b>${esc(d.fullName||'')} · ${esc(d.phone||phone)}</div><div class="review-item"><b>Identity</b>${esc(d.identityType||'')} · ${esc(d.identityNumber||'')}</div>
 <div class="review-item"><b>Address</b>${esc(d.city||'')}, ${esc(d.state||'')} · ${esc(d.pin||'')}</div><div class="review-item"><b>Vehicle</b>${esc(d.vehicleType||'')} · ${esc(d.registrationNumber||'')}</div>
 <div class="review-item"><b>Bank</b>${esc(d.bankName||'')} · ****${esc(d.accountNumber||'').slice(-4)}</div><div class="review-item"><b>Work</b>${esc(d.workType||'')} · ${esc(d.shift||'')}</div></div>`}
async function submitApplication(){if(!validateStep(7))return;const data=collectForm();application={...application,...data,phone,documents:application.documents||{}};
 try{const r=await api('/api/delivery/application',{method:'POST',body:JSON.stringify({draft:false,application})});localStorage.removeItem('delivery_draft_'+phone);toast('Application submitted: '+r.applicationId);showStatus(r.application)}catch(e){toast(e.message)}}
async function showStatus(app){if(app){renderStatus(app);return}try{const r=await api('/api/delivery/application');renderStatus(r.application)}catch(e){toast(e.message)}}
function renderStatus(app){if(!app){$('#statusScreen').classList.remove('hidden');$('#statusContent').innerHTML='<div class="notice">No application submitted yet.</div>';return}
 application={...app,documents:app.documents||{}};phone=app.phone||phone;
 $('#onboarding').classList.add('hidden');$('#statusScreen').classList.remove('hidden');$('#headerStatus').textContent=app.applicationId||'';
 const statuses=['DRAFT','SUBMITTED','UNDER_REVIEW','DOCUMENTS_REQUIRED','RESUBMISSION_PENDING','APPROVED','REJECTED','SUSPENDED','ACTIVE','INACTIVE'];
 $('#statusContent').innerHTML=`<div class="status-badge">${esc(app.status)}</div><p><b>Application ID:</b> ${esc(app.applicationId||'-')}</p><p><b>Submitted:</b> ${esc(app.submittedAt?new Date(app.submittedAt).toLocaleString():'-')}</p>
 <p>${esc(app.adminRemarks||'Your application is being processed.')}</p><div>${statuses.map(s=>`<div class="status-row ${statuses.indexOf(s)<=statuses.indexOf(app.status)?'done':'pending'}">${statuses.indexOf(s)<=statuses.indexOf(app.status)?'✓':'○'} ${s}</div>`).join('')}</div>`}
function showOnboarding(){ $('#statusScreen').classList.add('hidden');$('#onboarding').classList.remove('hidden');
 $('#partnerPhone').value=phone;Object.entries(application).forEach(([k,v])=>{const el=$('#partnerForm [name="'+k+'"]');if(el&&typeof v==='string')el.value=v});showStep(1)}
window.addEventListener('load',()=>{api('/api/delivery/application').then(r=>{if(r.application){phone=r.application.phone;$('#otpScreen').classList.add('hidden');showStatus(r.application)}}).catch(()=>{})});
