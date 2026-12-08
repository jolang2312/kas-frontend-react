use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::GenericImageView;
use js_sys::{Object, Reflect, Uint8Array};
use printpdf::{BuiltinFont, Line, Mm, PdfDocument, Point};
use qrcode::render::svg;
use qrcode::QrCode;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::io::BufWriter;
use wasm_bindgen::prelude::*;

fn js_err(msg: impl Into<String>) -> JsValue {
    JsValue::from_str(&msg.into())
}

fn sha256_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    hex::encode(hasher.finalize())
}

fn format_rupiah_id(amount: i64) -> String {
    let neg = amount < 0;
    let abs_str = amount.abs().to_string();
    let mut out = String::with_capacity(abs_str.len() + abs_str.len() / 3);
    for (idx, ch) in abs_str.chars().rev().enumerate() {
        if idx > 0 && idx % 3 == 0 {
            out.push('.');
        }
        out.push(ch);
    }
    let formatted: String = out.chars().rev().collect();
    if neg {
        format!("-{formatted}")
    } else {
        formatted
    }
}

/// Sanitize text to printable ASCII / Latin-1 range supported by PDF built-in Helvetica fonts.
fn pdf_safe_text(s: &str) -> String {
    s.chars()
        .map(|c| match c {
            '—' | '–' => '-',
            '•' => '*',
            '“' | '”' => '"',
            '‘' | '’' => '\'',
            '×' => 'x',
            c if c.is_ascii() && !c.is_control() => c,
            c if (0xA0..=0xFF).contains(&(c as u32)) => c,
            _ => ' ',
        })
        .collect()
}

fn encode_jpeg(img: &image::DynamicImage, quality: u8) -> Result<Vec<u8>, JsValue> {
    let rgb = img.to_rgb8();
    let mut buf = Vec::new();
    let encoder = JpegEncoder::new_with_quality(&mut buf, quality.clamp(35, 95));
    rgb.write_with_encoder(encoder)
        .map_err(|e| js_err(format!("Gagal encode JPEG: {e}")))?;
    Ok(buf)
}

/// Kompres foto profil anggota dengan center-crop proporsional (4:5 pasfoto / persegi)
/// dan pengecilan dimensi maksimal ke `max_size`.
#[wasm_bindgen]
pub fn compress_member_photo(
    bytes: &[u8],
    max_size: u32,
    quality: u8,
) -> Result<Vec<u8>, JsValue> {
    let img = image::load_from_memory(bytes)
        .map_err(|e| js_err(format!("Format gambar tidak didukung: {e}")))?;

    let (w, h) = img.dimensions();
    if w == 0 || h == 0 {
        return Err(js_err("Dimensi gambar tidak valid."));
    }

    // Center-crop ke rasio maksimal 4:5 (pasfoto) agar wajah selalu proporsional
    let target_side = w.min(h);
    let (crop_w, crop_h) = if h > w {
        let max_h = ((w as f32) * 1.25).round() as u32;
        (w, h.min(max_h))
    } else {
        (target_side, target_side)
    };

    let x = (w.saturating_sub(crop_w)) / 2;
    let y = (h.saturating_sub(crop_h)) / 2;
    let cropped = img.crop_imm(x, y, crop_w, crop_h);

    let limit = max_size.clamp(120, 1600);
    let resized = if crop_w > limit || crop_h > limit {
        cropped.resize(limit, limit, FilterType::Lanczos3)
    } else {
        cropped
    };

    encode_jpeg(&resized, quality)
}

/// Kompres foto nota / struk pengeluaran tanpa crop agar seluruh baris nominal terbaca jelas.
#[wasm_bindgen]
pub fn compress_receipt_photo(
    bytes: &[u8],
    max_size: u32,
    quality: u8,
) -> Result<Vec<u8>, JsValue> {
    let img = image::load_from_memory(bytes)
        .map_err(|e| js_err(format!("Format gambar nota tidak didukung: {e}")))?;

    let (w, h) = img.dimensions();
    if w == 0 || h == 0 {
        return Err(js_err("Dimensi gambar nota tidak valid."));
    }

    let limit = max_size.clamp(240, 2000);
    let resized = if w > limit || h > limit {
        img.resize(limit, limit, FilterType::Lanczos3)
    } else {
        img
    };

    encode_jpeg(&resized, quality)
}

