<p align="center"><img src="brand/logo.svg" alt="Logo Selaras" width="88"></p>

<h1 align="center">Selaras</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Celo-mainnet%2042220-2f9e44" alt="Celo mainnet 42220">
  <img src="https://img.shields.io/badge/trek-Agent%20Vault-181818" alt="Trek Agent Vault">
  <img src="https://img.shields.io/badge/lesen-MIT-181818" alt="Lesen MIT">
</p>

<p align="center">Oleh Aiman Malib · <a href="README.md">English</a></p>

Selaras ialah ejen yang memastikan laman web kedai kecil seiring dengan apa yang kedai itu umumkan di Instagram. Ejen membeli satu
bacaan profil Instagram kedai melalui x402 di Celo, mencadangkan notis untuk laman, dan selepas pemilik meluluskannya, log masuk ke
admin laman melalui Agent Vault untuk menyimpan perubahan itu. Ejen tidak pernah melihat kata laluan, dan belanjanya kekal dalam
peraturan yang ditetapkan dalam Agent Vault.

Ini entri untuk **Agents Open for Business** (Loops House × Celo), dalam **trek Agent Vault**.

> **Keadaan, 2 Disember 2026:** projek bermula hari ini. Halaman ini menerangkan apa yang ejen buat dan bagaimana setiap syarat trek
> akan dipenuhi. Setiap baris dalam «Bukti sekilas» kekal kosong sehingga buktinya wujud; tiada apa yang didakwa sebelum ia berjalan.

## Bukti sekilas

| Apa | Bukti |
|---|---|
| Perubahan laman sebenar pertama (nilai API sebelum dan selepas, dengan hash) | Belum direkod |
| Bayaran x402 oleh ejen di Celo mainnet | Belum direkod |
| Bayaran yang ditolak had belanja Agent Vault | Belum direkod |
| Identiti ejen ERC-8004 (8004scan) | Belum didaftar |

## Masalahnya

Sebuah restoran mengepos «tutup hari Isnin kerana majlis keluarga» di Instagram. Pelanggan yang mencari di web sampai ke laman
restoran itu sendiri, yang masih memaparkan waktu biasa, lalu tiba di depan pintu yang berkunci. Pemilik sudah memberitahu sekali,
di saluran yang dia pakai setiap hari; mengemas kini laman ialah kerja kedua yang mudah terlupa. Kami akan mengukur kekerapannya
bagi pengguna kami (pos tentang cuti, waktu khas atau tawaran dalam 60 hari lepas, dan berapa yang sampai ke laman) sebelum
memetik sebarang angka.

## Untuk siapa

Pengguna pertama ialah sebuah restoran kecil di Malaysia yang lamannya diurus studio pembina. Nama restoran disebut di sini hanya
selepas ia bersetuju. Sebelum itu, demo awam memakai **Warung Contoh**, kedai demo yang dihidang aplikasi yang sama, supaya sesiapa
boleh melihat seluruh aliran tanpa menyentuh perniagaan sebenar.

## Apa yang ejen buat

<p align="center"><img src="docs/flow.svg" alt="Kedai mengepos, bacaan berbayar melalui x402, calon notis, pemilik lulus, log masuk Agent Vault, laman dikemas kini dan disemak" width="900"></p>

1. **Baca.** Ejen membayar servis buy sekali (kira-kira USD 0.005) melalui x402 di Celo untuk membaca pos Instagram terbaru kedai.
2. **Ekstrak.** Model kecil mengeluarkan calon notis: jenis, tarikh, sebab ringkas, dan petikan tepat yang dipakainya.
3. **Semak.** Kod menolak calon itu kecuali petikannya ada dalam kapsyen dan tarikhnya sah serta dalam 60 hari.
4. **Tanya.** Pemilik menerima satu mesej dengan cadangan notis dalam bahasa Inggeris dan Melayu, lalu meluluskan atau menyuntingnya.
5. **Log masuk.** Ejen membuka admin laman melalui Agent Vault. Agent Vault mengisi log masuk dengan tokennya sendiri; ejen tidak
   pernah membaca kata laluan, tidak menjalankan skrip pada halaman dan tidak mengambil tangkapan skrin untuk membuat keputusan.
6. **Simpan dan sahkan.** Ejen menulis hanya medan yang dinamakan dalam config laman, menyimpan, dan menyemak halaman awam dari luar.

## Bagaimana ia memenuhi syarat

