let view='home',cat='All',openRest=null,coupon=null,payMode='UPI',vegOnly=false,sortBy='pop',profileEditing=false;
let selectedDish=null,dishReturnView='home';
let loginOtp='',loginPhone='',loginTimer=0,loginInterval=null,profileImage='',installPrompt=null;
const loginUser=()=>sessionStorage.getItem('foodkart_user')||'';
function goHome(){view='home';openRest=null;selectedDish=null;cat='All';vegOnly=false;sortBy='pop';render();window.scrollTo({top:0,behavior:'smooth'})}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;const b=$('#installAppBtn');if(b)b.hidden=false});
window.addEventListener('appinstalled',()=>{installPrompt=null;const b=$('#installAppBtn');if(b)b.hidden=true;toast('FoodKart app installed')});
async function installPWA(){if(!installPrompt){if(/iPhone|iPad|iPod/i.test(navigator.userAgent))return toast('iPhone: Share → Add to Home Screen');
 return toast('Android/Chrome: browser menu → Install app / Add to Home Screen');}
 installPrompt.prompt();const result=await installPrompt.userChoice;installPrompt=null;
 const b=$('#installAppBtn');if(b)b.hidden=true;if(result.outcome==='accepted')toast('Installing FoodKart app…')}
const addressBook=()=>{if(!Array.isArray(DB.addressBook))DB.addressBook=(DB.addresses||[]).map((text,i)=>({id:'legacy'+i,label:i?'Saved address':'Home',address:text,pin:'',city:''}));return DB.addressBook};
const selectedAddress=()=>{const id=sessionStorage.getItem('foodkart_address_id'),a=addressBook().find(x=>x.id===id)||addressBook()[0];return a||null};
function openLocationManager(){closeLocationManager();const addresses=addressBook();
 const modal=document.createElement('div');modal.id='locationModal';modal.className='location-modal';
 modal.innerHTML=`<div class="location-box"><button class="location-close" onclick="closeLocationManager()">×</button><h2>Delivery location</h2>
 <button class="btn ghost location-current" onclick="useCurrentLocation()">◎ Use my current location</button>
 <p id="locationStatus" class="meta"></p><div class="address-list">${addresses.length?addresses.map(a=>`<div class="address-card ${selectedAddress()?.id===a.id?'selected':''}">
 <button onclick="selectAddress('${a.id}')"><b>${esc(a.label||'Saved address')}</b><span>${esc(a.address)}${a.city?', '+esc(a.city):''}${a.pin?' - '+esc(a.pin):''}</span></button>
 <div><button onclick="editAddress('${a.id}')">Edit</button><button onclick="deleteAddress('${a.id}')">Delete</button></div></div>`).join(''):'<div class="empty">No saved addresses yet.</div>'}</div>
 <button class="btn" style="width:100%" onclick="editAddress()">+ Add new address</button></div>`;document.body.appendChild(modal)}
function closeLocationManager(){const m=$('#locationModal');if(m)m.remove()}
function selectAddress(id){sessionStorage.setItem('foodkart_address_id',id);closeLocationManager();syncLocationUI();toast('Delivery location selected')}
function editAddress(id){const a=id?addressBook().find(x=>x.id===id):null;
 const box=$('#locationModal .location-box');if(!box)return;
 box.innerHTML=`<button class="location-close" onclick="closeLocationManager()">×</button><h2>${a?'Edit':'Add'} address</h2>
 <label>Address label</label><input id="addressLabel" value="${esc(a?.label||'Home')}" placeholder="Home / Work / Other">
 <label>Full address *</label><textarea id="addressText" rows="3" placeholder="House, street, area">${esc(a?.address||'')}</textarea>
 <label>City *</label><input id="addressCity" value="${esc(a?.city||'')}" placeholder="City">
 <label>PIN code *</label><input id="addressPin" inputmode="numeric" maxlength="6" value="${esc(a?.pin||'')}" placeholder="6-digit PIN">
 <button class="btn" style="width:100%" onclick="saveAddress('${a?.id||''}')">Save address</button>
 <button class="btn ghost sm location-back" onclick="openLocationManager()">Cancel</button>`}
function saveAddress(id){const label=$('#addressLabel').value.trim()||'Saved address',address=$('#addressText').value.trim(),city=$('#addressCity').value.trim(),pin=$('#addressPin').value.trim();
 if(!address||!city||!/^\d{6}$/.test(pin))return toast('Enter full address, city and valid 6-digit PIN');
 const book=addressBook();if(id){const a=book.find(x=>x.id===id);Object.assign(a,{label,address,city,pin})}else{const a={id:'a'+Date.now().toString(36),label,address,city,pin};book.push(a);sessionStorage.setItem('foodkart_address_id',a.id)}
 DB.addresses=book.map(x=>x.address);saveDB();closeLocationManager();syncLocationUI();toast('Address saved')}
