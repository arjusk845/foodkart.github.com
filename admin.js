let tab='dash',authed=sessionStorage.getItem('admin_ok')==='1',adminSetup=true;
function logout(){sessionStorage.removeItem('admin_ok');authed=false;render()}
function loginHTML(){const first=adminSetup;
 return `<div class="panel" style="max-width:420px;margin:40px auto"><h2 style="margin-top:0">🔐 ${first?'Set your Admin PIN':'Admin Login'}</h2>
 <p class="meta" style="margin-bottom:12px">${first?'Prothombar nijer PIN set koro. Sudhu tumi owner hisebe dhukte parbe.':'Tomar PIN dao.'}</p>
 <label>PIN (4+ digit)</label><input id="pin" type="password" inputmode="numeric" placeholder="••••">
 ${first?'<label>Abar PIN dao</label><input id="pin2" type="password" inputmode="numeric" placeholder="••••">':''}
 <button class="btn" style="width:100%" onclick="doLogin(${first})">${first?'Set PIN & Enter':'Login'}</button></div>`}
async function doLogin(first){const p=$('#pin').value.trim();
 if(first){if(p.length<4)return toast('PIN kompokkhe 4 digit hote hobe');
  if(p!==$('#pin2').value.trim())return toast('Duto PIN mile ni');
  DB.settings.adminPin=p}
 try{const r=await fetch(adminAPI('login'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(first?{newPin:p}:{pin:p})});
  if(!r.ok)throw new Error((await r.json()).error||'Login failed');
  authed=true;sessionStorage.setItem('admin_ok','1');await syncDB();render();toast('Welcome, Owner 👋')}
 catch(e){toast(e.message)}
}
const TABS=[['dash','📊 Dashboard'],['orders','📦 Orders'],['rests','🍽️ Restaurants'],['dishes','🍔 Dishes'],['riders','🛵 Delivery Team'],['partners','🤝 Partnership'],['coupons','🎟️ Coupons'],['settings','⚙️ Settings'],['downloads','⬇️ Downloads']];
function riderStats(name){const orders=DB.orders.filter(o=>o.rider===name);
 return{assigned:orders.length,active:orders.filter(o=>!['Delivered','Cancelled'].includes(o.status)).length,delivered:orders.filter(o=>o.status==='Delivered').length}}
function dashHTML(){const rev=DB.orders.filter(o=>o.status!=='Cancelled').reduce((s,o)=>s+o.total,0);
 const pend=DB.riders.filter(r=>r.status==='Pending').length+DB.partners.filter(p=>p.status==='Pending').length;
 const activeRiders=DB.riders.filter(r=>r.status==='Approved'),activeOrders=DB.orders.filter(o=>o.rider&&!['Delivered','Cancelled'].includes(o.status));
 return `<div class="stats">
 <div class="stat"><b>${money(rev)}</b><span>Total revenue</span></div>
 <div class="stat"><b>${DB.orders.length}</b><span>Total orders</span></div>
 <div class="stat"><b>${DB.restaurants.length}</b><span>Restaurants</span></div>
 <div class="stat"><b>${DB.dishes.length}</b><span>Dishes</span></div>
 <div class="stat"><b>${DB.riders.filter(r=>r.status==='Approved').length}</b><span>Delivery boys</span></div>
 <div class="stat"><b>${activeOrders.length}</b><span>Active deliveries</span></div>
 <div class="stat"><b>${activeRiders.length}</b><span>Active employees</span></div>
 <div class="stat"><b>${pend}</b><span>Pending requests ${pend?'🔴':''}</span></div></div>
 <div class="panel" style="margin-top:16px"><h3>Recent orders</h3>${ordersTable(DB.orders.slice(0,5))}</div>`}
function ordersTable(list){if(!list.length)return '<div class="empty">No orders yet</div>';
 const riders=DB.riders.filter(r=>r.status==='Approved');
 return `<div style="overflow-x:auto"><table><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Rider</th></tr>
 ${list.map(o=>`<tr><td><b>${esc(o.id)}</b><div class="meta">${esc(o.at)}</div></td>
 <td>${esc(o.name)}<div class="meta">${esc(o.phone)}<br>${esc(o.addr)}</div></td>
 <td>${o.items.map(i=>esc(i.name)+' × '+i.q).join('<br>')}<div class="meta">${esc(o.pay)}</div></td>
 <td><b>${money(o.total)}</b></td>
 <td><select style="width:auto;margin:0;padding:7px" onchange="setOrderStatus('${o.id}',this.value)">
 ${[...STEPS_A,'Cancelled'].map(s=>`<option ${o.status===s?'selected':''}>${s}</option>`).join('')}</select></td>
 <td><select style="width:auto;margin:0;padding:7px" onchange="assignRider('${o.id}',this.value)">
 <option value="">— assign —</option>${riders.map(r=>`<option ${o.rider===r.name?'selected':''}>${esc(r.name)}</option>`).join('')}</select></td></tr>`).join('')}</table></div>`}