| Syarat (kata penganjur) | Di mana dipenuhi |
|---|---|
| Celo mainnet sahaja | `config/rantaian.json` (rantai 42220) |
| Daftar ejen pada ERC-8004 dari dompet ejen | Alamat registri identiti dalam `config/rantaian.json`; id ejen direkod selepas pendaftaran |
| Repo GitHub awam semasa mendaftar | Repo ini |
| Tag atribusi dalam setiap transaksi | `mayTransact()` dalam `src/config.ts` menolak penghantaran selagi tag kosong |
| Kod ditulis semasa hackathon | Sejarah komit, bermula 2 Disember 2026 |
| T1: log masuk ke laman biasa melalui Agent Vault | Kedai demo dahulu, kemudian admin restoran sendiri selepas ia bersetuju |
| T2: sekurang-kurangnya satu bayaran x402 melalui fasilitator Celo | Baris lejar jenis `bayar`, setiap satu dengan hash transaksi |
| T3: had belanja dalam Agent Vault, dan apa berlaku bila had dicapai | Had dalam `config/bajet.json`; bayaran ditolak disimpan sebagai `ditolak-had` |
| T4: ejen tidak pernah melihat nombor kad atau kata laluan | Pemandu sesi buta dengan ujian kontrak (dirancang untuk potongan pemandu) |
| T5: identiti ERC-8004 | `id_ejen` dalam `config/rantaian.json` selepas pendaftaran |
| T6: pos X awam oleh ahli pasukan | Dipaut di sini selepas pemilik mengeposnya |

## Kriteria penilaian, dan di mana melihat

- **Kualiti integrasi:** Agent Vault memegang satu-satunya kunci ke laman. Tanpanya ejen tidak boleh membuat kerjanya.
- **Inovasi dan nilai:** kedai mengemas kini lamannya dengan membuat apa yang sudah dibuatnya, iaitu mengepos di Instagram.
- **Pengguna bernama dan kerja sebenar:** restoran di atas, selepas ia bersetuju; kerjanya menjaga cuti dan waktu khas tepat.
- **Guna sebenar:** setiap larian membayar bacaannya di Celo; lejar menyenaraikan setiap bayaran dengan hashnya.

## Apa yang sudah ada, dan bezanya

Orang membayar pembantu untuk menyalin pengumuman, atau memasang widget suapan Instagram yang memaparkan pos tetapi tidak pernah
mengubah waktu buka. Zapier atau Make boleh memindah teks antara aplikasi, tetapi hanya dengan kunci API atau kata laluan laman
yang disimpan. Plugin CMS hanya berfungsi dalam satu platform. Selaras menjauhkan kata laluan laman daripada ejen sepenuhnya:
pemilik menaipnya sekali ke dalam Agent Vault, dan ejen bekerja dengan token.

## Cuba

Projek ini memerlukan Node 22. Arahan di bawah memasang dan menjalankan semakan; larian hidup dan kedai demo ditambah dalam langkah
binaan seterusnya.

```sh
git clone https://github.com/aimanmalib/selaras.git
cd selaras
npm ci
npm run check          # lint, semakan jenis dan ujian unit
npm run build && node dist/cli.js config
```

## Peraturan belanja

Kad ejen Agent Vault ada tiga had, dicerminkan dalam `config/bajet.json`: USD 0.006 setiap bayaran, USD 0.25 seminggu dan USD 1.00
bagi 30 hari. Satu bacaan berharga kira-kira USD 0.005, jadi bacaan biasa lulus dan bacaan yang lebih dalam ditolak oleh Agent
Vault sendiri.

## Ujian

`npm test` menjalankan ujian unit dengan Vitest. Hari ini ujian menyemak bahawa fail teks Inggeris dan Melayu membawa kunci dan
tempat isi yang sama, setiap fail config berbentuk betul, tiada transaksi boleh dihantar sebelum tag atribusi ditetapkan, dan
pemandu Agent Vault menjadi buta selepas isian token pertama: ia menolak skrip halaman, bacaan nilai medan, papan klip dan pemilih
yang menguji digit, dan hanya token peti boleh sampai ke medan kelayakan.

## Nota jujur

- Projek ini pada hari pertama. Belum ada bayaran, identiti atau perubahan laman, dan halaman ini tidak mendakwa satu pun.
- Bayaran x402 dihantar oleh fasilitator, jadi ia tidak membawa tag atribusi kami; transaksi yang ejen hantar sendiri membawanya.
- Pengguna pertama ialah klien studio pembina, bukan pelanggan bebas.

## Cara AI dipakai

Kod dan dokumen ditulis oleh ejen pengekodan AI di bawah arahan pemilik. Dalam produk, model hanya mengekstrak calon notis; kod
menyemaknya dan pemilik meluluskannya. Butiran dalam [AI_USAGE.md](AI_USAGE.md).

## Dokumentasi

- Keputusan: [docs/decisions](docs/decisions/)
- Perubahan: [CHANGELOG.md](CHANGELOG.md)

## Lesen

MIT, lihat [LICENSE](LICENSE).