#[derive(Deserialize, Serialize, Clone, Default)]
struct PdfTxRow {
    #[serde(default)]
    date: String,
    #[serde(default)]
    description: String,
    #[serde(default)]
    amount: i64,
    #[serde(default)]
    status: String,
    #[serde(default)]
    method: String,
    #[serde(default)]
    kind: String, // "income" | "expense"
}

#[derive(Deserialize, Serialize, Default)]
struct PdfPayload {
    #[serde(default)]
    title: String,
    #[serde(default)]
    org_name: String,
    #[serde(default)]
    periode: String,
    #[serde(default)]
    printed_at: String,
    #[serde(default)]
    printed_by: String,
    #[serde(default)]
    total_in: i64,
    #[serde(default)]
    total_out: i64,
    #[serde(default)]
    saldo_bersih: i64,
    #[serde(default)]
    receipt_code: String,
    #[serde(default)]
    rows: Vec<PdfTxRow>,
}

/// Menghasilkan PDF laporan/kwitansi kas rapi + kode integritas SHA-256.
#[wasm_bindgen]
pub fn generate_kas_pdf_and_hash(payload_json: &str) -> Result<JsValue, JsValue> {
    let payload: PdfPayload = serde_json::from_str(payload_json)
        .map_err(|e| js_err(format!("JSON payload PDF tidak valid: {e}")))?;

    let canonical = serde_json::to_string(&payload)
        .map_err(|e| js_err(format!("Serialisasi canonical gagal: {e}")))?;
    let hash_hex = sha256_hex(canonical.as_bytes());
    let short_seal = &hash_hex[..16];

    let title = if payload.title.is_empty() {
        "LAPORAN KAS SOUTHERN BASE".to_string()
    } else {
        payload.title.clone()
    };
    let org_name = if payload.org_name.is_empty() {
        "SOUTHERN BASE - MANAJEMEN KAS".to_string()
    } else {
        payload.org_name.clone()
    };

    let (doc, page1, layer1) = PdfDocument::new(&pdf_safe_text(&title), Mm(210.0), Mm(297.0), "Main");
    let font_regular = doc
        .add_builtin_font(BuiltinFont::Helvetica)
        .map_err(|e| js_err(format!("Font regular error: {e}")))?;
    let font_bold = doc
        .add_builtin_font(BuiltinFont::HelveticaBold)
        .map_err(|e| js_err(format!("Font bold error: {e}")))?;
    let font_mono = doc
        .add_builtin_font(BuiltinFont::Courier)
        .map_err(|e| js_err(format!("Font mono error: {e}")))?;

    let mut layer = doc.get_page(page1).get_layer(layer1);
    let mut y: f32 = 278.0;

    // Header
    layer.use_text(pdf_safe_text(&org_name), 10.0, Mm(16.0), Mm(y), &font_bold);
    y -= 6.5;
    layer.use_text(pdf_safe_text(&title), 15.0, Mm(16.0), Mm(y), &font_bold);
    y -= 6.0;
    let meta_line = format!(
        "Periode: {}   |   Dicetak: {}   |   Oleh: {}",
        if payload.periode.is_empty() { "Semua Periode" } else { &payload.periode },
        if payload.printed_at.is_empty() { "-" } else { &payload.printed_at },
        if payload.printed_by.is_empty() { "Bendahara" } else { &payload.printed_by },
    );
    layer.use_text(pdf_safe_text(&meta_line), 8.5, Mm(16.0), Mm(y), &font_regular);
    y -= 4.0;

    // Divider line
    layer.add_line(Line {
        points: vec![
            (Point::new(Mm(16.0), Mm(y)), false),
            (Point::new(Mm(194.0), Mm(y)), false),
        ],
        is_closed: false,
    });
    y -= 7.0;

    // Ringkasan Keuangan
    layer.use_text("RINGKASAN ARUS KAS", 10.0, Mm(16.0), Mm(y), &font_bold);
    y -= 5.5;
    let summary_in = format!("Total Pemasukan : +Rp {}", format_rupiah_id(payload.total_in));
    let summary_out = format!("Total Pengeluaran: -Rp {}", format_rupiah_id(payload.total_out));
    let summary_net = format!("Saldo Bersih    :  Rp {}", format_rupiah_id(payload.saldo_bersih));
    layer.use_text(pdf_safe_text(&summary_in), 9.5, Mm(16.0), Mm(y), &font_regular);
    layer.use_text(pdf_safe_text(&summary_out), 9.5, Mm(82.0), Mm(y), &font_regular);
    layer.use_text(pdf_safe_text(&summary_net), 9.5, Mm(142.0), Mm(y), &font_bold);
    y -= 5.0;

    layer.add_line(Line {
        points: vec![
            (Point::new(Mm(16.0), Mm(y)), false),
            (Point::new(Mm(194.0), Mm(y)), false),
        ],
        is_closed: false,
    });
    y -= 7.0;

    // Table Header Helper
    let draw_table_header = |lyr: &printpdf::PdfLayerReference, y_pos: f32| {
        lyr.use_text("NO", 8.5, Mm(16.0), Mm(y_pos), &font_bold);
        lyr.use_text("TANGGAL", 8.5, Mm(25.0), Mm(y_pos), &font_bold);
        lyr.use_text("KETERANGAN / ANGGOTA", 8.5, Mm(49.0), Mm(y_pos), &font_bold);
        lyr.use_text("TIPE / STATUS", 8.5, Mm(126.0), Mm(y_pos), &font_bold);
        lyr.use_text("NOMINAL (RP)", 8.5, Mm(164.0), Mm(y_pos), &font_bold);
    };

    draw_table_header(&layer, y);
    y -= 2.5;
    layer.add_line(Line {
        points: vec![
            (Point::new(Mm(16.0), Mm(y)), false),
            (Point::new(Mm(194.0), Mm(y)), false),
        ],
        is_closed: false,
    });
    y -= 5.0;

    if payload.rows.is_empty() {
        layer.use_text(
            "Tidak ada baris transaksi pada periode terpilih.",
            9.0,
            Mm(16.0),
            Mm(y),
            &font_regular,
        );
        y -= 6.0;
    } else {
        for (idx, row) in payload.rows.iter().enumerate() {
            if y < 28.0 {
                // Footer on current page before page break
                layer.use_text(
                    pdf_safe_text(&format!("SHA-256 Seal: {}", hash_hex)),
                    7.0,
                    Mm(16.0),
                    Mm(14.0),
                    &font_mono,
                );

                let (new_page, new_layer) = doc.add_page(Mm(210.0), Mm(297.0), "Cont");
                layer = doc.get_page(new_page).get_layer(new_layer);
                y = 278.0;
                draw_table_header(&layer, y);
                y -= 2.5;
                layer.add_line(Line {
                    points: vec![
                        (Point::new(Mm(16.0), Mm(y)), false),
                        (Point::new(Mm(194.0), Mm(y)), false),
                    ],
                    is_closed: false,
                });
                y -= 5.0;
            }

            let no_str = format!("{}", idx + 1);
            let date_str: String = row.date.chars().take(10).collect();
            let desc_safe = pdf_safe_text(&row.description);
            let desc_short: String = desc_safe.chars().take(38).collect();
            let status_label = if row.kind == "expense" {
                "Keluar".to_string()
            } else if row.status.is_empty() {
                "Masuk".to_string()
            } else {
                row.status.clone()
            };
            let prefix = if row.kind == "expense" { "-Rp " } else { "+Rp " };
            let amount_str = format!("{}{}", prefix, format_rupiah_id(row.amount.abs()));
            // Right-align approximation using fixed column width in Courier
            let amount_padded = format!("{:>15}", amount_str);

            layer.use_text(no_str, 8.2, Mm(16.0), Mm(y), &font_regular);
            layer.use_text(pdf_safe_text(&date_str), 8.2, Mm(25.0), Mm(y), &font_mono);
            layer.use_text(desc_short, 8.2, Mm(49.0), Mm(y), &font_regular);
            layer.use_text(
                pdf_safe_text(&status_label).chars().take(16).collect::<String>(),
                8.2,
                Mm(126.0),
                Mm(y),
                &font_regular,
            );
            layer.use_text(amount_padded, 8.2, Mm(160.0), Mm(y), &font_mono);
            y -= 5.2;
        }
    }

    // Footer Segel Integritas SHA-256
    let footer_y = y.min(34.0).max(18.0);
    layer.add_line(Line {
        points: vec![
            (Point::new(Mm(16.0), Mm(footer_y + 7.0)), false),
            (Point::new(Mm(194.0), Mm(footer_y + 7.0)), false),
        ],
        is_closed: false,
    });
    layer.use_text(
        pdf_safe_text(&format!("Segel Integritas Dokumen (SHA-256) • Kode Singkat: {}", short_seal)),
        8.0,
        Mm(16.0),
        Mm(footer_y + 2.5),
        &font_bold,
    );
    layer.use_text(
        pdf_safe_text(&hash_hex),
        7.2,
        Mm(16.0),
        Mm(footer_y - 2.0),
        &font_mono,
    );

    let mut out_buf = BufWriter::new(Vec::new());
    doc.save(&mut out_buf)
        .map_err(|e| js_err(format!("Gagal menyimpan PDF: {e}")))?;
    let pdf_bytes = out_buf
        .into_inner()
        .map_err(|e| js_err(format!("Gagal membaca buffer PDF: {e}")))?;

    let result = Object::new();
    let js_bytes = Uint8Array::from(pdf_bytes.as_slice());
    Reflect::set(&result, &JsValue::from_str("pdf_bytes"), &js_bytes)?;
    Reflect::set(
        &result,
        &JsValue::from_str("sha256"),
        &JsValue::from_str(&hash_hex),
    )?;
    Ok(result.into())
}