const STEPS_A=['Placed','Confirmed','Preparing','On the way','Delivered'];
function setOrderStatus(id,s){DB.orders.find(o=>o.id===id).status=s;saveDB();render();toast('Order '+s)}
function assignRider(id,name){DB.orders.find(o=>o.id===id).rider=name;saveDB();toast(name?'🛵 Rider assigned: '+name:'Rider removed')}
function restsHTML(){return `<div class="panel"><h3>➕ Add restaurant</h3>
 <label>Name</label><input id="nrName"><label>Cuisine</label><input id="nrCuisine" placeholder="Bengali · Thali">
 <label>Offer</label><input id="nrOffer" placeholder="30% OFF"><label>Emoji</label><input id="nrEmoji" value="🍽️">
 <button class="btn" onclick="addRest()">Add & publish live</button></div>
 <div class="panel"><h3>All restaurants (${DB.restaurants.length})</h3><div style="overflow-x:auto"><table>
 <tr><th>Restaurant</th><th>Rating</th><th>Offer</th><th>Status</th><th></th></tr>
 ${DB.restaurants.map(r=>`<tr><td><b>${r.emoji} ${esc(r.name)}</b><div class="meta">${esc(r.cuisine)}</div></td><td>★ ${r.rating}</td><td>${esc(r.offer)}</td>
 <td><button class="btn ghost sm" onclick="toggleRest('${r.id}')">${r.open?'🟢 Open':'🔴 Closed'}</button></td>
 <td><button class="btn ghost sm" onclick="delRest('${r.id}')">🗑️ Delete</button></td></tr>`).join('')}</table></div></div>`}
function addRest(){const name=$('#nrName').value.trim();if(!name)return toast('Restaurant name dao');
 DB.restaurants.unshift({id:uid('r'),name,cuisine:$('#nrCuisine').value||'Multi-cuisine',rating:4.5,time:'30-40 min',
 offer:$('#nrOffer').value||'New on '+DB.settings.name,emoji:$('#nrEmoji').value||'🍽️',color:'#e23744',open:true});
 saveDB();render();toast('🍽️ Restaurant live in shop!')}
function toggleRest(id){const r=DB.restaurants.find(x=>x.id===id);r.open=!r.open;saveDB();render()}
function delRest(id){if(!confirm('Restaurant delete korbe? Or dishes-o jabe.'))return;
 DB.restaurants=DB.restaurants.filter(r=>r.id!==id);DB.dishes=DB.dishes.filter(d=>d.restId!==id);saveDB();render();toast('Deleted')}
let pendingDishPhotos=[],editingDishId=null;
function dishesHTML(){return `<div class="panel"><h3>➕ Add dish</h3>
 <label>Dish name</label><input id="ndName"><label>Price (₹)</label><input id="ndPrice" type="number">
 <label>Restaurant</label><select id="ndRest">${DB.restaurants.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select>
 <label>Category</label><select id="ndCat">${Object.keys(DISH_T).map(c=>`<option>${c}</option>`).join('')}</select>
 <label>Short description</label><input id="ndShort" placeholder="e.g. Creamy, spicy and freshly prepared">
 <label>Full description / item details</label><textarea id="ndDesc" rows="5" placeholder="Ingredients, taste, portion, preparation, allergens, serving details…"></textarea>
 <label>Order details <span class="meta">(Shown on food detail page)</span></label><textarea id="ndOrderDetails" rows="4" placeholder="e.g. Serves 1, 250g, includes gravy and rice, delivery in 30–40 min"></textarea>
 <label>Emoji</label><input id="ndEmoji" value="🍔">
 <label>Food photos <span class="meta">(Optional, up to 5)</span></label>
 <input id="ndPhotos" type="file" accept="image/*" multiple onchange="previewDishPhotos(this,false)">
 <div id="newDishPhotoPreview" class="photo-preview"></div>
 <label><input type="checkbox" id="ndVeg" style="width:auto"> Veg</label><br><br>
 <button class="btn" onclick="addDish()">Add dish live</button></div>
 <div class="panel"><h3>All dishes (${DB.dishes.length})</h3><div style="overflow-x:auto"><table>
 <tr><th>Dish</th><th>Restaurant</th><th>Price</th><th>Photos</th><th></th></tr>
 ${DB.dishes.map(d=>`<tr><td>${d.emoji} <b>${esc(d.name)}</b> ${d.veg?'🟢':'🔴'}</td>
 <td>${esc((DB.restaurants.find(r=>r.id===d.restId)||{}).name||'')}</td>
 <td><input type="number" value="${d.price}" style="width:90px;margin:0;padding:6px" onchange="setPrice('${d.id}',this.value)"></td>
 <td><input type="file" accept="image/*" multiple style="width:150px;margin:0" onchange="previewDishPhotos(this,'${d.id}')"><div class="meta">${(d.photos||[]).length}/5 photos</div></td>
 <td><button class="btn ghost sm" onclick="editDish('${d.id}')">✏️ Edit</button>
 <button class="btn ghost sm" onclick="delDish('${d.id}')">🗑️</button></td></tr>`).join('')}</table></div></div>`}
