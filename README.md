# 🍔 FoodKart — Online Shop + Admin Panel (Full Program Files)

Swiggy / Zomato type food delivery shop, sathe connected Admin Panel.
Customer shop-e ja change hobe, admin panel-e dekhabe — admin theke ja change
korbe, shop-e sathe sathe live hobe. Dutoi ek-i data use kore.

## 📁 File gulo ki ki

| File | Kaj |
|---|---|
| `index.html` | Customer shop (home page) |
| `admin.html` | Admin panel (owner login, PIN diye) |
| `app.js` | Customer shop-er sob logic — menu, cart, checkout, tracking, joining form |
| `admin.js` | Admin panel-er sob logic — orders, restaurant, delivery boy, partnership, coupon, settings |
| `data.js` | Shared data + starter menu (9 restaurant, 54 dish) — shop o admin dutoi eta use kore |
| `style.css` | Design / look |
| `server.js` | Node server — hosting-e sob device-e ek-i live data rakhe (`/api/db`) |
| `package.json` | `npm start` diye server chalanor jonno |
| `manifest.json` + `sw.js` | Phone-e "Install app / Add to Home Screen" korar jonno |

## 💻 VS Code-e check koro (2 minute)

1. ZIP ta unzip koro.
2. VS Code kholo → **File → Open Folder** → unzip kora folder ta select koro.
3. Sob file left side-e dekhte parbe, click kore code porte/parbe change korte.
4. Chalate chaile duto upay:
   - **Sohoj:** `index.html` file-e double-click — browser-e shop khulbe.
     Admin: `admin.html` double-click. (Ei mode-e data oi browser-ei save thake.)
   - **Full live mode:** VS Code-e **Terminal → New Terminal**, likho:
     ```
     node server.js
     ```
     Tarpor browser-e kholo `http://localhost:3000` (shop) ar
     `http://localhost:3000/admin.html` (admin).
     (Node.js na thakle nodejs.org theke free install kore nao. `npm install`
     lagbe na — kono dependency nai.)

## ⚡ Owner and Super Admin control centers

`node server.js` chalano por browser-e `http://localhost:3000/admin.html`
khulo. Ei Owner Admin-e delivery employee onboard kora jay, requests approve/
reject kora jay, orders assign kora jay, ar prottek rider-er assigned, active,
delivered order count dekha jay.

Developer/platform Super Admin: `http://localhost:3000/super-admin.html`.
Ekhane live dashboard, customers, restaurants, food catalog, orders,
delivery partners, partner requests, coupons, website settings, global search,
ar immutable audit history ache. Admin changes server-side session diye secure
hoy; database/ar audit files browser theke direct access kora jay na.

Super Admin-er **Client Admin Panels** section theke service client-er jonno
isolated admin panel create kora jay. Create korar por super admin-ekti
admin URL o generated PIN pabey. Client URL:
`http://localhost:3000/admin.html?tenant=<panel-slug>`.
Prottek client-er data ar PIN alada thakbe; Super Admin panel-e client
suspend/activate kora jay. Super Admin panel shudhu ekta (`super-admin.html`);
client admin panel same template use kore, tenant slug diye data isolate kore.

## 🛵 Delivery partner onboarding

Customer/partner registration: `http://localhost:3000/partner.html`.
Ekhane 7-step application, server-side OTP, draft save, document upload,
application status tracking, and final submission ache. Owner Admin-er
Delivery Team tab-e applications review, reject, request documents, approve,
and activate kora jay. Sensitive application data public `/api/db` theke
hidden; full records authorized admin session-e accessible.

## 📱 Android app

Native Android app source: `android/`  
Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`

The app uses Capacitor and connects to the FoodKart server at
`http://192.168.1.35:3000`. Phone and computer must be on the same Wi-Fi
network. For a different server or production domain, update `server.url` in
`capacitor.config.json`, run `npm run android:sync`, then build again.

Install the APK on Android, enable "Install unknown apps" when prompted, and
open FoodKart. The server must be running (`npm start`) for the app to load.

## 🍽️ Restaurant onboarding

Restaurant registration: `http://localhost:3000/restaurant.html`.
Ekhane 7-step application, mobile OTP, draft save, FSSAI/tax/bank document
upload, restaurant location/menu details, status tracking, and final submission
ache. Owner Admin-er Partnership tab-e restaurant applications review,
approve, reject, or request additional documents kora jay. Approved restaurant
shop-e live hoye jay. Sensitive restaurant applications public `/api/db`
theke hidden.