/// Menghasilkan SVG QR Code tajam untuk kwitansi digital anggota.
#[wasm_bindgen]
pub fn generate_receipt_qr_svg(receipt_text: &str) -> Result<String, JsValue> {
    if receipt_text.trim().is_empty() {
        return Err(js_err("Teks kwitansi QR tidak boleh kosong."));
    }
    let code = QrCode::new(receipt_text.as_bytes())
        .map_err(|e| js_err(format!("Gagal membuat QR Code: {e}")))?;
    let svg_str = code
        .render::<svg::Color>()
        .min_dimensions(220, 220)
        .dark_color(svg::Color("#09090b"))
        .light_color(svg::Color("#ffffff"))
        .build();
    Ok(svg_str)
}

#[derive(Deserialize)]
struct AuditTx {
    #[serde(default)]
    payer_name: String,
    #[serde(default)]
    keterangan: String,
    #[serde(default)]
    amount: i64,
    #[serde(default)]
    jumlah: i64,
    #[serde(default)]
    transaction_date: String,
    #[serde(default)]
    status: String,
    #[serde(default)]
    weeks_covered: Option<u32>,
    #[serde(default)]
    applied_rate: Option<i64>,
}

#[derive(Deserialize)]
struct AuditMember {
    #[serde(default)]
    id: serde_json::Value,
    #[serde(default)]
    name: String,
}