function addDish(){const name=$('#ndName').value.trim(),price=+$('#ndPrice').value;
 if(!name||!price)return toast('Dish name ar price dao');
 DB.dishes.unshift({id:uid('d'),name,price,restId:$('#ndRest').value,cat:$('#ndCat').value,emoji:$('#ndEmoji').value||'🍔',
 veg:$('#ndVeg').checked,rating:'4.5',desc:$('#ndShort').value.trim()||'Freshly prepared, packed hot and delivered fast.',
 fullDesc:$('#ndDesc').value.trim(),orderDetails:$('#ndOrderDetails').value.trim(),photos:[...pendingDishPhotos]});
 pendingDishPhotos=[];
 saveDB();render();toast('🍔 Dish live in shop!')}
function previewDishPhotos(input,dishId){const files=[...(input.files||[])].slice(0,5);
 if(!files.length)return;
 if(files.some(f=>!f.type.startsWith('image/')))return toast('Only image files allowed');
 if(files.some(f=>f.size>5*1024*1024))return toast('Each image must be under 5 MB');
 toast('Preparing photos…');
 Promise.all(files.map(file=>resizeDishPhoto(file))).then(photos=>{
  if(dishId){const d=DB.dishes.find(x=>x.id===dishId);d.photos=photos;saveDB();render();toast('✅ Food photos updated')}
  else{pendingDishPhotos=photos;const preview=$('#newDishPhotoPreview')||$('#editDishPhotoPreview');
   if(preview)preview.innerHTML=photos.map(p=>`<img src="${esc(p)}" alt="Food photo">`).join('');toast('✅ Photos ready')}
 }).catch(()=>toast('Could not read one of the photos'))}
function resizeDishPhoto(file){return new Promise((resolve,reject)=>{const reader=new FileReader();
 reader.onload=()=>{const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas'),size=900,scale=Math.min(size/img.width,size/img.height,1);
  canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  resolve(canvas.toDataURL('image/jpeg',.82))};img.onerror=reject;img.src=reader.result};reader.onerror=reject;reader.readAsDataURL(file)})}
function setPrice(id,v){DB.dishes.find(d=>d.id===id).price=+v||0;saveDB();toast('Price updated')}
function editDish(id){const d=DB.dishes.find(x=>x.id===id);if(!d)return;
 editingDishId=id;pendingDishPhotos=[...(d.photos||[])];
 const html=`<div class="panel dish-edit-panel"><h3>✏️ Edit dish: ${esc(d.name)}</h3>
 <label>Dish name</label><input id="edName" value="${esc(d.name)}">
 <label>Price (₹)</label><input id="edPrice" type="number" value="${d.price}">
 <label>Restaurant</label><select id="edRest">${DB.restaurants.map(r=>`<option value="${r.id}" ${r.id===d.restId?'selected':''}>${esc(r.name)}</option>`).join('')}</select>
 <label>Category</label><select id="edCat">${Object.keys(DISH_T).map(c=>`<option ${c===d.cat?'selected':''}>${c}</option>`).join('')}</select>
 <label>Short description</label><input id="edShort" value="${esc(d.desc||'')}">
 <label>Full description / item details</label><textarea id="edDesc" rows="5">${esc(d.fullDesc||'')}</textarea>
 <label>Order details</label><textarea id="edOrderDetails" rows="4">${esc(d.orderDetails||'')}</textarea>
 <label>Emoji</label><input id="edEmoji" value="${esc(d.emoji||'🍔')}">
 <label>Food photos (up to 5)</label><input type="file" accept="image/*" multiple onchange="previewDishPhotos(this,false)">
 <div id="editDishPhotoPreview" class="photo-preview">${pendingDishPhotos.map(p=>`<img src="${esc(p)}" alt="Food photo">`).join('')}</div>
 <label><input type="checkbox" id="edVeg" style="width:auto" ${d.veg?'checked':''}> Veg</label><br><br>
 <button class="btn" onclick="saveDishEdit()">Save changes</button>
 <button class="btn ghost sm" onclick="cancelDishEdit()">Cancel</button></div>`;
 $('#app').insertAdjacentHTML('afterbegin',html);$('#app').querySelector('.dish-edit-panel').scrollIntoView({behavior:'smooth'})}
