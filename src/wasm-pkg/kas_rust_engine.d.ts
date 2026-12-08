/* tslint:disable */
/* eslint-disable */

/**
 * Audit analitik kas: ketahanan saldo (cash runway), kepatuhan iuran mingguan/tunggakan,
 * dan deteksi transaksi berpotensi duplikat.
 */
export function audit_kas_analytics(transactions_json: string, members_json: string): string;

/**
 * Menghitung status iuran mingguan & deposit/tunggakan presisi (pembagian bulat + modulo).
 */
export function calculate_weekly_dues_status(payload_json: string): string;

/**
 * Kompres foto profil anggota dengan center-crop proporsional (4:5 pasfoto / persegi)
 * dan pengecilan dimensi maksimal ke `max_size`.
 */
export function compress_member_photo(bytes: Uint8Array | number[], max_size: number, quality: number): Uint8Array;

/**
 * Kompres foto nota / struk pengeluaran tanpa crop agar seluruh baris nominal terbaca jelas.
 */
export function compress_receipt_photo(bytes: Uint8Array | number[], max_size: number, quality: number): Uint8Array;

/**
 * Membungkus snapshot data cadangan dengan segel integritas SHA-256.
 */
export function create_signed_backup(payload_json: string): string;

/**
 * Menghasilkan PDF laporan/kwitansi kas rapi + kode integritas SHA-256.
 */
export function generate_kas_pdf_and_hash(payload_json: string): any;

/**
 * Menghasilkan SVG QR Code tajam untuk kwitansi digital anggota.
 */
export function generate_receipt_qr_svg(receipt_text: string): string;

/**
 * Menghasilkan hash SHA-256 bersalt untuk PIN kunci aplikasi lokal (4-6 digit).
 */
export function hash_pin_sha256(pin: string, salt: string): string;

/**
 * Memverifikasi keaslian file backup JSON bertanda tangan SHA-256.
 */
export function verify_signed_backup(backup_json: string): boolean;