#[derive(Deserialize)]
struct AuditExpense {
    #[serde(default)]
    amount: i64,
    #[serde(default)]
    expense_date: String,
}

#[derive(Deserialize)]
struct AuditMembersEnvelope {
    #[serde(default)]
    members: Vec<AuditMember>,
    #[serde(default)]
    expenses: Vec<AuditExpense>,
    #[serde(default = "default_weekly_rate")]
    weekly_rate: i64,
    #[serde(default = "default_elapsed_weeks")]
    elapsed_weeks: u32,
}

fn default_weekly_rate() -> i64 {
    20000
}

fn default_elapsed_weeks() -> u32 {
    4
}

#[derive(Serialize)]
struct MemberWeeklyReport {
    id: serde_json::Value,
    name: String,
    total_paid: i64,
    weeks_covered: u32,
    remainder_amount: i64,
    arrears_weeks: u32,
    arrears_amount: i64,
    advance_weeks: u32,
    compliance_percent: u32,
    status: String,
}

#[derive(Serialize)]
struct DuplicateAlert {
    payer_name: String,
    amount: i64,
    date: String,
    count: usize,
}

#[derive(Serialize)]
struct KasAuditResult {
    total_approved_income: i64,
    total_expenses: i64,
    net_balance: i64,
    avg_monthly_expense: i64,
    runway_months: f64,
    runway_weeks: f64,
    overall_compliance_percent: u32,
    total_arrears_amount: i64,
    duplicate_alerts: Vec<DuplicateAlert>,
    member_reports: Vec<MemberWeeklyReport>,
}