function saveDishEdit(){const d=DB.dishes.find(x=>x.id===editingDishId);if(!d)return;
 const name=$('#edName').value.trim(),price=+$('#edPrice').value;if(!name||!price)return toast('Name and valid price required');
 Object.assign(d,{name,price,restId:$('#edRest').value,cat:$('#edCat').value,desc:$('#edShort').value.trim(),
  fullDesc:$('#edDesc').value.trim(),orderDetails:$('#edOrderDetails').value.trim(),emoji:$('#edEmoji').value||'🍔',
  veg:$('#edVeg').checked,photos:[...pendingDishPhotos]});
 editingDishId=null;pendingDishPhotos=[];saveDB();render();toast('✅ Dish updated')}
function cancelDishEdit(){editingDishId=null;pendingDishPhotos=[];render()}
function delDish(id){DB.dishes=DB.dishes.filter(d=>d.id!==id);saveDB();render();toast('Dish deleted')}
function applicationReviewHTML(){const apps=DB.deliveryApplications||[];
 if(!apps.length)return `<div class="panel"><h3>📋 Delivery partner applications</h3><div class="empty">No applications yet.</div></div>`;
 return `<div class="panel"><h3>📋 Delivery partner applications (${apps.length})</h3><div style="overflow-x:auto"><table>
 <tr><th>Application</th><th>Applicant</th><th>Vehicle / Zone</th><th>Status</th><th>Details</th><th>Action</th></tr>
 ${apps.map(a=>`<tr><td><b>${esc(a.applicationId||'-')}</b><div class="meta">${esc(a.submittedAt?new Date(a.submittedAt).toLocaleString():a.updatedAt||'Draft')}</div></td>
 <td>${esc(a.fullName||'-')}<div class="meta">${esc(a.phone||'')} · ${esc(a.email||'')}</div></td>
 <td>${esc(a.vehicleType||'-')}<div class="meta">${esc(a.zone||'-')}</div></td>
 <td><span class="badge ${a.status==='ACTIVE'?'green':a.status==='REJECTED'?'red':'yellow'}">${esc(a.status||'DRAFT')}</span></td>
 <td><details><summary>View details</summary><div class="meta" style="min-width:260px">
 <b>Identity:</b> ${esc(a.identityType||'-')} · ${esc(a.identityNumber||'-')}<br>
 <b>Address:</b> ${esc(a.currentAddress||'-')}<br><b>Bank:</b> ${esc(a.bankName||'-')} · ****${esc(a.accountNumber||'').slice(-4)}<br>
 <b>Work:</b> ${esc(a.workType||'-')} · ${esc(a.shift||'-')}<br>
 ${a.documents&&a.documents.identityFront?`<img src="${esc(a.documents.identityFront)}" style="max-width:220px;max-height:140px;margin-top:8px" alt="Identity document">`:''}
 ${a.documents&&a.documents.bankProof?`<img src="${esc(a.documents.bankProof)}" style="max-width:220px;max-height:140px;margin-top:8px" alt="Bank proof">`:''}
 </div></details></td>
 <td>${['SUBMITTED','UNDER_REVIEW','DOCUMENTS_REQUIRED','RESUBMISSION_PENDING'].includes(a.status)?`<button class="btn sm" onclick="approveApplication('${a.applicationId}')">Approve</button>
 <button class="btn ghost sm" onclick="rejectApplication('${a.applicationId}')">Reject</button>
 <button class="btn ghost sm" onclick="requestApplicationDocs('${a.applicationId}')">Request docs</button>`:
 a.status==='ACTIVE'?'<span class="badge green">Active</span>':'—'}</td></tr>`).join('')}</table></div></div>`}