function deleteAddress(id){if(!confirm('Delete this saved address?'))return;DB.addressBook=addressBook().filter(x=>x.id!==id);DB.addresses=DB.addressBook.map(x=>x.address);
 if(sessionStorage.getItem('foodkart_address_id')===id)sessionStorage.removeItem('foodkart_address_id');saveDB();openLocationManager();toast('Address deleted')}
function useCurrentLocation(){if(!navigator.geolocation)return toast('Location is not supported by this browser');
 $('#locationStatus').textContent='Detecting your location…';navigator.geolocation.getCurrentPosition(pos=>{
  const lat=pos.coords.latitude.toFixed(5),lng=pos.coords.longitude.toFixed(5),a={id:'loc'+Date.now().toString(36),label:'Current location',address:`Current location (${lat}, ${lng})`,city:'',pin:''};
  DB.addressBook=[a,...addressBook().filter(x=>x.id!==a.id)];DB.addresses=DB.addressBook.map(x=>x.address);sessionStorage.setItem('foodkart_address_id',a.id);saveDB();syncLocationUI();
  $('#locationStatus').textContent='Location detected. Add a PIN and city for delivery.';openLocationManager();editAddress(a.id);
 },()=>{$('#locationStatus').textContent='Location permission denied. Please add address manually.'},{enableHighAccuracy:true,timeout:10000})}
function syncLocationUI(){const a=selectedAddress();if($('#locationBtn'))$('#locationBtn').textContent=a?`📍 ${a.label||a.city||'Location'}`:'📍 Set location'}
function openLogin(){if(loginUser()){if(confirm('Logout from '+loginUser()+'?')){sessionStorage.removeItem('foodkart_user');syncLoginUI();toast('Logged out');}return}
 const modal=document.createElement('div');modal.id='loginModal';modal.className='login-modal';
 modal.innerHTML=`<div class="login-box"><button class="login-close" onclick="closeLogin()">×</button>
 <div class="login-logo">🍔</div><h2>Login to FoodKart</h2><p class="meta">Enter your mobile number to continue</p>
 <div id="phoneStep"><label>Mobile number</label><div class="phone-field"><span>+91</span><input id="loginPhone" type="tel" inputmode="numeric" maxlength="10" placeholder="10-digit mobile number"></div>
 <button class="btn" style="width:100%" onclick="sendOtp()">Send OTP</button></div>
 <div id="otpStep" style="display:none"><label>Enter 6-digit OTP</label><input id="loginOtp" type="text" inputmode="numeric" maxlength="6" placeholder="••••••" autocomplete="one-time-code">
 <button class="btn" style="width:100%" onclick="verifyOtp()">Verify & Login</button>
 <button id="resendOtp" class="login-link" onclick="sendOtp()">Resend OTP</button></div>
 <p class="login-note">Demo login: OTP is shown on screen. Real SMS delivery needs an SMS provider.</p></div>`;
 document.body.appendChild(modal);$('#loginPhone').focus()}
function closeLogin(){const m=$('#loginModal');if(m)m.remove();clearInterval(loginInterval)}
function sendOtp(){const phone=$('#loginPhone')?$('#loginPhone').value.trim():loginPhone;
 if(!/^[6-9]\d{9}$/.test(phone))return toast('Enter a valid 10-digit mobile number');
 loginPhone=phone;loginOtp=String(Math.floor(100000+Math.random()*900000));loginTimer=30;
 $('#phoneStep').style.display='none';$('#otpStep').style.display='block';$('#loginOtp').focus();
 toast('Demo OTP: '+loginOtp);$('#resendOtp').disabled=true;$('#resendOtp').textContent='Resend in '+loginTimer+'s';
 clearInterval(loginInterval);loginInterval=setInterval(()=>{loginTimer--;if(loginTimer<=0){clearInterval(loginInterval);$('#resendOtp').disabled=false;$('#resendOtp').textContent='Resend OTP'}else $('#resendOtp').textContent='Resend in '+loginTimer+'s'},1000)}
function verifyOtp(){const entered=$('#loginOtp').value.trim();
 if(entered!==loginOtp)return toast('Incorrect OTP');
 sessionStorage.setItem('foodkart_user',loginPhone);DB.customer.phone=loginPhone;saveDB();
 closeLogin();syncLoginUI();render();toast('✅ Login successful')}
function syncLoginUI(){const phone=loginUser(),name=(DB.customer||{}).name?.trim();
 $('#loginBtn').textContent=phone?'👤 '+(name||phone.slice(-4)):'Login'}