fn is_approved_status(s: &str) -> bool {
    let lower = s.trim().to_lowercase();
    lower == "settlement" || lower == "lunas"
}

fn calc_member_dues(
    total_paid: i64,
    locked_weeks: u32,
    unlocked_amount: i64,
    weekly_rate: i64,
    elapsed_weeks: u32,
) -> (u32, i64, u32, i64, u32, u32, String) {
    let rate = weekly_rate.max(1000);
    let unlocked_weeks = (unlocked_amount.max(0) / rate) as u32;
    let remainder = unlocked_amount.max(0) % rate;
    let weeks_covered = locked_weeks.saturating_add(unlocked_weeks);

    let (arrears_weeks, arrears_amount, advance_weeks) = if weeks_covered < elapsed_weeks {
        let missing = elapsed_weeks - weeks_covered;
        let needed = (missing as i64 * rate - remainder).max(0);
        (missing, needed, 0)
    } else {
        (0, 0, weeks_covered - elapsed_weeks)
    };

    let compliance_percent = if elapsed_weeks == 0 {
        100
    } else {
        ((weeks_covered as f64 / elapsed_weeks as f64) * 100.0)
            .round()
            .clamp(0.0, 100.0) as u32
    };

    let status = if advance_weeks > 0 {
        format!("Deposit +{} Minggu", advance_weeks)
    } else if arrears_weeks == 0 {
        "Lunas".to_string()
    } else if total_paid > 0 {
        format!("Tunggakan {} Minggu", arrears_weeks)
    } else {
        "Belum Bayar".to_string()
    };

    (
        weeks_covered,
        remainder,
        arrears_weeks,
        arrears_amount,
        advance_weeks,
        compliance_percent,
        status,
    )
}

