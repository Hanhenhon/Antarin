// Tes otomatis semua endpoint. Server harus lagi jalan (npm run dev di terminal lain).
// Jalanin: npm run smoke
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const prisma = require("../src/config/db");
const { DOCUMENT_DIR } = require("../src/middleware/upload");
const { deleteImage } = require("../src/middleware/uploadImage");

const BASE = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}`;
const RUN = Date.now().toString(36);
const PASSWORD = "rahasia123";
const ADMIN = {
  email: process.env.ADMIN_EMAIL || "admin@antarin.com",
  password: process.env.ADMIN_PASSWORD || "admin12345",
};

let passed = 0;
let failed = 0;

// ---------- helper ----------
async function api(method, url, { token, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  let body;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  }
  if (form) body = form;

  const res = await fetch(BASE + url, { method, headers, body });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, body: data, headers: res.headers };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function expectStatus(res, status) {
  assert(
    res.status === status,
    `harusnya ${status}, dapat ${res.status} -> ${JSON.stringify(res.body).slice(0, 160)}`
  );
}

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`  ✗ ${name}\n      ${err.message}`);
  }
}

const section = (title) => console.log(`\n${title}`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// file palsu dengan "magic bytes" yang bener
function png(size = 64) {
  const buf = Buffer.alloc(size);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf);
  return buf;
}
function webp() {
  return Buffer.concat([Buffer.from("RIFF"), Buffer.from([16, 0, 0, 0]), Buffer.from("WEBPVP8 body")]);
}

function fileForm(field, buf, filename, type, fields = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  if (buf) form.append(field, new Blob([buf], { type }), filename);
  return form;
}

function registerForm(owner, resto, email, doc = { buf: png(), name: "ktp.png", type: "image/png" }) {
  return fileForm("document", doc && doc.buf, doc && doc.name, doc && doc.type, {
    ownerName: owner,
    restaurantName: resto,
    address: "Jl. Merdeka No. 10, Pamulang",
    phone: "081234567890",
    email,
    password: PASSWORD,
  });
}

// ---------- tes ----------
async function run() {
  console.log(`\nSmoke test -> ${BASE}  (run: ${RUN})`);

  const mail = (name) => `smoke-${RUN}-${name}@smoke.test`;
  const cust = { email: mail("cust") };
  const A = { email: mail("a") };
  const B = { email: mail("b") };
  const C = { email: mail("c") };
  const admin = {};

  section("1. Dasar & auth");
  await test("health check + database nyambung", async () => {
    const r = await api("GET", "/api/health");
    expectStatus(r, 200);
    assert(r.body.database === "connected", "database gak connected");
  });
  await test("register customer (role dari body diabaikan, password gak bocor)", async () => {
    const r = await api("POST", "/api/auth/register", {
      json: { name: "Smoke Cust", email: cust.email, password: PASSWORD, role: "ADMIN" },
    });
    expectStatus(r, 201);
    assert(r.body.user.role === "CUSTOMER", `role jadi ${r.body.user.role}, harusnya CUSTOMER`);
    assert(!("passwordHash" in r.body.user), "passwordHash bocor ke response");
  });
  await test("register email dobel -> 409", async () => {
    expectStatus(
      await api("POST", "/api/auth/register", { json: { name: "Dobel", email: cust.email, password: PASSWORD } }),
      409
    );
  });
  await test("register data ngaco -> 400", async () => {
    expectStatus(await api("POST", "/api/auth/register", { json: { name: "x", email: "bukan", password: "1" } }), 400);
  });
  await test("login password salah -> 401", async () => {
    expectStatus(await api("POST", "/api/auth/login", { json: { email: cust.email, password: "salahbanget" } }), 401);
  });
  await test("login benar -> token", async () => {
    const r = await api("POST", "/api/auth/login", { json: { email: cust.email, password: PASSWORD } });
    expectStatus(r, 200);
    cust.token = r.body.token;
    assert(cust.token, "token kosong");
  });
  await test("/me pakai token -> 200", async () => {
    const r = await api("GET", "/api/auth/me", { token: cust.token });
    expectStatus(r, 200);
    assert(r.body.user.email === cust.email, "email gak cocok");
  });
  await test("/me tanpa token -> 401, token ngawur -> 401", async () => {
    expectStatus(await api("GET", "/api/auth/me"), 401);
    expectStatus(await api("GET", "/api/auth/me", { token: "abc.def.ghi" }), 401);
  });

  section("2. Registrasi restoran");
  await test("tanpa dokumen -> 400", async () => {
    expectStatus(await api("POST", "/api/restaurants/register", { form: registerForm("Tes", "Warung Tes", mail("x"), null) }), 400);
  });
  await test("dokumen teks yang pura-pura jpg -> 400", async () => {
    const doc = { buf: Buffer.from("ini cuma teks biasa"), name: "palsu.jpg", type: "image/jpeg" };
    expectStatus(await api("POST", "/api/restaurants/register", { form: registerForm("Tes", "Warung Tes", mail("x"), doc) }), 400);
  });
  await test("dokumen > 2MB -> 400", async () => {
    const doc = { buf: png(3 * 1024 * 1024), name: "besar.png", type: "image/png" };
    expectStatus(await api("POST", "/api/restaurants/register", { form: registerForm("Tes", "Warung Tes", mail("x"), doc) }), 400);
  });
  for (const [who, owner, resto] of [
    [A, "Pak Alpha", "Warung Alpha"],
    [B, "Pak Bravo", "Warung Bravo"],
    [C, "Pak Charlie", "Warung Charlie"],
  ]) {
    await test(`daftar ${resto} -> PENDING`, async () => {
      const r = await api("POST", "/api/restaurants/register", { form: registerForm(owner, resto, who.email) });
      expectStatus(r, 201);
      assert(r.body.user.role === "RESTAURANT", "role harusnya RESTAURANT");
      assert(r.body.user.restaurant.status === "PENDING", "status harusnya PENDING");
      who.token = r.body.token;
    });
  }
  await test("daftar pakai email dobel -> 409", async () => {
    expectStatus(await api("POST", "/api/restaurants/register", { form: registerForm("Dobel", "Warung Dobel", A.email) }), 409);
  });
  await test("restoran PENDING masih bisa lihat statusnya (/restaurants/me)", async () => {
    const r = await api("GET", "/api/restaurants/me", { token: A.token });
    expectStatus(r, 200);
    assert(r.body.restaurant.status === "PENDING", "harusnya PENDING");
    A.restaurantId = r.body.restaurant.id;
  });
  await test("restoran PENDING gak boleh pakai fitur operasional -> 403", async () => {
    const r = await api("GET", "/api/partner/menu-categories", { token: A.token });
    expectStatus(r, 403);
    assert(r.body.status === "PENDING", "harusnya ngasih tau status PENDING");
  });
  await test("customer gak boleh buka /restaurants/me -> 403", async () => {
    expectStatus(await api("GET", "/api/restaurants/me", { token: cust.token }), 403);
  });

  section("3. Admin: approval restoran");
  await test("login admin", async () => {
    const r = await api("POST", "/api/auth/login", { json: ADMIN });
    expectStatus(r, 200);
    assert(r.body.user.role === "ADMIN", "akun itu bukan ADMIN (sudah npm run seed?)");
    admin.token = r.body.token;
  });
  await test("endpoint admin: tanpa token 401, customer 403, restoran 403", async () => {
    expectStatus(await api("GET", "/api/admin/restaurants"), 401);
    expectStatus(await api("GET", "/api/admin/restaurants", { token: cust.token }), 403);
    expectStatus(await api("GET", "/api/admin/restaurants", { token: A.token }), 403);
  });
  await test("list PENDING + pagination", async () => {
    const r = await api("GET", "/api/admin/restaurants?status=PENDING&limit=2", { token: admin.token });
    expectStatus(r, 200);
    assert(r.body.meta.limit === 2 && r.body.data.length <= 2, "limit gak jalan");
    assert(r.body.meta.total >= 3, "harusnya ada minimal 3 restoran PENDING");
  });
  await test("detail restoran + dokumen, dokumen bisa diunduh admin", async () => {
    const r = await api("GET", `/api/admin/restaurants/${A.restaurantId}`, { token: admin.token });
    expectStatus(r, 200);
    assert(r.body.restaurant.documents.length === 1, "harusnya 1 dokumen");
    const doc = await fetch(`${BASE}/api/admin/restaurants/${A.restaurantId}/documents/${r.body.restaurant.documents[0].id}`, {
      headers: { Authorization: `Bearer ${admin.token}` },
    });
    assert(doc.status === 200 && doc.headers.get("content-type") === "image/png", `dokumen: ${doc.status}`);
    const noToken = await fetch(`${BASE}/api/admin/restaurants/${A.restaurantId}/documents/1`);
    assert(noToken.status === 401, "dokumen KTP bisa dibuka tanpa login!");
  });
  await test("id ngaco -> 400", async () => {
    expectStatus(await api("GET", "/api/admin/restaurants/abc", { token: admin.token }), 400);
  });
  await test("approve A & B -> APPROVED", async () => {
    for (const who of [A, B]) {
      if (!who.restaurantId) {
        const me = await api("GET", "/api/restaurants/me", { token: who.token });
        who.restaurantId = me.body.restaurant.id;
      }
      const r = await api("PATCH", `/api/admin/restaurants/${who.restaurantId}/approve`, { token: admin.token });
      expectStatus(r, 200);
      assert(r.body.restaurant.status === "APPROVED", "harusnya APPROVED");
    }
  });
  await test("approve lagi -> 409 (anti dobel)", async () => {
    expectStatus(await api("PATCH", `/api/admin/restaurants/${A.restaurantId}/approve`, { token: admin.token }), 409);
  });
  await test("reject C: tanpa alasan 400, dengan alasan 200 -> REJECTED", async () => {
    const me = await api("GET", "/api/restaurants/me", { token: C.token });
    C.restaurantId = me.body.restaurant.id;
    expectStatus(await api("PATCH", `/api/admin/restaurants/${C.restaurantId}/reject`, { token: admin.token, json: {} }), 400);
    const r = await api("PATCH", `/api/admin/restaurants/${C.restaurantId}/reject`, {
      token: admin.token,
      json: { reason: "foto KTP buram" },
    });
    expectStatus(r, 200);
    assert(r.body.restaurant.status === "REJECTED", "harusnya REJECTED");
  });
  await test("restoran REJECTED tetap diblok fitur operasional -> 403", async () => {
    const r = await api("GET", "/api/partner/menu-categories", { token: C.token });
    expectStatus(r, 403);
    assert(r.body.status === "REJECTED", "harusnya status REJECTED");
  });

  section("4. Partner: profil & jam operasional");
  await test("update profil + lokasi", async () => {
    const r = await api("PATCH", "/api/partner/restaurant", {
      token: A.token,
      json: { name: "Warung Alpha Jaya", city: "Tangerang Selatan", latitude: -6.3405, longitude: 106.7381 },
    });
    expectStatus(r, 200);
    assert(r.body.restaurant.name === "Warung Alpha Jaya" && r.body.restaurant.latitude === -6.3405, "data gak berubah");
  });
  await test("partner gak bisa ubah status sendiri", async () => {
    await api("PATCH", "/api/partner/restaurant", { token: A.token, json: { name: "Warung Alpha", status: "SUSPENDED", ownerId: 1 } });
    const r = await api("GET", "/api/restaurants/me", { token: A.token });
    assert(r.body.restaurant.status === "APPROVED", "status berubah!");
  });
  await test("lokasi ngaco -> 400 (lat saja, lat 200)", async () => {
    expectStatus(await api("PATCH", "/api/partner/restaurant", { token: A.token, json: { latitude: -6.3 } }), 400);
    expectStatus(await api("PATCH", "/api/partner/restaurant", { token: A.token, json: { latitude: 200, longitude: 106 } }), 400);
  });
  const week = {
    hours: [
      { day: 0, isClosed: true },
      ...[1, 2, 3, 4].map((day) => ({ day, open: "08:00", close: "21:00" })),
      { day: 5, open: "08:00", close: "22:00" },
      { day: 6, open: "09:00", close: "22:00" },
    ],
  };
  await test("jam operasional: awalnya tutup semua", async () => {
    const r = await api("GET", "/api/partner/operating-hours", { token: A.token });
    expectStatus(r, 200);
    assert(r.body.hours.length === 7 && r.body.hours.every((h) => h.isClosed), "harusnya 7 hari tutup");
  });
  await test("jam operasional: set 7 hari", async () => {
    const r = await api("PUT", "/api/partner/operating-hours", { token: A.token, json: week });
    expectStatus(r, 200);
    assert(r.body.hours[1].open === "08:00" && r.body.timezone === "Asia/Jakarta", "jadwal gak sesuai");
    assert(typeof r.body.isOpenNow === "boolean", "isOpenNow gak ada");
  });
  await test("jam operasional salah -> 400 dan jadwal lama tetap utuh", async () => {
    for (const hours of [
      [{ day: 1, open: "8:00", close: "21:00" }],
      [{ day: 1, open: "21:00", close: "08:00" }],
      [{ day: 1, isClosed: true }, { day: 1, isClosed: true }],
      [{ day: 7, isClosed: true }],
      [{ day: 1 }],
    ]) {
      expectStatus(await api("PUT", "/api/partner/operating-hours", { token: A.token, json: { hours } }), 400);
    }
    const r = await api("GET", "/api/partner/operating-hours", { token: A.token });
    assert(r.body.hours[1].open === "08:00", "jadwal lama rusak");
  });

  section("5. Partner: kategori menu");
  const cat = {};
  await test("buat kategori + dobel 409", async () => {
    const r = await api("POST", "/api/partner/menu-categories", { token: A.token, json: { name: "Makanan Berat", sortOrder: 1 } });
    expectStatus(r, 201);
    cat.a1 = r.body.category.id;
    expectStatus(await api("POST", "/api/partner/menu-categories", { token: A.token, json: { name: "Minuman" } }), 201);
    expectStatus(await api("POST", "/api/partner/menu-categories", { token: A.token, json: { name: "Minuman" } }), 409);
  });
  await test("list kategori urut sortOrder", async () => {
    const r = await api("GET", "/api/partner/menu-categories", { token: A.token });
    expectStatus(r, 200);
    assert(r.body.categories[0].name === "Minuman", "Minuman (sortOrder 0) harusnya paling atas");
  });
  await test("restoran lain gak bisa ubah/hapus kategori kita -> 404", async () => {
    expectStatus(await api("PATCH", `/api/partner/menu-categories/${cat.a1}`, { token: B.token, json: { name: "hack" } }), 404);
    expectStatus(await api("DELETE", `/api/partner/menu-categories/${cat.a1}`, { token: B.token }), 404);
  });
  await test("id kategori ngaco -> 400", async () => {
    expectStatus(await api("DELETE", "/api/partner/menu-categories/abc", { token: A.token }), 400);
  });
  await test("ubah kategori", async () => {
    const r = await api("PATCH", `/api/partner/menu-categories/${cat.a1}`, { token: A.token, json: { name: "Makanan Utama" } });
    expectStatus(r, 200);
    assert(r.body.category.name === "Makanan Utama", "nama gak berubah");
  });
  await test("restoran B buat kategori sendiri", async () => {
    const r = await api("POST", "/api/partner/menu-categories", { token: B.token, json: { name: "Minuman" } });
    expectStatus(r, 201);
    cat.b1 = r.body.category.id;
  });

  section("6. Partner: menu, variasi, foto");
  const menu = {};
  await test("buat menu", async () => {
    const r = await api("POST", "/api/partner/menus", {
      token: A.token,
      json: { name: "Nasi Goreng", description: "Pedas manis", price: 25000, categoryId: cat.a1 },
    });
    expectStatus(r, 201);
    menu.id = r.body.menu.id;
    assert(r.body.menu.category.name === "Makanan Utama", "kategori gak nempel");
  });
  await test("harga ngaco -> 400 (0, desimal, string)", async () => {
    for (const price of [0, 1500.5, "abc"]) {
      expectStatus(await api("POST", "/api/partner/menus", { token: A.token, json: { name: "Salah", price } }), 400);
    }
  });
  await test("pakai kategori restoran lain -> 400", async () => {
    expectStatus(await api("POST", "/api/partner/menus", { token: A.token, json: { name: "Hack", price: 1000, categoryId: cat.b1 } }), 400);
  });
  await test("list: pagination + search + filter kategori", async () => {
    for (let i = 1; i <= 3; i++) {
      expectStatus(await api("POST", "/api/partner/menus", { token: A.token, json: { name: `Menu Ekstra ${i}`, price: 10000 + i } }), 201);
    }
    const p1 = await api("GET", "/api/partner/menus?limit=2", { token: A.token });
    assert(p1.body.meta.total === 4 && p1.body.meta.totalPages === 2 && p1.body.data.length === 2, "pagination salah");
    const s = await api("GET", "/api/partner/menus?search=NASI", { token: A.token });
    assert(s.body.data.length === 1 && s.body.data[0].name === "Nasi Goreng", "search salah");
    const c = await api("GET", `/api/partner/menus?categoryId=${cat.a1}`, { token: A.token });
    assert(c.body.meta.total === 1, "filter kategori salah");
    expectStatus(await api("GET", "/api/partner/menus?limit=999", { token: A.token }), 400);
  });
  await test("restoran B gak lihat menu A, gak bisa ubah/hapus -> 404", async () => {
    const list = await api("GET", "/api/partner/menus", { token: B.token });
    assert(list.body.meta.total === 0, "menu A bocor ke B");
    expectStatus(await api("GET", `/api/partner/menus/${menu.id}`, { token: B.token }), 404);
    expectStatus(await api("PATCH", `/api/partner/menus/${menu.id}`, { token: B.token, json: { price: 1 } }), 404);
    expectStatus(await api("DELETE", `/api/partner/menus/${menu.id}`, { token: B.token }), 404);
  });
  await test("ubah harga & ketersediaan", async () => {
    const r = await api("PATCH", `/api/partner/menus/${menu.id}`, { token: A.token, json: { price: 27000, isAvailable: false } });
    expectStatus(r, 200);
    assert(r.body.menu.price === 27000 && r.body.menu.isAvailable === false, "gak berubah");
  });
  await test("variasi: buat, ubah, hapus", async () => {
    const c = await api("POST", `/api/partner/menus/${menu.id}/variants`, { token: A.token, json: { name: "Extra Keju", extraPrice: 3000 } });
    expectStatus(c, 201);
    const vid = c.body.variant.id;
    expectStatus(await api("POST", `/api/partner/menus/${menu.id}/variants`, { token: A.token, json: { name: "X", extraPrice: -5 } }), 400);
    expectStatus(await api("PATCH", `/api/partner/menus/${menu.id}/variants/${vid}`, { token: A.token, json: { extraPrice: 4000 } }), 200);
    const d = await api("GET", `/api/partner/menus/${menu.id}`, { token: A.token });
    assert(d.body.menu.variants[0].extraPrice === 4000, "variasi gak berubah");
    expectStatus(await api("DELETE", `/api/partner/menus/${menu.id}/variants/${vid}`, { token: A.token }), 200);
  });
  await test("restoran B gak bisa nambah variasi ke menu A -> 404", async () => {
    expectStatus(await api("POST", `/api/partner/menus/${menu.id}/variants`, { token: B.token, json: { name: "hack" } }), 404);
  });
  await test("foto menu: upload PNG, bisa dibuka publik", async () => {
    const r = await api("PUT", `/api/partner/menus/${menu.id}/photo`, { token: A.token, form: fileForm("photo", png(), "makan.png", "image/png") });
    expectStatus(r, 200);
    menu.photo1 = r.body.menu.photoUrl;
    assert(/^\/uploads\/images\/.+\.png$/.test(menu.photo1), `photoUrl aneh: ${menu.photo1}`);
    const img = await fetch(BASE + menu.photo1);
    assert(img.status === 200 && img.headers.get("content-type") === "image/png", `gambar: ${img.status}`);
    assert(img.headers.get("x-content-type-options") === "nosniff", "header nosniff gak ada");
  });
  await test("foto menu: diganti -> file lama kehapus", async () => {
    const r = await api("PUT", `/api/partner/menus/${menu.id}/photo`, { token: A.token, form: fileForm("photo", webp(), "baru.webp", "application/octet-stream") });
    expectStatus(r, 200);
    assert(r.body.menu.photoUrl.endsWith(".webp"), "harusnya jadi .webp (dicek dari isi file)");
    await wait(300);
    assert((await fetch(BASE + menu.photo1)).status === 404, "foto lama masih ada di server");
  });
  await test("foto menu: file palsu, kegedean, kosong -> 400", async () => {
    const url = `/api/partner/menus/${menu.id}/photo`;
    expectStatus(await api("PUT", url, { token: A.token, form: fileForm("photo", Buffer.from("teks"), "p.jpg", "image/jpeg") }), 400);
    expectStatus(await api("PUT", url, { token: A.token, form: fileForm("photo", png(3 * 1024 * 1024), "b.png", "image/png") }), 400);
    expectStatus(await api("PUT", url, { token: A.token, form: new FormData() }), 400);
  });
  await test("foto menu: restoran B upload ke menu A -> 404", async () => {
    expectStatus(await api("PUT", `/api/partner/menus/${menu.id}/photo`, { token: B.token, form: fileForm("photo", png(), "x.png", "image/png") }), 404);
  });
  await test("foto restoran: upload & muncul di /restaurants/me", async () => {
    const r = await api("PUT", "/api/partner/restaurant/photo", { token: A.token, form: fileForm("photo", png(), "resto.png", "image/png") });
    expectStatus(r, 200);
    const me = await api("GET", "/api/restaurants/me", { token: A.token });
    assert(me.body.restaurant.photoUrl === r.body.restaurant.photoUrl, "photoUrl gak muncul");
  });
  await test("hapus foto menu lalu hapus menu", async () => {
    const r = await api("DELETE", `/api/partner/menus/${menu.id}/photo`, { token: A.token });
    expectStatus(r, 200);
    assert(r.body.menu.photoUrl === null, "photoUrl harusnya null");
    expectStatus(await api("DELETE", `/api/partner/menus/${menu.id}`, { token: A.token }), 200);
    expectStatus(await api("GET", `/api/partner/menus/${menu.id}`, { token: A.token }), 404);
  });
  await test("folder dokumen KTP gak bisa dibuka lewat URL", async () => {
    const files = fs.readdirSync(DOCUMENT_DIR);
    assert(files.length > 0, "folder dokumen kosong?");
    assert((await fetch(`${BASE}/uploads/documents/${files[0]}`)).status === 404, "KTP bisa dibuka publik!");
    assert((await fetch(`${BASE}/uploads/images/`)).status === 404, "listing folder terbuka");
  });

  section("7. Kategori makanan & lokasi");
  const food = {};
  await test("daftar kategori makanan publik (tanpa login)", async () => {
    const r = await api("GET", "/api/food-categories");
    expectStatus(r, 200);
    assert(r.body.categories.length > 0, "kosong, jalanin dulu: npm run seed");
    food.first = r.body.categories[0].id;
  });
  await test("admin: buat kategori, dobel 409, customer & restoran 403", async () => {
    const r = await api("POST", "/api/admin/food-categories", { token: admin.token, json: { name: `Smoke ${RUN}`, sortOrder: 99 } });
    expectStatus(r, 201);
    food.mine = r.body.category.id;
    expectStatus(await api("POST", "/api/admin/food-categories", { token: admin.token, json: { name: `Smoke ${RUN}` } }), 409);
    expectStatus(await api("POST", "/api/admin/food-categories", { token: cust.token, json: { name: "Hack" } }), 403);
    expectStatus(await api("GET", "/api/admin/food-categories", { token: A.token }), 403);
  });
  await test("admin: ubah kategori + ada restaurantCount", async () => {
    expectStatus(await api("PATCH", `/api/admin/food-categories/${food.mine}`, { token: admin.token, json: { name: `Smoke ${RUN} v2` } }), 200);
    const r = await api("GET", "/api/admin/food-categories", { token: admin.token });
    assert(r.body.categories.every((c) => typeof c.restaurantCount === "number"), "restaurantCount gak ada");
  });
  await test("partner pilih kategori (maks 3, harus ada)", async () => {
    const ok = await api("PUT", "/api/partner/restaurant/categories", { token: A.token, json: { categoryIds: [food.first, food.mine] } });
    expectStatus(ok, 200);
    assert(ok.body.restaurant.foodCategories.length === 2, "harusnya 2 kategori");
    expectStatus(await api("PUT", "/api/partner/restaurant/categories", { token: A.token, json: { categoryIds: [] } }), 400);
    expectStatus(await api("PUT", "/api/partner/restaurant/categories", { token: A.token, json: { categoryIds: [1, 2, 3, 4] } }), 400);
    expectStatus(await api("PUT", "/api/partner/restaurant/categories", { token: A.token, json: { categoryIds: [food.first, 999999] } }), 400);
    const now = await api("GET", "/api/partner/restaurant", { token: A.token });
    assert(now.body.restaurant.foodCategories.length === 2, "kategori lama rusak setelah request gagal");
  });
  await test("admin hapus kategori -> lepas dari restoran", async () => {
    expectStatus(await api("DELETE", `/api/admin/food-categories/${food.mine}`, { token: admin.token }), 200);
    const r = await api("GET", "/api/partner/restaurant", { token: A.token });
    assert(r.body.restaurant.foodCategories.length === 1, "harusnya tinggal 1 kategori");
    expectStatus(await api("DELETE", "/api/admin/food-categories/abc", { token: admin.token }), 400);
  });
}

// hapus semua data tes (user @smoke.test, file KTP & foto, kategori "Smoke ...")
async function cleanup() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: "@smoke.test" } }, select: { id: true } });
  const ids = users.map((u) => u.id);

  const restaurants = await prisma.restaurant.findMany({
    where: { ownerId: { in: ids } },
    include: { documents: true, menus: true },
  });
  for (const r of restaurants) {
    r.documents.forEach((d) => fs.unlink(path.join(DOCUMENT_DIR, d.fileName), () => {}));
    deleteImage(r.photoUrl);
    r.menus.forEach((m) => deleteImage(m.photoUrl));
  }

  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  await prisma.foodCategory.deleteMany({ where: { name: { startsWith: "Smoke " } } });
}

(async () => {
  try {
    await fetch(BASE + "/").catch(() => {
      throw new Error(`Server gak nyala di ${BASE}. Jalanin dulu "npm run dev" di terminal lain.`);
    });
    await run();
  } catch (err) {
    failed++;
    console.log(`\n✗ ${err.message}`);
  } finally {
    await cleanup().catch((e) => console.log("\n(cleanup gagal:", e.message + ")"));
    await prisma.$disconnect();
    console.log(`\n${failed === 0 ? "SEMUA LOLOS" : "ADA YANG GAGAL"}: ${passed} lolos, ${failed} gagal\n`);
    process.exitCode = failed ? 1 : 0;
  }
})();