## 🌐 Hosting koro — 3 ta upay

### Upay 1: Netlify / Vercel (free, sobcheye sohoj, static)
1. netlify.com-e account kholo → **Add new site → Deploy manually**.
2. Unzip kora **folder ta drag-drop** koro.
3. Bass — tomar shop live, ekta link pabe. Admin: `tomar-link/admin.html`.
   (Vercel-eo ek-i: vercel.com → Add New Project → folder upload.)
   ⚠️ Static hosting-e data prottek browser-e alada save hoy — nijer test/demo-r
   jonno perfect. Sob customer-er order ek jaygay pete Upay 2 nao.

### Upay 2: Render / Railway / VPS (full live — sobar data ek jaygay) ⭐
1. render.com → **New → Web Service** → ei folder-er code upload/GitHub connect koro.
2. Start command: `node server.js` (ba `npm start`).
3. Deploy hole link pabe. Ekhane customer order, delivery boy joining,
   partnership request — sob admin panel-e live asbe, jekono device theke.
   Data `db.json` file-e save thake. (Railway/VPS-eo ek-i process.)

### Upay 3: cPanel shared hosting (Hostinger/GoDaddy ityadi)
1. cPanel → **File Manager → public_html**.
2. ZIP upload kore **Extract** koro (file gulo jeno `public_html`-er vitorei thake).
3. cPanel → **Setup Node.js App** e application create koro:
   - Application mode: Production
   - Application root: `public_html`
   - Application URL: tomar domain
   - Application startup file: `server.js`
   - Environment variable: `NODE_ENV=production`
4. Node app **Restart**/Run koro. Domain khullei shop live.
   Admin: `tomardomain.com/super-admin.html`.
   `server.js` Node app na chalale `/api/*` route pabe na, ar Super Admin
   login-e invalid JSON error dekha jete pare. Static-only hosting-e client
   provisioning ar server-side admin session kaj korbe na.
   `404 Not Found` / `Unexpected non-whitespace character after JSON`
   error-asle Node app setup complete hoyni ba `/api/*` route proxy hoyni.

## 🔐 Prothombar admin-e dhoka
Super Admin: `http://localhost:3000/super-admin.html` kholo.
Default PIN: `8927`.
Upload-er por fresh hosting-ete `8927` diye login hobe; server prothom login-e
PIN-ke hosting-er session secret diye hash kore save korbe.
PIN change korar option shudhu Super Admin → **Security** section-e ache.
PIN change korar por default PIN `8927` ar valid thakbe na.
PIN change korar 7 din por abar login korle PIN change mandatory hobe.
Nutan PIN server-side database-e save hobe; source code-e save hobe na.

## ⚙️ Admin panel theke ja ja korte parbe
- **Dashboard:** revenue, orders, pending request count
- **Orders:** status change (Placed → Confirmed → Preparing → On the way →
  Delivered), delivery boy assign — customer live tracking-e dekhbe
- **Restaurants:** add / open-close / delete — shop-e sathe sathe live
- **Dishes:** add, price change, delete
- **Food photos:** add or replace up to 5 photos for each dish; customer app shows
  photo thumbnails and a full-screen gallery
- **Delivery Boys:** joining request approve / reject
- **Partnership:** restaurant request approve korlei shop-e live
- **Coupons:** offer code banano / delete
- **Settings:** shop-er naam, tagline, delivery fee, free-delivery limit,
  tax %, shop open/close, PIN change
- **Downloads:** orders CSV, partners CSV, full backup / restore

## 🛒 Customer shop-e ja ja ache
Search, category, veg filter, sort, favourites, restaurant page, cart,
coupon, address save, UPI / Card / Cash checkout, live order tracking,
reorder, cancel, rating, "Join as Delivery Partner" + "Partner with us" form.

## 📌 Jene rakho
- Starter restaurant/dish gulo demo — admin panel theke nijer moto bodle nao,
  ba `data.js`-e code thekeo change korte paro.
- UPI/Card payment ekhane checkout option hisebe ache; real taka neyar jonno
  Razorpay/Stripe-er moto payment gateway pore jukto korte hobe.
- Shop-er naam bodlate admin Settings thekei hobe — code chhute hobe na.