function approveApplication(id){const a=(DB.deliveryApplications||[]).find(x=>x.applicationId===id);if(!a)return;
 if(!confirm('Approve and activate this delivery partner?'))return;
 a.status='ACTIVE';a.updatedAt=new Date().toISOString();a.adminRemarks='Application approved';a.deliveryPartnerId=a.deliveryPartnerId||'DP-'+Date.now().toString().slice(-8);
 a.history=a.history||[];a.history.push({status:'ACTIVE',at:a.updatedAt,reason:'Approved by owner'});
 if(!DB.riders.find(r=>r.phone===a.phone))DB.riders.unshift({id:a.deliveryPartnerId,name:a.fullName,phone:a.phone,vehicle:a.vehicleType,city:a.city,status:'Approved',zone:a.zone,applicationId:a.applicationId});
 saveDB();render();toast('✅ Delivery partner approved & active')}
function rejectApplication(id){const a=(DB.deliveryApplications||[]).find(x=>x.applicationId===id);if(!a)return;
 const reason=prompt('Reason for rejection');if(!reason)return;a.status='REJECTED';a.adminRemarks=reason;a.updatedAt=new Date().toISOString();a.history=a.history||[];a.history.push({status:'REJECTED',at:a.updatedAt,reason});saveDB();render();toast('Application rejected')}
function requestApplicationDocs(id){const a=(DB.deliveryApplications||[]).find(x=>x.applicationId===id);if(!a)return;
 const reason=prompt('Which documents or corrections are required?');if(!reason)return;a.status='DOCUMENTS_REQUIRED';a.adminRemarks=reason;a.updatedAt=new Date().toISOString();a.history=a.history||[];a.history.push({status:'DOCUMENTS_REQUIRED',at:a.updatedAt,reason});saveDB();render();toast('Document request sent')}
function ridersHTML(){return `${applicationReviewHTML()}<div class="panel"><h3>➕ Onboard delivery employee</h3>
 <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
 <div><label>Name</label><input id="nriderName" placeholder="Employee name"></div>
 <div><label>Phone</label><input id="nriderPhone" inputmode="numeric" placeholder="10-digit mobile"></div>
 <div><label>Vehicle</label><select id="nriderVehicle"><option>Bike</option><option>Scooter</option><option>Cycle</option></select></div>
 <div><label>City / Area</label><input id="nriderCity" placeholder="City / area"></div></div>
 <button class="btn" onclick="addRider()">Add & activate employee</button></div>
 <div class="panel"><h3>🛵 Delivery team (${DB.riders.length})</h3>
 ${DB.riders.length?`<div style="overflow-x:auto"><table><tr><th>Name</th><th>Phone</th><th>Vehicle</th><th>City</th><th>Assigned</th><th>Active</th><th>Delivered</th><th>Status</th><th>Action</th></tr>
 ${DB.riders.map(r=>{const s=riderStats(r.name);return `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.phone)}</td><td>${esc(r.vehicle)}</td><td>${esc(r.city||'')}</td>
 <td><b>${s.assigned}</b></td><td><b>${s.active}</b></td><td><b>${s.delivered}</b></td>
 <td><span class="badge ${r.status==='Approved'?'green':r.status==='Rejected'?'red':''}">${r.status}</span></td>
 <td>${r.status==='Pending'?`<button class="btn sm" onclick="setRider('${r.id}','Approved')">✅ Approve</button>
 <button class="btn ghost sm" onclick="setRider('${r.id}','Rejected')">Reject</button>`:
 `<button class="btn ghost sm" onclick="delRider('${r.id}')">🗑️ Remove</button>`}</td></tr>`}).join('')}</table></div>`
 :'<div class="empty">No joining request yet. Customer shop-er Join Us theke asbe.</div>'}</div>`}
function addRider(){const name=$('#nriderName').value.trim(),phone=$('#nriderPhone').value.trim();
 if(!name||!/^[6-9]\d{9}$/.test(phone))return toast('Valid name and 10-digit phone required');
 if(DB.riders.some(r=>r.phone===phone))return toast('This phone is already onboarded');
 DB.riders.unshift({id:uid('R'),name,phone,vehicle:$('#nriderVehicle').value,city:$('#nriderCity').value.trim(),status:'Approved'});
 saveDB();render();toast('✅ Delivery employee onboarded')}
