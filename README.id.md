**Bahasa Indonesia** | [English](README.md)

<div align="center">

# 📬 Cloudflare Catch-all Inbox

**Ubah alamat apa pun di domainmu menjadi inbox pribadi yang bisa dicari — ditenagai Cloudflare Email Routing, Workers, dan D1.**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/AtuyNee/cloudflare-catchall-inbox)

[![GitHub stars](https://img.shields.io/github/stars/AtuyNee/cloudflare-catchall-inbox?style=flat-square)](https://github.com/AtuyNee/cloudflare-catchall-inbox/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/AtuyNee/cloudflare-catchall-inbox?style=flat-square)](https://github.com/AtuyNee/cloudflare-catchall-inbox/network/members)
[![GitHub issues](https://img.shields.io/github/issues/AtuyNee/cloudflare-catchall-inbox?style=flat-square)](https://github.com/AtuyNee/cloudflare-catchall-inbox/issues)
[![License: MIT](https://img.shields.io/github/license/AtuyNee/cloudflare-catchall-inbox?style=flat-square)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/AtuyNee/cloudflare-catchall-inbox/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/AtuyNee/cloudflare-catchall-inbox/actions)

![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F6821F?style=flat-square&logo=cloudflare&logoColor=white)
![Cloudflare D1](https://img.shields.io/badge/Cloudflare-D1-F6821F?style=flat-square&logo=cloudflare&logoColor=white)
![Email Routing](https://img.shields.io/badge/Email-Routing-315EFB?style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white)

<img src="docs/preview-desktop.jpg" alt="Pratinjau desktop Catch-all Inbox dengan data contoh sintetis" width="920">

<sub>Pratinjau sintetis dengan data contoh. Tidak ada email asli yang ditampilkan. Bannernya adalah banner personal pengelola — punyamu tinggal pasang berkas, lihat di bawah.</sub>

<p>
<img src="docs/preview-mobile.jpg" alt="Pratinjau mobile Catch-all Inbox dengan data contoh sintetis" width="300">
<img src="docs/preview-desktop-dark.jpg" alt="Pratinjau mode gelap Catch-all Inbox dengan data contoh sintetis" width="560">
</p>

</div>

---

Pakai alamat berbeda untuk setiap layanan — `github@example.com`, `shop@example.com`, `signup@example.com` — dan baca semuanya dari satu inbox web kecil, JSON API, atau CLI yang disertakan. Ini sangat berguna untuk kode verifikasi, alias pendaftaran, dan menjaga alamat kotak surat utamamu tidak tersebar di formulir acak.

> [!IMPORTANT]
> Ini inbox yang **utamanya penerima**. Kirim/balas email bersifat opsional dan tetap mati sampai kamu menghubungkan provider pengiriman (lihat [Kirim & balas email](#️-kirim--balas-email-opsional)); ia bukan pengganti penyedia kotak surat penuh. Siapa pun yang bisa mengirim email ke domain catch-all-mu bisa memasukkan pesan ke dalamnya, jadi lindungi kode aksesnya dan tinjau aturan Email Routing-mu dengan cermat.

## ✨ Fitur

- **Penerimaan catch-all** melalui Cloudflare Email Routing dan handler Worker `email()`.
- **Inbox web** yang disajikan sebagai aset statis dari Worker yang sama, bergaya situs komunitas anime Web 1.0 (modul berborder, margin halaman, warna rata, maskot, counter digit, badge 88x31): pencarian, tab filter alias, salin OTP sekali ketuk dari daftar, muat ulang otomatis yang mempertahankan posisimu, detail mobile layar penuh, mode gelap, pintasan keyboard, pengelolaan token. Bahasa UI-nya Bahasa Indonesia.
- **Render HTML yang lebih aman**: HTML email ditampilkan dalam iframe sandbox tanpa skrip; gambar ditampilkan secara default dengan tombol sembunyikan gambar per email.
- **Kirim & balas opsional** lewat API provider (saat ini Resend): tulis surat, balas sekali klik dengan header threading, folder Terkirim di D1, scope `send` dengan batas alias dan rate limit. Mati sampai kamu memasang secret generik `MAIL_SEND_API_KEY`.
- **JSON API + OpenAPI** untuk mendaftar, mencari, menunggu, membaca, menghapus, dan (bila aktif) mengirim email.
- **Endpoint tunggu long-poll** untuk alur kode verifikasi, plus CLI yang bisa menunggu lebih lama dengan polling.
- **Dua jalur akses**:
  - satu secret Worker `ACCESS_CODE` bersama untuk pemakaian pribadi yang sederhana;
  - token API berscope (`read`, `delete`, `send`, `admin`) dengan pola alias, kedaluwarsa, dan pencabutan.
- **Pembatasan alias** seperti `github.*`, `service@example.com`, `bank@*`, atau `*`.
- **Log audit** untuk pembuatan/pencabutan token, penghapusan email, unduhan lampiran, dan pengiriman.
- **Pembersihan retensi** saat email masuk, dapat diatur dengan `RETENTION_DAYS`.
- **Salinan terusan opsional** ke alamat tujuan terverifikasi dengan `FORWARD_COPY_TO`.
- **Penyimpanan lampiran R2 opsional**. Tanpa R2, metadata lampiran disimpan tetapi isi berkasnya tidak.
- **Tanpa langkah build** untuk UI dan tanpa server database yang harus dioperasikan.

## 🧩 Skill desain disertakan

Bahasa desain anime Web 1.0 UI ini didokumentasikan sebagai skill agen di [`.claude/skills/retro-web1-anime-ux/SKILL.md`](.claude/skills/retro-web1-anime-ux/SKILL.md) — border play datar, margin halaman, tanpa emboss, warna stabil, esensi moe, UX bernilai tinggi, dengan VNDB/nyaa/4chan/Discuz/moe-desktop sebagai referensi. Arahkan Claude Code (atau agen apa pun yang mengenal SKILL.md) ke sana untuk menata ulang inbox atau membangun halaman saudara dalam bahasa yang sama.

## 🎨 Jadikan milikmu: banner

Tidak perlu mengedit kode. Judul situs, teks pembuka, dan placeholder otomatis mengikuti `MAIL_DOMAIN`-mu. Untuk banner, masuk dengan kode aksesmu, buka menu pengaturan, lalu unggah gambar (1600×400, 4:1, WebP/PNG/JPG, maks 512 KB) di bagian **Banner personal** — tersimpan di D1 dan langsung tampil tanpa deploy ulang. Menghapusnya juga satu klik di tempat yang sama. (Berkas statis `public/banner.webp` tetap didukung sebagai cadangan.) Tanpa banner, slotnya menghapus dirinya sendiri dan header hanya berisi judul situs.

## 🏗️ Arsitektur

```mermaid
flowchart LR
    Sender["Pengirim apa pun"] -->|"SMTP"| Routing["Cloudflare Email Routing<br/>aturan catch-all"]
    Routing --> Worker["Handler Worker email()"]
    Worker --> Parse["Parser postal-mime"]
    Parse --> D1[("D1<br/>emails · tokens · audit")]
    Parse -.->|"opsional"| R2[("R2<br/>isi lampiran")]
    Worker -.->|"salinan terusan opsional"| Forward["Tujuan terverifikasi"]

    Browser["Inbox web"] --> API["API Worker fetch()"]
    CLI["CLI / skrip / agen AI"] --> API
    API --> D1
    API -.-> R2
    API -.->|"kirim/balas opsional"| Provider["API provider pengiriman<br/>(Resend)"]
```

Worker-nya punya dua titik masuk:

- `email(message, env)` menerima email yang diarahkan, menguraikannya, menyimpan teks/HTML/header dan metadata lampiran di D1, secara opsional menyimpan isi lampiran di R2, dan secara opsional meneruskan salinannya.
- `fetch(request, env)` menyajikan inbox statis dan JSON API `/api/*`. Bila provider pengiriman terkonfigurasi, ia juga mengirim/membalas lewat API provider dan menyimpan email terkirim di D1.

## 🚀 Mulai cepat: Deploy ke Cloudflare

Kamu butuh:

- akun Cloudflare;
- domain/zone di akun itu untuk Email Routing;
- akun GitHub atau GitLab untuk repository yang dibuatkan Cloudflare untukmu.

1. Klik **Deploy to Cloudflare** di atas.
2. Di halaman setup, pilih nama repository dan Worker.
3. Isi nilai yang diminta:
   - `ACCESS_CODE`: secret acak panjang yang kamu buat sendiri, misalnya dengan `openssl rand -hex 32`. Ini disimpan sebagai secret Worker; jangan di-commit.
   - `MAIL_DOMAIN`: domainmu, misalnya `example.com`.
   - `ACCESS_CODE_SCOPES`: biasanya `read,delete,admin` untuk kode bersamamu sendiri.
   - `FORWARD_COPY_TO`: alamat tujuan terverifikasi opsional, atau kosongkan saja.
4. Deploy. Cloudflare menyediakan database D1 dari `wrangler.toml`, memperbarui ID database placeholder di repository barumu, dan skrip `deploy` menerapkan migrasi D1 sebelum men-deploy Worker.
5. Buka URL Worker yang ter-deploy dan masuk dengan `ACCESS_CODE`-mu.
6. Selesaikan langkah Email Routing di bawah. **Tombol deploy tidak mengonfigurasi Email Routing atau domain kustom untukmu.**

## 📥 Konfigurasi catch-all Email Routing

Lakukan ini hanya setelah Worker dan database D1 berhasil ter-deploy. Jika domainnya sudah menerima email, tinjau dulu record MX dan aturan routing yang ada agar pengiriman saat ini tidak rusak.

1. Di dashboard Cloudflare, buka zone domainmu.
2. Pergi ke **Email → Email Routing** dan aktifkan bila perlu. Cloudflare akan memintamu menambah/mengonfirmasi record MX dan SPF yang diperlukan.
3. Jika kamu memakai `FORWARD_COPY_TO`, tambahkan dan verifikasi dulu alamat tujuan itu di alamat tujuan Email Routing.
4. Buka **Email Routing → Routing rules**.
5. Edit aturan **Catch-all address**:
   - Action: **Send to a Worker**
   - Destination: Worker proyek ini, biasanya `cloudflare-catchall-inbox`
   - Aktifkan aturannya.
6. Kirim pesan uji ke alias unik seperti `test-1234@example.com`.
7. Buka inbox web atau jalankan perintah CLI `list` dan pastikan pesannya sampai.

Aturan routing spesifik dievaluasi sebelum aturan catch-all, jadi pertahankan aturan per alamat yang masih kamu butuhkan.

### Domain kustom untuk UI inbox

Worker tersedia di URL `workers.dev`-nya secara default. Untuk memakai hostname seperti `inbox.example.com`:

1. Buka **Workers & Pages → Worker-mu → Settings → Domains & Routes**.
2. Tambahkan domain kustom, misalnya `inbox.example.com`.
3. Tunggu Cloudflare membuat record DNS dan sertifikatnya.
4. Pakai URL itu sebagai `INBOX_URL` untuk CLI/API.

## 🛠️ Setup manual dengan Wrangler

```bash
git clone https://github.com/AtuyNee/cloudflare-catchall-inbox.git
cd cloudflare-catchall-inbox
npm ci
```

Buat database D1 dan salin ID-nya ke `wrangler.toml`:

```bash
npx wrangler d1 create cloudflare-catchall-inbox
# Edit wrangler.toml: ganti REPLACE_WITH_D1_DATABASE_ID
```

Atur kode akses bersama sebagai secret Worker:

```bash
npx wrangler secret put ACCESS_CODE
```

Lalu terapkan migrasi dan deploy:

```bash
npm run deploy
```

`npm run deploy` menjalankan `wrangler d1 migrations apply DB --remote` dulu, lalu `wrangler deploy`. Perintah migrasinya merujuk **nama binding** (`DB`), jadi tetap bekerja jika kamu mengganti nama database saat setup sekali klik.

### Pengembangan lokal

```bash
cp .dev.vars.example .dev.vars
# Edit .dev.vars dan atur ACCESS_CODE lokal. Jangan pernah commit .dev.vars.
npm run db:migrate:local
npm run dev
```

Jalankan pemeriksaan dan test:

```bash
npm run check
```

## ⚙️ Konfigurasi

### Variabel Worker

| Nama | Default | Kegunaan |
| --- | --- | --- |
| `MAIL_DOMAIN` | `example.com` | Domain yang ditampilkan di UI dan dikembalikan `/api/health`. Atur ke domain catch-all-mu. |
| `MAX_EMAIL_BYTES` | `10485760` | Tolak pesan masuk yang lebih besar dari jumlah byte ini. |
| `RETENTION_DAYS` | `90` | Hapus email yang lebih tua dari ini saat email masuk. Atur `0` untuk mematikan pembersihan retensi. |
| `ACCESS_CODE_SCOPES` | `read,delete,admin` | Scope yang diberikan ke `ACCESS_CODE` bersama. |
| `FORWARD_COPY_TO` | kosong | Alamat tujuan terverifikasi opsional yang juga menerima salinan terusan. |
| `MAIL_SEND_PROVIDER` | `resend` | Adapter provider pengiriman untuk fitur kirim/balas opsional. Baru `resend` yang terimplementasi; nilai tak dikenal membuat pengiriman mati dengan `503 send_provider_unsupported`. |

### Secret

| Nama | Wajib | Kegunaan |
| --- | --- | --- |
| `ACCESS_CODE` | Ya, untuk login kode bersama | Kode acak panjang yang disimpan sebagai secret Worker. Siapa pun yang memilikinya menerima scope yang dikonfigurasi. |
| `MAIL_SEND_API_KEY` | Tidak | API key generik provider pengiriman yang dipilih `MAIL_SEND_PROVIDER`. Tanpanya, pengiriman nonaktif. `RESEND_API_KEY` diterima sebagai nama fallback khusus Resend. |

Atur atau rotasi dengan:

```bash
npx wrangler secret put ACCESS_CODE
```

Merotasi `ACCESS_CODE` langsung mencabut kode bersama lama untuk semua orang. Token API berscope yang disimpan di D1 terpisah dan tetap berlaku sampai kedaluwarsa atau dicabut.

### Lampiran R2 opsional

Secara default, **metadata** lampiran disimpan di D1, tetapi **isi** lampiran tidak disimpan dan unduhan mengembalikan `not_stored`.

Untuk menyimpan isinya:

1. Buat bucket R2.
2. Hapus komentar blok `[[r2_buckets]]` di `wrangler.toml` dan atur `bucket_name`.
3. Deploy ulang.

Hanya lampiran yang diterima setelah R2 aktif yang isinya bisa diunduh.

## ✉️ Kirim & balas email (opsional)

Menerima email langsung jalan. **Mengirim bersifat opt-in**: hubungkan provider pengiriman email dan inbox menjadi dua arah — tombol **[tulis]**, tombol **[balas]** di setiap email dengan penerima/subjek/pengirim terisi otomatis plus header threading yang benar, dan folder **Terkirim** yang tersimpan di D1. Balasan atas email yang kamu kirim masuk lagi ke inbox catch-all yang sama.

Provider dipilih lewat variabel `MAIL_SEND_PROVIDER` dan API key-nya disimpan di satu secret Worker **generik**, `MAIL_SEND_API_KEY`, supaya nama secret tidak terikat satu layanan. Yang sudah terimplementasi: **Resend**. Bila `MAIL_SEND_PROVIDER` menyebut provider yang belum ada adapternya, pengiriman tetap mati dan API menjawab `503 send_provider_unsupported`, bukan gagal diam-diam.

> [!NOTE]
> Tanpa secret itu, pengiriman nonaktif total: tidak ada UI tulis/balas/Terkirim, dan `POST /api/send` menjawab `503 send_not_configured`. Hal lain tidak berubah.

### Langkah 1 — Buat akun provider dan verifikasi domain pengirim

Contoh memakai Resend:

1. Buat akun [Resend](https://resend.com) (tier gratis cukup untuk pemakaian pribadi) dan tambahkan domainmu di **Domains → Add Domain**. Pakai domain yang sama dengan `MAIL_DOMAIN`.
2. Resend menampilkan record DNS yang harus ditambahkan di DNS Cloudflare zone-mu — biasanya record TXT **DKIM** (`resend._domainkey`), plus record CNAME terkait SPF untuk return path (misalnya `send` dan subdomain return-path/tracking). Salin nilai persis yang diberikan Resend; nilainya berbeda per akun dan region.
3. Tambahkan record TXT **DMARC** bila belum punya, mulai dari mode pemantauan:
   - Nama: `_dmarc`
   - Nilai: `v=DMARC1; p=none;`
4. Tunggu sampai Resend menandai domain **Verified** (biasanya beberapa menit).

> [!WARNING]
> Jangan sentuh record MX root atau record TXT SPF root yang dipasang Cloudflare Email Routing — itu yang menjaga penerimaan tetap jalan. Record pengiriman berada di subdomain (`resend._domainkey`, `send`, …) dan hidup berdampingan dengan Email Routing. Bila sudah punya record DMARC, pertahankan; jangan tambah yang kedua.

### Langkah 2 — Buat API key khusus kirim

Di Resend, buka **API Keys → Create API Key**:

- Izin: **Sending access** (bukan Full access).
- Pembatasan domain: hanya domain terverifikasimu.

Salin key saat ditampilkan — hanya muncul sekali. Jangan pernah menempelnya ke repository ini, issue, atau chat.

### Langkah 3 — Pasang key di Worker

Jalur dashboard: **Cloudflare → Workers & Pages → Worker-mu → Settings → Variables and Secrets → Add**:

1. Tipe: **Secret** (bukan Text/plaintext).
2. Nama: `MAIL_SEND_API_KEY`
3. Nilai: API key provider dari langkah 2.
4. Simpan / deploy.

Opsional, atur juga variabel biasa `MAIL_SEND_PROVIDER` (default `resend`). Untuk kompatibilitas, secret bernama `RESEND_API_KEY` diterima sebagai fallback khusus provider Resend, tetapi nama generik disarankan agar ganti provider nanti tidak perlu mengganti nama secret.

Lewat Wrangler:

```bash
npx wrangler secret put MAIL_SEND_API_KEY
```

### Langkah 4 — Verifikasi aktif dan kirim tes pertama

Cek konfigurasi lewat API:

```bash
curl -H "Authorization: Bearer $INBOX_CODE" "$INBOX_URL/api/me"
```

Harus terlihat `"send_configured": true`, `"can_send": true` (untuk token berscope `send` atau `admin`), dan `"send_provider": "resend"`. Lalu muat ulang inbox web: tombol **[tulis]**, tab **Terkirim**, dan tombol **[balas]** akan muncul.

Kirim tes pertama **ke alias di domainmu sendiri** (misalnya `tes@example.com`) dari formulir tulis, lalu pastikan email itu muncul di folder Terkirim dan di kotak masuk, dengan DKIM/SPF/DMARC pass pada header yang diterima.

### Siapa boleh mengirim: scope `send`

- Mengirim butuh scope **`send`** (`admin` mencakupnya). Token lama yang hanya `read` tidak bisa mengirim.
- Alamat pengirim harus di `MAIL_DOMAIN` **dan** cocok pola alias token, jadi token terbatas `github.*` hanya bisa mengirim sebagai `github.*@example.com`.
- Rate limit: **20 kirim/jam dan 90/hari per token**, sengaja di bawah kuota tier gratis umumnya. Kelebihan kirim menjawab `429 send_rate_limited`.
- Setiap pengiriman dicatat di log audit (`email.send`) dan disimpan di folder Terkirim, termasuk isi surat. Saat ini plain text saja: belum ada HTML, lampiran, CC/BCC, atau draf di server.
- `ACCESS_CODE` bersama dengan scope default bisa mengirim sebagai **alias apa pun**. Bila kode itu dibagikan ke orang lain atau agen, lebih baik beri mereka token `send` terbatas alias terpisah (lihat [Model akses](#-model-akses)).

Membuat token kirim terbatas alias:

```bash
curl -X POST "$INBOX_URL/api/tokens" \
  -H "Authorization: Bearer $INBOX_CODE" \
  -H "content-type: application/json" \
  -d '{
    "name": "AI agent sender",
    "scopes": ["read", "send"],
    "alias_patterns": ["github.*"],
    "expires_in_days": 30
  }'
```

### Mengirim lewat API

Surat baru (`from_alias` dilengkapi `@MAIL_DOMAIN`; maks. 5 penerima, subjek ≤ 200 karakter, isi ≤ 50.000 karakter):

```bash
curl -X POST "$INBOX_URL/api/send" \
  -H "Authorization: Bearer $INBOX_CODE" \
  -H "content-type: application/json" \
  -d '{
    "from_alias": "github.service",
    "to": "person@example.org",
    "subject": "Halo",
    "text": "Isi surat"
  }'
```

Membalas email yang diterima — penerima, subjek `Re:`, alias pengirim, dan header threading `In-Reply-To`/`References` terisi dari email asal; field apa pun yang kamu kirim menimpa default-nya:

```bash
curl -X POST "$INBOX_URL/api/send" \
  -H "Authorization: Bearer $INBOX_CODE" \
  -H "content-type: application/json" \
  -d '{
    "in_reply_to_email_id": "<id-dari-GET-/api/emails>",
    "text": "Terima kasih sudah menulis — ini balasanku."
  }'
```

Email terkirim bisa dibaca lewat `GET /api/sent` dan `GET /api/sent/:id` (scope `read` atau `send`, pola alias berlaku pada alamat pengirim). Respons `201` berarti provider menerima suratnya; itu bukan bukti penerima sudah membacanya.

### Reputasi domain baru: wajar bila awalnya masuk spam

Domain pengirim yang benar-benar baru **belum punya reputasi**, jadi email awal — terutama pesan tes yang sangat pendek, atau salinan yang diteruskan lagi ke Gmail — bisa masuk spam meski DKIM/SPF/DMARC semuanya pass. Itu normal dan biasanya membaik seiring kamu mengirim email sungguhan dan dibalas. Bantu prosesnya:

- Tandai email tesmu **“Bukan spam”** di kotak surat penerima dan balas sekali, membuat thread dua arah.
- Mulai dari pesan sungguhan yang substantif ke orang yang memang menantikannya; hindari kiriman massal atau identik.
- Jaga volume tetap rendah di awal; rate limit bawaan sudah membantu.
- Setelah beberapa minggu pengiriman bersih, pertimbangkan memperketat DMARC dari `p=none` ke `p=quarantine`.

## 🔑 Model akses

### Kode akses bersama

Jalur paling sederhana adalah satu secret `ACCESS_CODE`. Ia bisa dipakai di UI web, sebagai `Authorization: Bearer <code>`, sebagai `x-access-code`, atau lewat variabel environment CLI `INBOX_CODE`.

Ini nyaman, tetapi perlakukan seperti kata sandi. Jika scope defaultnya mencakup `admin`, siapa pun yang punya kodenya bisa membuat/mencabut token dan membaca/menghapus semua email.

### Token API berscope

Untuk teman, skrip, atau agen AI, buat token terpisah dari panel admin UI web atau API. Token mendukung:

- scope: `read`, `delete`, `send`, `admin` (`admin` mencakup yang lain; `send` diperlukan untuk kirim/balas bila provider terkonfigurasi);
- pola alias: `*`, `*@*`, `*@example.com`, `service@*`, `service@example.com`, `github.*`, atau local part persis;
- kedaluwarsa opsional;
- pencabutan;
- pelacakan terakhir dipakai.

Hanya hash SHA-256 setiap token yang disimpan di D1. Token plaintext ditampilkan sekali saat pembuatan.

### Bootstrap token admin sebagai gantinya

Jika kamu tidak ingin memakai kode akses bersama, kamu bisa mem-bootstrap token admin langsung ke D1:

```bash
npm run bootstrap:admin -- "Admin"
npx wrangler d1 execute DB --remote --file=.secrets/bootstrap-admin.sql
```

Skripnya menulis token plaintext dan berkas SQL hash di `.secrets/` dengan mode `600` dan tidak mencetak tokennya. Simpan tokennya di pengelola kata sandi, lalu hapus `.secrets/`.

## 💻 CLI

CLI butuh URL inbox dan kode/tokenmu:

```bash
export INBOX_URL=https://inbox.example.com
export INBOX_CODE='your-access-code-or-token'

node scripts/inbox.mjs health
node scripts/inbox.mjs me
node scripts/inbox.mjs list --receiver service@example.com --limit 20
node scripts/inbox.mjs search verification --sender github.com
node scripts/inbox.mjs wait --receiver service@example.com --timeout 180
node scripts/inbox.mjs get <email-id>
node scripts/inbox.mjs delete <email-id>
node scripts/inbox.mjs tokens
```

`wait` berulang kali memanggil endpoint long-poll API sampai email yang cocok tiba atau timeout-nya habis. Outputnya JSON, jadi enak digabung dengan `jq` dan otomasi.

## 🔌 Ringkasan API

Base URL: URL Worker-mu, misalnya `https://inbox.example.com`.

Autentikasi: `Authorization: Bearer <ACCESS_CODE-atau-token>` atau `x-access-code: <code>`.

| Method | Endpoint | Scope | Deskripsi |
| --- | --- | --- | --- |
| `GET` | `/api/health` | publik | Pemeriksaan kesehatan dan domain email terkonfigurasi |
| `GET` | `/api/openapi.json` | publik | Dokumen OpenAPI |
| `GET` | `/api/me` | token apa pun | Identitas token saat ini, scope, pola alias, dan konfigurasi kirim (`send_configured`, `can_send`, `send_provider`) |
| `GET` | `/api/emails` | `read` | Daftar/cari email. Query: `q`, `receiver`, `sender`, `since`, `before`, `limit` |
| `GET` | `/api/emails/wait` | `read` | Long-poll sampai 25 detik untuk email yang cocok |
| `GET` | `/api/emails/:id` | `read` | Detail email lengkap dan metadata lampiran |
| `DELETE` | `/api/emails/:id` | `delete` | Hapus email dan objek lampiran tersimpan |
| `GET` | `/api/attachments/:id/download` | `read` | Unduh isi lampiran bila penyimpanan R2 aktif |
| `GET` | `/api/tokens` | `admin` | Daftar metadata token |
| `POST` | `/api/tokens` | `admin` | Buat token berscope; plaintext ditampilkan sekali |
| `DELETE` | `/api/tokens/:id` | `admin` | Cabut token |
| `GET` | `/api/audit` | `admin` | Entri log audit terbaru |
| `POST` | `/api/send` | `send` | Kirim atau balas (`in_reply_to_email_id`); `503 send_not_configured` bila key provider belum dipasang |
| `GET` | `/api/sent` | `read`/`send` | Daftar/cari email terkirim |
| `GET` | `/api/sent/:id` | `read`/`send` | Detail email terkirim |

Contoh:

```bash
curl -H "Authorization: Bearer $INBOX_CODE" \
  "$INBOX_URL/api/emails?receiver=service@example.com&limit=20"
```

Buat token read-only yang dibatasi alias:

```bash
curl -X POST "$INBOX_URL/api/tokens" \
  -H "Authorization: Bearer $INBOX_CODE" \
  -H "content-type: application/json" \
  -d '{
    "name": "AI agent",
    "scopes": ["read"],
    "alias_patterns": ["github.*"],
    "expires_in_days": 30
  }'
```

## 🔐 Keamanan dan privasi

- **Isi email tinggal di D1.** Lindungi akun Cloudflare-mu dengan MFA dan batasi akses dashboard.
- **Kode bersama itu berkuasa besar.** Utamakan token berscope, terbatas alias, dan berkedaluwarsa untuk orang lain dan otomasi. Bila pengiriman aktif dan scope-nya default, siapa pun yang memegang kode bersama juga bisa **mengirim sebagai alias apa pun** di domainmu — beri token `send` terbatas alias saja, dan perlakukan API key provider seperti kata sandi (khusus kirim, terbatas domain).
- **Token di-hash saat disimpan.** Token API plaintext ditampilkan sekali; simpan di pengelola kata sandi atau pengelola secret.
- **UI menyimpan token di `sessionStorage` secara default**, jadi hilang saat tab ditutup; opsi "simpan di perangkat ini" pada formulir masuk beralih ke `localStorage` demi kenyamanan di perangkat sendiri.
- **HTML email di-sandbox** (tanpa skrip). Gambar eksternal tampil secara default, artinya tracking pixel pengirim ikut termuat; tiap email punya tombol sembunyikan gambar bila kamu memilih tidak memuatnya.
- **Tidak ada CORS yang diaktifkan.** Panggil API dari CLI/server, bukan dari situs publik dengan token tertanam.
- **Rate limiting sengaja sederhana** di Worker. Untuk deployment yang menghadap publik, pertimbangkan aturan WAF/rate-limiting Cloudflare untuk `/api/*`.
- **Catch-all berarti catch-all.** Spam dan email salah alamat juga akan tiba. Pembersihan retensi membantu, tetapi ini bukan kotak surat terfilter spam.
- **Salinan terusan meninggalkan Worker.** Atur `FORWARD_COPY_TO` hanya ke tujuan terverifikasi yang kamu kendalikan.
- **Log audit tidak menyimpan isi email atau plaintext token**, tetapi menyimpan metadata aktor, alamat IP, dan user agent untuk tindakan teraudit.

## 💾 Backup dan setup ulang

Repository ini adalah template yang bisa dipakai ulang: kode, UI, CLI, migrasi D1, dan bentuk konfigurasinya. Ia sengaja **tidak** memuat ID database live, kode akses, token, alamat terusan, atau data email apa pun.

Untuk membuat ulang sistemnya di akun/domain baru:

1. Deploy dengan tombol atau Wrangler.
2. Atur `ACCESS_CODE` baru.
3. Konfigurasi catch-all Email Routing ke Worker baru.
4. Tambahkan domain kustom bila diinginkan.
5. Buat ulang token berscope seperlunya.

Data emailnya sendiri tidak ada di Git. Jika inbox-nya jadi penting, ekspor/backup D1 sesuai jadwalmu sendiri dan uji pemulihannya. Jangan backup token plaintext.

## ❓ Pemecahan masalah

### Worker ter-deploy, tetapi tidak ada email yang tiba

- Pastikan Email Routing aktif di zone yang benar.
- Pastikan action aturan catch-all adalah **Send to a Worker** dan menunjuk ke Worker ini.
- Periksa record MX/SPF yang diminta Cloudflare ada dan tidak bentrok dengan penyedia email lain.
- Kirim ke alias unik dan periksa log/observability Worker untuk handler `email()`.
- Ingat: aturan routing spesifik berjalan sebelum catch-all.

### Login bilang tokennya tidak valid

- Pastikan kamu memakai secret `ACCESS_CODE` saat ini atau token API yang belum kedaluwarsa dan belum dicabut.
- Jika kamu merotasi `ACCESS_CODE`, sesi kode bersama lama berhenti bekerja.
- Untuk token berscope, periksa pola aliasnya: token yang valid pun bisa melihat nol email jika aliasnya tidak cocok.

### API mengembalikan `401` atau `403`

- `401`: kode atau token hilang/tidak valid/kedaluwarsa/dicabut.
- `403`: tokennya tidak punya scope yang diperlukan, misalnya mencoba menghapus dengan token `read`.

### Unduhan lampiran bilang `not_stored`

R2 belum aktif saat emailnya tiba, jadi hanya metadata yang disimpan. Aktifkan binding R2 dan deploy ulang; lampiran berikutnya akan disimpan.

### Tabel D1 hilang / error migrasi

Jalankan migrasi terhadap binding-nya:

```bash
npm run db:migrate:remote
```

Untuk deploy manual, pastikan `database_id` di `wrangler.toml` adalah ID D1 asli, bukan placeholder.

### Tombol tulis/balas tidak muncul, atau kirim mengembalikan `503`

- `send_not_configured`: secret `MAIL_SEND_API_KEY` belum dipasang di Worker (atau terpasang sebagai Text/plaintext, bukan Secret). Lihat [Kirim & balas email](#️-kirim--balas-email-opsional) langkah 3, lalu cek `/api/me`.
- `send_provider_unsupported`: `MAIL_SEND_PROVIDER` menyebut provider yang belum ada adapternya. Pakai `resend`.
- Tombol tersembunyi padahal `send_configured` true: tokenmu tidak punya scope `send`/`admin` (`can_send` akan false).

### Email terkirim masuk folder spam penerima

Periksa dulu DKIM/SPF/DMARC pass pada header yang diterima. Bila pass, biasanya itu reputasi domain baru — lihat [Reputasi domain baru](#reputasi-domain-baru-wajar-bila-awalnya-masuk-spam). Tandai email tes “Bukan spam”, balas email itu, dan naikkan volume bertahap.

### Saya mengganti `MAIL_DOMAIN`, tetapi routing masih memakai domain lama

`MAIL_DOMAIN` hanya label/nilai konfigurasi untuk UI dan endpoint health. Pengiriman sebenarnya dikendalikan aturan Email Routing di setiap zone Cloudflare.

## 🗂️ Struktur proyek

```text
.
├── public/                 # Inbox web statis
│   ├── index.html
│   ├── app.js
│   ├── styles.css
│   └── banner.webp         # Banner personal opsional (1600x400), tidak disertakan
├── src/index.js            # API Worker fetch() + handler email()
├── migrations/             # Skema D1 (inbox + terkirim opsional)
├── scripts/
│   ├── inbox.mjs           # Klien CLI
│   └── bootstrap-admin.mjs # Bootstrap token admin opsional
├── test/                   # Suite test Node dengan D1 palsu
├── docs/                   # Pratinjau README sintetis
├── wrangler.toml           # Konfigurasi tombol deploy / Wrangler
└── .dev.vars.example       # Nama secret untuk prompt deploy/dev lokal
```

## 🤝 Berkontribusi

Issue dan pull request diterima. Jalankan `npm run check` dan jangan pernah menyertakan kode akses asli, token, isi email, ID database live, atau domain pribadi di issue, test, atau commit. Lihat [CONTRIBUTING.md](CONTRIBUTING.md) dan [SECURITY.md](SECURITY.md).

## 📄 Lisensi

MIT © AtuyNee. Lihat [LICENSE](LICENSE).
