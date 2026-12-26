/* Shared store: customer shop + admin panel use the SAME data.
   - Hosted with `node server.js`: data syncs through /api/db (all devices).
   - Hosted as static files: data is saved in the browser (localStorage). */
const DB_KEY='foodshop_db_v1';
const tenantSlug=new URLSearchParams(location.search).get('tenant');
const adminAPI=path=>tenantSlug?'/api/tenant/'+encodeURIComponent(tenantSlug)+'/admin/'+path:'/api/admin/'+path;
const REST_SEED=[
 ['Spice Route','North Indian · Biryani',4.6,'30-40 min','50% OFF up to ₹100','🍛','#f97316'],
 ['Burger Barn','Burgers · Fast Food',4.4,'20-30 min','Buy 1 Get 1 Free','🍔','#eab308'],
 ['Pizza Piazza','Pizza · Italian',4.7,'25-35 min','40% OFF up to ₹120','🍕','#ef4444'],
 ['Dragon Wok','Chinese · Momos',4.5,'25-35 min','Flat ₹75 OFF','🥡','#dc2626'],
 ['Dosa Junction','South Indian',4.6,'20-30 min','Free Delivery','🥞','#16a34a'],
 ['Sushi Sen','Japanese · Sushi',4.8,'35-45 min','20% OFF','🍣','#0ea5e9'],
 ['Kebab King','Mughlai · Kebabs',4.5,'30-40 min','30% OFF up to ₹90','🍢','#92400e'],
 ['Green Bowl','Healthy · Salads',4.4,'15-25 min','Flat ₹60 OFF','🥗','#22c55e'],
 ['Sweet Tooth','Desserts · Bakery',4.7,'20-30 min','Buy 2 Get 1 Free','🍰','#ec4899']];
const DISH_T={
 'Biryani':[['Chicken Biryani',249,'🍗',0],['Mutton Biryani',349,'🍖',0],['Veg Biryani',179,'🍚',1],['Egg Biryani',159,'🥚',0]],
 'Pizza':[['Margherita Pizza',199,'🍕',1],['Pepperoni Pizza',349,'🍕',0],['Paneer Tikka Pizza',299,'🍕',1],['Farmhouse Pizza',279,'🍕',1]],
 'Burger':[['Classic Veg Burger',99,'🍔',1],['Chicken Burger',149,'🍔',0],['Cheese Blast Burger',179,'🧀',1],['Peri Peri Fries',119,'🍟',1]],
 'Chinese':[['Hakka Noodles',169,'🍜',1],['Chilli Chicken',229,'🌶️',0],['Steamed Momos (8 pc)',129,'🥟',1],['Fried Rice',159,'🍚',1]],
 'South Indian':[['Masala Dosa',119,'🥞',1],['Idli Sambar (4 pc)',79,'🍥',1],['Medu Vada',89,'🍩',1],['Onion Uttapam',129,'🥞',1]],
 'North Indian':[['Butter Chicken',299,'🍗',0],['Paneer Butter Masala',249,'🧀',1],['Dal Makhani',199,'🍲',1],['Garlic Naan (2 pc)',79,'🫓',1]],
 'Healthy':[['Quinoa Salad Bowl',219,'🥗',1],['Grilled Chicken Bowl',259,'🥙',0],['Fruit Bowl',149,'🍎',1],['Sprout Chaat',99,'🌱',1]],
 'Desserts':[['Choco Lava Cake',109,'🍫',1],['Gulab Jamun (4 pc)',99,'🍮',1],['Cheesecake Slice',179,'🍰',1],['Brownie with Ice Cream',199,'🍨',1]],
 'Beverages':[['Cold Coffee',129,'🧋',1],['Masala Chai',49,'☕',1],['Fresh Lime Soda',69,'🍋',1],['Mango Shake',139,'🥭',1]]};
const REST_CATS=[['Biryani','North Indian'],['Burger','Beverages'],['Pizza','Desserts'],['Chinese','Beverages'],['South Indian','Beverages'],['Chinese','Healthy'],['North Indian','Biryani'],['Healthy','Beverages'],['Desserts','Beverages']];
function seedDB(){
 const restaurants=REST_SEED.map((r,i)=>({id:'r'+(i+1),name:r[0],cuisine:r[1],rating:r[2],time:r[3],offer:r[4],emoji:r[5],color:r[6],open:true}));
 let dishes=[],n=0;
 restaurants.forEach((r,i)=>{REST_CATS[i].forEach(c=>{(DISH_T[c]||[]).slice(0,3).forEach(d=>{n++;dishes.push({id:'d'+n,restId:r.id,name:d[0],price:d[1],emoji:d[2],veg:!!d[3],cat:c,rating:(4+((n*7)%9)/10).toFixed(1),desc:'Freshly prepared, packed hot and delivered fast.'})})})});
 return {settings:{name:'FoodKart',tagline:'Order food online — fast delivery',deliveryFee:30,freeAbove:499,taxPct:5,open:true,adminPin:''},
  restaurants,dishes,
  coupons:[{code:'WELCOME50',off:50,min:199},{code:'FREEDEL',off:30,min:299},{code:'FOOD100',off:100,min:499}],
  orders:[],riders:[],partners:[],cart:{},favs:[],addresses:[],customer:{name:'',phone:''}};
}
let DB=null;
try{DB=JSON.parse(localStorage.getItem(DB_KEY))}catch(e){}
if(!DB||!DB.restaurants)DB=seedDB();
let saveTimer=null;
function saveDB(){try{localStorage.setItem(DB_KEY,JSON.stringify(DB))}catch(e){}
 clearTimeout(saveTimer);saveTimer=setTimeout(()=>{
 const admin=sessionStorage.getItem('admin_ok')==='1';
 const body=admin?JSON.stringify({data:DB,reason:'Owner admin change',action:'update',module:'database',target:'all'}):JSON.stringify(DB);
 fetch(admin?adminAPI('db'):'/api/db',{method:'POST',headers:{'Content-Type':'application/json'},body}).catch(()=>{})},300);}
async function syncDB(){try{const admin=sessionStorage.getItem('admin_ok')==='1',r=await fetch(admin?adminAPI('db'):'/api/db');
 if(r.ok){const d=await r.json();if(d&&d.restaurants){DB=d;localStorage.setItem(DB_KEY,JSON.stringify(DB));return true}}}catch(e){}return false}
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'₹'+Math.round(n).toLocaleString('en-IN');
const uid=p=>p+Date.now().toString(36)+Math.floor(Math.random()*999);
function toast(msg){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';document.body.appendChild(t)}t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
function download(name,content,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:type||'text/plain'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