/// Audit analitik kas: ketahanan saldo (cash runway), kepatuhan iuran mingguan/tunggakan,
/// dan deteksi transaksi berpotensi duplikat.
#[wasm_bindgen]
pub fn audit_kas_analytics(
    transactions_json: &str,
    members_json: &str,
) -> Result<String, JsValue> {
    let txs: Vec<AuditTx> = serde_json::from_str(transactions_json)
        .map_err(|e| js_err(format!("JSON transaksi tidak valid: {e}")))?;

    let envelope: AuditMembersEnvelope = if let Ok(list) = serde_json::from_str::<Vec<AuditMember>>(members_json) {
        AuditMembersEnvelope {
            members: list,
            expenses: Vec::new(),
            weekly_rate: 20000,
            elapsed_weeks: 4,
        }
    } else {
        serde_json::from_str(members_json)
            .map_err(|e| js_err(format!("JSON anggota tidak valid: {e}")))?
    };

    let mut total_income: i64 = 0;
    let mut dup_counter: HashMap<(String, i64, String), usize> = HashMap::new();

    for tx in &txs {
        let amt = if tx.amount > 0 { tx.amount } else { tx.jumlah };
        let clean_name = if !tx.payer_name.is_empty() {
            tx.payer_name.trim().to_lowercase()
        } else {
            tx.keterangan.trim().to_lowercase()
        };
        let date_str: String = tx.transaction_date.chars().take(10).collect();

        if !tx.status.eq_ignore_ascii_case("ditolak") && amt > 0 && !date_str.is_empty() {
            *dup_counter
                .entry((clean_name.clone(), amt, date_str))
                .or_insert(0) += 1;
        }

        if is_approved_status(&tx.status) {
            total_income += amt.max(0);
        }
    }

    let mut duplicate_alerts = Vec::new();
    for ((name, amt, date), count) in dup_counter {
        if count > 1 {
            duplicate_alerts.push(DuplicateAlert {
                payer_name: name,
                amount: amt,
                date,
                count,
            });
        }
    }

    let mut total_expenses: i64 = 0;
    let mut expense_months: HashMap<String, i64> = HashMap::new();
    for exp in &envelope.expenses {
        total_expenses += exp.amount.max(0);
        let ym: String = exp.expense_date.chars().take(7).collect();
        if !ym.is_empty() {
            *expense_months.entry(ym).or_insert(0) += exp.amount.max(0);
        }
    }

    let month_count = expense_months.len().max(1) as i64;
    let avg_monthly_expense = total_expenses / month_count;
    let net_balance = total_income - total_expenses;

    let runway_months = if avg_monthly_expense > 0 && net_balance > 0 {
        ((net_balance as f64 / avg_monthly_expense as f64) * 10.0).round() / 10.0
    } else if net_balance <= 0 {
        0.0
    } else {
        99.0
    };
    let runway_weeks = ((runway_months * 4.33) * 10.0).round() / 10.0;

    let mut member_reports = Vec::new();
    let mut total_compliance_sum: u32 = 0;
    let mut total_arrears_amount: i64 = 0;

    for m in &envelope.members {
        let m_name = m.name.trim().to_lowercase();
        let mut paid: i64 = 0;
        let mut locked_weeks: u32 = 0;
        let mut unlocked_amount: i64 = 0;

        for tx in &txs {
            if !is_approved_status(&tx.status) {
                continue;
            }
            let raw_payer = if !tx.payer_name.is_empty() {
                tx.payer_name.to_lowercase()
            } else {
                tx.keterangan.to_lowercase()
            };
            let clean_payer = raw_payer.split('-').next().unwrap_or("").trim();
            if !clean_payer.is_empty() && !m_name.is_empty()
                && (clean_payer.contains(&m_name) || m_name.contains(clean_payer))
            {
                let amt = if tx.amount > 0 { tx.amount } else { tx.jumlah };
                paid += amt.max(0);
                // Historical Rate Lock: hormati weeks_covered yang tersimpan permanen pada transaksi lama
                if let Some(wc) = tx.weeks_covered {
                    if let Some(ar) = tx.applied_rate {
                        locked_weeks = locked_weeks.saturating_add(wc);
                        let leftover = (amt.max(0) - (wc as i64 * ar.max(1000))).max(0);
                        unlocked_amount += leftover;
                    } else {
                        locked_weeks = locked_weeks.saturating_add(wc);
                    }
                } else {
                    unlocked_amount += amt.max(0);
                }
            }
        }

        let (
            weeks_covered,
            remainder_amount,
            arrears_weeks,
            arrears_amount,
            advance_weeks,
            compliance_percent,
            status,
        ) = calc_member_dues(
            paid,
            locked_weeks,
            unlocked_amount,
            envelope.weekly_rate,
            envelope.elapsed_weeks,
        );

        total_compliance_sum += compliance_percent;
        total_arrears_amount += arrears_amount;

        member_reports.push(MemberWeeklyReport {
            id: m.id.clone(),
            name: m.name.clone(),
            total_paid: paid,
            weeks_covered,
            remainder_amount,
            arrears_weeks,
            arrears_amount,
            advance_weeks,
            compliance_percent,
            status,
        });
    }

    let overall_compliance_percent = if envelope.members.is_empty() {
        100
    } else {
        total_compliance_sum / envelope.members.len() as u32
    };

    let result = KasAuditResult {
        total_approved_income: total_income,
        total_expenses,
        net_balance,
        avg_monthly_expense,
        runway_months,
        runway_weeks,
        overall_compliance_percent,
        total_arrears_amount,
        duplicate_alerts,
        member_reports,
    };

    serde_json::to_string(&result)
        .map_err(|e| js_err(format!("Gagal serialisasi hasil audit: {e}")))
}

