<p align="center"><img src="brand/logo.svg" alt="Logo Selaras" width="88"></p>

<h1 align="center">Selaras</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Celo-mainnet%2042220-2f9e44" alt="Celo mainnet 42220">
  <img src="https://img.shields.io/badge/trek-Agent%20Vault-181818" alt="Trek Agent Vault">
  <img src="https://img.shields.io/badge/lesen-MIT-181818" alt="Lesen MIT">
</p>

<p align="center"><a href="https://selaras.sasateguh.com/ms/cuba">Demo langsung: cuba satu larian</a> · <a href="https://cdn.jsdelivr.net/gh/aimanmalib/selaras@9f5ec1d101cee2a6c281160a49e92e65f809ed6d/video/demo.mp4">▶ Video (82 s)</a> · Oleh Aiman Malib · <a href="README.md">English</a></p>

Selaras ialah ejen yang memastikan laman web kedai kecil seiring dengan apa yang kedai itu umumkan di Instagram. Ejen membeli satu
bacaan profil Instagram kedai melalui x402 di Celo, mencadangkan notis untuk laman, dan selepas pemilik meluluskannya, log masuk ke
admin laman melalui Agent Vault untuk menyimpan perubahan itu. Ejen tidak pernah melihat kata laluan, dan belanjanya kekal dalam
peraturan yang ditetapkan dalam Agent Vault.

Ini entri untuk **Agents Open for Business** (Loops House × Celo), dalam **trek Agent Vault**.

<p align="center"><img src="docs/screens/cuba-desktop.png" alt="Halaman cuba: satu larian di kedai contoh, langkah demi langkah" width="900"></p>

## Bukti sekilas

Setakat 6 Disember 2026. Baris bertulis "Belum direkod" kekal begitu sehingga buktinya wujud; tiada apa di sini ramalan.