const CATS=['All',...Object.keys(DISH_T)];
const restOf=d=>DB.restaurants.find(r=>r.id===d.restId)||{};
const cartItems=()=>Object.entries(DB.cart).map(([id,q])=>({d:DB.dishes.find(x=>x.id===id),q})).filter(x=>x.d&&x.q>0);
const cartCount=()=>cartItems().reduce((s,x)=>s+x.q,0);
function totals(){const items=cartItems(),sub=items.reduce((s,x)=>s+x.d.price*x.q,0);
 const disc=coupon&&sub>=coupon.min?Math.min(coupon.off,sub):0;
 const fee=sub===0||sub>=DB.settings.freeAbove?0:DB.settings.deliveryFee;
 const tax=Math.round((sub-disc)*DB.settings.taxPct/100);
 return{sub,disc,fee,tax,total:sub-disc+fee+tax}}
function setQty(id,q){if(q<=0)delete DB.cart[id];else DB.cart[id]=q;saveDB();render()}
function toggleFav(id){const i=DB.favs.indexOf(id);i<0?DB.favs.push(id):DB.favs.splice(i,1);saveDB();render()}
function qtyBtn(d){const q=DB.cart[d.id]||0;
 return q?`<div class="qty"><button onclick="event.stopPropagation();setQty('${d.id}',${q-1})">−</button><b>${q}</b><button onclick="event.stopPropagation();setQty('${d.id}',${q+1})">+</button></div>`
 :`<button class="btn sm" ${DB.settings.open?'':'disabled style=opacity:.4'} onclick="event.stopPropagation();setQty('${d.id}',1);toast('Added to cart 🛒')">ADD +</button>`}
function dishCard(d){const r=restOf(d),photos=d.photos||[];
 const art=photos.length?`<button class="dish-photo" onclick="event.stopPropagation();openDishDetail('${d.id}')" aria-label="Open ${esc(d.name)}"><img src="${esc(photos[0])}" alt="${esc(d.name)}"><span>${photos.length} photos</span></button>`:`<div class="art">${d.emoji}</div>`;
 return `<div class="dish" onclick="openDishDetail('${d.id}')">${art}<div class="grow">
 <b>${d.veg?'🟢':'🔴'} ${esc(d.name)}</b> <button style="border:0;background:none;cursor:pointer;font-size:16px" onclick="event.stopPropagation();toggleFav('${d.id}')">${DB.favs.includes(d.id)?'❤️':'🤍'}</button>
 <div class="meta">${esc(r.name||'')} · ★ ${d.rating} · ${esc(d.cat)}</div><div class="meta">${esc(d.desc)}</div>
 <div class="price">${money(d.price)}</div>${photos.length>1?`<div class="photo-thumbs">${photos.map((p,i)=>`<button onclick="event.stopPropagation();openDishGallery('${d.id}',${i})"><img src="${esc(p)}" alt="${esc(d.name)} photo ${i+1}"></button>`).join('')}</div>`:''}</div>${qtyBtn(d)}</div>`}
function openDishDetail(id){dishReturnView=view;selectedDish=id;view='dish';render()}
function dishDetailHTML(){const d=DB.dishes.find(x=>x.id===selectedDish);if(!d)return homeHTML();
 const r=restOf(d),photos=d.photos||[],q=DB.cart[d.id]||0;
 const hero=photos.length?`<button class="dish-detail-photo" onclick="openDishGallery('${d.id}',0)"><img src="${esc(photos[0])}" alt="${esc(d.name)}"><span>View ${photos.length} photos</span></button>`:`<div class="dish-detail-emoji">${d.emoji}</div>`;
 return `<button class="btn ghost sm" onclick="view=dishReturnView;render()">← Back</button>
 <div class="dish-detail">${hero}<div class="dish-detail-info">
 <div class="dish-detail-title">${d.veg?'🟢':'🔴'} ${esc(d.name)} <button class="detail-fav" onclick="toggleFav('${d.id}')">${DB.favs.includes(d.id)?'❤️':'🤍'}</button></div>
 <div class="dish-detail-price">${money(d.price)}</div><div class="meta">★ ${d.rating} · ${esc(d.cat)} · ${esc(r.name||'')}</div>
 <p class="dish-description">${esc(d.fullDesc||d.desc||'Freshly prepared and delivered hot.')}</p>
 ${d.orderDetails?`<div class="dish-order-details"><h3>📋 Order details</h3><p>${esc(d.orderDetails).replace(/\n/g,'<br>')}</p></div>`:''}
 ${photos.length>1?`<div class="detail-thumbs">${photos.map((p,i)=>`<button onclick="openDishGallery('${d.id}',${i})"><img src="${esc(p)}" alt="${esc(d.name)} photo ${i+1}"></button>`).join('')}</div>`:''}
 <div class="detail-order">${q?`<div class="qty"><button onclick="setQty('${d.id}',${q-1})">−</button><b>${q}</b><button onclick="setQty('${d.id}',${q+1})">+</button></div>`:
 `<button class="btn" ${DB.settings.open?'':'disabled style=opacity:.4'} onclick="setQty('${d.id}',1);toast('Added to cart 🛒')">ADD TO CART · ${money(d.price)}</button>`}</div></div></div>`}
