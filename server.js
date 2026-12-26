const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,ROOT=__dirname,DBFILE=path.join(ROOT,'db.json');
const AUDITFILE=path.join(ROOT,'audit.json');
const SECRETFILE=path.join(ROOT,'.admin-secret');
const readSecret=()=>{try{return fs.readFileSync(SECRETFILE,'utf8').trim()}catch{
 const secret=crypto.randomBytes(32).toString('hex');fs.writeFileSync(SECRETFILE,secret,{mode:0o600});return secret}};
const SESSION_SECRET=process.env.ADMIN_SESSION_SECRET||readSecret();
const PARTNER_SECRET=process.env.PARTNER_SESSION_SECRET||SESSION_SECRET;
const DEFAULT_SUPER_ADMIN_PIN='8927';
const SUPER_ADMIN_PIN_ROTATION_DAYS=7;
const OTP_STORE=new Map();
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.webp':'image/webp'};
const readJSON=(file,fallback)=>{try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch{return fallback}};
const writeJSON=(file,data)=>{const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(data,null,2));fs.renameSync(tmp,file)};
const json=(res,status,data)=>{const body=JSON.stringify(data);res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','Content-Length':Buffer.byteLength(body),'X-Content-Type-Options':'nosniff'});res.end(body)}
const parseBody=(req,limit=2*1024*1024)=>new Promise((resolve,reject)=>{let body='';req.on('data',c=>{body+=c;if(body.length>limit){reject(new Error('Payload too large'));req.destroy()}});req.on('end',()=>{try{resolve(JSON.parse(body||'{}'))}catch{reject(new Error('Invalid JSON'))}});req.on('error',reject)});
const sign=v=>crypto.createHmac('sha256',SESSION_SECRET).update(v).digest('base64url');
const token=()=>{const payload=Buffer.from(JSON.stringify({role:'super_admin',exp:Date.now()+8*60*60*1000})).toString('base64url');return payload+'.'+sign(payload)};
const verifyToken=t=>{if(!t)return false;try{const [p,s]=t.split('.');return !!p&&s===sign(p)&&JSON.parse(Buffer.from(p,'base64url').toString()).exp>Date.now()}catch{return false}};
const verifyRole=(t,role)=>{if(!t)return false;try{const [p,s]=t.split('.');if(!p||s!==sign(p))return false;const x=JSON.parse(Buffer.from(p,'base64url').toString());return x.role===role&&x.exp>Date.now()}catch{return false}};
const cookieToken=req=>((req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('admin_session='))||'').slice(14);
const auth=req=>verifyRole(cookieToken(req),'super_admin');
const tenantCookie=req=>((req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('tenant_session='))||'').slice(15);
const tenantToken=slug=>{const payload=Buffer.from(JSON.stringify({role:'tenant_admin',slug,exp:Date.now()+8*60*60*1000})).toString('base64url');return payload+'.'+sign(payload)};
const tenantAuth=(req,slug)=>verifyRole(tenantCookie(req),'tenant_admin')&&tenantCookiePayload(tenantCookie(req)).slug===slug;
const tenantCookiePayload=t=>{try{const [p,s]=t.split('.');if(!p||s!==sign(p))return null;return JSON.parse(Buffer.from(p,'base64url').toString())}catch{return null}};
const partnerCookie=req=>((req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('partner_session='))||'').slice(16);
const partnerToken=phone=>{const payload=Buffer.from(JSON.stringify({phone,exp:Date.now()+24*60*60*1000})).toString('base64url');return payload+'.'+crypto.createHmac('sha256',PARTNER_SECRET).update(payload).digest('base64url')};
const partnerAuth=req=>{try{const t=partnerCookie(req),[p,s]=t.split('.');if(!p||s!==crypto.createHmac('sha256',PARTNER_SECRET).update(p).digest('base64url'))return null;const x=JSON.parse(Buffer.from(p,'base64url').toString());return x.exp>Date.now()?x.phone:null}catch{return null}};
const otpHash=(phone,otp)=>crypto.createHmac('sha256',PARTNER_SECRET).update(phone+':'+otp).digest('hex');
const pinHash=pin=>crypto.createHmac('sha256',SESSION_SECRET).update(String(pin)).digest('hex');
const superAdminPinStatus=db=>{
 const settings=db.settings||{},now=Date.now(),changed=settings.superAdminPinChanged===true;
 const timestamp=changed?settings.superAdminPinChangedAt:settings.superAdminPinActivatedAt;
 const parsed=timestamp?Date.parse(timestamp):NaN;
 return{requirePinChange:Number.isFinite(parsed)&&now-parsed>=SUPER_ADMIN_PIN_ROTATION_DAYS*24*60*60*1000};
};
const deliveryApplicationId=()=>`DPA-${Date.now().toString().slice(-8)}-${Math.floor(1000+Math.random()*9000)}`;
const restaurantApplicationId=()=>`RPA-${Date.now().toString().slice(-8)}-${Math.floor(1000+Math.random()*9000)}`;
const slugify=v=>String(v||'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40);
const tenantId=()=>`TEN-${Date.now().toString().slice(-8)}-${Math.floor(1000+Math.random()*9000)}`;
const tenantPin=()=>String(Math.floor(100000+Math.random()*900000));
const tenantSeed=name=>({settings:{name:name||'My Shop',tagline:'Order food online — fast delivery',deliveryFee:30,freeAbove:499,taxPct:5,open:true},
 restaurants:[],dishes:[],coupons:[],orders:[],riders:[],partners:[],cart:{},favs:[],addresses:[],customer:{name:'',phone:''}});
const tenantBySlug=(db,slug)=>((db.tenants||[]).find(t=>t.slug===slug&&t.status!=='Deleted')||null);
const audit=(action,module,target,previous,next,reason='',req)=>{const list=readJSON(AUDITFILE,[]);list.unshift({id:'AUD'+Date.now().toString(36),at:new Date().toISOString(),actor:'super_admin',action,module,target,previous,next,reason,ip:req.socket.remoteAddress||''});writeJSON(AUDITFILE,list.slice(0,5000))};
const writeDB=data=>writeJSON(DBFILE,data);
http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost'),p=url.pathname;
 if(p==='/'||p===''){const f=path.join(ROOT,'index.html');res.writeHead(200,{'Content-Type':'text/html'});return res.end(fs.readFileSync(f))}
 if(p==='/'+'FoodKart.apk'&&req.method==='GET'){const apk=path.join(ROOT,'android','app','build','outputs','apk','debug','app-debug.apk');
  if(!fs.existsSync(apk))return json(res,404,{error:'APK not built'});
  res.writeHead(200,{'Content-Type':'application/vnd.android.package-archive','Content-Disposition':'attachment; filename="FoodKart.apk"','Content-Length':fs.statSync(apk).size,'X-Content-Type-Options':'nosniff'});
  return fs.createReadStream(apk).pipe(res)}
 if(p==='/'+'api/db'&&req.method==='GET'){if(fs.existsSync(DBFILE)){const db=readJSON(DBFILE,{});
  const publicDb={...db};delete publicDb.deliveryApplications;delete publicDb.deliveryPartners;delete publicDb.restaurantApplications;delete publicDb.tenants;delete publicDb.tenantDatabases;
  publicDb.settings={...(db.settings||{})};delete publicDb.settings.adminPin;delete publicDb.settings.adminPinHash;return json(res,200,publicDb)}return json(res,404,{})}
 if(p==='/'+'api/db'&&req.method==='POST'){try{const d=await parseBody(req),current=readJSON(DBFILE,{});
  if(!d.deliveryApplications&&current.deliveryApplications)d.deliveryApplications=current.deliveryApplications;
  if(!d.deliveryPartners&&current.deliveryPartners)d.deliveryPartners=current.deliveryPartners;
   if(!d.restaurantApplications&&current.restaurantApplications)d.restaurantApplications=current.restaurantApplications;
  if(!d.tenants&&current.tenants)d.tenants=current.tenants;
  if(!d.tenantDatabases&&current.tenantDatabases)d.tenantDatabases=current.tenantDatabases;
  writeDB(d);return json(res,200,{ok:true})}catch(e){return json(res,400,{error:e.message})}}
 if(p==='/'+'api/admin/setup-status'&&req.method==='GET')return json(res,200,{setupRequired:false})
 if(p==='/'+'api/admin/login'&&req.method==='POST'){try{const {pin,newPin}=await parseBody(req),db=readJSON(DBFILE,{});const existing=db.settings&& (db.settings.adminPinHash||db.settings.adminPin);
  const pinChanged=db.settings&&db.settings.superAdminPinChanged===true;
   if(!pinChanged&&String(pin)===DEFAULT_SUPER_ADMIN_PIN){db.settings=db.settings||{};db.settings.adminPinHash=pinHash(DEFAULT_SUPER_ADMIN_PIN);db.settings.superAdminPinChanged=false;db.settings.superAdminPinActivatedAt=db.settings.superAdminPinActivatedAt||new Date().toISOString();delete db.settings.adminPin;writeDB(db)}
  else if(pinChanged?existing?db.settings.adminPinHash?pinHash(pin)!==db.settings.adminPinHash:String(pin)!==String(existing):true:String(pin)!==String(existing))return json(res,401,{error:'Invalid PIN'});
  if(db.settings.adminPin&&!db.settings.adminPinHash){db.settings.adminPinHash=pinHash(pin);delete db.settings.adminPin;writeDB(db)}
  const t=token();res.setHeader('Set-Cookie','admin_session='+t+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800');return json(res,200,{ok:true,role:'super_admin',...superAdminPinStatus(db)})}catch(e){return json(res,400,{error:e.message})}}
 if(p==='/'+'api/admin/logout'&&req.method==='POST'){res.setHeader('Set-Cookie','admin_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return json(res,200,{ok:true})}
 if(p.startsWith('/api/admin/')&&!auth(req))return json(res,401,{error:'Admin authentication required'});
 if(p==='/'+'api/admin/pin'&&req.method==='POST'){try{const {pin}=await parseBody(req);if(!/^\d{4,10}$/.test(String(pin||'')))return json(res,400,{error:'PIN must be 4-10 digits'});
  const db=readJSON(DBFILE,{});db.settings=db.settings||{};db.settings.adminPinHash=pinHash(pin);db.settings.superAdminPinChanged=true;db.settings.superAdminPinChangedAt=new Date().toISOString();delete db.settings.adminPin;writeDB(db);audit('change_pin','security','super_admin',{},{},'Super Admin PIN changed',req);return json(res,200,{ok:true})}catch(e){return json(res,400,{error:e.message})}}
 if(p==='/'+'api/admin/session'&&req.method==='GET')return json(res,200,{ok:true,role:'super_admin',...superAdminPinStatus(readJSON(DBFILE,{}))});
 if(p==='/'+'api/admin/db'&&req.method==='GET')return json(res,200,readJSON(DBFILE,{}));
 if(p==='/'+'api/admin/db'&&req.method==='POST'){try{const {data,reason='',action='update',module='database',target='all'}=await parseBody(req,12*1024*1024),before=readJSON(DBFILE,{});
  if(!data||typeof data!=='object'||Array.isArray(data))return json(res,400,{error:'Invalid database payload'});writeDB(data);audit(action,module,target,before,data,reason,req);return json(res,200,{ok:true})}catch(e){return json(res,400,{error:e.message})}}
 if(p==='/'+'api/admin/audit'&&req.method==='GET')return json(res,200,readJSON(AUDITFILE,[]));
 if(p==='/'+'api/admin/tenants'&&req.method==='POST'){try{const body=await parseBody(req),db=readJSON(DBFILE,{});
  const name=String(body.name||'').trim(),requestedSlug=slugify(body.slug||name),slug=requestedSlug||slugify('client-'+Date.now());
  if(!name)return json(res,400,{error:'Client name is required'});
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return json(res,400,{error:'Invalid admin panel slug'});
  if((db.tenants||[]).some(t=>t.slug===slug))return json(res,409,{error:'This admin panel slug already exists'});
  const pin=String(body.pin||tenantPin());if(!/^\d{4,10}$/.test(pin))return json(res,400,{error:'PIN must be 4-10 digits'});
  const tenant={id:tenantId(),name,slug,status:'Active',createdAt:new Date().toISOString(),adminPinHash:pinHash(pin)};
  db.tenants=db.tenants||[];db.tenants.unshift(tenant);db.tenantDatabases=db.tenantDatabases||{};db.tenantDatabases[slug]=tenantSeed(name);
  writeDB(db);audit('create','tenant_admin',slug,{},tenant,'Tenant admin panel provisioned',req);
  return json(res,201,{ok:true,tenant:{id:tenant.id,name,slug,status:tenant.status,createdAt:tenant.createdAt},pin,adminUrl:'/admin.html?tenant='+encodeURIComponent(slug)})}catch(e){return json(res,400,{error:e.message})}}
 if(p.startsWith('/api/admin/tenants/')&&req.method==='POST'){const slug=decodeURIComponent(p.split('/').pop()),body=await parseBody(req),db=readJSON(DBFILE,{});
  const tenant=tenantBySlug(db,slug);if(!tenant)return json(res,404,{error:'Client not found'});
  if(!['Active','Suspended'].includes(body.status))return json(res,400,{error:'Invalid tenant status'});
  tenant.status=body.status;tenant.updatedAt=new Date().toISOString();writeDB(db);audit(body.status==='Active'?'activate':'suspend','tenant_admin',slug,{},tenant,'Tenant status changed',req);
  return json(res,200,{ok:true,tenant})}
 if(p.startsWith('/api/tenant/')&&p.includes('/admin/')){const parts=p.split('/').filter(Boolean),slug=decodeURIComponent(parts[2]||''),db=readJSON(DBFILE,{});
  const tenant=tenantBySlug(db,slug);if(!tenant)return json(res,404,{error:'Admin panel not found'});
  if(tenant.status==='Suspended')return json(res,403,{error:'This admin panel is suspended'});
  const endpoint=parts.slice(4).join('/');
  if(endpoint==='login'&&req.method==='POST'){try{const {pin}=await parseBody(req);if(pinHash(pin)!==tenant.adminPinHash)return json(res,401,{error:'Invalid PIN'});
   const t=tenantToken(slug);res.setHeader('Set-Cookie','tenant_session='+t+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800');return json(res,200,{ok:true,role:'tenant_admin'})}catch(e){return json(res,400,{error:e.message})}}
  if(endpoint==='logout'&&req.method==='POST'){res.setHeader('Set-Cookie','tenant_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return json(res,200,{ok:true})}
  if(endpoint==='setup-status'&&req.method==='GET')return json(res,200,{setupRequired:false});
  if(!tenantAuth(req,slug))return json(res,401,{error:'Admin authentication required'});
  if(endpoint==='session'&&req.method==='GET')return json(res,200,{ok:true,role:'tenant_admin',tenant:slug});
  if(endpoint==='db'&&req.method==='GET')return json(res,200,db.tenantDatabases[slug]||tenantSeed(tenant.name));
  if(endpoint==='db'&&req.method==='POST'){try{const {data}=await parseBody(req,12*1024*1024);if(!data||typeof data!=='object'||Array.isArray(data))return json(res,400,{error:'Invalid database payload'});
   db.tenantDatabases=db.tenantDatabases||{};db.tenantDatabases[slug]=data;writeDB(db);audit('update','tenant_database',slug,{},data,'Tenant admin data changed',req);return json(res,200,{ok:true})}catch(e){return json(res,400,{error:e.message})}}
  if(endpoint==='pin'&&req.method==='POST'){try{const {pin}=await parseBody(req);if(!/^\d{4,10}$/.test(String(pin||'')))return json(res,400,{error:'PIN must be 4-10 digits'});
   tenant.adminPinHash=pinHash(pin);tenant.updatedAt=new Date().toISOString();writeDB(db);audit('change_pin','tenant_security',slug,{},{},'Tenant PIN changed',req);return json(res,200,{ok:true})}catch(e){return json(res,400,{error:e.message})}}
  return json(res,404,{error:'Tenant admin endpoint not found'})}
 if(p==='/'+'api/admin/health'&&req.method==='GET')return json(res,200,{status:'ok',database:fs.existsSync(DBFILE)?'available':'not_initialized',time:new Date().toISOString()});
 if(p==='/'+'api/admin/delivery/applications'&&req.method==='GET'){const db=readJSON(DBFILE,{});
  return json(res,200,{applications:db.deliveryApplications||[]})}
 if(p.startsWith('/api/admin/delivery/application/')&&req.method==='POST'){const id=p.split('/').pop(),body=await parseBody(req),db=readJSON(DBFILE,{});
  const app=(db.deliveryApplications||[]).find(x=>x.applicationId===id);if(!app)return json(res,404,{error:'Application not found'});
  const allowed=['UNDER_REVIEW','DOCUMENTS_REQUIRED','RESUBMISSION_PENDING','APPROVED','REJECTED','SUSPENDED','ACTIVE','INACTIVE'];
  if(!allowed.includes(body.status))return json(res,400,{error:'Invalid application status'});
  app.status=body.status;app.adminRemarks=String(body.reason||'').slice(0,1000);app.updatedAt=new Date().toISOString();
  app.history=app.history||[];app.history.push({status:body.status,at:app.updatedAt,reason:app.adminRemarks,actor:'owner_admin'});
  if(body.status==='APPROVED'){app.deliveryPartnerId=app.deliveryPartnerId||'DP-'+Date.now().toString().slice(-8);
   const existing=(db.riders||[]).find(r=>r.phone===app.phone);if(!existing)db.riders=db.riders||[],db.riders.unshift({id:app.deliveryPartnerId,name:app.fullName,phone:app.phone,vehicle:app.vehicleType,city:app.city,status:'Approved',zone:app.zone,applicationId:app.applicationId});
   app.status='ACTIVE'}
  writeDB(db);audit(body.status,'delivery_applications',id,{},app,body.reason||'',req);return json(res,200,{ok:true,application:app})}
 if(p==='/'+'api/admin/restaurant/applications'&&req.method==='GET'){const db=readJSON(DBFILE,{});
  return json(res,200,{applications:db.restaurantApplications||[]})}
 if(p.startsWith('/api/admin/restaurant/application/')&&req.method==='POST'){const id=p.split('/').pop(),body=await parseBody(req),db=readJSON(DBFILE,{});
  const app=(db.restaurantApplications||[]).find(x=>x.applicationId===id);if(!app)return json(res,404,{error:'Application not found'});
  const allowed=['UNDER_REVIEW','DOCUMENTS_REQUIRED','RESUBMISSION_PENDING','APPROVED','REJECTED','SUSPENDED','ACTIVE','INACTIVE'];
  if(!allowed.includes(body.status))return json(res,400,{error:'Invalid application status'});
  app.status=body.status;app.adminRemarks=String(body.reason||'').slice(0,1000);app.updatedAt=new Date().toISOString();app.history=app.history||[];
  app.history.push({status:body.status,at:app.updatedAt,reason:app.adminRemarks,actor:'owner_admin'});
  if(body.status==='APPROVED'){app.restaurantId=app.restaurantId||'R-'+Date.now().toString().slice(-8);
   if(!db.restaurants.find(r=>r.name.toLowerCase()===app.restaurantName.toLowerCase()))db.restaurants.unshift({id:app.restaurantId,name:app.restaurantName,cuisine:app.cuisine,rating:4.5,time:app.prepTime||'30-40 min',offer:'New partner 🎉',emoji:'🍽️',color:'#e23744',open:true,address:app.address,zone:app.zone,phone:app.phone});
   app.status='ACTIVE'}
  writeDB(db);audit(body.status,'restaurant_applications',id,{},app,body.reason||'',req);return json(res,200,{ok:true,application:app})}
 if(p==='/'+'api/delivery/otp/send'&&req.method==='POST'){try{const {phone}=await parseBody(req);if(!/^[6-9]\d{9}$/.test(phone))return json(res,400,{error:'Valid 10-digit mobile required'});
  const now=Date.now(),record=OTP_STORE.get(phone)||{count:0,start:now};if(now-record.start>60000){record.count=0;record.start=now}
  if(record.count>=3)return json(res,429,{error:'Too many OTP requests. Try again later.'});record.count++;const otp=String(Math.floor(100000+Math.random()*900000));
  OTP_STORE.set(phone,{...record,hash:otpHash(phone,otp),expires:now+5*60000,attempts:0});
  const response={ok:true,expiresIn:300};if(process.env.NODE_ENV!=='production')response.demoOtp=otp;return json(res,200,response)}catch(e){return json(res,400,{error:e.message})}}
 if(p==='/'+'api/delivery/otp/verify'&&req.method==='POST'){try{const {phone,otp}=await parseBody(req),record=OTP_STORE.get(phone);
  if(!record||record.expires<Date.now())return json(res,400,{error:'OTP expired or not requested'});if(record.attempts>=5)return json(res,429,{error:'Too many attempts'});
  record.attempts++;if(otpHash(phone,String(otp))!==record.hash)return json(res,401,{error:'Incorrect OTP'});
  OTP_STORE.delete(phone);const token=partnerToken(phone);res.setHeader('Set-Cookie','partner_session='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400');return json(res,200,{ok:true,phone})}catch(e){return json(res,400,{error:e.message})}}
 if(p==='/'+'api/delivery/application'&&req.method==='POST'){const phone=partnerAuth(req);if(!phone)return json(res,401,{error:'Mobile verification required'});
  try{const {draft=false,application}=await parseBody(req,12*1024*1024);if(!application||typeof application!=='object')return json(res,400,{error:'Invalid application'});
   const db=readJSON(DBFILE,{}),apps=db.deliveryApplications||[],existing=apps.find(x=>x.phone===phone);
   const now=new Date().toISOString(),base={...application,phone,updatedAt:now};
   if(draft){const app=existing||{applicationId:'',status:'DRAFT',history:[]};Object.assign(app,base);if(!existing){app.createdAt=now;app.history=[{status:'DRAFT',at:now,reason:'Draft saved'}];apps.unshift(app)}db.deliveryApplications=apps;writeDB(db);return json(res,200,{ok:true,application:app})}
   const required=['fullName','dob','email','emergencyPhone','identityType','identityNumber','currentAddress','permanentAddress','city','state','pin','zone','vehicleType','accountHolder','bankName','accountNumber','confirmAccount','ifsc','workType','shift','terms','consent'];
   const missing=required.filter(k=>!base[k]);if(missing.length)return json(res,400,{error:'Missing required fields: '+missing.join(', ')});
   if(base.accountNumber!==base.confirmAccount)return json(res,400,{error:'Account numbers do not match'});if(!/^[6-9]\d{9}$/.test(base.emergencyPhone))return json(res,400,{error:'Invalid emergency contact'});
   if(!base.documents||!base.documents.identityFront||!base.documents.bankProof)return json(res,400,{error:'Identity front and bank proof are required'});
   const app=existing||{applicationId:deliveryApplicationId(),createdAt:now,history:[]};if(!app.applicationId)app.applicationId=deliveryApplicationId();
   Object.assign(app,base,{status:'SUBMITTED',submittedAt:now,history:[...(app.history||[]),{status:'SUBMITTED',at:now,reason:'Application submitted'}]});if(!existing)apps.unshift(app);
   db.deliveryApplications=apps;writeDB(db);audit('submit','delivery_applications',app.applicationId,{},app,'Partner application submitted',req);return json(res,200,{ok:true,applicationId:app.applicationId,application:app})}catch(e){return json(res,400,{error:e.message})}}
 if(p==='/'+'api/delivery/application'&&req.method==='GET'){const phone=partnerAuth(req);if(!phone)return json(res,401,{error:'Mobile verification required'});
  const app=(readJSON(DBFILE,{}).deliveryApplications||[]).find(x=>x.phone===phone);return json(res,200,{application:app||null})}
 if(p==='/'+'api/restaurant/otp/send'&&req.method==='POST'){try{const {phone}=await parseBody(req);if(!/^[6-9]\d{9}$/.test(phone))return json(res,400,{error:'Valid 10-digit mobile required'});
  const now=Date.now(),record=OTP_STORE.get('restaurant:'+phone)||{count:0,start:now};if(now-record.start>60000){record.count=0;record.start=now}
  if(record.count>=3)return json(res,429,{error:'Too many OTP requests. Try again later.'});record.count++;const otp=String(Math.floor(100000+Math.random()*900000));
  OTP_STORE.set('restaurant:'+phone,{...record,hash:otpHash(phone,otp),expires:now+5*60000,attempts:0});
  const response={ok:true,expiresIn:300};if(process.env.NODE_ENV!=='production')response.demoOtp=otp;return json(res,200,response)}catch(e){return json(res,400,{error:e.message})}}
 if(p==='/'+'api/restaurant/otp/verify'&&req.method==='POST'){try{const {phone,otp}=await parseBody(req),record=OTP_STORE.get('restaurant:'+phone);
  if(!record||record.expires<Date.now())return json(res,400,{error:'OTP expired or not requested'});if(record.attempts>=5)return json(res,429,{error:'Too many attempts'});
  record.attempts++;if(otpHash(phone,String(otp))!==record.hash)return json(res,401,{error:'Incorrect OTP'});
  OTP_STORE.delete('restaurant:'+phone);const token=partnerToken(phone);res.setHeader('Set-Cookie','partner_session='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400');return json(res,200,{ok:true,phone})}catch(e){return json(res,400,{error:e.message})}}
 if(p==='/'+'api/restaurant/application'&&req.method==='POST'){const phone=partnerAuth(req);if(!phone)return json(res,401,{error:'Mobile verification required'});
  try{const {draft=false,application}=await parseBody(req,12*1024*1024);if(!application||typeof application!=='object')return json(res,400,{error:'Invalid application'});
   const db=readJSON(DBFILE,{}),apps=db.restaurantApplications||[],existing=apps.find(x=>x.phone===phone),now=new Date().toISOString(),base={...application,phone,updatedAt:now};
   if(draft){const app=existing||{applicationId:'',status:'DRAFT',history:[]};Object.assign(app,base);if(!existing){app.createdAt=now;app.history=[{status:'DRAFT',at:now,reason:'Draft saved'}];apps.unshift(app)}db.restaurantApplications=apps;writeDB(db);return json(res,200,{ok:true,application:app})}
   const required=['ownerName','email','emergencyPhone','ownerIdType','ownerIdNumber','restaurantName','brandName','cuisine','restaurantType','prepTime','avgPrice','description','address','city','state','pin','zone','deliveryRadius','fssaiNumber','fssaiExpiry','accountHolder','bankName','accountNumber','confirmAccount','ifsc','openTime','closeTime','operatingDays','menu','terms','consent'];
   const missing=required.filter(k=>!base[k]);if(missing.length)return json(res,400,{error:'Missing required fields: '+missing.join(', ')});
   if(base.accountNumber!==base.confirmAccount)return json(res,400,{error:'Account numbers do not match'});if(!/^[6-9]\d{9}$/.test(base.emergencyPhone))return json(res,400,{error:'Invalid emergency contact'});
   if(!base.documents||!base.documents.fssaiDocument||!base.documents.bankProof)return json(res,400,{error:'FSSAI document and bank proof are required'});
   const app=existing||{applicationId:restaurantApplicationId(),createdAt:now,history:[]};if(!app.applicationId)app.applicationId=restaurantApplicationId();
   Object.assign(app,base,{status:'SUBMITTED',submittedAt:now,history:[...(app.history||[]),{status:'SUBMITTED',at:now,reason:'Application submitted'}]});if(!existing)apps.unshift(app);
   db.restaurantApplications=apps;writeDB(db);audit('submit','restaurant_applications',app.applicationId,{},app,'Restaurant application submitted',req);return json(res,200,{ok:true,applicationId:app.applicationId,application:app})}catch(e){return json(res,400,{error:e.message})}}
 if(p==='/'+'api/restaurant/application'&&req.method==='GET'){const phone=partnerAuth(req);if(!phone)return json(res,401,{error:'Mobile verification required'});
  const app=(readJSON(DBFILE,{}).restaurantApplications||[]).find(x=>x.phone===phone);return json(res,200,{application:app||null})}
 if(['db.json','audit.json','server.js','package.json','.admin-secret'].includes(p.slice(1)))return json(res,403,{error:'Forbidden'});
 let file=p;
 const full=path.join(ROOT,path.normalize(file));
 if(!full.startsWith(ROOT)||!fs.existsSync(full)||fs.statSync(full).isDirectory())return json(res,404,{error:'Not found'});
 res.writeHead(200,{'Content-Type':TYPES[path.extname(full)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});res.end(fs.readFileSync(full));
}).listen(PORT,()=>console.log('🍔 Shop:  http://localhost:'+PORT+'\n⚙️ Super Admin: http://localhost:'+PORT+'/super-admin.html'));
