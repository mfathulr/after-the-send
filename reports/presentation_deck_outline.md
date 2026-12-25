# Executive Presentation Deck Outline: After the Send (DA04)

> **Peran Dokumen:** Dokumen ini adalah blueprint **Decision Storytelling (Point-in-Time)** untuk rapat manajemen/direksi, terpisah secara sengaja dari **Web Dashboard** (`http://127.0.0.1:8050`) yang berfungsi untuk **Monitoring & Diagnostics** berulang.

## Ringkasan Perbedaan Peran

| Aspek | Web Dashboard (`dashboards/web`) | Presentation Deck (Outline ini -> PPTX) |
| ----- | -------------------------------- | --------------------------------------- |
| Tujuan utama | Monitoring & diagnostics berulang: pantau KPI vs control, deteksi anomali, filter segmen, dan exception watchlist | Decision storytelling (point-in-time): sintesis akar masalah, perbandingan opsi, risiko, limitations, dan permintaan keputusan manajemen |
| Sifat konten | Dinamis mengikuti refresh DuckDB dan filter/slider pengguna | Terkurasi untuk satu siklus rapat keputusan komersial |
| Lapisan bawah | Exception & priority watchlist berbasis threshold (`CI crosses $0`, `negative lift`, `scale priority`) | Strategic recommendations lengkap dengan **Owner, Priority, Trade-off, dan Measurement Plan** |

---

## Struktur Narasi 10 Slide (Situation -> Complication -> Resolution)

Setiap judul slide adalah **Action Title (Judul = Kesimpulan)**, bukan judul deskriptif pasif.

### Slide 1: Cover & Executive Decision Prompt
- **Judul:** After the Send: Did Our Promotional Email Campaigns Generate True Incremental Revenue?
- **Subjudul:** Causal Experimentation & Commercial Impact Review (Hillstrom 64,000-Customer Randomized Trial)
- **Visual:** Minimal title slide dengan 1 garis prinsip utama: *"A campaign that generates revenue is not necessarily a campaign that generates incremental revenue."*
- **Presenter / Context:** Senior Data Analyst (Marketing & Growth Analytics), Decision Review Deck.

### Slide 2: Situation & Complication (Why Raw Revenue Misleads)
- **Action Title:** Nearly half of post-campaign revenue occurs organically; measuring gross spend without a holdout overstates ROI
- **Isi Utama:**
  - *Situation:* Perusahaan mengirim email promosi `Mens E-Mail` dan `Womens E-Mail` ke pelanggan aktif 12 bulan terakhir.
  - *Complication:* Pelanggan di kelompok kontrol (`No E-Mail`, n=21.306) tetap berbelanja `$0.65/pelanggan` (`$13,908` gross spend) dalam 14 hari tanpa menerima email.
  - *Key Question:* Berapa tambahan pendapatan nyata (*incremental revenue*) setelah efek organik dipisahkan?
- **Visual:** Skema sederhana `Gross Observed Spend = Organic Baseline ($0.65) + True Incremental Lift`.

### Slide 3: Experimental Validity Gate (Why Leadership Can Trust These Numbers)
- **Action Title:** The 64,000-customer experiment passes every data quality and randomization gate
- **Bukti Kunci:**
  - Alokasi `1:1:1` valid: `SRM chi2 = 0.2025`, `p = 0.9037` (ambang batas `alpha = 0.01`).
  - Keseimbangan kovariat *pre-treatment* (22 kontras): `max |SMD| = 0.0137` (jauh di bawah ambang `0.10`).
  - Zero missing values, zero pelanggaran aturan `conversion <= visit` dan `spend >= 0`.
- **Visual:** Ringkasan 4 kartu *Quality Gate PASS* + Love Plot `|SMD|` terhadap garis ambang `0.10`.

### Slide 4: Primary Finding (Observed Experimental Impact)
- **Action Title:** Mens E-Mail generates +$0.77/customer (+118% vs control), outperforming Womens E-Mail (+$0.42/customer)
- **Bukti Kunci (Intention-to-Treat, termasuk $0 spend):**
  - `Mens E-Mail vs Control`: `+$0.77` (`95% CI [$0.49, $1.05]`, Holm `p = 2.33e-07`)
  - `Womens E-Mail vs Control`: `+$0.42` (`95% CI [$0.17, $0.68]`, Holm `p = 0.0011`)
  - `Mens vs Womens`: `+$0.35` (`95% CI [$0.03, $0.66]`, `p = 0.0305`)
- **Visual:** Horizontal Forest Plot dengan garis jangkar `$0` dan *error bar* 95% CI (diambil dari ECharts Experiment Performance).

### Slide 5: Diagnostic Mechanism (Where Does the Lift Come From?)
- **Action Title:** Incremental spend is driven by higher conversion frequency (+119% Mens), not larger order values
- **Bukti Kunci:**
  - Visit rate: `18.3%` (Mens) dan `15.1%` (Womens) vs `10.6%` (Control).
  - Conversion rate: `1.25%` (Mens, `+0.68 pp`, Holm `p = 3.05e-13`) dan `0.88%` (Womens, `+0.31 pp`, Holm `p = 0.0002`) vs `0.57%` (Control).
  - Diagnostic spend per buyer: relatif datar (`$113.53` Mens, `$121.89` Womens, `$114.00` Control).