let galleryDish='',galleryIndex=0;
function openDishGallery(id,index){const d=DB.dishes.find(x=>x.id===id);if(!d?.photos?.length)return;
 galleryDish=id;galleryIndex=Math.max(0,Math.min(index,d.photos.length-1));showDishGallery()}
function showDishGallery(){const d=DB.dishes.find(x=>x.id===galleryDish),photos=d?.photos||[];if(!photos.length)return;
 let modal=$('#dishGallery');if(!modal){modal=document.createElement('div');modal.id='dishGallery';modal.className='dish-gallery-modal';document.body.appendChild(modal)}
 modal.innerHTML=`<div class="dish-gallery-box"><button class="gallery-close" onclick="closeDishGallery()">×</button><img src="${esc(photos[galleryIndex])}" alt="${esc(d.name)} photo ${galleryIndex+1}">
 <div class="gallery-title">${esc(d.name)} · ${galleryIndex+1}/${photos.length}</div><div class="gallery-nav"><button onclick="moveDishGallery(-1)">‹</button><button onclick="moveDishGallery(1)">›</button></div></div>`}
function moveDishGallery(delta){const photos=DB.dishes.find(x=>x.id===galleryDish)?.photos||[];galleryIndex=(galleryIndex+delta+photos.length)%photos.length;showDishGallery()}
function closeDishGallery(){const modal=$('#dishGallery');if(modal)modal.remove()}
function restCard(r){return `<div class="card" onclick="openRest='${r.id}';view='menu';render()">
 <div class="art" style="background:${r.color}22">${r.emoji}<span class="offer">${esc(r.offer)}</span></div>
 <b>${esc(r.name)}</b> ${r.open?'':'<span class="badge red">Closed</span>'}
 <div class="meta"><span class="rate">★ ${r.rating}</span> · ${esc(r.time)}</div><div class="meta">${esc(r.cuisine)}</div></div>`}
function homeHTML(){const q=($('#search').value||'').toLowerCase();
 let rests=DB.restaurants.filter(r=>!q||(r.name+' '+r.cuisine).toLowerCase().includes(q));
 let dishes=DB.dishes.filter(d=>(cat==='All'||d.cat===cat)&&(!vegOnly||d.veg)&&(!q||(d.name+' '+d.cat).toLowerCase().includes(q)));
 if(sortBy==='low')dishes.sort((a,b)=>a.price-b.price);if(sortBy==='high')dishes.sort((a,b)=>b.price-a.price);
 if(sortBy==='rate')dishes.sort((a,b)=>b.rating-a.rating);
 return `<div class="hero"><h1>Hungry? 🍔 Order in minutes.</h1><p>${esc(DB.settings.tagline)} · Free delivery above ${money(DB.settings.freeAbove)}</p>
 <p style="margin-top:10px">${DB.coupons.map(c=>`<span class="badge" style="margin-right:6px">🎟️ ${esc(c.code)} — ${money(c.off)} OFF above ${money(c.min)}</span>`).join('')}</p></div>
 <div class="chips">${CATS.map(c=>`<button class="chip ${cat===c?'on':''}" onclick="cat='${c}';render()">${c}</button>`).join('')}
 <button class="chip ${vegOnly?'on':''}" onclick="vegOnly=!vegOnly;render()">🟢 Veg only</button>
 <select style="width:auto;margin:0;padding:8px" onchange="sortBy=this.value;render()">
 <option value="pop" ${sortBy==='pop'?'selected':''}>Sort: Popular</option><option value="low" ${sortBy==='low'?'selected':''}>Price: Low→High</option>
 <option value="high" ${sortBy==='high'?'selected':''}>Price: High→Low</option><option value="rate" ${sortBy==='rate'?'selected':''}>Top Rated</option></select></div>
 <h2>Restaurants near you</h2><div class="grid">${rests.map(restCard).join('')||'<div class="empty">No restaurant found</div>'}</div>
 <h2>${cat==='All'?'Popular dishes':esc(cat)}</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">
 ${dishes.slice(0,24).map(dishCard).join('')||'<div class="empty">No dish found</div>'}</div>`}