#[derive(Deserialize)]
struct WeeklyDuesInput {
    #[serde(default)]
    total_paid: i64,
    #[serde(default)]
    locked_weeks: u32,
    #[serde(default)]
    unlocked_amount: Option<i64>,
    #[serde(default = "default_weekly_rate")]
    weekly_rate: i64,
    #[serde(default = "default_elapsed_weeks")]
    elapsed_weeks: u32,
}

#[derive(Serialize)]
struct WeeklyDuesOutput {
    total_paid: i64,
    weekly_rate: i64,
    elapsed_weeks: u32,
    weeks_covered: u32,
    remainder_amount: i64,
    arrears_weeks: u32,
    arrears_amount: i64,
    advance_weeks: u32,
    compliance_percent: u32,
    status: String,
}

/// Menghitung status iuran mingguan & deposit/tunggakan presisi (pembagian bulat + modulo).
#[wasm_bindgen]
pub fn calculate_weekly_dues_status(payload_json: &str) -> Result<String, JsValue> {
    let input: WeeklyDuesInput = serde_json::from_str(payload_json)
        .map_err(|e| js_err(format!("Payload weekly dues tidak valid: {e}")))?;

    let unlocked = input.unlocked_amount.unwrap_or(input.total_paid);
    let (
        weeks_covered,
        remainder_amount,
        arrears_weeks,
        arrears_amount,
        advance_weeks,
        compliance_percent,
        status,
    ) = calc_member_dues(
        input.total_paid,
        input.locked_weeks,
        unlocked,
        input.weekly_rate,
        input.elapsed_weeks,
    );

    let out = WeeklyDuesOutput {
        total_paid: input.total_paid,
        weekly_rate: input.weekly_rate.max(1000),
        elapsed_weeks: input.elapsed_weeks,
        weeks_covered,
        remainder_amount,
        arrears_weeks,
        arrears_amount,
        advance_weeks,
        compliance_percent,
        status,
    };

    serde_json::to_string(&out)
        .map_err(|e| js_err(format!("Gagal serialisasi weekly dues: {e}")))
}

#[derive(Serialize, Deserialize)]
struct SignedBackupEnvelope {
    schema_version: String,
    app: String,
    sha256: String,
    data: serde_json::Value,
}

/// Membungkus snapshot data cadangan dengan segel integritas SHA-256.
#[wasm_bindgen]
pub fn create_signed_backup(payload_json: &str) -> Result<String, JsValue> {
    let data: serde_json::Value = serde_json::from_str(payload_json)
        .map_err(|e| js_err(format!("JSON backup tidak valid: {e}")))?;
    let canonical_data = serde_json::to_string(&data)
        .map_err(|e| js_err(format!("Gagal serialisasi data backup: {e}")))?;
    let digest = sha256_hex(canonical_data.as_bytes());

    let envelope = SignedBackupEnvelope {
        schema_version: "1.0".to_string(),
        app: "Southern Kas".to_string(),
        sha256: digest,
        data,
    };

    serde_json::to_string_pretty(&envelope)
        .map_err(|e| js_err(format!("Gagal membuat JSON backup bertanda tangan: {e}")))
}

/// Memverifikasi keaslian file backup JSON bertanda tangan SHA-256.
#[wasm_bindgen]
pub fn verify_signed_backup(backup_json: &str) -> Result<bool, JsValue> {
    let envelope: SignedBackupEnvelope = match serde_json::from_str(backup_json) {
        Ok(env) => env,
        Err(_) => return Ok(false),
    };
    let canonical_data = serde_json::to_string(&envelope.data)
        .map_err(|e| js_err(format!("Gagal memproses isi backup: {e}")))?;
    let computed = sha256_hex(canonical_data.as_bytes());
    Ok(computed.eq_ignore_ascii_case(envelope.sha256.trim()))
}

/// Menghasilkan hash SHA-256 bersalt untuk PIN kunci aplikasi lokal (4-6 digit).
#[wasm_bindgen]
pub fn hash_pin_sha256(pin: &str, salt: &str) -> String {
    let combined = format!("{}:{}", salt.trim(), pin.trim());
    sha256_hex(combined.as_bytes())
}