- **Visual:** Grouped horizontal funnel comparison (Visit -> Conversion) + callout *"Buyer basket size is flat (~$114-$122); email drives incremental purchase trips."*

### Slide 6: Statistical Robustness (Why Skewed Spend Does Not Break Our Conclusion)
- **Action Title:** Non-parametric bootstrap, permutation tests, and covariate-adjusted OLS confirm both primary lifts
- **Bukti Kunci:**
  - >98% pelanggan memiliki `spend = $0` (*zero-inflated, right-skewed*).
  - 5.000 iterasi *percentile bootstrap* (`seed=42`) dan 5.000 *randomization inference permutations* menghasilkan CI dan p-value konsisten dengan Welch's t-test.
  - HC3-robust covariate-adjusted OLS menghasilkan estimasi ATE hampir identik.
- **Visual:** Tabel perbandingan ringkas 3 metode (`Welch` vs `Bootstrap` vs `Randomization Inference`).

### Slide 7: Customer Heterogeneity & Targeting Reality Check
- **Action Title:** Category-matched and high-history segments show higher point lifts, but high variance argues against narrow ML pruning
- **Bukti Kunci:**
  - Segmen `High ($350+)` dan kesesuaian kategori sebelumnya (`prior_category_preference`) menunjukkan *point lift* tertinggi.
  - Uji interaksi formal **H05** pada `spend` memiliki *power* terbatas karena varians tinggi; *out-of-sample uplift modeling* (S-Learner & T-Learner, 70/30 split) menunjukkan pemangkasan audiens agresif (mis. Top 20%) mengorbankan total *incremental revenue* saat biaya email rendah.
- **Visual:** Segment Forest Plot (`prior_category_preference`) + grafik *Targeting Policy* (Top 20% hingga 100% audiens).

### Slide 8: Commercial Impact & Break-Even Analysis (Explicit Assumptions)
- **Action Title:** At 100K customers, Mens E-Mail projects +$25,944 profit (base case) and stays profitable up to $0.27/email
- **Bukti Kunci (Label eksplisit: *Business Assumptions*, bukan data observasi):**
  - Base Case (`$0.01/email`, `35%` margin): Mens `+$25,944` (`ROI 2,594%`, break-even `$0.269/email`); Womens `+$13,854` (`ROI 1,385%`, break-even `$0.149/email`).
  - Conservative (`$0.02/email`, `25%` margin): Mens `+$17,246`, Womens `+$8,610`.
- **Visual:** Profit Bridge (`Incremental Revenue -> Contribution -> Cost -> Net Profit`) + Sensitivity Heatmap (Cost vs Margin).

### Slide 9: Limitations & Risks (What This Study Cannot Prove)
- **Action Title:** Four structural limitations require explicit guardrails before full automation
- **Isi Utama:**
  1. **No actual cost/COGS in dataset:** Angka profit bergantung pada validasi Finance actuals.
  2. **14-day window only:** Tidak mengukur *pull-forward cannibalization* atau *long-term CLV*.
  3. **No unsubscribe / spam telemetry:** Risiko *list fatigue* pada pengiriman berulang belum terukur.
  4. **Historical 2008 baseline:** Perlu re-kalibrasi pada kanal email modern saat ini.
- **Visual:** Matriks 2x2 Risiko vs Mitigasi Operasional.

### Slide 10: Resolution & Decision Request (Strategic Recommendations Matrix)
- **Action Title:** Approve three actions to scale profitable sends while institutionalizing incrementality measurement

| Priority | Recommendation | Owner | Trade-off | Measurement Plan |
| -------- | -------------- | ----- | --------- | ---------------- |
| **P1 (Now)** | Continue email campaigns using `Mens E-Mail` creative/offer structure as benchmark; audit `Womens E-Mail` creative gap | Head of Marketing & Creative Lead | Effort audit kreatif sebelum siklus berikutnya | 14-day Spend ATE + Unsubscribe/Spam guardrails |
| **P1 (Now)** | Institutionalize a permanent `5%-10%` randomized holdout group across recurring lifecycle sends | CRM Operations & Analytics Lead | Short-term opportunity cost `~$1.3K-$2.6K` per 100K sends | Quarterly incrementality review via local DuckDB + Web Dashboard |
| **P2 (Next Cycle)** | Run a controlled follow-up A/B/C test: Blanket Mens vs Rule-based Category-Matched Routing vs Holdout | Marketing Analytics & CRM Ops | Adds operational routing complexity vs blanket send | Pre-registered 80% power test, Holm-Bonferroni, SRM `alpha=0.01` |

---

## Catatan Pembuatan File `.pptx`
Outline 10 slide ini siap dikonversi langsung menjadi file `.pptx` (`reports/after_the_send_executive_deck.pptx`) menggunakan `python-pptx` dengan visual chart yang diekspor langsung dari data DuckDB jika Anda menyetujui struktur slide di atas.