| Syarat trek | Bukti |
|---|---|
| T1: log masuk ke laman web biasa melalui Agent Vault | Direkod 6 Dis 2026 pada kedai contoh: log masuk dengan token peti dan menyimpan notis ([rekod sesi](docs/proof/sesi/2026-12-06T05-46-40-763Z-contoh-tulis.json)) |
| T2: bayaran x402 melalui fasilitator Celo, di mainnet | Direkod 6 Dis 2026: USD 0.005 USDT dari dompet ejen Agent Vault untuk satu bacaan Instagram, diselesaikan fasilitator x402 Celo ([0xe90ce5c7…](https://celoscan.io/tx/0xe90ce5c73a962b22bc5b8691801e2631627cb37ea1f72f47d9db7813348e3d82)); `npm run verify` PASS |
| T3: had perbelanjaan Agent Vault, dan apa berlaku bila ia dicapai | Direkod 6 Dis 2026, 19:05 UTC. Agent Vault menolak bayaran USD 0.019 dengan `limit_reached` (had setiap bayaran, [jawapannya](docs/proof/had/2026-12-06T19-05-38-459Z.json)) dan menahan bayaran kepada penjual yang belum saya luluskan (HTTP 202 pending, [jawapannya](docs/proof/had/2026-12-06T19-05-13-359Z.json)). Tiada apa dibayar: dompet memegang 0.488 USDT [sebelum](docs/proof/had/2026-12-06T19-04-46Z-sebelum.json) dan [selepas](docs/proof/had/2026-12-06T19-05-46Z-selepas.json). Bacaan USD 0.007 sebelum itu lulus di bawah had yang sama ([0x4973727f…](https://celoscan.io/tx/0x4973727fa4a610930435743fc02cd2f08d3261c04c051af80e02f10d35c5cfec)); ditunjukkan dalam video demo dari 0:48. |
| T4: ejen tidak pernah melihat kata laluan atau nombor kad | Ujian kontrak: [test/tiada-rahsia.test.ts](test/tiada-rahsia.test.ts); dalam sesi hidup skrin menjadi hitam selepas peti mengisi log masuk ([rekod](docs/proof/sesi/2026-12-06T05-46-40-763Z-contoh-tulis.json)); ditunjukkan dalam video demo dari 0:31. |
| T5: identiti ERC-8004 dari dompet ejen | Ejen #10279, didaftar 6 Dis 2026 dari dompet ejen dengan tag atribusi ([0x2dee572a…](https://celoscan.io/tx/0x2dee572a560781af60dc20ad29450217a07cd398f081e916ff66135da80e5a78)); `npm run verify` PASS |
| T6: pos X awam oleh ahli pasukan | Direkod 6 Dis 2026: [pos di X](https://x.com/aimanmalib_/status/2129553945974673600) dengan klip dan pautan repo |

`npm run verify` menyemak baris-baris ini terus di Celo mainnet: ia mencetak `PASS`, `FAIL` atau `PENDING` bagi identiti dan bagi
setiap transaksi yang tersenarai dalam `docs/proof/rantaian.json`.

## Pengguna bernama, kerjanya, dan apa yang dijimatkan

Pengguna pertama ialah saya, Aiman Malib. Saya menjalankan Sasa Teguh, studio web kecil di Malaysia, dan saya menjaga laman web kedai kecil.

Kerjanya: bila kedai mengumumkan sesuatu di Instagram, seperti "tutup hari Jumaat" atau "waktu Raya", notis yang sama masuk ke laman webnya.

Apa yang dijimatkan: dengan tangan, satu perubahan ialah enam langkah. Log masuk ke admin, buka tab, taip notis dalam Bahasa Melayu, taip dalam Bahasa Inggeris, simpan, semak halaman awam. Pada 6 Disember 2026, lima larian berturut-turut membuat enam langkah itu melalui Agent Vault dalam 12 hingga 15 saat setiap satu ([rekod](docs/proof/cuba/berturut.json)).

Apa yang belum: setiap larian setakat ini pada kedai contoh yang saya bina untuk entri ini. Tiada kedai klien memakai Selaras, dan tiada siapa membayar untuknya.

## Masalahnya

Sebuah restoran mengepos "tutup hari Isnin kerana majlis keluarga" di Instagram. Pelanggan yang mencari di web sampai ke laman
restoran itu sendiri, yang masih menunjukkan waktu biasa, lalu tiba di pintu yang berkunci. Pemilik sudah mengumumkannya sekali,
di saluran yang dia guna setiap hari; mengemas kini laman ialah kerja kedua yang mudah terlupa. Kami tidak memetik angka berapa
kerap ini berlaku sehingga lejar mengukurnya ([docs/TEST-RESULTS.md](docs/TEST-RESULTS.md)).

## Untuk siapa

Kedai kecil yang lamannya dijaga oleh studio web, seperti studio pembina di Malaysia. Belum ada pengguna luar: pembina ialah
satu-satunya pengguna. Demo awam memakai **Warung Contoh**, kedai contoh yang dihidangkan oleh aplikasi yang sama, supaya sesiapa
pun boleh melihat seluruh aliran tanpa menyentuh perniagaan sebenar.

## Apa yang ejen buat

<p align="center"><img src="docs/flow.svg" alt="Kedai mengepos, bacaan berbayar melalui x402, calon notis, pemilik meluluskan, log masuk Agent Vault, laman dikemas kini dan disemak" width="900"></p>

1. **Baca.** Ejen membayar perkhidmatan buy sekali (lebih kurang USD 0.005) melalui x402 di Celo untuk membaca pos Instagram terkini
   kedai.
2. **Ekstrak.** Model kecil mengeluarkan calon notis: jenis, tarikh, sebab ringkas, dan perkataan tepat yang menjadi sandarannya.
3. **Semak.** Kod menolak calon itu kecuali perkataan yang dipetik memang ada dalam kapsyen, dan tarikhnya sah serta dalam 60 hari.
4. **Tanya.** Pemilik menerima satu mesej berisi cadangan notis dalam bahasa Inggeris dan Melayu, lalu meluluskan atau menyuntingnya.
5. **Log masuk.** Ejen membuka admin laman melalui Agent Vault. Agent Vault mengisi log masuk dengan tokennya sendiri; ejen tidak
   pernah membaca kata laluan, tidak menjalankan skrip pada halaman dan tidak mengambil tangkapan skrin untuk membuat keputusan.
6. **Simpan dan sahkan.** Ejen menulis hanya medan yang dinamakan dalam config laman, menyimpan, lalu menyemak halaman awam dari luar.

## Bagaimana syarat dipenuhi

| Syarat (kata penganjur) | Di mana dipenuhi |
|---|---|
| Celo mainnet sahaja | `config/rantaian.json` (rantaian 42220); lejar dibuka pada baris mainnet |
| Daftar ejen di ERC-8004 dari dompet ejen | `node dist/cli.js daftar` dalam `src/rantaian/daftar-arahan.ts`; alamat registri dalam `config/rantaian.json` |
| Repo GitHub awam semasa mendaftar | Repo ini |
| Tag atribusi dalam setiap transaksi | `mayTransact()` dalam `src/config.ts` enggan menghantar selagi `kod_atribusi` kosong |
| Kod ditulis semasa hackathon | [Sejarah komit](https://github.com/aimanmalib/selaras/commits/main), dari 2 Disember 2026 |
| T1: log masuk ke laman web biasa melalui Agent Vault | `src/peti/agentvault.ts` (penyesuai Agent Vault) dan `src/laman/pandu.ts` (penyesuai laman) |
| T2: sekurang-kurangnya satu bayaran x402 melalui fasilitator Celo | `src/bayar/`; `npm run verify` menggagalkan bayaran yang bukan dihantar oleh fasilitator |
| T3: had belanja dalam Agent Vault, dan apa berlaku bila dicapai | `config/bajet.json`; `node dist/cli.js ukur-had` menyimpan jawapan Agent Vault dalam `docs/proof/had/` (setakat ini satu penolakan, satu tahanan, satu bayaran) |
| T4: ejen tidak pernah melihat nombor kad atau kata laluan | `test/tiada-rahsia.test.ts`, `test/peti-kontrak.test.ts` |
| T5: identiti ERC-8004 | `id_ejen` dalam `config/rantaian.json`, dihidangkan di [/agent.json](https://selaras.sasateguh.com/agent.json) |
| T6: pos X awam oleh ahli pasukan | [Pos di X](https://x.com/aimanmalib_/status/2129553945974673600) |

## Peranan Agent Vault di sini

Agent Vault memegang satu-satunya jalan masuk ke admin laman. Pemilik menaip kata laluan admin sekali ke dalam Agent Vault; ejen
meminta peti mengisi borang log masuk dengan token dan tidak pernah menerima nilainya. Selepas isian itu, pemandu menolak skrip
halaman, bacaan medan, papan klip dan tangkapan skrin untuk membuat keputusan. Agent Vault juga memegang kad ejen, dan hadnya
(bukan kod kami) yang menentukan sama ada bayaran diluluskan.

### Kenapa bukan kunci API?

Corak ini untuk halaman admin yang pemiliknya tidak mengawal kodnya: pembina laman berhos dan pelan yang tidak memberi kunci API
terhad. Ia tidak memerlukan sebarang perubahan pada laman klien, dan ejen mendapat pengguna admin bernama sendiri, jadi log admin
laman menunjukkan perubahan mana yang ejen buat. Saya yang membina laman klien saya, jadi saya boleh sahaja menambah kunci
API. Saya tidak berbuat begitu, kerana tujuannya ialah corak yang berfungsi pada halaman admin yang saya tidak kawal.

### Kenapa buy, bukan API Instagram?

API rasmi Instagram memerlukan aplikasi Facebook dan semakan aplikasi bagi setiap kedai. Bacaan buy ialah satu bayaran x402, tanpa
akaun di pihak kedai.

## Apa yang berjalan di Celo mainnet

Empat transaksi, semuanya disenaraikan dalam `docs/proof/rantaian.json` dan disemak oleh `npm run verify`:

| Apa | Dari | Transaksi |
|---|---|---|
| Pendaftaran ERC-8004, ejen #10279, dengan tag atribusi | dompet ejen | [0x2dee572a…](https://celoscan.io/tx/0x2dee572a560781af60dc20ad29450217a07cd398f081e916ff66135da80e5a78) |
| Tukar CELO → USDT, dengan tag atribusi | dompet ejen | [0x27dc70b8…](https://celoscan.io/tx/0x27dc70b87ebf8b79799e63ccb6fd43826b196d5484ab26f883f013dcf557dd5b) |
| Bacaan x402, USD 0.005 | dompet Agent Vault | [0xe90ce5c7…](https://celoscan.io/tx/0xe90ce5c73a962b22bc5b8691801e2631627cb37ea1f72f47d9db7813348e3d82) |
| Bacaan x402, USD 0.007 (ujian peraturan belanja) | dompet Agent Vault | [0x4973727f…](https://celoscan.io/tx/0x4973727fa4a610930435743fc02cd2f08d3261c04c051af80e02f10d35c5cfec) |

Dompet ejen ialah
[0x78d8Eca58b17E25dE49a91595eDceb7edC026696](https://celoscan.io/address/0x78d8Eca58b17E25dE49a91595eDceb7edC026696).
[Lejar](https://selaras.sasateguh.com/ms/lejar) memaparkan dua bayaran itu dengan hash masing-masing.

## Cuba sendiri

Langkah yang sama ada dalam [docs/judge-path.md](docs/judge-path.md) (bahasa Inggeris).

1. **Dalam pelayar, tanpa dompet.** Buka <https://selaras.sasateguh.com/ms/cuba> dan tekan butang larian. Anda patut melihat enam
   langkah terisi: semakan harga, bayaran di Celo, cadangan, log masuk melalui peti, semakan laman awam, dan ujian peraturan
   belanja, serta notis yang ditulis larian itu dalam bahasa Melayu dan Inggeris. Halaman menyatakan pemandu peti mana yang
   berjalan. Dengan pemandu palsu, larian menulis ke salinan admin kedai contoh; dengan pemandu Agent Vault sebenar ia menulis ke
   kedai contoh itu sendiri, dan notis kelihatan di <https://selaras.sasateguh.com/contoh>.
2. **Lejar.** Buka <https://selaras.sasateguh.com/ms/lejar>. Anda patut melihat baris mainnet sahaja, setiap bayaran dengan pautan
   Celoscan, atau keadaan kosong selagi belum ada. `?rangkaian=testnet` menunjukkan baris sandbox.
3. **Halaman bukti.** Buka <https://selaras.sasateguh.com/ms/bukti>. Anda patut melihat T1 hingga T6, setiap satu bertanda sudah
   direkod dengan pautan, atau belum direkod.
4. **Semakan, dengan Node 22:**

   ```sh
   git clone https://github.com/aimanmalib/selaras.git
   cd selaras
   npm ci
   npm test               # ujian unit
   npm run verify         # identiti dan transaksi yang direkod, disemak di Celo mainnet
   ```

5. **Seluruh aplikasi di mesin anda, dengan Docker sahaja:** `demo/run.sh`, kemudian buka <http://localhost:8080/ms/cuba>. Ini
   simulasi tanpa kunci: pemandu peti palsu, tiada bayaran dan tiada laman sebenar.

## Peraturan belanja

Kad ejen Agent Vault ada tiga had, dicerminkan dalam `config/bajet.json`: USD 0.006 setiap bayaran, USD 0.25 seminggu dan USD 1.00
dalam 30 hari. Satu bacaan biasa berharga lebih kurang USD 0.005.

Had belanja, dan apa berlaku bila ejen mencapainya: kad ejen membenarkan paling banyak satu sen setiap bayaran (saya menaip
USD 0.006, dan papan pemuka memaparkan "Up to $0.01"). Pada 6 Dis 2026 (19:05 UTC) ejen meminta Agent Vault membayar USD 0.019
untuk satu bacaan. Agent Vault menolak dengan `limit_reached`, tiada apa dibayar, dan larian berhenti. Jawapan Agent Vault sendiri:
[docs/proof/had/2026-12-06T19-05-38-459Z.json](docs/proof/had/2026-12-06T19-05-38-459Z.json). Bacaan USD 0.007 sebelum itu lulus di bawah had yang sama: https://celoscan.io/tx/0x4973727fa4a610930435743fc02cd2f08d3261c04c051af80e02f10d35c5cfec

Peraturan penjual, dan apa berlaku bila ejen mencapainya: Agent Vault bertanya saya dahulu sebelum bayaran pertama kepada penjual
yang belum saya luluskan. Pada 6 Dis 2026 (19:05 UTC) ejen cuba membayar penjual yang belum diluluskan. Agent Vault menahan bayaran
itu (HTTP 202, pending) dan bertanya saya. Saya tidak meluluskannya dan tiada apa dibayar. Dompet masih memegang 0.488 USDT selepas
itu. Jawapan Agent Vault sendiri: [docs/proof/had/2026-12-06T19-05-13-359Z.json](docs/proof/had/2026-12-06T19-05-13-359Z.json)

## Apa yang sudah wujud, dan bezanya

Orang membayar pembantu untuk menyalin pengumuman, atau membenamkan widget suapan Instagram yang memaparkan pos tetapi tidak pernah
mengubah waktu buka. Zapier atau Make boleh memindahkan teks antara aplikasi, tetapi hanya dengan kunci API atau kata laluan laman
yang disimpan. Plugin CMS hanya berfungsi dalam satu platform. Selaras menjauhkan kata laluan laman dari ejen sepenuhnya: pemilik
menaipnya sekali ke dalam Agent Vault, dan ejen bekerja dengan token.

## Kriteria penjurian, dan di mana melihatnya

- **Kualiti integrasi (Quality of the integration).** Agent Vault memegang satu-satunya jalan masuk ke admin laman, dan ia memegang dompet ejen. Untuk mengulang aliran teras, tekan butang di https://selaras.sasateguh.com/ms/cuba (sesi Agent Vault sebenar, kira-kira 15 saat), kemudian jalankan `npm ci && npm test && npm run verify`. Kod: `src/peti/agentvault.ts` dan `src/bayar/`. Bila ejen meminta bayaran USD 0.019, melebihi had kad, Agent Vault menolak dengan `limit_reached` ([jawapannya](docs/proof/had/2026-12-06T19-05-38-459Z.json)).
- **Inovasi dan nilai (Innovation and value proposition).** Kedai mengemas kini lamannya dengan melakukan apa yang sudah dibuatnya, iaitu mengepos di Instagram. Sebelum Agent Vault, ejen hanya boleh membuat kerja ini jika seseorang memberinya kata laluan admin.
- **Pengguna bernama dan kerja sebenar (A named user and a real job done).** Lihat "Pengguna bernama, kerjanya, dan apa yang dijimatkan" di atas: studio saya sendiri, enam langkah tangan siap dalam 12 hingga 15 saat, setakat ini pada kedai contoh sahaja.
- **Penggunaan sebenar (Real use).** 2 bacaan berbayar di Celo mainnet dari dompet Agent Vault, setiap satu dengan hashnya dalam [lejar](https://selaras.sasateguh.com/ms/lejar). Kesemuanya milik saya.

## Nota jujur

- Mainnet setakat ini: satu pendaftaran ERC-8004, satu tukaran CELO→USDT, dan dua bacaan x402 dibayar dari dompet Agent Vault (lihat Bukti). Satu-satunya perubahan laman setakat ini ialah pada kedai contoh. Setiap baris "Bukti sekilas" kekal "Belum direkod"
  sehingga buktinya wujud.
- Bayaran x402 dihantar oleh fasilitator, jadi ia tidak membawa tag atribusi kami; transaksi yang ejen hantar sendiri membawanya.
- Selaras mengubah satu medan, notis kedai. Baris cuti bertarikh di laman dirancang tetapi tidak dibina sebelum beku kod, jadi
  entri ini tidak membuat dakwaan tentang borang tempahan atau senarai carian.
- Belum ada pengguna luar; pembina ialah satu-satunya pengguna. Tiada sesiapa membayar untuk Selaras.
- Halaman cuba berjalan melalui Agent Vault sebenar di kedai contoh ([lima larian berturut](docs/proof/cuba/berturut.json)).
  Halaman cuba tidak membeli bacaan baharu (bajet bacaan hariannya sifar): larian memakai bacaan berbayar mainnet terbaharu
  dalam lejar dan memautkannya ke Celoscan, dan langkah peraturan belanja memaparkan jawapan terakhir Agent Vault yang direkod
  bagi ujian peraturan.

## Ujian

Dari [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md), dijana dari lejar oleh `node dist/cli.js test-results`: 332 ujian unit lulus
dalam 34 fail. Ujian meliputi fail teks Inggeris dan Melayu, setiap fail config, pengawal tag atribusi, pemandu peti buta, bayaran
dan sandarannya, lejar, serta larian cuba. Fail yang sama memegang tiga angka penjimatan (masa dari pos ke laman, langkah yang
tidak lagi dibuat dengan tangan, hari laman terlepas sesuatu perubahan); angka tanpa data lejar bertulis "Not yet measured".
Ujian pelayar (Playwright) berjalan dalam GitHub Actions pada setiap push.

## Cara AI digunakan

Kod dan dokumen ditulis dengan Claude Code (Anthropic), ejen pengekodan AI, di bawah arahan pemilik. Dalam produk, model hanya
mengeluarkan calon notis; kod menyemaknya dan pemilik meluluskannya. Butirannya dalam [AI_USAGE.md](AI_USAGE.md).

## Dokumentasi

- Laluan juri: [docs/judge-path.md](docs/judge-path.md)
- Keputusan ujian: [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md)
- Keputusan reka bentuk: [docs/decisions](docs/decisions/)
- Perubahan: [CHANGELOG.md](CHANGELOG.md)
- Sumbangan: [CONTRIBUTING.md](CONTRIBUTING.md) · Keselamatan: [SECURITY.md](SECURITY.md)

## Lesen

MIT, lihat [LICENSE](LICENSE).