function setRider(id,s){DB.riders.find(r=>r.id===id).status=s;saveDB();render();toast('Delivery boy '+s)}
function delRider(id){DB.riders=DB.riders.filter(r=>r.id!==id);saveDB();render()}
function restaurantApplicationReviewHTML(){const apps=DB.restaurantApplications||[];
 if(!apps.length)return `<div class="panel"><h3>📋 Restaurant onboarding applications</h3><div class="empty">No restaurant applications yet.</div></div>`;
 return `<div class="panel"><h3>📋 Restaurant onboarding applications (${apps.length})</h3><div style="overflow-x:auto"><table>
 <tr><th>Application</th><th>Restaurant / Owner</th><th>Location / Cuisine</th><th>Status</th><th>Details</th><th>Action</th></tr>
 ${apps.map(a=>`<tr><td><b>${esc(a.applicationId||'-')}</b><div class="meta">${esc(a.submittedAt?new Date(a.submittedAt).toLocaleString():a.updatedAt||'Draft')}</div></td>
 <td>${esc(a.restaurantName||'-')}<div class="meta">${esc(a.ownerName||'-')} · ${esc(a.phone||'')}</div></td>
 <td>${esc(a.cuisine||'-')}<div class="meta">${esc(a.city||'-')} · ${esc(a.zone||'-')}</div></td>
 <td><span class="badge ${a.status==='ACTIVE'?'green':a.status==='REJECTED'?'red':'yellow'}">${esc(a.status||'DRAFT')}</span></td>
 <td><details><summary>View details</summary><div class="meta" style="min-width:280px">
 <b>FSSAI:</b> ${esc(a.fssaiNumber||'-')}<br><b>Address:</b> ${esc(a.address||'-')}<br>
 <b>Bank:</b> ${esc(a.bankName||'-')} · ****${esc(a.accountNumber||'').slice(-4)}<br>
 <b>Hours:</b> ${esc(a.openTime||'-')}–${esc(a.closeTime||'-')} · ${esc(a.operatingDays||'-')}<br>
 <b>Menu:</b> ${esc(a.menu||'-')}<br>
 ${a.documents&&a.documents.fssaiDocument?`<img src="${esc(a.documents.fssaiDocument)}" style="max-width:220px;max-height:140px;margin-top:8px" alt="FSSAI document">`:''}
 ${a.documents&&a.documents.bankProof?`<img src="${esc(a.documents.bankProof)}" style="max-width:220px;max-height:140px;margin-top:8px" alt="Bank proof">`:''}
 </div></details></td>
 <td>${['SUBMITTED','UNDER_REVIEW','DOCUMENTS_REQUIRED','RESUBMISSION_PENDING'].includes(a.status)?`<button class="btn sm" onclick="approveRestaurantApplication('${a.applicationId}')">Approve</button>
 <button class="btn ghost sm" onclick="rejectRestaurantApplication('${a.applicationId}')">Reject</button>
 <button class="btn ghost sm" onclick="requestRestaurantDocs('${a.applicationId}')">Request docs</button>`:
 a.status==='ACTIVE'?'<span class="badge green">Active</span>':'—'}</td></tr>`).join('')}</table></div></div>`}
function approveRestaurantApplication(id){const a=(DB.restaurantApplications||[]).find(x=>x.applicationId===id);if(!a)return;
 if(!confirm('Approve and publish this restaurant?'))return;a.status='ACTIVE';a.updatedAt=new Date().toISOString();a.adminRemarks='Application approved';a.restaurantId=a.restaurantId||uid('r');
 a.history=a.history||[];a.history.push({status:'ACTIVE',at:a.updatedAt,reason:'Approved by owner'});
 if(!DB.restaurants.find(r=>r.name.toLowerCase()===a.restaurantName.toLowerCase()))DB.restaurants.unshift({id:a.restaurantId,name:a.restaurantName,cuisine:a.cuisine,rating:4.5,time:a.prepTime||'30-40 min',offer:'New partner 🎉',emoji:'🍽️',color:'#e23744',open:true,address:a.address,zone:a.zone,phone:a.phone});
 saveDB();render();toast('✅ Restaurant approved & live')}
