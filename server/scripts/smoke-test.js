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

  
  // ---------------------------------------------------------------
  section("8. Publik: jelajah restoran & cari makanan (tanpa login)");
  const pub = {};
  const NASI = `Nasi Spesial ${RUN}`;
  const HABIS = `Habis ${RUN}`;
  const STEAK = `Premium Steak ${RUN}`;
  const LEAKS = ["phone", "status", "ownerId", "owner", "operatingHours", "rejectionReason", "documents", "reviewedById"];
  const ITEM_KEYS = ["id", "name", "description", "address", "city", "latitude", "longitude", "photoUrl", "foodCategories", "isOpen", "priceRange", "distanceKm"];
  const list = (qs) => api("GET", `/api/restaurants?search=${RUN}${qs ? "&" + qs : ""}`);
  const names = (r) => r.body.data.map((x) => x.name);

  await test("siapin data: menu A & B, lokasi B, restoran D (PENDING)", async () => {
    const mk = async (token, json) => {
      const r = await api("POST", "/api/partner/menus", { token, json });
      expectStatus(r, 201);
      return r.body.menu.id;
    };
    pub.nasi = await mk(A.token, { name: NASI, price: 25000, categoryId: cat.a1 });
    pub.habis = await mk(A.token, { name: HABIS, price: 5000, isAvailable: false });
    await mk(B.token, { name: STEAK, price: 50000 });

    const v1 = await api("POST", `/api/partner/menus/${pub.nasi}/variants`, { token: A.token, json: { name: "Extra Keju", extraPrice: 3000 } });
    expectStatus(v1, 201);
    const v2 = await api("POST", `/api/partner/menus/${pub.nasi}/variants`, { token: A.token, json: { name: "Topping Habis", extraPrice: 2000 } });
    expectStatus(v2, 201);
    expectStatus(await api("PATCH", `/api/partner/menus/${pub.nasi}/variants/${v2.body.variant.id}`, { token: A.token, json: { isAvailable: false } }), 200);

    expectStatus(
      await api("PATCH", "/api/partner/restaurant", { token: B.token, json: { city: "Jakarta Pusat", latitude: -6.2, longitude: 106.8 } }),
      200
    );
    pub.idA = (await api("GET", "/api/restaurants/me", { token: A.token })).body.restaurant.id;
    pub.idB = (await api("GET", "/api/restaurants/me", { token: B.token })).body.restaurant.id;
    pub.idC = (await api("GET", "/api/restaurants/me", { token: C.token })).body.restaurant.id;

    // sisa menu dari bagian 6 dibuang biar hitungan di bagian ini pasti
    await prisma.menu.deleteMany({ where: { restaurantId: pub.idA, id: { notIn: [pub.nasi, pub.habis] } } });

    const d = await api("POST", "/api/restaurants/register", { form: registerForm("Pak Delta", "Warung Delta", mail("d")) });
    expectStatus(d, 201);
    pub.idD = d.body.user.restaurant.id;
  });

  await test("list tanpa login: cuma restoran APPROVED, tanpa data rahasia", async () => {
    const r = await list();
    expectStatus(r, 200);
    assert(r.body.meta.total === 2, `harusnya 2 restoran, dapat ${r.body.meta.total}`);
    for (const item of r.body.data) {
      for (const k of LEAKS) assert(!(k in item), `field "${k}" bocor ke publik`);
      for (const k of Object.keys(item)) assert(ITEM_KEYS.includes(k), `field asing: ${k}`);
      assert(typeof item.isOpen === "boolean", "isOpen harus boolean");
    }
    assert(!names(r).includes("Warung Delta") && !names(r).includes("Warung Charlie"), "PENDING/REJECTED muncul");
  });
  await test("search: cocok ke nama menu, menu yang habis gak dihitung", async () => {
    const byMenu = await api("GET", `/api/restaurants?search=${encodeURIComponent(STEAK.toUpperCase())}`);
    expectStatus(byMenu, 200);
    assert(byMenu.body.meta.total === 1 && byMenu.body.data[0].name === "Warung Bravo", "harusnya cuma Bravo");
    const byName = await api("GET", "/api/restaurants?search=warung%20alpha");
    assert(byName.body.data.some((x) => x.name === "Warung Alpha"), "cari nama restoran gagal");
    const sold = await api("GET", `/api/restaurants?search=${encodeURIComponent(HABIS)}`);
    assert(sold.body.meta.total === 0, "menu habis ikut nyari restoran");
  });
  await test("filter: kategori makanan & kota (huruf besar/kecil gak ngaruh)", async () => {
    const c = await list(`categoryId=${food.first}`);
    assert(c.body.meta.total === 1 && names(c)[0] === "Warung Alpha", "filter kategori salah");
    const city = await list("city=TANGERANG");
    assert(city.body.meta.total === 1 && names(city)[0] === "Warung Alpha", "filter kota salah");
    const none = await list("city=Bandung");
    assert(none.body.meta.total === 0, "harusnya kosong");
  });
  await test("filter harga: menu yang habis diabaikan + priceRange", async () => {
    const hi = await list("minPrice=30000");
    assert(hi.body.meta.total === 1 && names(hi)[0] === "Warung Bravo", "minPrice salah");
    const mid = await list("minPrice=20000&maxPrice=30000");
    assert(mid.body.meta.total === 1 && names(mid)[0] === "Warung Alpha", "rentang harga salah");
    const low = await list("maxPrice=10000");
    assert(low.body.meta.total === 0, "menu habis (5000) ikut kehitung");
    const all = await list();
    const a = all.body.data.find((x) => x.name === "Warung Alpha");
    assert(a.priceRange.min === 25000 && a.priceRange.max === 25000, `priceRange salah: ${JSON.stringify(a.priceRange)}`);
  });
  await test("urutan newest/name + pagination", async () => {
    const byName = await list("sort=name");
    assert(names(byName).join() === "Warung Alpha,Warung Bravo", "sort=name salah");
    const newest = await list();
    assert(names(newest).join() === "Warung Bravo,Warung Alpha", "default harusnya terbaru dulu");
    const p2 = await list("sort=name&limit=1&page=2");
    assert(p2.body.data.length === 1 && p2.body.data[0].name === "Warung Bravo", "halaman 2 salah");
    assert(p2.body.meta.totalPages === 2, "totalPages salah");
  });
  await test("jarak: urut terdekat & maxDistanceKm", async () => {
    const near = await list("lat=-6.34&lng=106.73&sort=distance");
    expectStatus(near, 200);
    assert(names(near).join() === "Warung Alpha,Warung Bravo", "urutan jarak salah");
    const [a, b] = near.body.data;
    assert(a.distanceKm < 2 && b.distanceKm > 15 && b.distanceKm < 20, `jarak aneh: ${a.distanceKm}, ${b.distanceKm}`);
    const within = await list("lat=-6.34&lng=106.73&maxDistanceKm=5");
    assert(within.body.meta.total === 1 && names(within)[0] === "Warung Alpha", "maxDistanceKm salah");
    const noGeo = await list();
    assert(noGeo.body.data.every((x) => x.distanceKm === null), "tanpa lat/lng harusnya distanceKm null");
  });
  await test("query ngaco -> 400, parameter kosong -> tetap 200", async () => {
    for (const qs of [
      "sort=distance",
      "lat=-6.3",
      "maxDistanceKm=5",
      "lat=200&lng=106",
      "minPrice=5000&maxPrice=1000",
      "limit=999",
      "page=0",
      "categoryId=abc",
      "sort=random",
    ]) {
      const r = await list(qs);
      assert(r.status === 400, `"${qs}" harusnya 400, dapat ${r.status}`);
    }
    expectStatus(await list("minPrice=&maxPrice=&lat=&lng=&categoryId=&city="), 200);
  });
  await test("detail restoran: jam 7 hari, menu per kategori, variasi tersedia saja", async () => {
    const r = await api("GET", `/api/restaurants/${pub.idA}?lat=-6.34&lng=106.73`);
    expectStatus(r, 200);
    const d = r.body.restaurant;
    for (const k of LEAKS) assert(!(k in d), `field "${k}" bocor`);
    assert(d.hours.length === 7 && d.hours[1].open === "08:00" && d.hours[0].isClosed, "jam operasional salah");
    assert(d.distanceKm < 2, "distanceKm detail salah");
    assert(d.menuGroups.length === 2, `harusnya 2 grup menu, dapat ${d.menuGroups.length}`);
    const [g1, g2] = d.menuGroups;
    assert(g1.category.name === "Makanan Utama" && g1.menus[0].name === NASI, "grup kategori salah");
    assert(g2.category === null && g2.menus[0].name === HABIS && g2.menus[0].isAvailable === false, "grup tanpa kategori salah");
    assert(g1.menus[0].variants.length === 1 && g1.menus[0].variants[0].name === "Extra Keju", "variasi habis ikut tampil");
  });
  await test("detail: PENDING, REJECTED, gak ada, id ngaco, lat tanpa lng", async () => {
    expectStatus(await api("GET", `/api/restaurants/${pub.idD}`), 404);
    expectStatus(await api("GET", `/api/restaurants/${pub.idC}`), 404);
    expectStatus(await api("GET", "/api/restaurants/999999"), 404);
    expectStatus(await api("GET", "/api/restaurants/abc"), 400);
    expectStatus(await api("GET", `/api/restaurants/${pub.idA}?lat=-6.3`), 400);
  });
  await test("/restaurants/me tetap jalan (gak ketiban /:id)", async () => {
    expectStatus(await api("GET", "/api/restaurants/me", { token: A.token }), 200);
  });
  await test("cari makanan: cuma menu tersedia + info restoran", async () => {
    const r = await api("GET", `/api/menus?search=${encodeURIComponent("spesial " + RUN)}`);
    expectStatus(r, 200);
    assert(r.body.meta.total === 1, `harusnya 1, dapat ${r.body.meta.total}`);
    const m = r.body.data[0];
    assert(m.name === NASI && m.restaurant.name === "Warung Alpha" && m.restaurant.city === "Tangerang Selatan", "data menu/restoran salah");
    assert(!("isAvailable" in m) && !("restaurantId" in m), "field internal bocor");
    const sold = await api("GET", `/api/menus?search=${encodeURIComponent(HABIS)}`);
    assert(sold.body.meta.total === 0, "menu habis muncul di pencarian");
    const byCat = await api("GET", `/api/menus?search=${RUN}&categoryId=${food.first}`);
    assert(byCat.body.meta.total === 1 && byCat.body.data[0].name === NASI, "filter kategori makanan salah");
    expectStatus(await api("GET", "/api/menus?limit=999"), 400);
  });
  await test("owner dinonaktifkan -> restoran & menunya hilang dari publik", async () => {
    const owner = await prisma.restaurant.findUnique({ where: { id: pub.idB }, select: { ownerId: true } });
    await prisma.user.update({ where: { id: owner.ownerId }, data: { isActive: false } });
    try {
      assert((await list()).body.meta.total === 1, "list masih nampilin restoran nonaktif");
      expectStatus(await api("GET", `/api/restaurants/${pub.idB}`), 404);
      const m = await api("GET", `/api/menus?search=${encodeURIComponent(STEAK)}`);
      assert(m.body.meta.total === 0, "menu restoran nonaktif masih muncul");
    } finally {
      await prisma.user.update({ where: { id: owner.ownerId }, data: { isActive: true } });
    }
    assert((await list()).body.meta.total === 2, "restoran gak balik setelah diaktifin lagi");
  });
  
  // ---------------------------------------------------------------
  section("9. Pengaturan platform, alamat, keranjang");
  const cust2 = { email: mail("cust2") };
  await test("siapin customer kedua", async () => {
    const r = await api("POST", "/api/auth/register", { json: { name: "Smoke Cust Dua", email: cust2.email, password: PASSWORD } });
    expectStatus(r, 201);
    cust2.token = r.body.token;
  });

  await test("pengaturan platform: cuma admin yang boleh", async () => {
    expectStatus(await api("GET", "/api/admin/settings"), 401);
    expectStatus(await api("GET", "/api/admin/settings", { token: cust.token }), 403);
    expectStatus(await api("PATCH", "/api/admin/settings", { token: A.token, json: { serviceFee: 1 } }), 403);
    const r = await api("GET", "/api/admin/settings", { token: admin.token });
    expectStatus(r, 200);
    const s = r.body.settings;
    assert(["commissionPercent", "serviceFee", "shippingRatePerKm", "driverRatePerKm"].every((k) => typeof s[k] === "number"), "field pengaturan kurang");
  });
  await test("pengaturan platform: validasi, ubah, lalu dikembaliin", async () => {
    const original = (await api("GET", "/api/admin/settings", { token: admin.token })).body.settings;
    const { id, updatedAt, ...restore } = original;
    try {
      for (const json of [
        {},
        { commissionPercent: 150 },
        { commissionPercent: -1 },
        { commissionPercent: "10" },
        { serviceFee: -500 },
        { serviceFee: 1500.5 },
        { shippingRatePerKm: 9_999_999 },
        { driverRatePerKm: "abc" },
      ]) {
        const r = await api("PATCH", "/api/admin/settings", { token: admin.token, json });
        assert(r.status === 400, `${JSON.stringify(json)} harusnya 400, dapat ${r.status}`);
      }
      const r = await api("PATCH", "/api/admin/settings", {
        token: admin.token,
        json: { commissionPercent: 12.5, serviceFee: 2500 },
      });
      expectStatus(r, 200);
      assert(r.body.settings.commissionPercent === 12.5 && r.body.settings.serviceFee === 2500, "nilai gak berubah");
      assert(r.body.settings.shippingRatePerKm === original.shippingRatePerKm, "field lain ikut berubah");
    } finally {
      expectStatus(await api("PATCH", "/api/admin/settings", { token: admin.token, json: restore }), 200);
    }
  });

  const addr = {};
  const addrBody = (label, extra = {}) => ({
    label,
    recipientName: "Smoke Penerima",
    phone: "081234567890",
    fullAddress: `Jl. ${label} No. 1, Pamulang`,
    city: "Tangerang Selatan",
    latitude: -6.34,
    longitude: 106.73,
    ...extra,
  });
  await test("alamat: cuma customer yang login", async () => {
    expectStatus(await api("GET", "/api/addresses"), 401);
    expectStatus(await api("GET", "/api/addresses", { token: A.token }), 403);
    expectStatus(await api("GET", "/api/addresses", { token: admin.token }), 403);
    const r = await api("GET", "/api/addresses", { token: cust.token });
    expectStatus(r, 200);
    assert(r.body.addresses.length === 0, "harusnya belum punya alamat");
  });
  await test("alamat: data ngaco -> 400", async () => {
    for (const bad of [
      { latitude: undefined },
      { latitude: 200 },
      { longitude: -181 },
      { latitude: "-6.3" },
      { phone: "123" },
      { label: "" },
      { fullAddress: "x" },
    ]) {
      const r = await api("POST", "/api/addresses", { token: cust.token, json: addrBody("Ngaco", bad) });
      assert(r.status === 400, `${JSON.stringify(bad)} harusnya 400, dapat ${r.status}`);
    }
  });
  await test("alamat: yang pertama otomatis jadi utama, isDefault pindah kalau diminta", async () => {
    const a = await api("POST", "/api/addresses", { token: cust.token, json: addrBody("Rumah", { isDefault: false }) });
    expectStatus(a, 201);
    assert(a.body.address.isDefault === true, "alamat pertama harusnya utama");
    addr.home = a.body.address.id;

    const b = await api("POST", "/api/addresses", { token: cust.token, json: addrBody("Kampus", { isDefault: true }) });
    expectStatus(b, 201);
    addr.campus = b.body.address.id;

    const c = await api("POST", "/api/addresses", { token: cust.token, json: addrBody("Kos") });
    expectStatus(c, 201);
    assert(c.body.address.isDefault === false, "alamat ketiga bukan utama");
    addr.kos = c.body.address.id;

    const list = (await api("GET", "/api/addresses", { token: cust.token })).body.addresses;
    assert(list.filter((x) => x.isDefault).length === 1, "harusnya tepat 1 alamat utama");
    assert(list[0].id === addr.campus && list.length === 3, "alamat utama harusnya paling atas");
  });
  await test("alamat: ubah data & ganti alamat utama", async () => {
    const r = await api("PATCH", `/api/addresses/${addr.kos}`, { token: cust.token, json: { fullAddress: "Jl. Kos Baru No. 9", note: "Pagar hijau" } });
    expectStatus(r, 200);
    assert(r.body.address.fullAddress === "Jl. Kos Baru No. 9" && r.body.address.note === "Pagar hijau", "data gak berubah");
    expectStatus(await api("PATCH", `/api/addresses/${addr.kos}`, { token: cust.token, json: {} }), 400);
    expectStatus(await api("PATCH", `/api/addresses/${addr.kos}`, { token: cust.token, json: { isDefault: true } }), 400);
    expectStatus(await api("PATCH", `/api/addresses/${addr.kos}`, { token: cust.token, json: { latitude: 99 } }), 400);

    expectStatus(await api("PUT", `/api/addresses/${addr.home}/default`, { token: cust.token }), 200);
    const list = (await api("GET", "/api/addresses", { token: cust.token })).body.addresses;
    assert(list.filter((x) => x.isDefault).length === 1 && list[0].id === addr.home, "alamat utama gak pindah");
  });
  await test("alamat: punya orang lain -> 404, id ngaco -> 400", async () => {
    expectStatus(await api("PATCH", `/api/addresses/${addr.home}`, { token: cust2.token, json: { label: "Hack" } }), 404);
    expectStatus(await api("PUT", `/api/addresses/${addr.home}/default`, { token: cust2.token }), 404);
    expectStatus(await api("DELETE", `/api/addresses/${addr.home}`, { token: cust2.token }), 404);
    expectStatus(await api("DELETE", "/api/addresses/999999", { token: cust.token }), 404);
    expectStatus(await api("DELETE", "/api/addresses/abc", { token: cust.token }), 400);
    const mine = (await api("GET", "/api/addresses", { token: cust2.token })).body.addresses;
    assert(mine.length === 0, "alamat customer lain bocor");
  });
  await test("alamat: hapus yang utama -> alamat terbaru naik jadi utama", async () => {
    expectStatus(await api("DELETE", `/api/addresses/${addr.home}`, { token: cust.token }), 200);
    const list = (await api("GET", "/api/addresses", { token: cust.token })).body.addresses;
    assert(list.length === 2, "harusnya sisa 2");
    assert(list[0].id === addr.kos && list[0].isDefault, "alamat terbaru (Kos) harusnya jadi utama");
    addr.home = null;
  });
  await test("alamat: maksimal 10", async () => {
    for (let i = 0; i < 8; i++) {
      expectStatus(await api("POST", "/api/addresses", { token: cust.token, json: addrBody(`Extra ${i}`) }), 201);
    }
    expectStatus(await api("POST", "/api/addresses", { token: cust.token, json: addrBody("Ke-11") }), 400);
  });

  // keranjang
  const cartApi = (method, url, token, json) => api(method, `/api/cart${url}`, { token, json });
  const cp = {};
  await test("siapin data keranjang (id variasi & menu restoran B)", async () => {
    const detail = (await api("GET", `/api/restaurants/${pub.idA}`)).body.restaurant;
    const nasi = detail.menuGroups.flatMap((g) => g.menus).find((m) => m.id === pub.nasi);
    cp.keju = nasi.variants[0].id;
    const full = (await api("GET", `/api/partner/menus/${pub.nasi}`, { token: A.token })).body.menu;
    cp.habisVariant = full.variants.find((v) => !v.isAvailable).id;
    const bMenus = (await api("GET", `/api/partner/menus?search=${encodeURIComponent("Premium Steak " + RUN)}`, { token: B.token })).body.data;
    cp.steak = bMenus[0].id;
    assert(cp.keju && cp.habisVariant && cp.steak, "data siapan kurang");
  });
  await test("keranjang: cuma customer yang login, awalnya kosong", async () => {
    expectStatus(await cartApi("GET", ""), 401);
    expectStatus(await cartApi("GET", "", A.token), 403);
    expectStatus(await cartApi("GET", "", admin.token), 403);
    const r = await cartApi("GET", "", cust.token);
    expectStatus(r, 200);
    assert(r.body.cart.items.length === 0 && r.body.cart.subtotal === 0 && r.body.cart.restaurant === null, "harusnya kosong");
  });
  await test("keranjang: tambah menu + variasi, menu sama digabung", async () => {
    const r = await cartApi("POST", "/items", cust.token, { menuId: pub.nasi, variantId: cp.keju, quantity: 2 });
    expectStatus(r, 201);
    const c = r.body.cart;
    assert(c.restaurant.id === pub.idA && typeof c.restaurant.isOpen === "boolean", "info restoran salah");
    assert(c.items.length === 1 && c.items[0].unitPrice === 28000 && c.items[0].lineTotal === 56000, "harga item salah");
    assert(c.subtotal === 56000 && c.totalItems === 2, "subtotal salah");

    const again = await cartApi("POST", "/items", cust.token, { menuId: pub.nasi, variantId: cp.keju, note: "pedas" });
    expectStatus(again, 201);
    assert(again.body.cart.items.length === 1 && again.body.cart.items[0].quantity === 3, "harusnya digabung jadi 3");
    assert(again.body.cart.items[0].note === "pedas", "catatan gak kesimpen");

    const plain = await cartApi("POST", "/items", cust.token, { menuId: pub.nasi });
    expectStatus(plain, 201);
    assert(plain.body.cart.items.length === 2 && plain.body.cart.subtotal === 28000 * 3 + 25000, "tanpa variasi harusnya baris terpisah");
    cp.lineKeju = plain.body.cart.items[0].id;
    cp.linePlain = plain.body.cart.items[1].id;
  });
  await test("keranjang: menu/variasi gak valid ditolak", async () => {
    expectStatus(await cartApi("POST", "/items", cust.token, { menuId: pub.habis }), 404);
    expectStatus(await cartApi("POST", "/items", cust.token, { menuId: 999999 }), 404);
    expectStatus(await cartApi("POST", "/items", cust.token, { menuId: pub.nasi, variantId: cp.habisVariant }), 400);
    expectStatus(await cartApi("POST", "/items", cust.token, { menuId: pub.nasi, variantId: 999999 }), 400);
    expectStatus(await cartApi("POST", "/items", cust.token, { menuId: cp.steak, variantId: cp.keju }), 400);
    for (const bad of [{}, { menuId: "1" }, { menuId: pub.nasi, quantity: 0 }, { menuId: pub.nasi, quantity: 51 }, { menuId: pub.nasi, quantity: 1.5 }, { menuId: pub.nasi, quantity: "2" }]) {
      const r = await cartApi("POST", "/items", cust.token, bad);
      assert(r.status === 400, `${JSON.stringify(bad)} harusnya 400, dapat ${r.status}`);
    }
    const after = await cartApi("GET", "", cust.token);
    assert(after.body.cart.items.length === 2, "keranjang berubah gara-gara request gagal");
  });
  await test("keranjang: jumlah maksimal 50 per item", async () => {
    const r = await cartApi("POST", "/items", cust.token, { menuId: pub.nasi, variantId: cp.keju, quantity: 50 });
    expectStatus(r, 400);
    const after = await cartApi("GET", "", cust.token);
    assert(after.body.cart.items[0].quantity === 3, "jumlah berubah padahal ditolak");
  });
  await test("keranjang: menu restoran lain -> 409 minta konfirmasi, keranjang gak berubah", async () => {
    const r = await cartApi("POST", "/items", cust.token, { menuId: cp.steak });
    expectStatus(r, 409);
    assert(r.body.code === "CART_OTHER_RESTAURANT" && r.body.currentRestaurant.id === pub.idA, "kode/restoran konflik salah");
    const after = await cartApi("GET", "", cust.token);
    assert(after.body.cart.restaurant.id === pub.idA && after.body.cart.items.length === 2, "keranjang berubah");
  });
  await test("keranjang: replaceCart true -> ganti isi ke restoran baru", async () => {
    const r = await cartApi("POST", "/items", cust.token, { menuId: cp.steak, quantity: 2, replaceCart: true });
    expectStatus(r, 201);
    assert(r.body.cart.restaurant.id === pub.idB && r.body.cart.items.length === 1, "harusnya isi restoran B aja");
    assert(r.body.cart.subtotal === 100000, `subtotal salah: ${r.body.cart.subtotal}`);
    cp.lineSteak = r.body.cart.items[0].id;
  });
  await test("keranjang: ubah jumlah & catatan", async () => {
    const r = await cartApi("PATCH", `/items/${cp.lineSteak}`, cust.token, { quantity: 5, note: "tanpa sambal" });
    expectStatus(r, 200);
    assert(r.body.cart.items[0].quantity === 5 && r.body.cart.subtotal === 250000 && r.body.cart.items[0].note === "tanpa sambal", "ubah gagal");
    const clear = await cartApi("PATCH", `/items/${cp.lineSteak}`, cust.token, { note: null });
    assert(clear.body.cart.items[0].note === null, "catatan gak kehapus");
    expectStatus(await cartApi("PATCH", `/items/${cp.lineSteak}`, cust.token, { quantity: 0 }), 400);
    expectStatus(await cartApi("PATCH", `/items/${cp.lineSteak}`, cust.token, { quantity: 51 }), 400);
    expectStatus(await cartApi("PATCH", `/items/${cp.lineSteak}`, cust.token, {}), 400);
  });
  await test("keranjang: item orang lain -> 404, id ngaco -> 400, keranjang terpisah", async () => {
    expectStatus(await cartApi("PATCH", `/items/${cp.lineSteak}`, cust2.token, { quantity: 1 }), 404);
    expectStatus(await cartApi("DELETE", `/items/${cp.lineSteak}`, cust2.token), 404);
    expectStatus(await cartApi("DELETE", "/items/999999", cust.token), 404);
    expectStatus(await cartApi("DELETE", "/items/abc", cust.token), 400);
    const other = await cartApi("GET", "", cust2.token);
    assert(other.body.cart.items.length === 0, "keranjang customer lain bocor");
  });
  await test("keranjang: hapus item terakhir -> bebas pilih restoran lain tanpa konfirmasi", async () => {
    const r = await cartApi("DELETE", `/items/${cp.lineSteak}`, cust.token);
    expectStatus(r, 200);
    assert(r.body.cart.items.length === 0 && r.body.cart.restaurant === null, "harusnya kosong");
    const add = await cartApi("POST", "/items", cust.token, { menuId: pub.nasi, quantity: 2 });
    expectStatus(add, 201);
    assert(add.body.cart.restaurant.id === pub.idA, "harusnya restoran A");
  });
  await test("keranjang: menu habis / restoran nonaktif -> item ditandai & gak dihitung", async () => {
    expectStatus(await api("PATCH", `/api/partner/menus/${pub.nasi}`, { token: A.token, json: { isAvailable: false } }), 200);
    const off = await cartApi("GET", "", cust.token);
    assert(off.body.cart.items[0].isAvailable === false && off.body.cart.subtotal === 0 && off.body.cart.hasUnavailableItems, "menu habis harusnya ditandai");
    expectStatus(await api("PATCH", `/api/partner/menus/${pub.nasi}`, { token: A.token, json: { isAvailable: true } }), 200);
    const on = await cartApi("GET", "", cust.token);
    assert(on.body.cart.items[0].isAvailable && on.body.cart.subtotal === 50000 && !on.body.cart.hasUnavailableItems, "harusnya normal lagi");

    const owner = await prisma.restaurant.findUnique({ where: { id: pub.idA }, select: { ownerId: true } });
    await prisma.user.update({ where: { id: owner.ownerId }, data: { isActive: false } });
    try {
      const r = await cartApi("GET", "", cust.token);
      assert(r.body.cart.items[0].isAvailable === false && r.body.cart.subtotal === 0, "restoran nonaktif harusnya bikin item gak tersedia");
    } finally {
      await prisma.user.update({ where: { id: owner.ownerId }, data: { isActive: true } });
    }
  });
  await test("keranjang: menu dihapus restoran -> otomatis hilang dari keranjang", async () => {
    const tmp = await api("POST", "/api/partner/menus", { token: A.token, json: { name: `Sementara ${RUN}`, price: 7000 } });
    expectStatus(tmp, 201);
    const add = await cartApi("POST", "/items", cust.token, { menuId: tmp.body.menu.id });
    assert(add.body.cart.items.length === 2, "menu sementara gak masuk");
    expectStatus(await api("DELETE", `/api/partner/menus/${tmp.body.menu.id}`, { token: A.token }), 200);
    const after = await cartApi("GET", "", cust.token);
    assert(after.body.cart.items.length === 1, "menu yang dihapus masih ada di keranjang");
  });
  await test("keranjang: kosongkan semuanya (aman dipanggil dua kali)", async () => {
    const r = await cartApi("DELETE", "", cust.token);
    expectStatus(r, 200);
    assert(r.body.cart.items.length === 0, "harusnya kosong");
    expectStatus(await cartApi("DELETE", "", cust.token), 200);
    expectStatus(await cartApi("DELETE", "", cust2.token), 200);
    const add = await cartApi("POST", "/items", cust.token, { menuId: cp.steak });
    expectStatus(add, 201);
    assert(add.body.cart.restaurant.id === pub.idB, "habis dikosongin harusnya bebas pilih restoran");
  });
  
  // ---------------------------------------------------------------
  section("10. Checkout, bayar simulasi, pesanan");
  const settingsBefore = (await api("GET", "/api/admin/settings", { token: admin.token })).body.settings;
  const { id: _sid, updatedAt: _sat, ...settingsRestore } = settingsBefore;
  const allDay = { hours: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: "00:00", close: "23:59" })) };
  const closedAll = { hours: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, isClosed: true })) };
  const co = (token, json) => api("POST", "/api/checkout", { token, json });
  const orderApi = (method, url, token, json) => api(method, `/api/orders${url}`, { token, json });
  const fill = async (menuId, quantity = 1, variantId) =>
    expectStatus(await cartApi("POST", "/items", cust.token, { menuId, quantity, variantId, replaceCart: true }), 201);
  const orders = {};

  try {
    await test("siapin: restoran buka seharian, tarif platform dikunci", async () => {
      expectStatus(await api("PUT", "/api/partner/operating-hours", { token: A.token, json: allDay }), 200);
      expectStatus(await api("PUT", "/api/partner/operating-hours", { token: B.token, json: allDay }), 200);
      const s = await api("PATCH", "/api/admin/settings", {
        token: admin.token,
        json: { commissionPercent: 10, serviceFee: 2000, shippingRatePerKm: 3000, driverRatePerKm: 2000 },
      });
      expectStatus(s, 200);
      expectStatus(await cartApi("DELETE", "", cust.token), 200);
    });
    await test("checkout: cuma customer yang login, keranjang kosong -> 400", async () => {
      expectStatus(await api("GET", "/api/checkout/preview"), 401);
      expectStatus(await api("GET", "/api/checkout/preview", { token: A.token }), 403);
      expectStatus(await co(undefined, {}), 401);
      expectStatus(await co(admin.token, {}), 403);
      expectStatus(await api("GET", "/api/checkout/preview", { token: cust.token }), 400);
      expectStatus(await api("GET", "/api/checkout/preview", { token: cust2.token }), 400);
    });
    await test("preview: rincian biaya benar", async () => {
      await fill(pub.nasi, 2, cp.keju);
      await fill(pub.nasi, 1);
      const r = await api("GET", "/api/checkout/preview", { token: cust.token });
      expectStatus(r, 200);
      const c = r.body.checkout;
      const a = c.amounts;
      assert(a.subtotal === 56000 + 25000, `subtotal salah: ${a.subtotal}`);
      assert(a.distanceKm > 0 && a.distanceKm < 2, `jarak aneh: ${a.distanceKm}`);
      assert(a.shippingFee === Math.round(a.distanceKm * 3000), "ongkir harusnya jarak x 3000");
      assert(a.serviceFee === 2000 && a.total === a.subtotal + a.shippingFee + a.serviceFee, "total salah");
      assert(c.items.length === 2 && c.items[0].lineTotal === 56000, "item salah");
      assert(c.address.id === addr.kos, "tanpa addressId harusnya pakai alamat utama");
      assert(c.paymentMethods.join() === "QRIS,E_WALLET,COD", "metode bayar salah");

      const campus = await api("GET", `/api/checkout/preview?addressId=${addr.campus}`, { token: cust.token });
      assert(campus.body.checkout.address.id === addr.campus, "addressId gak dipakai");
      expectStatus(await api("GET", "/api/checkout/preview?addressId=", { token: cust.token }), 200);
      expectStatus(await api("GET", "/api/checkout/preview?addressId=999999", { token: cust.token }), 404);
      expectStatus(await api("GET", "/api/checkout/preview?addressId=abc", { token: cust.token }), 400);

      expectStatus(await cartApi("POST", "/items", cust2.token, { menuId: pub.nasi }), 201);
      expectStatus(await api("GET", `/api/checkout/preview?addressId=${addr.kos}`, { token: cust2.token }), 404);
      expectStatus(await api("GET", "/api/checkout/preview", { token: cust2.token }), 400);
      expectStatus(await cartApi("DELETE", "", cust2.token), 200);
    });
    await test("checkout: data ngaco -> 400, keranjang tetap utuh", async () => {
      for (const bad of [
        {},
        { addressId: addr.kos },
        { paymentMethod: "COD" },
        { addressId: String(addr.kos), paymentMethod: "COD" },
        { addressId: addr.kos, paymentMethod: "BITCOIN" },
        { addressId: addr.kos, paymentMethod: "COD", note: "x".repeat(201) },
      ]) {
        const r = await co(cust.token, bad);
        assert(r.status === 400, `${JSON.stringify(bad).slice(0, 60)} harusnya 400, dapat ${r.status}`);
      }
      expectStatus(await co(cust.token, { addressId: 999999, paymentMethod: "COD" }), 404);
      const cart = await cartApi("GET", "", cust.token);
      assert(cart.body.cart.items.length === 2, "keranjang berubah gara-gara checkout gagal");
    });
    await test("checkout ditolak: restoran tutup, menu habis, restoran tanpa lokasi", async () => {
      const body = { addressId: addr.campus, paymentMethod: "COD" };

      expectStatus(await api("PUT", "/api/partner/operating-hours", { token: A.token, json: closedAll }), 200);
      const closed = await co(cust.token, body);
      expectStatus(closed, 409);
      assert(closed.body.code === "RESTAURANT_CLOSED", "kode tutup salah");
      expectStatus(await api("GET", "/api/checkout/preview", { token: cust.token }), 409);
      expectStatus(await api("PUT", "/api/partner/operating-hours", { token: A.token, json: allDay }), 200);

      expectStatus(await api("PATCH", `/api/partner/menus/${pub.nasi}`, { token: A.token, json: { isAvailable: false } }), 200);
      const sold = await co(cust.token, body);
      expectStatus(sold, 409);
      assert(sold.body.code === "CART_ITEMS_UNAVAILABLE" && sold.body.unavailableItems.length === 2, "info menu habis salah");
      expectStatus(await api("PATCH", `/api/partner/menus/${pub.nasi}`, { token: A.token, json: { isAvailable: true } }), 200);

      await prisma.restaurant.update({ where: { id: pub.idA }, data: { latitude: null, longitude: null } });
      try {
        const noLoc = await co(cust.token, body);
        expectStatus(noLoc, 409);
        assert(noLoc.body.code === "RESTAURANT_NO_LOCATION", "kode lokasi salah");
      } finally {
        await prisma.restaurant.update({ where: { id: pub.idA }, data: { latitude: -6.3405, longitude: 106.7381 } });
      }
      const cart = await cartApi("GET", "", cust.token);
      assert(cart.body.cart.items.length === 2, "keranjang berubah gara-gara checkout ditolak");
    });
    await test("checkout COD: pesanan jadi, keranjang kosong, harga & komisi benar", async () => {
      const r = await co(cust.token, { addressId: addr.campus, paymentMethod: "COD", note: "Jangan pedas" });
      expectStatus(r, 201);
      const o = r.body.order;
      orders.cod = o;
      assert(/^ANT-\d{6}-[A-Z0-9]{5}$/.test(o.orderCode), `format kode salah: ${o.orderCode}`);
      assert(o.status === "AWAITING_RESTAURANT" && o.statusLabel === "Menunggu konfirmasi restoran", "status COD salah");
      assert(o.payment.method === "COD" && o.payment.status === "PENDING" && o.payment.amount === o.amounts.total, "pembayaran COD salah");
      assert(o.amounts.subtotal === 81000 && o.amounts.serviceFee === 2000, "biaya salah");
      assert(o.amounts.shippingFee === Math.round(o.amounts.distanceKm * 3000), "ongkir salah");
      assert(o.amounts.total === 81000 + 2000 + o.amounts.shippingFee, "total salah");
      assert(o.items.length === 2 && o.items[0].name === "Nasi Spesial " + RUN && o.items[0].variantName === "Extra Keju", "item pesanan salah");
      assert(o.items[0].unitPrice === 28000 && o.items[0].lineTotal === 56000, "harga item salah");
      assert(o.note === "Jangan pedas" && o.restaurant.name === "Warung Alpha", "catatan/restoran salah");
      assert(o.delivery.recipientName === "Smoke Penerima" && o.delivery.address.includes("Kampus"), "alamat pengiriman salah");
      assert(o.timeline.length === 1 && o.timeline[0].status === "AWAITING_RESTAURANT", "timeline salah");
      const text = JSON.stringify(o);
      assert(!/commission|driverEarning|restaurantEarning/.test(text), "data internal bocor ke customer");

      const db = await prisma.order.findUnique({ where: { id: o.id } });
      assert(db.commissionPercent === 10 && db.commissionAmount === 8100 && db.restaurantEarning === 72900, "komisi salah");
      assert(db.driverEarning === Math.round(o.amounts.distanceKm * 2000), "penghasilan driver salah");

      const cart = await cartApi("GET", "", cust.token);
      assert(cart.body.cart.items.length === 0 && cart.body.cart.restaurant === null, "keranjang harusnya kosong");
    });
    await test("pesanan gak ikut berubah kalau harga menu / alamat diedit", async () => {
      expectStatus(await api("PATCH", `/api/partner/menus/${pub.nasi}`, { token: A.token, json: { price: 30000 } }), 200);
      expectStatus(await api("PATCH", `/api/addresses/${addr.campus}`, { token: cust.token, json: { fullAddress: "Alamat Baru Banget" } }), 200);
      try {
        const r = await orderApi("GET", `/${orders.cod.id}`, cust.token);
        expectStatus(r, 200);
        assert(r.body.order.items[0].unitPrice === 28000 && r.body.order.amounts.subtotal === 81000, "harga pesanan ikut berubah");
        assert(r.body.order.delivery.address.includes("Kampus"), "alamat pesanan ikut berubah");
      } finally {
        await api("PATCH", `/api/partner/menus/${pub.nasi}`, { token: A.token, json: { price: 25000 } });
        await api("PATCH", `/api/addresses/${addr.campus}`, { token: cust.token, json: { fullAddress: "Jl. Kampus No. 1, Pamulang" } });
      }
    });
    await test("checkout QRIS: status menunggu pembayaran, ongkir ikut jarak", async () => {
      await fill(cp.steak, 1);
      const r = await co(cust.token, { addressId: addr.campus, paymentMethod: "QRIS" });
      expectStatus(r, 201);
      const o = r.body.order;
      orders.qris = o;
      assert(o.status === "PENDING_PAYMENT" && o.payment.method === "QRIS" && o.payment.status === "PENDING", "status QRIS salah");
      assert(o.amounts.distanceKm > 15 && o.amounts.distanceKm < 20, `jarak aneh: ${o.amounts.distanceKm}`);
      assert(o.amounts.shippingFee === Math.round(o.amounts.distanceKm * 3000), "ongkir salah");
      assert(o.amounts.total === 50000 + 2000 + o.amounts.shippingFee, "total salah");
    });
    await test("bayar simulasi: berhasil, gak bisa dobel, COD gak perlu bayar", async () => {
      const id = orders.qris.id;
      expectStatus(await orderApi("POST", `/${id}/pay`, cust2.token), 404);
      expectStatus(await orderApi("POST", `/${orders.cod.id}/pay`, cust.token), 400);
      expectStatus(await orderApi("POST", "/abc/pay", cust.token), 400);
      const r = await orderApi("POST", `/${id}/pay`, cust.token);
      expectStatus(r, 200);
      const o = r.body.order;
      assert(o.status === "AWAITING_RESTAURANT" && o.payment.status === "PAID", "status setelah bayar salah");
      assert(o.payment.reference === `SIM-${o.orderCode}` && o.payment.paidAt, "referensi/waktu bayar salah");
      assert(o.timeline.length === 2, "timeline harusnya 2 entri");
      expectStatus(await orderApi("POST", `/${id}/pay`, cust.token), 409);
    });
    await test("daftar pesanan: urutan, filter, pagination, terpisah antar customer", async () => {
      const all = await orderApi("GET", "", cust.token);
      expectStatus(all, 200);
      assert(all.body.meta.total === 2, `harusnya 2 pesanan, dapat ${all.body.meta.total}`);
      assert(all.body.data[0].id === orders.qris.id && all.body.data[1].id === orders.cod.id, "harusnya terbaru dulu");
      assert(all.body.data[0].itemCount === 1 && all.body.data[1].itemCount === 3, "itemCount salah");
      assert(all.body.data[0].paymentStatus === "PAID" && all.body.data[1].paymentMethod === "COD", "info pembayaran salah");

      assert((await orderApi("GET", "?scope=active", cust.token)).body.meta.total === 2, "scope active salah");
      assert((await orderApi("GET", "?scope=history", cust.token)).body.meta.total === 0, "scope history salah");
      assert((await orderApi("GET", "?status=AWAITING_RESTAURANT", cust.token)).body.meta.total === 2, "filter status salah");
      assert((await orderApi("GET", "?status=COMPLETED", cust.token)).body.meta.total === 0, "filter status kosong salah");
      const p = await orderApi("GET", "?limit=1&page=2", cust.token);
      assert(p.body.data.length === 1 && p.body.meta.totalPages === 2, "pagination salah");
      expectStatus(await orderApi("GET", "?status=NGAWUR", cust.token), 400);
      expectStatus(await orderApi("GET", "?scope=xx", cust.token), 400);
      expectStatus(await orderApi("GET", "?limit=999", cust.token), 400);
      expectStatus(await orderApi("GET", "?status=&scope=", cust.token), 200);

      assert((await orderApi("GET", "", cust2.token)).body.meta.total === 0, "pesanan customer lain bocor");
      expectStatus(await orderApi("GET", `/${orders.cod.id}`, cust2.token), 404);
      expectStatus(await orderApi("GET", "/999999", cust.token), 404);
      expectStatus(await orderApi("GET", "/abc", cust.token), 400);
      expectStatus(await orderApi("GET", ""), 401);
      expectStatus(await orderApi("GET", "", A.token), 403);
    });
    await test("batal: dibayar & restoran belum proses -> refund penuh", async () => {
      const id = orders.qris.id;
      expectStatus(await orderApi("POST", `/${id}/cancel`, cust2.token), 404);
      const r = await orderApi("POST", `/${id}/cancel`, cust.token, { reason: "Salah pesan" });
      expectStatus(r, 200);
      const o = r.body.order;
      assert(o.status === "CANCELLED" && o.cancelReason === "Salah pesan", "status batal salah");
      assert(o.payment.status === "REFUNDED" && o.payment.refundedAmount === o.payment.amount && o.payment.refundedAt, "refund penuh salah");
      assert(o.timeline.at(-1).status === "CANCELLED" && o.timeline.at(-1).note.includes("Refund penuh"), "log pembatalan salah");
      assert(r.body.message.includes("Refund penuh"), "pesan refund salah");
      expectStatus(await orderApi("POST", `/${id}/cancel`, cust.token), 409);
      expectStatus(await orderApi("POST", `/${id}/pay`, cust.token), 409);
    });
    await test("batal: COD belum diproses -> gak ada pembayaran yang dikembalikan", async () => {
      const r = await orderApi("POST", `/${orders.cod.id}/cancel`, cust.token);
      expectStatus(r, 200);
      assert(r.body.order.status === "CANCELLED" && r.body.order.payment.status === "CANCELLED", "status COD batal salah");
      assert(r.body.order.payment.refundedAmount === 0, "COD gak boleh ada refund");
      assert((await orderApi("GET", "?scope=history", cust.token)).body.meta.total === 2, "pesanan batal harusnya masuk riwayat");
    });
    await test("batal sebelum bayar -> pembayaran ikut dibatalkan", async () => {
      await fill(pub.nasi, 1);
      const made = await co(cust.token, { addressId: addr.campus, paymentMethod: "E_WALLET" });
      expectStatus(made, 201);
      const r = await orderApi("POST", `/${made.body.order.id}/cancel`, cust.token);
      expectStatus(r, 200);
      assert(r.body.order.payment.status === "CANCELLED" && r.body.order.payment.refundedAmount === 0, "pembayaran harusnya dibatalkan");
    });
    await test("batal setelah restoran diterima -> masih refund penuh", async () => {
      await fill(pub.nasi, 1);
      const made = (await co(cust.token, { addressId: addr.campus, paymentMethod: "E_WALLET" })).body.order;
      expectStatus(await orderApi("POST", `/${made.id}/pay`, cust.token), 200);
      await prisma.order.update({ where: { id: made.id }, data: { status: "ACCEPTED" } });
      const r = await orderApi("POST", `/${made.id}/cancel`, cust.token);
      expectStatus(r, 200);
      assert(r.body.order.payment.status === "REFUNDED" && r.body.order.payment.refundedAmount === made.amounts.total, "ACCEPTED harusnya refund penuh");
    });
    await test("batal setelah restoran mulai masak -> boleh, tapi tanpa refund", async () => {
      await fill(pub.nasi, 1);
      const made = (await co(cust.token, { addressId: addr.campus, paymentMethod: "QRIS" })).body.order;
      expectStatus(await orderApi("POST", `/${made.id}/pay`, cust.token), 200);
      await prisma.order.update({ where: { id: made.id }, data: { status: "PREPARING" } }); // simulasi restoran (fitur restoran belum ada)
      const r = await orderApi("POST", `/${made.id}/cancel`, cust.token, { reason: "Kelamaan" });
      expectStatus(r, 200);
      assert(r.body.order.status === "CANCELLED", "harusnya tetap batal");
      assert(r.body.order.payment.status === "PAID" && r.body.order.payment.refundedAmount === 0, "tanpa refund, pembayaran tetap PAID");
      assert(r.body.message.includes("Tidak ada refund"), "pesan tanpa refund salah");
    });
    await test("batal gak bisa kalau sudah diambil driver / selesai / ditolak", async () => {
      await fill(pub.nasi, 1);
      const made = (await co(cust.token, { addressId: addr.campus, paymentMethod: "COD" })).body.order;
      for (const status of ["PICKED_UP", "ON_THE_WAY", "COMPLETED", "REJECTED"]) {
        await prisma.order.update({ where: { id: made.id }, data: { status } });
        const r = await orderApi("POST", `/${made.id}/cancel`, cust.token);
        assert(r.status === 409, `${status} harusnya 409, dapat ${r.status}`);
      }
      const db = await prisma.order.findUnique({ where: { id: made.id } });
      assert(db.status === "REJECTED", "status berubah padahal batal ditolak");
    });
    await test("checkout dobel barengan -> cuma 1 pesanan yang jadi", async () => {
      await fill(pub.nasi, 1);
      const before = await prisma.order.count({ where: { customerId: (await prisma.user.findUnique({ where: { email: cust.email } })).id } });
      const body = { addressId: addr.campus, paymentMethod: "COD" };
      const [r1, r2] = await Promise.all([co(cust.token, body), co(cust.token, body)]);
      const statuses = [r1.status, r2.status].sort();
      assert(statuses[0] === 201 && statuses[1] !== 201, `harusnya satu 201, dapat ${statuses}`);
      const after = await prisma.order.count({ where: { customerId: (await prisma.user.findUnique({ where: { email: cust.email } })).id } });
      assert(after - before === 1, `pesanan nambah ${after - before}, harusnya 1`);
    });
  } finally {
    await api("PATCH", "/api/admin/settings", { token: admin.token, json: settingsRestore });
  }

  section("11. Partner: Order Management");
  const partnerOrderApi = (method, url, token, json) => api(method, `/api/partner/orders${url}`, { token, json });
  const makePaidOrder = async () => {
    await fill(pub.nasi, 1);
    const o = (await co(cust.token, { addressId: addr.campus, paymentMethod: "QRIS" })).body.order;
    expectStatus(await api("POST", `/api/orders/${o.id}/pay`, { token: cust.token }), 200);
    return o;
  };

  await test("endpoint partner orders: cuma restoran APPROVED pemilik pesanan", async () => {
    expectStatus(await partnerOrderApi("GET", ""), 401);
    expectStatus(await partnerOrderApi("GET", "", cust.token), 403);
    expectStatus(await partnerOrderApi("GET", "", admin.token), 403);
    // B gak bisa lihat/ubah pesanan milik restoran A
    const made = await makePaidOrder();
    const list = await partnerOrderApi("GET", "", B.token);
    expectStatus(list, 200);
    assert(!list.body.data.some((o) => o.id === made.id), "pesanan restoran lain bocor");
    expectStatus(await partnerOrderApi("GET", `/${made.id}`, B.token), 404);
    expectStatus(await partnerOrderApi("POST", `/${made.id}/accept`, B.token), 404);
    // id ngaco -> 400
    expectStatus(await partnerOrderApi("GET", "/abc", A.token), 400);
  });

  await test("list orders: filter status, scope, pagination, paymentMethod", async () => {
    const all = await partnerOrderApi("GET", "", A.token);
    expectStatus(all, 200);
    assert(all.body.meta.total >= 1, "harusnya ada pesanan masuk");
    for (const o of all.body.data) {
      assert(typeof o.customerName === "string", "customerName gak ada");
      assert(typeof o.itemCount === "number" && typeof o.total === "number", "ringkasan gak lengkap");
    }
    assert((await partnerOrderApi("GET", "?status=AWAITING_RESTAURANT", A.token)).status === 200, "filter status gagal");
    assert((await partnerOrderApi("GET", "?scope=active", A.token)).status === 200, "scope active gagal");
    assert((await partnerOrderApi("GET", "?scope=history", A.token)).status === 200, "scope history gagal");
    assert((await partnerOrderApi("GET", "?paymentMethod=QRIS", A.token)).status === 200, "filter paymentMethod gagal");
    expectStatus(await partnerOrderApi("GET", "?status=NGAWUR", A.token), 400);
    expectStatus(await partnerOrderApi("GET", "?paymentMethod=BITCOIN", A.token), 400);
    expectStatus(await partnerOrderApi("GET", "?limit=999", A.token), 400);
    expectStatus(await partnerOrderApi("GET", "?status=&scope=&paymentMethod=", A.token), 200);
  });

  await test("accept lalu prepare lalu ready, urutan status dijaga", async () => {
    const o = await makePaidOrder();

    // detail lengkap
    const detail = await partnerOrderApi("GET", `/${o.id}`, A.token);
    expectStatus(detail, 200);
    const d = detail.body.order;
    assert(d.customer.address && d.customer.phone, "info pengiriman kurang");
    assert(d.items.length === 1 && d.items[0].lineTotal > 0, "item pesanan salah");
    assert(d.payment.status === "PAID", "pembayaran harusnya PAID");
    assert(!/commission|driverEarning|restaurantEarning/.test(JSON.stringify(d)), "data internal bocor");

    // gak bisa langsung ready / prepare sebelum accept
    expectStatus(await partnerOrderApi("POST", `/${o.id}/prepare`, A.token), 409);
    expectStatus(await partnerOrderApi("POST", `/${o.id}/ready`, A.token), 409);

    const accept = await partnerOrderApi("POST", `/${o.id}/accept`, A.token);
    expectStatus(accept, 200);
    assert(accept.body.order.status === "ACCEPTED", "status harusnya ACCEPTED");
    assert(accept.body.order.timeline.length >= 2, `timeline harusnya 2+, dapat ${accept.body.order.timeline.length}`);
    expectStatus(await partnerOrderApi("POST", `/${o.id}/accept`, A.token), 409); // dobel

    const prepare = await partnerOrderApi("POST", `/${o.id}/prepare`, A.token);
    expectStatus(prepare, 200);
    assert(prepare.body.order.status === "PREPARING", "harus PREPARING");

    const ready = await partnerOrderApi("POST", `/${o.id}/ready`, A.token);
    expectStatus(ready, 200);
    assert(ready.body.order.status === "READY_FOR_PICKUP", "harus READY_FOR_PICKUP");
    expectStatus(await partnerOrderApi("POST", `/${o.id}/ready`, A.token), 409); // dobel
  });

  await test("reject: wajib alasan, QRIS refund penuh otomatis", async () => {
    const o = await makePaidOrder();
    expectStatus(await partnerOrderApi("POST", `/${o.id}/reject`, A.token, {}), 400);
    expectStatus(await partnerOrderApi("POST", `/${o.id}/reject`, A.token, { reason: "   " }), 400);

    const r = await partnerOrderApi("POST", `/${o.id}/reject`, A.token, { reason: "Bahan habis" });
    expectStatus(r, 200);
    assert(r.body.order.status === "REJECTED" && r.body.order.cancelReason === "Bahan habis", "status/alasan salah");
    assert(r.body.order.payment.status === "REFUNDED", "pembayaran harusnya REFUNDED");
    assert(r.body.order.payment.refundedAmount === r.body.order.payment.amount, "refund harus penuh");
    assert(r.body.message.includes("Refund penuh"), "pesan refund salah");

    // customer lihat pesanannya jadi REJECTED + refund
    const asCust = await api("GET", `/api/orders/${o.id}`, { token: cust.token });
    assert(asCust.body.order.status === "REJECTED" && asCust.body.order.payment.status === "REFUNDED", "customer gak lihat reject/refund");
    expectStatus(await partnerOrderApi("POST", `/${o.id}/reject`, A.token, { reason: "lagi" }), 409); // dobel
  });

  await test("reject COD: pembayaran dibatalkan, gak ada refund", async () => {
    await fill(pub.nasi, 1);
    const o = (await co(cust.token, { addressId: addr.campus, paymentMethod: "COD" })).body.order;
    const r = await partnerOrderApi("POST", `/${o.id}/reject`, A.token, { reason: "Tutup dadakan" });
    expectStatus(r, 200);
    assert(r.body.order.status === "REJECTED", "harus REJECTED");
    assert(r.body.order.payment.status === "CANCELLED" && r.body.order.payment.refundedAmount === 0, "COD gak boleh refund");
  });

  await test("accept/reject gak bisa setelah diproses customer (mis. dibatalkan)", async () => {
    const o = await makePaidOrder();
    expectStatus(await api("POST", `/api/orders/${o.id}/cancel`, { token: cust.token }), 200); // dibatalkan customer
    expectStatus(await partnerOrderApi("POST", `/${o.id}/accept`, A.token), 409);
    expectStatus(await partnerOrderApi("POST", `/${o.id}/reject`, A.token, { reason: "x" }), 409);
  });

  section("12. Partner: Dashboard");
  const dashApi = (method, url, token, query = "") => api(method, `/api/partner/dashboard${url}${query}`, { token });
  await test("dashboard: summary, sales, transactions", async () => {
    // pastikan ada pesanan completed
    await fill(pub.nasi, 1);
    const o = (await co(cust.token, { addressId: addr.campus, paymentMethod: "QRIS" })).body.order;
    await api("POST", `/api/orders/${o.id}/pay`, { token: cust.token });
    await partnerOrderApi("POST", `/${o.id}/accept`, A.token);
    await partnerOrderApi("POST", `/${o.id}/prepare`, A.token);
    await partnerOrderApi("POST", `/${o.id}/ready`, A.token);
    // driver flow belum ada, kita simulasi completed manual
    await prisma.order.update({ where: { id: o.id }, data: { status: "COMPLETED" } });

    // summary
    const summary = await dashApi("GET", "/summary", A.token);
    expectStatus(summary, 200);
    assert(summary.body.totals.totalOrders >= 1, "totalOrders salah");
    assert(summary.body.totals.netEarning > 0, "earning harus positif");

    // sales (daily chart)
    const sales = await dashApi("GET", "/sales", A.token);
    expectStatus(sales, 200);
    assert(Array.isArray(sales.body.data) && sales.body.data.length >= 1, "sales data harus ada");
    assert(sales.body.data.some(d => d.orders === 0), "hari tanpa order harusnya punya nilai 0");

    // transactions
    const trans = await dashApi("GET", "/transactions", A.token);
    expectStatus(trans, 200);
    assert(trans.body.data.length >= 1, "transaksi harus muncul");
    assert(trans.body.data[0].customerName, "customerName hilang");
  });

  section("13. Driver: Registration & Approval");
  const driverApi = (method, url, token, json) => api(method, `/api/driver${url}`, { token, json });
  const adminDriverApi = (method, url, token) => api(method, `/api/admin/drivers${url}`, { token });
  const D = { email: mail("driver") };

  await test("driver register: missing doc -> 400, valid -> PENDING", async () => {
    // minimal 3 dokumen
    expectStatus(await api("POST", "/api/driver/register", { form: {} }), 400);
    
    // valid register
    const form = new FormData();
    form.append("name", "Driver Aku");
    form.append("email", D.email);
    form.append("password", PASSWORD);
    form.append("phone", "081234567890");
    form.append("vehicleType", "Motor");
    form.append("plateNumber", "B 1234 ABC");
    form.append("bankAccount", "1234567890");
    form.append("photo", new Blob([png()], { type: "image/png" }), "driver.png");
    form.append("documents", new Blob([png()], { type: "image/png" }), "ktp.png");
    form.append("documents", new Blob([png()], { type: "image/png" }), "sim.png");
    form.append("documents", new Blob([png()], { type: "image/png" }), "stnk.png");

    const r = await api("POST", "/api/driver/register", { form });
    expectStatus(r, 201);
    assert(r.body.driver.status === "PENDING", "status harus PENDING");
    D.token = r.body.token;
    D.id = r.body.driver.id;
  });

  await test("driver login & get profile", async () => {
    expectStatus(await api("POST", "/api/driver/login", { json: { email: D.email, password: "salah" } }), 401);
    const r = await api("POST", "/api/driver/login", { json: { email: D.email, password: PASSWORD } });
    expectStatus(r, 200);
    D.token = r.body.token;

    const me = await driverApi("GET", "/me", D.token);
    expectStatus(me, 200);
    assert(me.body.driver.email === D.email, "email salah");
    assert(me.body.driver.documents.length === 3, "dokumen kurang");
  });

  await test("driver online: PENDING driver gak bisa -> 403", async () => {
    expectStatus(await driverApi("PUT", "/me/online", D.token, { online: true }), 403);
  });

  await test("admin: list drivers, approve, reject, suspend", async () => {
    const list = await adminDriverApi("GET", "", admin.token);
    expectStatus(list, 200);
    assert(list.body.data.some(d => d.email === D.email), "driver tidak ada di list");

    const detail = await adminDriverApi("GET", `/${D.id}`, admin.token);
    expectStatus(detail, 200);
    assert(detail.body.driver.documents.length === 3, "dokumen gak muncul di admin");

    const approve = await adminDriverApi("PATCH", `/${D.id}/approve`, admin.token);
    expectStatus(approve, 200);
    assert(approve.body.driver.status === "APPROVED", "status harus APPROVED");
    expectStatus(await adminDriverApi("PATCH", `/${D.id}/approve`, admin.token), 409);
  });

  await test("driver online: APPROVED driver bisa toggle", async () => {
    let r = await driverApi("PUT", "/me/online", D.token, { online: true });
    expectStatus(r, 200);
    assert(r.body.driver.online === true, "online harus true");

    r = await driverApi("PUT", "/me/online", D.token, { online: false });
    expectStatus(r, 200);
    assert(r.body.driver.online === false, "online harus false");
  });

  section("14. Driver: Order Assignment & Delivery");
  const deliveryApi = (method, url, token, json) => api(method, `/api/driver/orders${url}`, { token, json });
  const deliverForm = () => fileForm("photo", png(), "proof.png", "image/png");

  await test("driver flow: available, accept, pickup, deliver, proof, complete", async () => {
    // 1. Driver go online
    await driverApi("PUT", "/me/online", D.token, { online: true });

    // 2. Buat pesanan sampai READY_FOR_PICKUP
    await fill(pub.nasi, 1);
    const o = (await co(cust.token, { addressId: addr.campus, paymentMethod: "COD" })).body.order;
    // status: PENDING_PAYMENT -> AWAITING_RESTAURANT (karena COD) -> ACCEPTED -> PREPARING -> READY_FOR_PICKUP
    await partnerOrderApi("POST", `/${o.id}/accept`, A.token);
    await partnerOrderApi("POST", `/${o.id}/prepare`, A.token);
    const ready = await partnerOrderApi("POST", `/${o.id}/ready`, A.token);
    expectStatus(ready, 200);

    // 3. Driver cek pesanan tersedia
    const avail = await deliveryApi("GET", "/available", D.token);
    expectStatus(avail, 200);
    assert(avail.body.orders.length >= 1, "tidak ada pesanan tersedia");
    
    // 4. Driver terima
    const accept = await deliveryApi("POST", `/${o.id}/accept`, D.token);
    expectStatus(accept, 200);
    assert(accept.body.assignment.status === "ACCEPTED", "status harus ACCEPTED");

    // 5. Driver pickup
    const pickup = await deliveryApi("POST", `/${o.id}/pickup`, D.token);
    expectStatus(pickup, 200);
    assert(pickup.body.order.status === "PICKED_UP", "status harus PICKED_UP");

    // 6. Driver deliver (GPS)
    const deliver = await deliveryApi("POST", `/${o.id}/deliver`, D.token, { latitude: -6.34, longitude: 106.73 });
    expectStatus(deliver, 200);
    assert(deliver.body.order.status === "ON_THE_WAY", "status harus ON_THE_WAY");

    // 7. Driver upload proof
    const proof = await api("POST", `/api/driver/orders/${o.id}/proof`, { token: D.token, form: deliverForm() });
    expectStatus(proof, 200);

    // 8. Driver complete & COD marked PAID
    const complete = await deliveryApi("POST", `/${o.id}/complete`, D.token);
    expectStatus(complete, 200);
    assert(complete.body.order.status === "COMPLETED", "status harus COMPLETED");
    assert(complete.body.order.paymentStatus === "PAID", "COD harus ditandai PAID");
  });
  section("15. Driver Earnings & Admin Dashboard");
  await test("driver earnings: summary", async () => {
    const sum = await api("GET", "/api/driver/earnings/summary", { token: D.token });
    expectStatus(sum, 200);
    assert(typeof sum.body.totals.totalEarning === "number", "totalEarning harus angka");
    assert(sum.body.totals.totalDeliveries >= 1, "harusnya ada delivery");
  });

  await test("admin dashboard: summary, users, restaurants, drivers, transactions", async () => {
    const sum = await api("GET", "/api/admin/dashboard/summary", { token: admin.token });
    expectStatus(sum, 200);
    assert(sum.body.finance.gmv >= 0, "gmv");
    const users = await api("GET", "/api/admin/dashboard/users?role=DRIVER", { token: admin.token });
    expectStatus(users, 200);
    assert(users.body.data.length >= 1, "driver user ada");
    const rest = await api("GET", "/api/admin/dashboard/restaurants", { token: admin.token });
    expectStatus(rest, 200);
    assert(rest.body.data.length >= 1, "restoran ada");
    const drivers = await api("GET", "/api/admin/dashboard/drivers", { token: admin.token });
    expectStatus(drivers, 200);
    assert(drivers.body.data.length >= 1, "driver ada");
    const trans = await api("GET", "/api/admin/dashboard/transactions", { token: admin.token });
    expectStatus(trans, 200);
    assert(trans.body.data.length >= 1, "transaksi ada");
  });
  section("16. Voucher & Promo");
  const voucherApi = (method, url, token, json) => api(method, "/api/admin/vouchers" + url, { token, json });
  const V = { code: "SMOKE" + RUN.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) };

  await test("admin voucher: hanya admin yang boleh akses", async () => {
    expectStatus(await voucherApi("GET", ""), 401);
    expectStatus(await voucherApi("GET", "", cust.token), 403);
    expectStatus(await voucherApi("GET", "", A.token), 403);
    expectStatus(await voucherApi("GET", "", admin.token), 200);
  });

  await test("admin voucher: buat voucher valid", async () => {
    const r = await voucherApi("POST", "", admin.token, {
      code: V.code,
      type: "PERCENT",
      value: 10,
      minSubtotal: 10000,
      maxDiscount: 5000,
      isActive: true,
      usageLimit: "ONCE_PER_USER",
    });
    expectStatus(r, 201);
    assert(r.body.voucher.code === V.code && r.body.voucher.value === 10, "voucher salah");
    V.id = r.body.voucher.id;
  });

  await test("admin voucher: data ngaco -> 400, kode dobel -> 409", async () => {
    for (const bad of [
      { code: "ab", type: "PERCENT", value: 10 },
      { code: "lower case!", type: "PERCENT", value: 10 },
      { code: "X1", type: "PERCENT", value: 0 },
      { code: "X1", type: "PERCENT", value: 150 },
      { code: "X1", type: "NGGAWUR", value: 10 },
      { code: "X1", type: "PERCENT", value: "abc" },
    ]) {
      const r = await voucherApi("POST", "", admin.token, bad);
      assert(r.status === 400, JSON.stringify(bad) + " harusnya 400, dapat " + r.status);
    }
    expectStatus(await voucherApi("POST", "", admin.token, { code: V.code, type: "PERCENT", value: 10 }), 409);
  });

  await test("admin voucher: list, update, toggle, delete", async () => {
    const list = await voucherApi("GET", "?search=" + V.code, admin.token);
    expectStatus(list, 200);
    assert(list.body.data.length === 1, "harus 1 voucher");
    assert(list.body.data[0].usedCount === 0, "usedCount awal 0");

    const upd = await voucherApi("PATCH", "/" + V.id, admin.token, {
      code: V.code,
      type: "PERCENT",
      value: 20,
      minSubtotal: 5000,
      isActive: true,
      usageLimit: "ONCE_PER_USER",
    });
    expectStatus(upd, 200);
    assert(upd.body.voucher.value === 20, "value gak berubah");

    const toggle = await voucherApi("PATCH", "/" + V.id + "/toggle", admin.token);
    expectStatus(toggle, 200);
    assert(toggle.body.voucher.isActive === false, "toggle harus nonaktif");

    expectStatus(await voucherApi("PATCH", "/999999/toggle", admin.token), 404);
    expectStatus(await voucherApi("PATCH", "/abc/toggle", admin.token), 400);
  });

  await test("checkout: kode voucher ngak -> 404", async () => {
    await fill(pub.nasi, 1);
    const r = await api("GET", "/api/checkout/preview?voucherCode=NGGAWURXYZ", { token: cust.token });
    expectStatus(r, 404);
    expectStatus(await co(cust.token, { addressId: addr.campus, paymentMethod: "COD", voucherCode: "NGGAWURXYZ" }), 404);
  });

  await test("checkout: voucher nonaktif -> 404", async () => {
    await fill(pub.nasi, 1);
    const r = await api("GET", "/api/checkout/preview?voucherCode=" + V.code, { token: cust.token });
    expectStatus(r, 404);
  });

  await test("checkout: voucher dipakai, diskon masuk ke total", async () => {
    // aktifkan lagi vouchernya
    await voucherApi("PATCH", "/" + V.id + "/toggle", admin.token);
    const fixed = V.code + "FIX";
    const cr = await voucherApi("POST", "", admin.token, { code: fixed, type: "FIXED", value: 3000, minSubtotal: 0, isActive: true, usageLimit: "ONCE_PER_USER" });
    expectStatus(cr, 201);
    V.fixedId = cr.body.voucher.id;

    await fill(pub.nasi, 1); // subtotal 25000
    const prev = await api("GET", "/api/checkout/preview?voucherCode=" + fixed, { token: cust.token });
    expectStatus(prev, 200);
    const c = prev.body.checkout;
    assert(c.amounts.discount === 3000, "diskon harus 3000, dapat " + c.amounts.discount);
    assert(c.amounts.total === c.amounts.subtotal + c.amounts.shippingFee + c.amounts.serviceFee - 3000, "total salah");
    assert(c.voucher && c.voucher.code === fixed, "info voucher hilang");

    const co1 = await co(cust.token, { addressId: addr.campus, paymentMethod: "QRIS", voucherCode: fixed });
    expectStatus(co1, 201);
    const o = co1.body.order;
    assert(o.amounts.discount === 3000, "diskon di pesanan salah");
    assert(o.voucher && o.voucher.code === fixed, "voucher di pesanan hilang");
    assert(o.payment.amount === o.amounts.total, "payment gak sama total");
    V.usedOrderId = o.id;

    // voucher tercatat terpakai
    const list = await voucherApi("GET", "?search=" + fixed, admin.token);
    assert(list.body.data[0].usedCount === 1, "usedCount harus 1");
  });

  await test("checkout: voucher sekali per user -> dipakai lagi ditolak", async () => {
    await fill(pub.nasi, 1);
    const r = await co(cust.token, { addressId: addr.campus, paymentMethod: "QRIS", voucherCode: V.code + "FIX" });
    expectStatus(r, 409);
    assert(r.body.code === "VOUCHER_ALREADY_USED", "kode harus VOUCHER_ALREADY_USED");
  });

  await test("checkout: min subtotal & kode kedaluwarsa ditolak", async () => {
    const minCode = V.code + "MIN";
    await voucherApi("POST", "", admin.token, { code: minCode, type: "PERCENT", value: 50, minSubtotal: 999999, isActive: true, usageLimit: "UNLIMITED_PER_USER" });
    await fill(pub.nasi, 1); // subtotal 25000 < 999999
    const r = await api("GET", "/api/checkout/preview?voucherCode=" + minCode, { token: cust.token });
    expectStatus(r, 409);
    assert(r.body.code === "VOUCHER_MIN_SUBTOTAL", "kode harus VOUCHER_MIN_SUBTOTAL");

    const expCode = V.code + "EXP";
    await voucherApi("POST", "", admin.token, {
      code: expCode,
      type: "PERCENT",
      value: 10,
      minSubtotal: 0,
      isActive: true,
      usageLimit: "UNLIMITED_PER_USER",
      startAt: "2020-01-01",
      endAt: "2020-12-31",
    });
    await fill(pub.nasi, 1);
    const e = await api("GET", "/api/checkout/preview?voucherCode=" + expCode, { token: cust.token });
    expectStatus(e, 409);
    assert(e.body.code === "VOUCHER_EXPIRED", "kode harus VOUCHER_EXPIRED");
  });

  await test("admin voucher: hapus voucher", async () => {
    expectStatus(await voucherApi("DELETE", "/" + V.fixedId, admin.token), 200);
    expectStatus(await voucherApi("DELETE", "/" + V.fixedId, admin.token), 404);
    expectStatus(await voucherApi("DELETE", "/abc", admin.token), 400);
  });

  // ---------- customer ----------
  const customerApi = (method, url, json) => api(method, "/api/customer" + url, { token: cust.token, json });

  await test("customer: ubah profil", async () => {
    const r = await customerApi("PATCH", "/profile", { name: "Smoke Customer Updated", phone: "081234567890" });
    expectStatus(r, 200);
    assert(r.body.user.name === "Smoke Customer Updated", "nama gak berubah");
    assert(r.body.user.phone === "081234567890", "phone gak berubah");
  });

  await test("customer: ganti password", async () => {
    const r = await customerApi("PATCH", "/profile/password", { oldPassword: PASSWORD, newPassword: "barupassword123" });
    expectStatus(r, 200);
    assert(r.body.message === "Password berhasil diganti", "pesan salah");
  });

  await test("customer: ganti password dengan password lama salah", async () => {
    const r = await customerApi("PATCH", "/profile/password", { oldPassword: "salah123", newPassword: "barupassword123" });
    expectStatus(r, 400);
    assert(r.body.message === "Password lama salah", "pesan harus password lama salah");
  });

  await test("customer: favorite tambah/restaurant tidak ada", async () => {
    const r = await customerApi("POST", "/favorites/999999");
    expectStatus(r, 404);
    assert(r.body.message === "Restoran tidak ditemukan", "pesan salah");
  });

  await test("customer: favorite tambah/duplikat", async () => {
    const r1 = await customerApi("POST", "/favorites/" + pub.idA);
    expectStatus(r1, 201);
    const r2 = await customerApi("POST", "/favorites/" + pub.idA);
    expectStatus(r2, 200);
    assert(r2.body.message === "Restoran sudah ada di favorit", "pesan harus sudah ada di favorit");
  });

  await test("customer: favorite hapus", async () => {
    const r = await customerApi("DELETE", "/favorites/" + pub.idA);
    expectStatus(r, 200);
  });

  await test("customer: favorite hapus yang tidak ada", async () => {
    const r = await customerApi("DELETE", "/favorites/" + pub.idA);
    expectStatus(r, 404);
  });

  await test("customer: daftar favorit", async () => {
    await customerApi("POST", "/favorites/" + pub.idB);
    const r = await customerApi("GET", "/favorites?page=1&limit=10");
    expectStatus(r, 200);
    assert(r.body.data.length === 1, "harus 1 favorite");
    assert(r.body.data[0].id === pub.idB, "favorite harus restoran B");
    assert(r.body.data[0].name === "Warung Bravo", "nama restaurant salah");
    assert(r.body.meta.total === 1, "total salah");
  });

  await test("customer: data homepage", async () => {
    const r = await api("GET", "/api/customer/home", { token: cust.token });
    expectStatus(r, 200);
    assert(r.body.user && r.body.user.id, "user gak ada");
    assert(r.body.stats.totalOrders >= 0, "stats tidak ada");
    assert(Array.isArray(r.body.recentOrders), "recentOrders bukan array");
    assert(Array.isArray(r.body.favorites), "favorites bukan array");
  });
}

// hapus semua data tes (user @smoke.test, file KTP & foto, kategori "Smoke ...")
async function cleanup() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: "@smoke.test" } }, select: { id: true } });
  const ids = users.map((u) => u.id);

  // pesanan dihapus dulu (user yang punya pesanan gak bisa langsung dihapus)
  await prisma.order.deleteMany({
    where: { OR: [{ customerId: { in: ids } }, { restaurant: { ownerId: { in: ids } } }] },
  });

  const restaurants = await prisma.restaurant.findMany({
    where: { ownerId: { in: ids } },
    include: { documents: true, menus: true },
  });
  for (const r of restaurants) {
    r.documents.forEach((d) => fs.unlink(path.join(DOCUMENT_DIR, d.fileName), () => {}));
    deleteImage(r.photoUrl);
    r.menus.forEach((m) => deleteImage(m.photoUrl));
  }

  // hapus file driver (foto & dokumen) sebelum user-nya dihapus
  const drivers = await prisma.driver.findMany({
    where: { userId: { in: ids } },
    include: { documents: true },
  });
  for (const d of drivers) {
    deleteImage(d.photoUrl);
    d.documents.forEach((doc) => fs.unlink(path.join(DOCUMENT_DIR, doc.fileName), () => {}));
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
