/* @ts-self-types="./kas_rust_engine.d.ts" */
import * as wasm from "./kas_rust_engine_bg.wasm";
import { __wbg_set_wasm } from "./kas_rust_engine_bg.js";

__wbg_set_wasm(wasm);
wasm.__wbindgen_start();
export {
    audit_kas_analytics, calculate_weekly_dues_status, compress_member_photo, compress_receipt_photo, create_signed_backup, generate_kas_pdf_and_hash, generate_receipt_qr_svg, hash_pin_sha256, verify_signed_backup
} from "./kas_rust_engine_bg.js";