function rejectRestaurantApplication(id){const a=(DB.restaurantApplications||[]).find(x=>x.applicationId===id);if(!a)return;
 const reason=prompt('Reason for rejection');if(!reason)return;a.status='REJECTED';a.adminRemarks=reason;a.updatedAt=new Date().toISOString();a.history=a.history||[];a.history.push({status:'REJECTED',at:a.updatedAt,reason});saveDB();render();toast('Application rejected')}
function requestRestaurantDocs(id){const a=(DB.restaurantApplications||[]).find(x=>x.applicationId===id);if(!a)return;
 const reason=prompt('Which documents or corrections are required?');if(!reason)return;a.status='DOCUMENTS_REQUIRED';a.adminRemarks=reason;a.updatedAt=new Date().toISOString();a.history=a.history||[];a.history.push({status:'DOCUMENTS_REQUIRED',at:a.updatedAt,reason});saveDB();render();toast('Document request sent')}
function partnersHTML(){return `${restaurantApplicationReviewHTML()}<div class="panel"><h3>🤝 Restaurant partnership requests (${DB.partners.length})</h3>
 ${DB.partners.length?`<div style="overflow-x:auto"><table><tr><th>Restaurant</th><th>Owner</th><th>Phone</th><th>Cuisine</th><th>Status</th><th>Action</th></tr>
 ${DB.partners.map(p=>`<tr><td><b>${esc(p.name)}</b><div class="meta">${esc(p.city||'')}</div></td><td>${esc(p.owner||'')}</td><td>${esc(p.phone)}</td><td>${esc(p.cuisine||'')}</td>
 <td><span class="badge ${p.status==='Approved'?'green':p.status==='Rejected'?'red':''}">${p.status}</span></td>
 <td>${p.status==='Pending'?`<button class="btn sm" onclick="approvePartner('${p.id}')">✅ Approve & go live</button>
 <button class="btn ghost sm" onclick="setPartner('${p.id}','Rejected')">Reject</button>`:
 `<button class="btn ghost sm" onclick="delPartner('${p.id}')">🗑️ Remove</button>`}</td></tr>`).join('')}</table></div>`
 :'<div class="empty">No partnership request yet. Customer shop-er Join Us theke asbe.</div>'}</div>`}
function approvePartner(id){const p=DB.partners.find(x=>x.id===id);p.status='Approved';
 DB.restaurants.unshift({id:uid('r'),name:p.name,cuisine:p.cuisine||'Multi-cuisine',rating:4.5,time:'30-40 min',
 offer:'New partner 🎉',emoji:'🍽️',color:'#e23744',open:true});
 saveDB();render();toast('🎉 '+p.name+' ekhon shop-e LIVE!')}
function setPartner(id,s){DB.partners.find(p=>p.id===id).status=s;saveDB();render()}
function delPartner(id){DB.partners=DB.partners.filter(p=>p.id!==id);saveDB();render()}
function couponsHTML(){return `<div class="panel"><h3>➕ Add coupon</h3>
 <label>Code</label><input id="ncCode" placeholder="e.g. SALE200"><label>Discount (₹)</label><input id="ncOff" type="number">
 <label>Minimum order (₹)</label><input id="ncMin" type="number">
 <button class="btn" onclick="addCoupon()">Add coupon</button></div>
 <div class="panel"><h3>Active coupons</h3>${DB.coupons.map((c,i)=>`<div class="row"><span>🎟️ <b>${esc(c.code)}</b> — ${money(c.off)} OFF above ${money(c.min)}</span>
 <button class="btn ghost sm" onclick="delCoupon(${i})">🗑️ Delete</button></div>`).join('')||'<div class="empty">No coupons</div>'}</div>`}
function addCoupon(){const code=$('#ncCode').value.trim().toUpperCase(),off=+$('#ncOff').value,min=+$('#ncMin').value;
 if(!code||!off)return toast('Code ar discount dao');
 DB.coupons.unshift({code,off,min});saveDB();render();toast('🎟️ Coupon live!')}
function delCoupon(i){DB.coupons.splice(i,1);saveDB();render()}
function settingsHTML(){const s=DB.settings;return `<div class="panel"><h3>⚙️ Shop setup</h3>
 <label>Shop name</label><input id="sName" value="${esc(s.name)}">
 <label>Tagline</label><input id="sTag" value="${esc(s.tagline)}">
 <label>Delivery fee (₹)</label><input id="sFee" type="number" value="${s.deliveryFee}">
 <label>Free delivery above (₹)</label><input id="sFree" type="number" value="${s.freeAbove}">
 <label>Tax %</label><input id="sTax" type="number" value="${s.taxPct}">
 <label><input type="checkbox" id="sOpen" style="width:auto" ${s.open?'checked':''}> Shop open (uncheck = closed for customers)</label><br><br>
 <button class="btn" onclick="saveSettings()">💾 Save — live instantly</button></div>
 <div class="panel"><h3>⚠️ Reset</h3><p class="meta" style="margin-bottom:10px">Sob data muche starter menu fire asbe.</p>
 <button class="btn ghost" onclick="resetAll()">Reset everything</button></div>`}