function menuHTML(){const r=DB.restaurants.find(x=>x.id===openRest);
 if(!r)return homeHTML();
 const dishes=DB.dishes.filter(d=>d.restId===r.id);
 return `<button class="btn ghost sm" onclick="openRest=null;view='home';render()">← Back</button>
 <div class="hero" style="margin-top:12px;background:linear-gradient(120deg,${r.color},#1c1c28)"><h1>${r.emoji} ${esc(r.name)}</h1>
 <p>★ ${r.rating} · ${esc(r.time)} · ${esc(r.cuisine)}</p><p>${esc(r.offer)}</p></div>
 <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">${dishes.map(dishCard).join('')||'<div class="empty">Menu coming soon</div>'}</div>`}
function favHTML(){const ds=DB.dishes.filter(d=>DB.favs.includes(d.id));
 return `<h2>❤️ Your favourites</h2>${ds.length?`<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">${ds.map(dishCard).join('')}</div>`:'<div class="empty">No favourites yet — tap 🤍 on any dish.</div>'}`}
function cartHTML(){const items=cartItems(),t=totals();
 if(!items.length)return `<div class="empty">🛒 Cart is empty.<br><br><button class="btn" onclick="view='home';render()">Browse food</button></div>`;
 return `<h2>🛒 Your cart</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">${items.map(x=>dishCard(x.d)).join('')}</div>
 <div class="panel" style="margin-top:16px"><h3>🎟️ Coupon</h3>
 <div style="display:flex;gap:8px"><input id="couponIn" placeholder="Try WELCOME50" value="${coupon?esc(coupon.code):''}" style="margin:0">
 <button class="btn dark" onclick="applyCoupon()">Apply</button></div>
 <div class="meta" style="margin-top:6px">${DB.coupons.map(c=>esc(c.code)+' ('+money(c.off)+' OFF / '+money(c.min)+'+)').join(' · ')}</div></div>
 <div class="panel"><h3>📍 Delivery details</h3>
 <label>Your name</label><input id="coName" value="${esc(DB.customer.name)}" placeholder="Full name">
 <label>Phone</label><input id="coPhone" value="${esc(DB.customer.phone)}" placeholder="10-digit mobile">
 <label>Delivery address</label><div class="cart-address">${selectedAddress()?`${esc(selectedAddress().address)}${selectedAddress().city?', '+esc(selectedAddress().city):''}${selectedAddress().pin?' - '+esc(selectedAddress().pin):''}`:'No address selected'}</div>
 <button class="btn ghost sm" type="button" onclick="openLocationManager()">Change / add address</button>
 <label>Payment</label><div class="chips">${['UPI','Card','Cash on Delivery'].map(p=>`<button class="chip ${payMode===p?'on':''}" onclick="payMode='${p}';render()">${p==='UPI'?'📱':p==='Card'?'💳':'💵'} ${p}</button>`).join('')}</div>
 <div class="row"><span>Item total</span><span>${money(t.sub)}</span></div>
 ${t.disc?`<div class="row" style="color:#24963f"><span>Coupon discount</span><span>− ${money(t.disc)}</span></div>`:''}
 <div class="row"><span>Delivery fee</span><span>${t.fee?money(t.fee):'FREE'}</span></div>
 <div class="row"><span>Taxes (${DB.settings.taxPct}%)</span><span>${money(t.tax)}</span></div>
 <div class="row total"><span>To pay</span><span>${money(t.total)}</span></div>
 <button class="truck-button" id="truckOrderButton">
 <span class="default">Place Order · ${money(t.total)}</span>
 <span class="success"><svg viewBox="0 0 12 10"><path d="M1 5l3 3 7-7"/></svg>Order placed</span>
 <span class="truck"><span class="back"></span><span class="front"></span><span class="box"></span><span class="wheel"></span></span>
 </button></div>`}
function applyCoupon(){const code=$('#couponIn').value.trim().toUpperCase();
 coupon=DB.coupons.find(c=>c.code===code)||null;
 toast(coupon?'🎉 Coupon applied!':'Invalid coupon code');render()}
function setupTruckButtons(){document.querySelectorAll('.truck-button').forEach(button=>{
 button.addEventListener('click',e=>{
  e.preventDefault();
  const name=$('#coName')?.value.trim(),phone=$('#coPhone')?.value.trim(),address=selectedAddress();
  if(!name||phone.length<10||!address)return toast('Name, valid phone and delivery address required');
  if(button.dataset.running==='1')return;
  const box=button.querySelector('.box'),truck=button.querySelector('.truck');
  if(!button.classList.contains('done')){
   if(!button.classList.contains('animation')){
    button.dataset.running='1';button.classList.add('animation');
    if(!window.gsap){button.classList.add('fallback');setTimeout(()=>{button.classList.add('done');button.dataset.running='0'},2600);setTimeout(()=>placeOrder(name,phone,address),3250);return}
    gsap.to(button,{'--box-s':1,'--box-o':1,duration:.3,delay:.5});
    gsap.to(box,{x:0,duration:.4,delay:.7});
    gsap.to(button,{'--hx':-5,'--bx':50,duration:.18,delay:.92});
    gsap.to(box,{y:0,duration:.1,delay:1.15});
    gsap.set(button,{'--truck-y':0,'--truck-y-n':-26});
    gsap.to(button,{'--truck-y':1,'--truck-y-n':-25,duration:.2,delay:1.25,onComplete(){
     gsap.timeline({onComplete(){button.classList.add('done');button.dataset.running='0';setTimeout(()=>placeOrder(name,phone,address),650)}})
      .to(truck,{x:0,duration:.4}).to(truck,{x:40,duration:1}).to(truck,{x:20,duration:.6}).to(truck,{x:96,duration:.4});
     gsap.to(button,{'--progress':1,duration:2.4,ease:'power2.in'});
    }});
   }
  }else{
   button.classList.remove('animation','done');gsap.set(truck,{x:4});
   gsap.set(button,{'--progress':0,'--hx':0,'--bx':0,'--box-s':.5,'--box-o':0,'--truck-y':0,'--truck-y-n':-26});
   gsap.set(box,{x:-24,y:-6});button.dataset.running='0';
  }
 });
})}
function placeOrder(name,phone,address){if(!name||!phone){name=$('#coName').value.trim();phone=$('#coPhone').value.trim()}
 address=address||selectedAddress();if(!name||phone.length<10||!address)return toast('Name, valid phone and delivery address required');
 const addr=[address.address,address.city,address.pin].filter(Boolean).join(', ');
 const t=totals(),items=cartItems();
 DB.customer={name,phone};DB.addresses=[addr,...DB.addresses.filter(a=>a!==addr)].slice(0,3);
 const placedAt=Date.now();
 DB.orders.unshift({id:uid('ORD'),at:new Date().toLocaleString('en-IN'),placedAt,etaMinutes:35,name,phone,addr,pay:payMode,
  items:items.map(x=>({name:x.d.name,q:x.q,price:x.d.price})),total:t.total,status:'Placed',rider:'',rating:0});
 DB.cart={};coupon=null;saveDB();view='orders';render();toast('🎉 Order placed! Live tracking niche dekho.')}
const STEPS=['Placed','Confirmed','Preparing','On the way','Delivered'];
function ordersHTML(){if(!DB.orders.length)return '<div class="empty">📦 No orders yet.</div>';
 return `<h2>📦 My orders</h2>`+DB.orders.map(o=>{const idx=STEPS.indexOf(o.status);
 const eta=o.etaMinutes||35,placed=o.placedAt||Date.now(),remaining=Math.max(0,eta-Math.floor((Date.now()-placed)/60000));
 const etaText=o.status==='Delivered'?'Delivered':o.status==='Cancelled'?'Cancelled':remaining?`${remaining} min remaining`:'Arriving soon';
 return `<div class="panel"><div class="row"><b>${esc(o.id)}</b><span class="badge ${o.status==='Delivered'?'green':o.status==='Cancelled'?'red':'blue'}">${esc(o.status)}</span></div>
 <div class="meta">${esc(o.at)} · ${esc(o.pay)} · ${money(o.total)}${o.rider?' · 🛵 Rider: '+esc(o.rider):''}</div>
 <div style="margin:8px 0">${o.items.map(i=>`${esc(i.name)} × ${i.q}`).join(', ')}</div>
 ${o.status!=='Cancelled'?`<div class="order-timing"><div><span>⏱️ Estimated delivery</span><b>${etaText}</b></div><div><span>🕒 Arriving by</span><b>${new Date(placed+eta*60000).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</b></div></div>
 <div class="track">${STEPS.map((s,i)=>`<div class="${i<=idx?'done':''}"></div>`).join('')}</div>
 <div class="meta">${STEPS.map((s,i)=>i<=idx?'✅ '+s:s).join(' → ')}</div>`:''}
 <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
 <button class="btn ghost sm" onclick="reorder('${o.id}')">🔁 Reorder</button>
 ${o.status==='Placed'?`<button class="btn ghost sm" onclick="cancelOrder('${o.id}')">Cancel order</button>`:''}
 ${o.status==='Delivered'?`<span>${[1,2,3,4,5].map(n=>`<button style="border:0;background:none;font-size:20px;cursor:pointer" onclick="rateOrder('${o.id}',${n})">${n<=o.rating?'⭐':'☆'}</button>`).join('')}</span>`:''}
 </div></div>`}).join('')}
function reorder(id){const o=DB.orders.find(x=>x.id===id);o.items.forEach(i=>{const d=DB.dishes.find(x=>x.name===i.name);if(d)DB.cart[d.id]=(DB.cart[d.id]||0)+i.q});saveDB();view='cart';render();toast('Added to cart 🔁')}
function cancelOrder(id){DB.orders.find(x=>x.id===id).status='Cancelled';saveDB();render();toast('Order cancelled')}
function rateOrder(id,n){DB.orders.find(x=>x.id===id).rating=n;saveDB();render();toast('Thanks for rating ⭐')}
function joinHTML(){return `<h2>🤝 Join us</h2><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
 <div class="panel install-app-card"><h3>📲 Install FoodKart App</h3><p class="meta" style="margin:6px 0 12px">Download the Android app and order food directly from your phone.</p>
 <a class="btn" style="display:block;text-align:center;text-decoration:none" href="/FoodKart.apk" download="FoodKart.apk">⬇️ Download Android APK</a>
 <p class="meta" style="margin-top:10px">Android: open the downloaded APK and allow “Install unknown apps” if prompted.</p></div>
 <div class="panel"><h3>🛵 Join as Delivery Partner</h3><p class="meta" style="margin:6px 0 10px">Earn per delivery. Flexible hours.</p>
 <button class="btn" style="width:100%;margin-bottom:14px" onclick="location.href='partner.html'">Start full onboarding</button>
 <label>Name</label><input id="rName"><label>Phone</label><input id="rPhone">
 <label>Vehicle</label><select id="rVehicle"><option>Bike</option><option>Scooter</option><option>Cycle</option></select>
 <label>City / Area</label><input id="rCity">
 <button class="btn" style="width:100%" onclick="joinRider()">Submit joining request</button></div>
 <div class="panel"><h3>🍽️ Partner with us (Restaurant)</h3><p class="meta" style="margin:6px 0 10px">List your restaurant, get more orders.</p>
 <button class="btn" style="width:100%;margin-bottom:14px" onclick="location.href='restaurant.html'">Start restaurant onboarding</button>
 <label>Restaurant name</label><input id="pName"><label>Owner name</label><input id="pOwner">
 <label>Phone</label><input id="pPhone"><label>Cuisine</label><input id="pCuisine" placeholder="e.g. Bengali, Chinese">
 <label>City / Area</label><input id="pCity">
 <button class="btn" style="width:100%" onclick="joinPartner()">Submit partnership request</button></div></div>
 <p class="meta">Request submit korle soja Admin Panel-e jabe. Owner approve korlei delivery boy / restaurant live hoye jabe.</p>`}
function joinRider(){const name=$('#rName').value.trim(),phone=$('#rPhone').value.trim();
 if(!name||phone.length<10)return toast('Name ar valid phone dao');
 DB.riders.unshift({id:uid('R'),name,phone,vehicle:$('#rVehicle').value,city:$('#rCity').value,status:'Pending'});
 saveDB();toast('✅ Joining request sent! Admin approve korbe.');render()}
function joinPartner(){const name=$('#pName').value.trim(),phone=$('#pPhone').value.trim();
 if(!name||phone.length<10)return toast('Restaurant name ar valid phone dao');
 DB.partners.unshift({id:uid('P'),name,owner:$('#pOwner').value,phone,cuisine:$('#pCuisine').value,city:$('#pCity').value,status:'Pending'});
 saveDB();toast('✅ Partnership request sent! Admin approve korbe.');render()}
function profileHTML(){const c=DB.customer||{},phone=loginUser();
 profileImage=c.image||'';
 const avatar=profileImage?`<img src="${esc(profileImage)}" alt="Profile photo">`:c.name?esc(c.name.charAt(0).toUpperCase()):'👤';
 if(profileEditing)return `<div class="profile-edit-head"><button class="profile-back" onclick="closeProfileEdit()">←</button><h2>Edit Profile</h2></div>
 <div class="panel profile-panel"><div class="profile-avatar" id="profileAvatar">${avatar}</div>
 <label>Profile photo <span class="meta">(Optional)</span></label>
 <input id="profileImage" type="file" accept="image/*" onchange="previewProfileImage(this)">
 ${profileImage?'<button class="btn ghost sm profile-remove-image" type="button" onclick="removeProfileImage()">Remove photo</button>':''}
 <label>Full name</label><input id="profileName" value="${esc(c.name||'')}" placeholder="Your full name">
 <label>Email address</label><input id="profileEmail" type="email" value="${esc(c.email||'')}" placeholder="you@example.com">
 <label>Default delivery address</label><textarea id="profileAddress" rows="3" placeholder="House, street, area, city, PIN">${esc(DB.addresses[0]||'')}</textarea>
 <button class="btn" style="width:100%" onclick="saveProfile()">Save Profile</button>
 <button class="btn ghost sm profile-logout" onclick="closeProfileEdit()">Cancel</button></div>`;
 return `<div class="profile-hero"><div class="profile-avatar profile-avatar-lg" id="profileAvatar">${avatar}</div>
 <div class="profile-name">${esc(c.name||'Customer')}</div><div class="profile-phone">+91 ${esc(phone)}</div>
 <button class="profile-edit-btn" onclick="editProfile()">EDIT PROFILE</button></div>
 <div class="profile-menu">${[
 ['orders','🧾','Orders'],['reviews','⭐','Reviews'],['address','📍','Address'],
 ['password','🔑','Change Password'],['about','ⓘ','About Us'],['contact','📞','Contact Us'],['language','अ','Languages']
 ].map(m=>`<button class="profile-menu-row" onclick="profileAction('${m[0]}')"><span class="profile-menu-icon">${m[1]}</span><span>${m[2]}</span><b>›</b></button>`).join('')}
 <button class="profile-menu-row profile-logout-row" onclick="logoutUser()"><span class="profile-menu-icon">↪</span><span>Logout</span><b>›</b></button></div>`}
function editProfile(){profileEditing=true;render()}
function closeProfileEdit(){profileEditing=false;render()}
function profileAction(action){if(action==='orders'||action==='reviews'){view='orders';render();if(action==='reviews')toast('Rate delivered orders below')}
 else if(action==='address'){profileEditing=true;render()}
 else if(action==='password')toast('This account uses mobile OTP login')
 else if(action==='about')toast('FoodKart — fresh food, fast delivery')
 else if(action==='contact')toast('Contact support through your order page')
 else if(action==='language')toast('Language preference: English')}
function previewProfileImage(input){const file=input.files&&input.files[0];if(!file)return;
 if(!file.type.startsWith('image/'))return toast('Please select an image file');
 if(file.size>5*1024*1024)return toast('Image must be smaller than 5 MB');
 const reader=new FileReader();reader.onload=()=>{const img=new Image();
  img.onload=()=>{const canvas=document.createElement('canvas'),size=320,scale=Math.min(size/img.width,size/img.height);
   canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
   profileImage=canvas.toDataURL('image/jpeg',.82);updateProfileAvatar();toast('Photo ready — save profile')};
  img.onerror=()=>toast('Could not read this image');img.src=reader.result};
 reader.onerror=()=>toast('Could not read this image');reader.readAsDataURL(file)}
function updateProfileAvatar(){const avatar=$('#profileAvatar');if(avatar)avatar.innerHTML=profileImage?`<img src="${esc(profileImage)}" alt="Profile photo">`:'👤'}
function removeProfileImage(){profileImage='';updateProfileAvatar();
 const button=$('.profile-remove-image');if(button)button.remove();toast('Photo removed — save profile')}
function saveProfile(){const name=$('#profileName').value.trim(),email=$('#profileEmail').value.trim(),address=$('#profileAddress').value.trim();
 if(!name)return toast('Please enter your name');
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return toast('Please enter a valid email');
 DB.customer={...DB.customer,name,email,phone:loginUser(),image:profileImage};
 DB.addresses=address?[address,...DB.addresses.filter(a=>a!==address)].slice(0,3):DB.addresses;
 profileEditing=false;saveDB();render();toast('✅ Profile saved')}
function logoutUser(){sessionStorage.removeItem('foodkart_user');view='home';saveDB();render();toast('Logged out')}
function render(){$('#shopName').textContent=DB.settings.name;$('#shopTag').textContent=DB.settings.tagline;
 document.title=DB.settings.name+' — Order Food Online';
 $('#closedBar').innerHTML=DB.settings.open?'':'<div class="closed">🔴 Shop is currently closed. Please come back later.</div>';
 const T=[['home','🏠','Home'],['fav','❤️','Favourites'],['cart','🛒','Cart'+(cartCount()?' ('+cartCount()+')':'')],['orders','📦','Orders'],['join','🤝','Join Us']];
 if(loginUser())T.push(['profile','👤','Profile']);
 $('#tabs').innerHTML=T.map(t=>`<button class="${view===t[0]?'on':''}" onclick="view='${t[0]}';openRest=null;render()"><span>${t[1]}</span>${t[2]}</button>`).join('');
 $('#app').innerHTML=view==='home'?homeHTML():view==='menu'?menuHTML():view==='dish'?dishDetailHTML():view==='fav'?favHTML():view==='cart'?cartHTML():view==='orders'?ordersHTML():view==='profile'?profileHTML():joinHTML();
 syncLoginUI();syncLocationUI();setupTruckButtons();
 window.scrollTo({top:0})}
$('#search').addEventListener('input',()=>{if(view!=='home'){view='home'}render();$('#search').focus()});
(async()=>{await syncDB();render();
 if(window.matchMedia('(display-mode: standalone)').matches){const b=$('#installAppBtn');if(b)b.hidden=true}
 setInterval(async()=>{if(await syncDB())render()},15000); /* live updates from admin */
 if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{})})();