function saveSettings(){Object.assign(DB.settings,{name:$('#sName').value.trim()||'FoodKart',tagline:$('#sTag').value,
 deliveryFee:+$('#sFee').value||0,freeAbove:+$('#sFree').value||0,taxPct:+$('#sTax').value||0,open:$('#sOpen').checked});
 saveDB();render();toast('✅ Settings saved — shop-e live!')}
function resetAll(){if(!confirm('Sure? Sob orders/data muche jabe.'))return;DB=seedDB();saveDB();logout();toast('Reset done')}
function downloadsHTML(){return `<div class="panel"><h3>⬇️ Downloads & backup</h3>
 <div style="display:grid;gap:10px;margin-top:12px">
 <button class="btn ghost" onclick="dlOrders()">📦 Orders CSV (Excel)</button>
 <button class="btn ghost" onclick="dlPartners()">🤝 Riders + Partners CSV</button>
 <button class="btn ghost" onclick="download('shop-backup.json',JSON.stringify(DB,null,2),'application/json')">💾 Full backup (JSON)</button>
 <label class="btn ghost" style="text-align:center;cursor:pointer">📂 Restore backup<input type="file" accept=".json" style="display:none" onchange="restoreBackup(this)"></label>
 </div><p class="meta" style="margin-top:12px">Customer app install: shop khule browser menu → "Add to Home Screen / Install app".</p></div>`}
const csvCell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
function dlOrders(){const rows=[['Order','Date','Customer','Phone','Address','Items','Payment','Total','Status','Rider'],
 ...DB.orders.map(o=>[o.id,o.at,o.name,o.phone,o.addr,o.items.map(i=>i.name+' x'+i.q).join('; '),o.pay,o.total,o.status,o.rider])];
 download('orders.csv',rows.map(r=>r.map(csvCell).join(',')).join('\n'),'text/csv')}
function dlPartners(){const rows=[['Type','Name','Phone','Detail','City','Status'],
 ...DB.riders.map(r=>['Delivery Boy',r.name,r.phone,r.vehicle,r.city,r.status]),
 ...DB.partners.map(p=>['Restaurant Partner',p.name,p.phone,p.cuisine,p.city,p.status])];
 download('partners.csv',rows.map(r=>r.map(csvCell).join(',')).join('\n'),'text/csv')}
function restoreBackup(input){const f=input.files[0];if(!f)return;f.text().then(t=>{try{const d=JSON.parse(t);
 if(!d.restaurants)throw 0;DB=d;saveDB();render();toast('✅ Backup restored')}catch(e){toast('❌ Invalid backup file')}})}
function render(){$('#shopName').textContent=DB.settings.name;$('#logoutBtn').style.display=authed?'':'none';
 if(!authed){$('#app').innerHTML=loginHTML();return}
 const pend=DB.riders.filter(r=>r.status==='Pending').length+DB.partners.filter(p=>p.status==='Pending').length;
 $('#app').innerHTML=`<div class="side">${TABS.map(t=>`<button class="chip ${tab===t[0]?'on':''}" onclick="tab='${t[0]}';render()">${t[1]}${(t[0]==='riders'||t[0]==='partners')&&pend?' 🔴':''}</button>`).join('')}</div>`+
 (tab==='dash'?dashHTML():tab==='orders'?`<div class="panel"><h3>📦 All orders (${DB.orders.length})</h3>${ordersTable(DB.orders)}</div>`:
  tab==='rests'?restsHTML():tab==='dishes'?dishesHTML():tab==='riders'?ridersHTML():tab==='partners'?partnersHTML():
  tab==='coupons'?couponsHTML():tab==='settings'?settingsHTML():downloadsHTML())}
(async()=>{await syncDB();try{adminSetup=(await (await fetch(adminAPI('setup-status'))).json()).setupRequired}catch(e){adminSetup=!DB.settings.adminPin}
 render();setInterval(async()=>{if(authed&&await syncDB())render()},20000)})();
