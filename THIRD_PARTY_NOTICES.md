# VisualTalk — Third-Party Software Notices

Product version: 3.6.1  
Generated: 2027-01-02  
Regenerate with: `pnpm notices` (runs `scripts/generate-notices.py`)

VisualTalk incorporates the third-party software listed below. This document satisfies the attribution and notice requirements of those licenses (MIT, Apache-2.0 §4, BSD, ISC, Zlib, Unicode-3.0, MPL-2.0 §3, CDLA-Permissive-2.0 and others). The full text of each license is reproduced in section 5.

VisualTalk itself is free software: the Community Edition is licensed under the GNU Affero General Public License, version 3 (see the `LICENSE` file, and `EULA` for the additional terms and notices). The Pro Edition is a separate commercial application under `EULA-PRO`, and a commercial license is also available for the Community Edition source. Nothing in this document changes the terms applying to VisualTalk's own code.

## 1. Summary

- Shipped (statically linked or bundled) components: **799**
- Build-time-only components (not distributed): **85**
- No GPL, AGPL, SSPL, BUSL, Elastic License or Commons Clause third-party component is linked into any distributed binary. (VisualTalk's own Community Edition code is AGPL-3.0; this line is about the components listed below.)
- Weak copyleft present: MPL-2.0 (file-scoped, see section 6) and CDLA-Permissive-2.0 (root CA certificate data).

**License elections.** Where a component offers a choice of licenses, VisualTalk elects the permissive alternative:

- `MIT OR Apache-2.0 OR LGPL-2.1-or-later` → elects **MIT OR Apache-2.0**. `r-efi` is triple-licensed. VisualTalk elects MIT OR Apache-2.0, so no LGPL obligation arises and no LGPL text needs to be reproduced.

| License expression | Components |
| --- | --- |
| `MIT OR Apache-2.0` | 363 |
| `MIT` | 191 |
| `Apache-2.0 OR MIT` | 68 |
| `MIT/Apache-2.0` | 32 |
| `Apache-2.0` | 25 |
| `Unicode-3.0` | 24 |
| `Zlib OR Apache-2.0 OR MIT` | 19 |
| `Unlicense OR MIT` | 9 |
| `Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT` | 7 |
| `BSD-3-Clause` | 6 |
| `Apache-2.0/MIT` | 6 |
| `MPL-2.0` | 6 |
| `ISC` | 4 |
| `Zlib` | 3 |
| `Apache-2.0 OR ISC OR MIT` | 3 |
| `MIT OR Apache-2.0 OR Zlib` | 2 |
| `MIT OR Zlib OR Apache-2.0` | 2 |
| `BSD-3-Clause OR MIT OR Apache-2.0` | 2 |
| `0BSD` | 2 |
| `MIT OR Apache-2.0 OR LGPL-2.1-or-later` | 2 |
| `Unlicense/MIT` | 2 |
| `BSD-2-Clause OR Apache-2.0 OR MIT` | 2 |
| `0BSD OR MIT OR Apache-2.0` | 1 |
| `ISC AND (Apache-2.0 OR ISC)` | 1 |
| `ISC AND (Apache-2.0 OR ISC) AND Apache-2.0 AND MIT AND BSD-3-Clause AND (Apache-2.0 OR ISC OR MIT) AND (Apache-2.0 OR ISC OR MIT-0)` | 1 |
| `BSD-3-Clause AND MIT` | 1 |
| `BSD-3-Clause/MIT` | 1 |
| `license-file:LICENSE` | 1 |
| `MIT or Apache-2.0` | 1 |
| `Apache-2.0 AND MIT` | 1 |
| `CC0-1.0 OR MIT-0 OR Apache-2.0` | 1 |
| `(Apache-2.0 OR MIT) AND BSD-3-Clause` | 1 |
| `Apache-2.0 / MIT` | 1 |
| `Apache-2.0 AND ISC` | 1 |
| `(MIT OR Apache-2.0) AND ISC` | 1 |
| `Apache-2.0 OR BSL-1.0` | 1 |
| `Apache-2.0 WITH LLVM-exception` | 1 |
| `CC0-1.0` | 1 |
| `(MIT OR Apache-2.0) AND Unicode-3.0` | 1 |
| `CDLA-Permissive-2.0` | 1 |
| `(Apache-2.0 AND BSD-3-Clause)` | 1 |

## 2. Direct dependencies

| Ecosystem | Component | Version | License |
| --- | --- | --- | --- |
| crates.io | `base64` | 0.23.1 | MIT OR Apache-2.0 |
| crates.io | `chrono` | 0.4.45 | MIT OR Apache-2.0 |
| crates.io | `dotenvy` | 0.15.7 | MIT |
| crates.io | `hmac` | 0.13.0 | MIT OR Apache-2.0 |
| crates.io | `icalendar` | 0.17.14 | MIT/Apache-2.0 |
| crates.io | `keyring` | 4.2.0 | MIT OR Apache-2.0 |
| crates.io | `lettre` | 0.11.23 | MIT |
| crates.io | `livekit-api` | 0.9.0 | Apache-2.0 |
| crates.io | `livekit-protocol` | 0.8.1 | Apache-2.0 |
| crates.io | `native-tls` | 0.2.18 | MIT OR Apache-2.0 |
| crates.io | `openssl` | 0.10.81 | Apache-2.0 |
| crates.io | `png` | 0.18.1 | MIT OR Apache-2.0 |
| crates.io | `qrcode` | 0.15.0 | MIT OR Apache-2.0 |
| crates.io | `rand` | 0.10.3 | MIT OR Apache-2.0 |
| crates.io | `reqwest` | 0.13.5 | MIT OR Apache-2.0 |
| crates.io | `rqrr` | 0.11.0 | (MIT OR Apache-2.0) AND ISC |
| crates.io | `serde` | 1.0.229 | MIT OR Apache-2.0 |
| crates.io | `serde_json` | 1.0.151 | MIT OR Apache-2.0 |
| crates.io | `sha2` | 0.11.0 | MIT OR Apache-2.0 |
| crates.io | `sysinfo` | 0.33.1 | MIT |
| crates.io | `tauri` | 2.12.3 | Apache-2.0 OR MIT |
| crates.io | `tauri-build` | 2.7.2 | Apache-2.0 OR MIT |
| crates.io | `tauri-plugin-deep-link` | 2.6.3 | Apache-2.0 OR MIT |
| crates.io | `tauri-plugin-dialog` | 2.8.1 | Apache-2.0 OR MIT |
| crates.io | `tauri-plugin-opener` | 2.7.0 | Apache-2.0 OR MIT |
| crates.io | `tauri-plugin-single-instance` | 2.5.5 | Apache-2.0 OR MIT |
| crates.io | `tauri-plugin-store` | 2.5.0 | Apache-2.0 OR MIT |
| crates.io | `tokio` | 1.53.2 | MIT |
| crates.io | `url` | 2.5.8 | MIT OR Apache-2.0 |
| crates.io | `urlencoding` | 2.1.3 | MIT |
| npm | `@mediapipe/tasks-vision` | 1.5.0 | Apache-2.0 |
| npm | `@tauri-apps/api` | 2.12.4 | Apache-2.0 OR MIT |
| npm | `@tauri-apps/plugin-deep-link` | 2.6.3 | MIT OR Apache-2.0 |
| npm | `@tauri-apps/plugin-dialog` | 2.8.3 | MIT OR Apache-2.0 |
| npm | `@tauri-apps/plugin-opener` | 2.7.2 | MIT OR Apache-2.0 |
| npm | `@tauri-apps/plugin-store` | 2.5.0 | MIT OR Apache-2.0 |
| npm | `livekit-client` | 2.23.0 | Apache-2.0 |
| npm | `solid-icons` | 1.2.0 | MIT |
| npm | `solid-js` | 1.9.17 | MIT |

## 3. All shipped components

### crates.io (773)

| Component | Version | License | Copyright |
| --- | --- | --- | --- |
| `adler2` | 2.0.1 | 0BSD OR MIT OR Apache-2.0 | Copyright (C) Jonas Schievink <jonasschievink@gmail.com> |
| `aead` | 0.5.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `aegis` | 0.9.21 | MIT | Copyright (c) 2020-2026 Frank Denis |
| `aes` | 0.8.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `aes` | 0.9.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `aes-gcm` | 0.10.3 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `aho-corasick` | 1.1.5 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| `alloc-no-stdlib` | 3.0.0 | BSD-3-Clause | Copyright (c) 2016 Dropbox, Inc. |
| `alloc-stdlib` | 0.3.0 | BSD-3-Clause |  |
| `allocator-api2` | 0.4.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `android-native-keyring-store` | 1.0.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `android_system_properties` | 0.1.6 | MIT OR Apache-2.0 | Copyright 2016 Nicolas Silva |
| `anstream` | 1.0.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `anstyle` | 1.0.14 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `anstyle-parse` | 1.0.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `anstyle-query` | 1.1.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `anstyle-wincon` | 3.0.11 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `antithesis_sdk` | 0.2.9 | MIT |  |
| `anyhow` | 1.0.104 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `apple-native-keyring-store` | 1.0.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `arc-swap` | 1.9.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `aristo` | 0.4.1 | MIT |  |
| `aristo-macros` | 0.4.1 | MIT |  |
| `assoc` | 0.1.3 | MIT |  |
| `async-broadcast` | 0.7.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `async-channel` | 2.5.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `async-executor` | 1.14.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `async-io` | 2.6.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `async-lock` | 3.4.2 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `async-process` | 2.5.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `async-recursion` | 1.2.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `async-signal` | 0.2.14 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `async-task` | 4.7.1 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `async-trait` | 0.1.92 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `atk` | 0.18.2 | MIT | The above copyright notice and this permission notice shall be included in all |
| `atk-sys` | 0.18.2 | MIT | The above copyright notice and this permission notice shall be included in all |
| `atomic-waker` | 1.1.2 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `autocfg` | 1.5.1 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `aws-lc-rs` | 1.18.1 | ISC AND (Apache-2.0 OR ISC) | "Licensor" shall mean the copyright owner or entity authorized by |
| `aws-lc-sys` | 0.45.0 | ISC AND (Apache-2.0 OR ISC) AND Apache-2.0 AND MIT AND BSD-3-Clause AND (Apache-2.0 OR ISC OR MIT) AND (Apache-2.0 OR ISC OR MIT-0) | Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved. |
| `base64` | 0.21.7 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `base64` | 0.22.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `base64` | 0.23.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `bigdecimal` | 0.4.11 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `bindgen` | 0.69.5 | BSD-3-Clause | Copyright (c) 2013, Jyun-Yan You |
| `bit-set` | 0.8.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `bit-vec` | 0.8.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `bitflags` | 1.3.2 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `bitflags` | 2.13.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `bitvec` | 1.1.1 | MIT | Copyright (c) 2018 myrrlyn (Alexander Payne) |
| `block-buffer` | 0.10.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `block-buffer` | 0.12.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `block-padding` | 0.3.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `block-padding` | 0.4.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `block2` | 0.6.2 | MIT |  |
| `blocking` | 1.7.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `branches` | 0.4.6 | MIT | Copyright (c) 2023 Khashayar Fereidani |
| `brotli` | 9.0.0 | BSD-3-Clause AND MIT | Copyright (c) 2016 Dropbox, Inc. |
| `brotli-decompressor` | 6.0.1 | BSD-3-Clause/MIT | Copyright (c) 2016 Dropbox, Inc. |
| `bs58` | 0.5.1 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `bumpalo` | 3.20.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `bytemuck` | 1.25.2 | Zlib OR Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by the copyright owner that is granting the Lic |
| `bytemuck_derive` | 1.12.1 | Zlib OR Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by the copyright owner that is granting the Lic |
| `byteorder` | 1.5.0 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| `bytes` | 1.12.1 | MIT | Copyright (c) 2018 Carl Lerche |
| `cairo-rs` | 0.18.5 | MIT | The above copyright notice and this permission notice shall be included in all |
| `cairo-sys-rs` | 0.18.2 | MIT | The above copyright notice and this permission notice shall be included in all |
| `camino` | 1.2.6 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cargo-platform` | 0.1.9 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cargo_metadata` | 0.19.2 | MIT | The above copyright notice and this permission notice |
| `cargo_toml` | 1.0.1 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `cbc` | 0.1.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cbc` | 0.2.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cc` | 1.11.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cesu8` | 1.1.0 | Apache-2.0/MIT |  |
| `cexpr` | 0.6.0 | Apache-2.0/MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `cfb` | 0.14.0 | MIT | Copyright (c) 2017 Matthew D. Steele |
| `cfg-expr` | 0.15.8 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cfg-if` | 1.0.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cfg_aliases` | 0.2.2 | MIT | Copyright (c) 2020 Katharos Technology |
| `cfg_block` | 0.1.1 | license-file:LICENSE | Copyright 2022 Trevor Gross |
| `chacha20` | 0.10.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `chrono` | 0.4.45 | MIT OR Apache-2.0 | Apache 2.0 License [2]. Copyright (c) 2014--2026, Kang Seonghoon and |
| `cipher` | 0.4.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cipher` | 0.5.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `clang-sys` | 1.9.1 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `clap` | 4.6.7 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `clap_builder` | 4.6.7 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `clap_derive` | 4.6.7 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `clap_lex` | 1.1.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cmake` | 0.1.58 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cmov` | 0.5.4 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `colorchoice` | 1.0.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `combine` | 4.6.8 | MIT | Copyright (c) 2015 Markus Westerlind |
| `concurrent-queue` | 2.5.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `const-oid` | 0.10.2 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `const-random` | 0.1.18 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `const-random-macro` | 0.1.16 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cookie` | 0.18.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `core-foundation` | 0.10.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `core-foundation` | 0.9.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `core-foundation-sys` | 0.8.7 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `core-graphics` | 0.25.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `core-graphics-types` | 0.2.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `core_detect` | 1.0.0 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cpubits` | 0.1.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cpufeatures` | 0.2.17 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cpufeatures` | 0.3.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `crc32c` | 0.6.9 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `crc32fast` | 1.5.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `crossbeam-channel` | 0.5.17 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `crossbeam-deque` | 0.8.8 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `crossbeam-epoch` | 0.9.21 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `crossbeam-utils` | 0.8.23 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `crunchy` | 0.2.4 | MIT | Copyright 2017-2023 Eira Fransham. |
| `crypto-common` | 0.1.7 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `crypto-common` | 0.2.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `cssparser` | 0.37.0 | MPL-2.0 |  |
| `cssparser-macros` | 0.7.1 | MPL-2.0 |  |
| `ctor` | 1.0.13 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `ctr` | 0.9.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `ctutils` | 0.4.3 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `darling` | 0.24.1 | MIT | Copyright (c) 2017 Ted Driggs |
| `darling_core` | 0.24.1 | MIT | Copyright (c) 2017 Ted Driggs |
| `darling_macro` | 0.24.1 | MIT | Copyright (c) 2017 Ted Driggs |
| `dashmap` | 6.2.1 | MIT | Copyright (c) 2019 Acrimon |
| `data-encoding` | 2.11.1 | MIT | Copyright (c) 2015-2020 Julien Cretin |
| `db-keystore` | 0.5.2 | MIT or Apache-2.0 |  |
| `dbus` | 0.9.12 | Apache-2.0/MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `dbus-secret-service` | 4.1.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `dbus-secret-service-keyring-store` | 1.0.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `defmt` | 1.1.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `defmt-macros` | 1.1.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `defmt-parser` | 1.0.0 | MIT OR Apache-2.0 |  |
| `deranged` | 0.5.8 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `derive_more` | 2.1.1 | MIT | Copyright (c) 2016 Jelte Fennema |
| `derive_more-impl` | 2.1.1 | MIT | Copyright (c) 2016 Jelte Fennema |
| `device-info` | 0.1.1 | Apache-2.0 |  |
| `digest` | 0.10.7 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `digest` | 0.11.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `dirs` | 7.0.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `dirs-sys` | 0.5.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `dispatch2` | 0.3.1 | Zlib OR Apache-2.0 OR MIT |  |
| `displaydoc` | 0.2.7 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `dlopen2` | 0.8.2 | MIT |  |
| `dlopen2_derive` | 0.4.3 | MIT |  |
| `dlv-list` | 0.5.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `dom_query` | 0.28.0 | MIT | Copyright (c) 2023 Mykola Humanov |
| `dotenvy` | 0.15.7 | MIT | Copyright (c) 2014 Santiago Lapresta and contributors |
| `dpi` | 0.1.2 | Apache-2.0 AND MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `dtoa` | 1.0.11 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `dtoa-short` | 0.3.5 | MPL-2.0 |  |
| `dunce` | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 | exclusive Copyright and Related Rights (defined below) upon the creator |
| `dyn-clone` | 1.0.20 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `either` | 1.19.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `email-encoding` | 0.4.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `email_address` | 0.2.9 | MIT | Copyright (c) 2019 Simon Johnston |
| `embed-resource` | 3.0.12 | MIT | Copyright (c) 2017 nabijaczleweli |
| `embed_plist` | 1.2.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `encoding_rs` | 0.8.42 | (Apache-2.0 OR MIT) AND BSD-3-Clause | "Licensor" shall mean the copyright owner or entity authorized by |
| `endi` | 1.1.1 | MIT | The above copyright notice and this permission notice |
| `enumflags2` | 0.7.12 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by the copyright owner that is granting the Lic |
| `enumflags2_derive` | 0.7.12 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by the copyright owner that is granting the Lic |
| `env_filter` | 2.0.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `env_logger` | 0.11.11 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `equivalent` | 1.0.2 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `erased-serde` | 0.4.10 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `errno` | 0.3.14 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `event-listener` | 5.4.2 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `event-listener-strategy` | 0.5.4 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `fallible-iterator` | 0.3.0 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `fastbloom` | 0.14.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `fastrand` | 2.5.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `fdeflate` | 0.3.7 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `field-offset` | 0.3.6 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `find-msvc-tools` | 0.1.15 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `fixedbitset` | 0.5.7 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `flate2` | 1.1.10 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `fnv` | 1.0.7 | Apache-2.0 / MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `foldhash` | 0.1.5 | Zlib | Copyright (c) 2024 Orson Peters |
| `foldhash` | 0.2.0 | Zlib | Copyright (c) 2024 Orson Peters |
| `foreign-types` | 0.3.2 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `foreign-types` | 0.5.0 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `foreign-types-macros` | 0.2.4 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `foreign-types-shared` | 0.1.1 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `foreign-types-shared` | 0.3.1 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `form_urlencoded` | 1.2.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `fs_extra` | 1.3.0 | MIT | Copyright (c) 2017 Denis Kurilenko |
| `funty` | 2.0.0 | MIT | Copyright (c) 2020 myrrlyn (Alexander Payne) |
| `futures` | 0.3.34 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `futures-channel` | 0.3.34 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `futures-core` | 0.3.34 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `futures-executor` | 0.3.34 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `futures-io` | 0.3.34 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `futures-lite` | 2.6.1 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `futures-macro` | 0.3.34 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `futures-sink` | 0.3.34 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `futures-task` | 0.3.34 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `futures-util` | 0.3.34 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `g2gen` | 1.2.2 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by the |
| `g2p` | 1.2.2 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by the |
| `g2poly` | 1.2.2 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by the |
| `gdk` | 0.18.2 | MIT | The above copyright notice and this permission notice shall be included in all |
| `gdk-pixbuf` | 0.18.5 | MIT | The above copyright notice and this permission notice shall be included in all |
| `gdk-pixbuf-sys` | 0.18.0 | MIT | The above copyright notice and this permission notice shall be included in all |
| `gdk-sys` | 0.18.2 | MIT | The above copyright notice and this permission notice shall be included in all |
| `gdkwayland-sys` | 0.18.2 | MIT | The above copyright notice and this permission notice shall be included in all |
| `gdkx11` | 0.18.2 | MIT | The above copyright notice and this permission notice shall be included in all |
| `gdkx11-sys` | 0.18.2 | MIT | The above copyright notice and this permission notice shall be included in all |
| `genawaiter` | 0.99.1 | MIT |  |
| `genawaiter-macro` | 0.99.1 | MIT/Apache-2.0 |  |
| `generator` | 0.8.12 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `generic-array` | 0.14.7 | MIT | Copyright (c) 2015 Bartłomiej Kamiński |
| `getrandom` | 0.2.17 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `getrandom` | 0.3.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `getrandom` | 0.4.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `ghash` | 0.5.1 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `gio` | 0.18.4 | MIT | The above copyright notice and this permission notice shall be included in all |
| `gio-sys` | 0.18.1 | MIT | The above copyright notice and this permission notice shall be included in all |
| `glib` | 0.18.5 | MIT | The above copyright notice and this permission notice shall be included in all |
| `glib-macros` | 0.18.5 | MIT | The above copyright notice and this permission notice shall be included in all |
| `glib-sys` | 0.18.1 | MIT | The above copyright notice and this permission notice shall be included in all |
| `glob` | 0.3.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `gobject-sys` | 0.18.0 | MIT | The above copyright notice and this permission notice shall be included in all |
| `gtk` | 0.18.2 | MIT | The above copyright notice and this permission notice shall be included in all |
| `gtk-sys` | 0.18.2 | MIT | The above copyright notice and this permission notice shall be included in all |
| `gtk3-macros` | 0.18.2 | MIT | The above copyright notice and this permission notice shall be included in all |
| `h2` | 0.4.20 | MIT | Copyright (c) 2017 h2 authors |
| `hashbrown` | 0.12.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `hashbrown` | 0.14.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `hashbrown` | 0.15.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `hashbrown` | 0.17.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `heck` | 0.4.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `heck` | 0.5.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `hermit-abi` | 0.5.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `hex` | 0.4.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `hkdf` | 0.12.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `hkdf` | 0.13.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `hmac` | 0.12.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `hmac` | 0.13.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `home` | 0.5.12 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `html5ever` | 0.39.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `http` | 1.5.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `http-body` | 1.1.0 | MIT | Copyright (c) 2019-2026 Sean McArthur & Hyper Contributors |
| `http-body-util` | 0.1.5 | MIT | Copyright (c) 2019-2026 Sean McArthur & Hyper Contributors |
| `httparse` | 1.10.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `httpdate` | 1.0.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `hybrid-array` | 0.4.15 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `hyper` | 1.12.0 | MIT | Copyright (c) 2014-2026 Sean McArthur |
| `hyper-rustls` | 0.27.10 | Apache-2.0 OR ISC OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `hyper-tls` | 0.6.0 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `hyper-util` | 0.1.21 | MIT | Copyright (c) 2023-2025 Sean McArthur |
| `iana-time-zone` | 0.1.65 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `iana-time-zone-haiku` | 0.1.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `icalendar` | 0.17.14 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `ico` | 0.5.0 | MIT | Copyright (c) 2018 Matthew D. Steele |
| `icu_collator` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `icu_collator_data` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `icu_collections` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `icu_locale` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `icu_locale_core` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `icu_locale_data` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `icu_locale_fallback` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `icu_locale_fallback_data` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `icu_normalizer` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `icu_normalizer_data` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `icu_properties` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `icu_properties_data` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `icu_provider` | 2.4.0 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `ident_case` | 1.0.1 | MIT/Apache-2.0 | The above copyright notice and this permission notice shall be included in all |
| `idna` | 1.1.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `idna_adapter` | 1.2.2 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `indexmap` | 1.9.3 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `indexmap` | 2.14.2 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `infer` | 0.22.0 | MIT | Copyright (c) 2019 Bojan |
| `inout` | 0.1.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `inout` | 0.2.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `intrusive-collections` | 0.9.7 | Apache-2.0/MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `io-uring` | 0.7.16 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `ipnet` | 2.12.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `is-docker` | 0.2.0 | MIT | Copyright (c) 2023 Sean Larkin |
| `is-wsl` | 0.4.0 | MIT | Copyright (c) 2023 Sean Larkin |
| `is_terminal_polyfill` | 1.70.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `iso8601` | 0.6.6 | MIT | Copyright (c) 2015 Jan-Erik Rediger, Hendrik Sollich |
| `itertools` | 0.12.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `itertools` | 0.14.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `itoa` | 1.0.18 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `javascriptcore-rs` | 1.1.2 | MIT | Copyright (c) 2013-2021, The Gtk-rs Project Developers. |
| `javascriptcore-rs-sys` | 1.1.1 | MIT | Copyright (c) 2013-2017, The Gtk-rs Project Developers. |
| `jiff` | 0.2.38 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| `jiff-core` | 0.1.1 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| `jiff-static` | 0.2.38 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| `jiff-tzdb` | 0.1.9 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| `jiff-tzdb-platform` | 0.1.3 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| `jni` | 0.21.1 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `jni` | 0.22.4 | MIT OR Apache-2.0 |  |
| `jni-macros` | 0.22.4 | MIT OR Apache-2.0 |  |
| `jni-sys` | 0.3.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `jni-sys` | 0.4.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `jni-sys-macros` | 0.4.1 | MIT OR Apache-2.0 |  |
| `jobserver` | 0.1.35 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `js-sys` | 0.3.106 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `json-patch` | 4.2.0 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `jsonptr` | 0.7.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `jsonwebtoken` | 10.4.0 | MIT | Copyright (c) 2015 Vincent Prouillet |
| `keyboard-types` | 0.8.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `keyring` | 4.2.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `keyring-core` | 1.0.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `lazy_static` | 1.5.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `lazycell` | 1.3.0 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `lettre` | 0.11.23 | MIT | Copyright (c) 2014-2024 Alexis Mousset <contact@amousset.me> |
| `libappindicator` | 0.9.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `libappindicator-sys` | 0.9.0 | Apache-2.0 OR MIT |  |
| `libc` | 0.2.190 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `libdbus-sys` | 0.2.7 | Apache-2.0/MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `libloading` | 0.7.4 | ISC | Copyright © 2015, Simonas Kazlauskas |
| `libloading` | 0.8.9 | ISC | Copyright © 2015, Simonas Kazlauskas |
| `libm` | 0.2.16 | MIT | The above copyright notice and this permission notice shall be included in all |
| `libredox` | 0.1.25 | MIT | Copyright (c) 2023 4lDO2 |
| `linkme` | 0.3.38 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `linkme-impl` | 0.3.38 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `linux-keyutils` | 0.2.5 | Apache-2.0 OR MIT |  |
| `linux-keyutils-keyring-store` | 1.0.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `linux-raw-sys` | 0.12.1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `linux-raw-sys` | 0.4.15 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `litemap` | 0.8.3 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `livekit-api` | 0.9.0 | Apache-2.0 |  |
| `livekit-common` | 0.1.5 | Apache-2.0 |  |
| `livekit-net` | 0.1.3 | Apache-2.0 |  |
| `livekit-protocol` | 0.8.1 | Apache-2.0 |  |
| `livekit-region` | 0.1.1 | Apache-2.0 |  |
| `livekit-signaling` | 0.1.6 | Apache-2.0 |  |
| `livekit-token` | 0.3.0 | Apache-2.0 |  |
| `lock_api` | 0.4.14 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `log` | 0.4.34 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `loom` | 0.7.3 | MIT | Copyright (c) 2019 Carl Lerche |
| `lru` | 0.18.5 | MIT | Copyright (c) 2016 Jerome Froelich |
| `lru-slab` | 0.1.3 | MIT OR Apache-2.0 OR Zlib | "Licensor" shall mean the copyright owner or entity authorized by |
| `markup5ever` | 0.39.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `matchers` | 0.2.0 | MIT | Copyright (c) 2019 Eliza Weisman |
| `memchr` | 2.8.3 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| `memoffset` | 0.9.1 | MIT | Copyright (c) 2017 Gilad Naaman |
| `miette` | 7.6.0 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `miette-derive` | 7.6.0 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by the copyright |
| `mime` | 0.3.17 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `minimal-lexical` | 0.2.1 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `miniz_oxide` | 0.8.9 | MIT OR Zlib OR Apache-2.0 | Copyright 2013-2014 RAD Game Tools and Valve Software |
| `miniz_oxide` | 0.9.1 | MIT OR Zlib OR Apache-2.0 | Copyright 2013-2014 RAD Game Tools and Valve Software |
| `mio` | 1.2.4 | MIT | Copyright (c) 2014 Carl Lerche and other MIO contributors |
| `muda` | 0.20.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `multimap` | 0.10.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `multiversion_no_op` | 1.0.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `native-tls` | 0.2.18 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `ndk` | 0.9.0 | MIT OR Apache-2.0 |  |
| `ndk-context` | 0.1.1 | MIT OR Apache-2.0 |  |
| `ndk-sys` | 0.6.0+11769913 | MIT OR Apache-2.0 |  |
| `new_debug_unreachable` | 1.0.6 | MIT | Copyright (c) 2015 Jonathan Reem |
| `nix` | 0.31.3 | MIT | Copyright (c) 2015 Carl Lerche + nix-rust Authors |
| `nom` | 7.1.3 | MIT | Copyright (c) 2014-2019 Geoffroy Couprie |
| `nom` | 8.0.0 | MIT | Copyright (c) 2014-2019 Geoffroy Couprie |
| `nom-language` | 0.1.0 | MIT |  |
| `ntapi` | 0.4.3 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `nu-ansi-term` | 0.50.3 | MIT | Copyright (c) 2014 Benjamin Sago |
| `num` | 0.4.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `num-bigint` | 0.4.8 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `num-complex` | 0.4.6 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `num-conv` | 0.2.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `num-integer` | 0.1.47 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `num-iter` | 0.1.46 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `num-rational` | 0.4.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `num-traits` | 0.2.19 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `num_enum` | 0.7.6 | BSD-3-Clause OR MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `num_enum_derive` | 0.7.6 | BSD-3-Clause OR MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `objc2` | 0.6.5 | MIT |  |
| `objc2-app-kit` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-cloud-kit` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-core-data` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-core-foundation` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-core-graphics` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-core-image` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-core-location` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-core-text` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-encode` | 4.1.0 | MIT |  |
| `objc2-exception-helper` | 0.1.1 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-foundation` | 0.3.2 | MIT |  |
| `objc2-io-surface` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-quartz-core` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-ui-kit` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-user-notifications` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `objc2-web-kit` | 0.3.2 | Zlib OR Apache-2.0 OR MIT |  |
| `once_cell` | 1.21.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `once_cell_polyfill` | 1.70.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `opaque-debug` | 0.3.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `open` | 5.4.4 | MIT | Copyright © `2015` `Sebastian Thiel` |
| `openssl` | 0.10.81 | Apache-2.0 | Copyright 2011-2017 Google Inc. |
| `openssl-macros` | 0.1.1 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `openssl-probe` | 0.2.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `openssl-src` | 300.6.1+3.6.3 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `openssl-sys` | 0.9.117 | MIT | Copyright (c) 2014 Alex Crichton |
| `option-ext` | 0.2.0 | MPL-2.0 |  |
| `ordered-multimap` | 0.7.3 | MIT | Copyright (c) 2018 sgodwincs |
| `ordered-stream` | 0.2.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `os_info` | 3.15.0 | MIT | Copyright (c) 2017 Stanislav Tkach |
| `owo-colors` | 3.5.0 | MIT | Copyright (c) 2020 - present The owo-colors Developers |
| `pack1` | 1.1.0 | Zlib OR Apache-2.0 OR MIT |  |
| `pango` | 0.18.3 | MIT | The above copyright notice and this permission notice shall be included in all |
| `pango-sys` | 0.18.0 | MIT | The above copyright notice and this permission notice shall be included in all |
| `parking` | 2.2.1 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `parking_lot` | 0.12.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `parking_lot_core` | 0.9.12 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `pastey` | 0.2.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `pbjson` | 0.9.0 | MIT |  |
| `pbjson-build` | 0.9.0 | MIT |  |
| `pbjson-types` | 0.9.0 | MIT |  |
| `percent-encoding` | 2.3.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `petgraph` | 0.8.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `phf` | 0.13.1 | MIT | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| `phf_codegen` | 0.13.1 | MIT | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| `phf_generator` | 0.13.1 | MIT | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| `phf_macros` | 0.13.1 | MIT | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| `phf_shared` | 0.13.1 | MIT | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| `pin-project-lite` | 0.2.17 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `piper` | 0.2.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `pkg-config` | 0.3.34 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `plist` | 1.10.1 | MIT | Copyright (c) 2015 Edward Barnard |
| `png` | 0.17.16 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `png` | 0.18.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `polling` | 3.11.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `polyval` | 0.6.2 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `portable-atomic` | 1.15.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `portable-atomic-util` | 0.2.8 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `potential_utf` | 0.1.6 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `powerfmt` | 0.2.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `ppv-lite86` | 0.2.21 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `precomputed-hash` | 0.1.1 | MIT | Copyright (c) 2017 Emilio Cobos Álvarez |
| `prettyplease` | 0.2.37 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `proc-macro-crate` | 1.3.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `proc-macro-crate` | 2.0.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `proc-macro-crate` | 3.5.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `proc-macro-error` | 1.0.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `proc-macro-error-attr` | 1.0.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `proc-macro2` | 1.0.107 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `progenitor-client` | 0.15.1 | MPL-2.0 |  |
| `prost` | 0.14.4 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `prost-build` | 0.14.4 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `prost-derive` | 0.14.4 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `prost-types` | 0.14.4 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `qrcode` | 0.15.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `quick-xml` | 0.42.0 | MIT | Copyright (c) 2016 Johann Tuffe |
| `quinn` | 0.11.12 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `quinn-proto` | 0.11.19 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `quinn-udp` | 0.5.16 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `quote` | 1.0.47 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `quoted_printable` | 0.5.2 | 0BSD | Copyright (C) 2019 by Kartikaya Gupta |
| `r-efi` | 5.3.0 | MIT OR Apache-2.0 OR LGPL-2.1-or-later |  |
| `r-efi` | 6.0.0 | MIT OR Apache-2.0 OR LGPL-2.1-or-later |  |
| `radium` | 0.7.0 | MIT | Copyright (c) 2019 kneecaw (Nika Layzell) |
| `rand` | 0.10.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rand` | 0.8.8 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rand` | 0.9.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rand_chacha` | 0.3.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rand_chacha` | 0.9.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rand_core` | 0.10.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rand_core` | 0.6.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rand_core` | 0.9.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rand_pcg` | 0.10.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rand_pcg` | 0.3.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rapidhash` | 4.5.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `raw-window-handle` | 0.6.2 | MIT OR Apache-2.0 OR Zlib | "Licensor" shall mean the copyright owner or entity authorized by |
| `rayon` | 1.12.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rayon-core` | 1.13.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `redox_syscall` | 0.5.18 | MIT | Copyright (c) 2017 Redox OS Developers |
| `redox_users` | 0.5.3 | MIT | Copyright (c) 2017 Jose Narvaez |
| `ref-cast` | 1.0.27 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `ref-cast-impl` | 1.0.27 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `regex` | 1.13.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `regex-automata` | 0.4.18 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `regex-syntax` | 0.8.11 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `reqwest` | 0.12.28 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `reqwest` | 0.13.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rfd` | 0.16.0 | MIT | Copyright (c) 2022 Bartłomiej Maryńczak |
| `ring` | 0.17.14 | Apache-2.0 AND ISC | "Licensor" shall mean the copyright owner or entity authorized by |
| `roaring` | 0.11.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `ron` | 0.12.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rqrr` | 0.11.0 | (MIT OR Apache-2.0) AND ISC | "Licensor" shall mean the copyright owner or entity authorized by |
| `rust-ini` | 0.21.3 | MIT | Copyright (c) 2014 Y. T. CHUNG |
| `rustc-hash` | 1.1.0 | Apache-2.0/MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `rustc-hash` | 2.1.3 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `rustc_version` | 0.4.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rustc_version_runtime` | 0.3.0 | MIT | Copyright (c) 2015 Sebastian Waisbrot |
| `rustix` | 0.38.44 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `rustix` | 1.1.5 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `rustls` | 0.23.45 | Apache-2.0 OR ISC OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `rustls-native-certs` | 0.8.4 | Apache-2.0 OR ISC OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `rustls-pki-types` | 1.15.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rustls-platform-verifier` | 0.7.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `rustls-platform-verifier-android` | 0.2.0 | MIT OR Apache-2.0 |  |
| `rustls-webpki` | 0.103.15 | ISC | Copyright 2015 Brian Smith. |
| `rustversion` | 1.0.23 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `ryu` | 1.0.23 | Apache-2.0 OR BSL-1.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `same-file` | 1.0.6 | Unlicense/MIT | Copyright (c) 2017 Andrew Gallant |
| `schannel` | 0.1.29 | MIT | Copyright (c) 2015 steffengy |
| `schemars` | 0.8.22 | MIT | Copyright (c) 2019 Graham Esau |
| `schemars` | 0.9.0 | MIT | Copyright (c) 2019 Graham Esau |
| `schemars` | 1.2.2 | MIT | Copyright (c) 2019 Graham Esau |
| `schemars_derive` | 0.8.22 | MIT | Copyright (c) 2019 Graham Esau |
| `scoped-tls` | 1.0.1 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `scopeguard` | 1.2.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `secret-service` | 5.2.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `security-framework` | 3.7.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `security-framework-sys` | 2.17.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `selectors` | 0.38.0 | MPL-2.0 |  |
| `semver` | 1.0.28 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serde` | 1.0.229 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serde-untagged` | 0.1.9 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serde_core` | 1.0.229 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serde_derive` | 1.0.229 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serde_derive_internals` | 0.29.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serde_json` | 1.0.151 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serde_repr` | 0.1.21 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serde_spanned` | 0.6.9 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serde_spanned` | 1.1.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serde_urlencoded` | 0.7.1 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serde_with` | 3.24.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serde_with_macros` | 3.24.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serialize-to-javascript` | 0.1.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `serialize-to-javascript-impl` | 0.1.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `servo_arc` | 0.4.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `sha1` | 0.10.7 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `sha1_smol` | 1.0.1 | BSD-3-Clause | Copyright (c) 2018, the respective contributors, as shown by the AUTHORS file. |
| `sha2` | 0.10.9 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `sha2` | 0.11.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `sharded-slab` | 0.1.7 | MIT | Copyright (c) 2019 Eliza Weisman |
| `shlex` | 1.3.0 | MIT OR Apache-2.0 | Copyright 2015 Nicholas Allegra (comex). |
| `shlex` | 2.0.1 | MIT OR Apache-2.0 | Copyright 2015 Nicholas Allegra (comex). |
| `shuttle` | 0.8.1 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `signal-hook-registry` | 1.4.8 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `signature` | 2.2.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `simd-adler32` | 0.3.10 | MIT | Copyright (c) [2021] [Marvin Countryman] |
| `simd_cesu8` | 1.2.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `simdutf8` | 0.1.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `simsimd` | 6.5.16 | Apache-2.0 |  |
| `siphasher` | 1.0.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `slab` | 0.4.12 | MIT | Copyright (c) 2019 Carl Lerche |
| `smallvec` | 1.16.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `socket2` | 0.6.5 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `softaes` | 0.1.8 | MIT | Copyright (c) 2020-2026 Frank Denis |
| `softbuffer` | 0.4.8 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `soup3` | 0.5.0 | MIT | Copyright (c) 2013-2017, The Gtk-rs Project Developers. |
| `soup3-sys` | 0.5.0 | MIT | Copyright (c) 2013-2017, The Gtk-rs Project Developers. |
| `stable_deref_trait` | 1.2.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `string_cache` | 0.9.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `string_cache_codegen` | 0.6.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `strsim` | 0.11.1 | MIT | Copyright (c) 2015 Danny Guo |
| `strum` | 0.26.3 | MIT | Copyright (c) 2019 Peter Glotfelty |
| `strum_macros` | 0.26.4 | MIT | Copyright (c) 2019 Peter Glotfelty |
| `subtle` | 2.6.1 | BSD-3-Clause | Copyright (c) 2016-2017 Isis Agora Lovecruft, Henry de Valence. All rights reserved. |
| `swift-rs` | 1.0.9 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `symlink` | 0.1.0 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `syn` | 1.0.109 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `syn` | 2.0.119 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `syn` | 3.0.7 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `sync_wrapper` | 1.0.2 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `synstructure` | 0.14.0 | MIT | Copyright 2016 Nika Layzell |
| `sysinfo` | 0.33.1 | MIT | Copyright (c) 2015 Guillaume Gomez |
| `system-configuration` | 0.7.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `system-configuration-sys` | 0.6.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `system-deps` | 6.2.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `tao` | 0.37.1 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `tao-macros` | 0.1.4 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `tap` | 1.0.1 | MIT | Copyright (c) 2017 Elliot Linder <darfink@gmail.com> |
| `target-lexicon` | 0.12.16 | Apache-2.0 WITH LLVM-exception | "Licensor" shall mean the copyright owner or entity authorized by |
| `tauri` | 2.12.3 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `tauri-build` | 2.7.2 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `tauri-codegen` | 2.7.2 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `tauri-macros` | 2.7.2 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `tauri-plugin` | 2.7.1 | Apache-2.0 OR MIT |  |
| `tauri-plugin-deep-link` | 2.6.3 | Apache-2.0 OR MIT | PackageCopyrightText: 2019-2022, The Tauri Programme in the Commons Conservancy |
| `tauri-plugin-dialog` | 2.8.1 | Apache-2.0 OR MIT | PackageCopyrightText: 2019-2022, The Tauri Programme in the Commons Conservancy |
| `tauri-plugin-fs` | 2.6.0 | Apache-2.0 OR MIT | PackageCopyrightText: 2019-2022, The Tauri Programme in the Commons Conservancy |
| `tauri-plugin-opener` | 2.7.0 | Apache-2.0 OR MIT | PackageCopyrightText: 2019-2022, The Tauri Programme in the Commons Conservancy |
| `tauri-plugin-single-instance` | 2.5.5 | Apache-2.0 OR MIT | PackageCopyrightText: 2019-2022, The Tauri Programme in the Commons Conservancy |
| `tauri-plugin-store` | 2.5.0 | Apache-2.0 OR MIT | PackageCopyrightText: 2019-2022, The Tauri Programme in the Commons Conservancy |
| `tauri-runtime` | 2.12.1 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `tauri-runtime-wry` | 2.12.1 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `tauri-utils` | 2.10.1 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `tauri-winres` | 0.3.6 | MIT | Copyright (c) 2023 - Present Tauri Apps Contributors |
| `tempfile` | 3.27.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `tendril` | 0.5.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `thiserror` | 1.0.69 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `thiserror` | 2.0.21 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `thiserror-impl` | 1.0.69 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `thiserror-impl` | 2.0.21 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `thread_local` | 1.1.10 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `time` | 0.3.55 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `time-core` | 0.1.9 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `time-macros` | 0.2.32 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `tiny-keccak` | 2.0.2 | CC0-1.0 | exclusive Copyright and Related Rights (defined below) upon the creator |
| `tinystr` | 0.8.5 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `tinyvec` | 1.13.3 | Zlib OR Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `tokio` | 1.53.2 | MIT | Copyright (c) Tokio Contributors |
| `tokio-macros` | 2.7.2 | MIT | Copyright (c) 2019 Yoshua Wuyts |
| `tokio-native-tls` | 0.3.1 | MIT | Copyright (c) 2019 Tokio Contributors |
| `tokio-rustls` | 0.26.6 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `tokio-tungstenite` | 0.29.0 | MIT | Copyright (c) 2017 Daniel Abramov |
| `tokio-util` | 0.7.20 | MIT | Copyright (c) Tokio Contributors |
| `toml` | 0.8.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `toml` | 1.1.8+spec-1.1.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `toml_datetime` | 0.6.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `toml_datetime` | 1.1.2+spec-1.1.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `toml_edit` | 0.19.15 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `toml_edit` | 0.20.2 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `toml_edit` | 0.25.17+spec-1.1.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `toml_parser` | 1.1.5+spec-1.1.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `toml_writer` | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `tower` | 0.5.3 | MIT | Copyright (c) 2019 Tower Contributors |
| `tower-http` | 0.6.11 | MIT | Copyright (c) 2019-2021 Tower Contributors |
| `tower-layer` | 0.3.3 | MIT | Copyright (c) 2019 Tower Contributors |
| `tower-service` | 0.3.3 | MIT | Copyright (c) 2019 Tower Contributors |
| `tracing` | 0.1.44 | MIT | Copyright (c) 2019 Tokio Contributors |
| `tracing-appender` | 0.2.5 | MIT | Copyright (c) 2019 Tokio Contributors |
| `tracing-attributes` | 0.1.31 | MIT | Copyright (c) 2019 Tokio Contributors |
| `tracing-core` | 0.1.36 | MIT | Copyright (c) 2019 Tokio Contributors |
| `tracing-log` | 0.2.0 | MIT | Copyright (c) 2019 Tokio Contributors |
| `tracing-subscriber` | 0.3.23 | MIT | Copyright (c) 2019 Tokio Contributors |
| `tray-icon` | 0.25.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `try-lock` | 0.2.5 | MIT | Copyright (c) 2018-2023 Sean McArthur |
| `tungstenite` | 0.29.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `turso` | 0.7.2 | MIT |  |
| `turso_core` | 0.7.2 | MIT |  |
| `turso_ext` | 0.7.2 | MIT |  |
| `turso_macros` | 0.7.2 | MIT |  |
| `turso_parser` | 0.7.2 | MIT |  |
| `turso_sdk_kit` | 0.7.2 | MIT |  |
| `turso_sdk_kit_macros` | 0.7.2 | MIT |  |
| `turso_sync_engine` | 0.7.2 | MIT |  |
| `turso_sync_sdk_kit` | 0.7.2 | MIT |  |
| `twox-hash` | 2.1.5 | MIT | Copyright (c) 2015 Jake Goulding |
| `typeid` | 1.0.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `typenum` | 1.20.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `uds_windows` | 1.2.1 | MIT | Copyright (c) Microsoft Corporation. All rights reserved. |
| `uncased` | 0.9.10 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `unicode-ident` | 1.0.26 | (MIT OR Apache-2.0) AND Unicode-3.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `unicode-segmentation` | 1.13.3 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `unicode-width` | 0.1.14 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `universal-hash` | 0.5.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `untrusted` | 0.9.0 | ISC | // Copyright 2015-2016 Brian Smith. |
| `url` | 2.5.8 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `urlencoding` | 2.1.3 | MIT | The above copyright notice and this permission notice shall be included in |
| `urlpattern` | 0.6.0 | MIT | Copyright (c) 2021 the Deno authors |
| `utf16_iter` | 1.1.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `utf8_iter` | 1.0.4 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `utf8parse` | 0.2.2 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `utf_types` | 1.0.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `uuid` | 1.28.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `valuable` | 0.1.1 | MIT |  |
| `vcpkg` | 0.2.15 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `version-compare` | 0.2.1 | MIT | Copyright (c) 2017 Tim Visée |
| `version_check` | 0.9.5 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `vswhom` | 0.1.0 | MIT | Copyright (c) 2019 nabijaczleweli |
| `vswhom-sys` | 0.1.3 | MIT | Copyright (c) 2019 nabijaczleweli |
| `walkdir` | 2.5.0 | Unlicense/MIT | Copyright (c) 2015 Andrew Gallant |
| `want` | 0.3.2 | MIT | Copyright (c) 2018-2019 Sean McArthur |
| `wasi` | 0.11.1+wasi-snapshot-preview1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `wasip2` | 1.0.4+wasi-0.2.12 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `wasm-bindgen` | 0.2.129 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `wasm-bindgen-futures` | 0.4.79 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `wasm-bindgen-macro` | 0.2.129 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `wasm-bindgen-macro-support` | 0.2.129 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `wasm-bindgen-shared` | 0.2.129 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `wasm-streams` | 0.5.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `web-sys` | 0.3.106 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `web-time` | 1.1.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `web_atoms` | 0.2.6 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `webkit2gtk` | 2.0.2 | MIT | Copyright (c) 2016 Boucher, Antoni <bouanto@zoho.com> |
| `webkit2gtk-sys` | 2.0.2 | MIT | Copyright (c) 2016 Boucher, Antoni <bouanto@zoho.com> |
| `webpki-root-certs` | 1.0.9 | CDLA-Permissive-2.0 |  |
| `webview2-com` | 0.39.1 | MIT |  |
| `webview2-com-macros` | 0.8.1 | MIT |  |
| `webview2-com-sys` | 0.39.1 | MIT |  |
| `which` | 4.4.2 | MIT | Copyright (c) 2015 fangyuanziti |
| `winapi` | 0.3.9 | MIT/Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `winapi-i686-pc-windows-gnu` | 0.4.0 | MIT/Apache-2.0 |  |
| `winapi-util` | 0.1.11 | Unlicense OR MIT | Copyright (c) 2017 Andrew Gallant |
| `winapi-x86_64-pc-windows-gnu` | 0.4.0 | MIT/Apache-2.0 |  |
| `window-vibrancy` | 0.8.1 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `windows` | 0.57.0 | MIT OR Apache-2.0 |  |
| `windows` | 0.62.2 | MIT OR Apache-2.0 |  |
| `windows-collections` | 0.3.2 | MIT OR Apache-2.0 |  |
| `windows-core` | 0.100.0 | MIT OR Apache-2.0 |  |
| `windows-core` | 0.57.0 | MIT OR Apache-2.0 |  |
| `windows-core` | 0.62.2 | MIT OR Apache-2.0 |  |
| `windows-future` | 0.3.2 | MIT OR Apache-2.0 |  |
| `windows-implement` | 0.100.0 | MIT OR Apache-2.0 |  |
| `windows-implement` | 0.57.0 | MIT OR Apache-2.0 |  |
| `windows-implement` | 0.60.2 | MIT OR Apache-2.0 |  |
| `windows-interface` | 0.100.0 | MIT OR Apache-2.0 |  |
| `windows-interface` | 0.57.0 | MIT OR Apache-2.0 |  |
| `windows-interface` | 0.59.3 | MIT OR Apache-2.0 |  |
| `windows-link` | 0.100.0 | MIT OR Apache-2.0 |  |
| `windows-link` | 0.2.1 | MIT OR Apache-2.0 |  |
| `windows-native-keyring-store` | 1.1.0 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `windows-numerics` | 0.3.1 | MIT OR Apache-2.0 |  |
| `windows-registry` | 0.6.1 | MIT OR Apache-2.0 |  |
| `windows-result` | 0.1.2 | MIT OR Apache-2.0 |  |
| `windows-result` | 0.100.0 | MIT OR Apache-2.0 |  |
| `windows-result` | 0.4.1 | MIT OR Apache-2.0 |  |
| `windows-strings` | 0.100.0 | MIT OR Apache-2.0 |  |
| `windows-strings` | 0.5.1 | MIT OR Apache-2.0 |  |
| `windows-sys` | 0.45.0 | MIT OR Apache-2.0 |  |
| `windows-sys` | 0.52.0 | MIT OR Apache-2.0 |  |
| `windows-sys` | 0.59.0 | MIT OR Apache-2.0 |  |
| `windows-sys` | 0.60.2 | MIT OR Apache-2.0 |  |
| `windows-sys` | 0.61.2 | MIT OR Apache-2.0 |  |
| `windows-targets` | 0.42.2 | MIT OR Apache-2.0 |  |
| `windows-targets` | 0.52.6 | MIT OR Apache-2.0 |  |
| `windows-targets` | 0.53.5 | MIT OR Apache-2.0 |  |
| `windows-threading` | 0.2.1 | MIT OR Apache-2.0 |  |
| `windows-version` | 0.1.7 | MIT OR Apache-2.0 |  |
| `windows_aarch64_gnullvm` | 0.42.2 | MIT OR Apache-2.0 |  |
| `windows_aarch64_gnullvm` | 0.52.6 | MIT OR Apache-2.0 |  |
| `windows_aarch64_gnullvm` | 0.53.1 | MIT OR Apache-2.0 |  |
| `windows_aarch64_msvc` | 0.42.2 | MIT OR Apache-2.0 |  |
| `windows_aarch64_msvc` | 0.52.6 | MIT OR Apache-2.0 |  |
| `windows_aarch64_msvc` | 0.53.1 | MIT OR Apache-2.0 |  |
| `windows_i686_gnu` | 0.42.2 | MIT OR Apache-2.0 |  |
| `windows_i686_gnu` | 0.52.6 | MIT OR Apache-2.0 |  |
| `windows_i686_gnu` | 0.53.1 | MIT OR Apache-2.0 |  |
| `windows_i686_gnullvm` | 0.52.6 | MIT OR Apache-2.0 |  |
| `windows_i686_gnullvm` | 0.53.1 | MIT OR Apache-2.0 |  |
| `windows_i686_msvc` | 0.42.2 | MIT OR Apache-2.0 |  |
| `windows_i686_msvc` | 0.52.6 | MIT OR Apache-2.0 |  |
| `windows_i686_msvc` | 0.53.1 | MIT OR Apache-2.0 |  |
| `windows_x86_64_gnu` | 0.42.2 | MIT OR Apache-2.0 |  |
| `windows_x86_64_gnu` | 0.52.6 | MIT OR Apache-2.0 |  |
| `windows_x86_64_gnu` | 0.53.1 | MIT OR Apache-2.0 |  |
| `windows_x86_64_gnullvm` | 0.42.2 | MIT OR Apache-2.0 |  |
| `windows_x86_64_gnullvm` | 0.52.6 | MIT OR Apache-2.0 |  |
| `windows_x86_64_gnullvm` | 0.53.1 | MIT OR Apache-2.0 |  |
| `windows_x86_64_msvc` | 0.42.2 | MIT OR Apache-2.0 |  |
| `windows_x86_64_msvc` | 0.52.6 | MIT OR Apache-2.0 |  |
| `windows_x86_64_msvc` | 0.53.1 | MIT OR Apache-2.0 |  |
| `winnow` | 0.5.40 | MIT | The above copyright notice and this permission notice shall be |
| `winnow` | 1.0.4 | MIT | The above copyright notice and this permission notice shall be |
| `winreg` | 0.56.0 | MIT | Copyright (c) 2015 Igor Shaula |
| `wit-bindgen` | 0.57.1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `write16` | 1.0.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `writeable` | 0.6.4 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `wry` | 0.57.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `wyz` | 0.5.1 | MIT | Copyright (c) 2018 myrrlyn (Alexander Payne) |
| `x11` | 2.21.0 | MIT | The above copyright notice and this permission notice |
| `x11-dl` | 2.21.0 | MIT | The above copyright notice and this permission notice |
| `yoke` | 0.8.4 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `yoke-derive` | 0.8.4 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `zbus` | 5.19.0 | MIT | Copyright (c) 2024 Zeeshan Ali Khan & zbus contributors |
| `zbus-secret-service-keyring-store` | 1.0.1 | MIT OR Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `zbus_macros` | 5.19.0 | MIT | Copyright (c) 2024 Zeeshan Ali Khan & zbus contributors |
| `zbus_names` | 4.3.4 | MIT | Copyright (c) 2024 Zeeshan Ali Khan & zbus contributors |
| `zcheapstr` | 1.1.0 | MIT | Copyright (c) 2026 Zeeshan Ali Khan & zcheapstr contributors |
| `zerocopy` | 0.8.63 | BSD-2-Clause OR Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `zerocopy-derive` | 0.8.63 | BSD-2-Clause OR Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `zerofrom` | 0.1.8 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `zerofrom-derive` | 0.1.8 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `zeroize` | 1.9.1 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `zeroize_derive` | 1.5.0 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `zerotrie` | 0.2.5 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `zerovec` | 0.11.9 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `zerovec-derive` | 0.11.7 | Unicode-3.0 | COPYRIGHT AND PERMISSION NOTICE |
| `zlib-rs` | 0.6.8 | Zlib | (C) 2024 Trifecta Tech Foundation |
| `zmij` | 1.0.23 | MIT | The above copyright notice and this permission notice |
| `zvariant` | 5.15.0 | MIT | Copyright (c) 2024 Zeeshan Ali Khan & zbus contributors |
| `zvariant_derive` | 5.15.0 | MIT | Copyright (c) 2024 Zeeshan Ali Khan & zbus contributors |
| `zvariant_utils` | 4.2.0 | MIT | The above copyright notice and this permission notice |

### npm (26)

| Component | Version | License | Copyright |
| --- | --- | --- | --- |
| `@bufbuild/protobuf` | 1.10.1 | (Apache-2.0 AND BSD-3-Clause) |  |
| `@livekit/mutex` | 1.1.1 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `@livekit/protocol` | 1.52.1 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `@livekit/protocol` | 1.53.0 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `@mediapipe/tasks-vision` | 1.5.0 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `@tauri-apps/api` | 2.12.4 | Apache-2.0 OR MIT | "Licensor" shall mean the copyright owner or entity authorized by |
| `@tauri-apps/plugin-deep-link` | 2.6.3 | MIT OR Apache-2.0 | PackageCopyrightText: 2019-2022, The Tauri Programme in the Commons Conservancy |
| `@tauri-apps/plugin-dialog` | 2.8.3 | MIT OR Apache-2.0 | PackageCopyrightText: 2019-2022, The Tauri Programme in the Commons Conservancy |
| `@tauri-apps/plugin-opener` | 2.7.2 | MIT OR Apache-2.0 | PackageCopyrightText: 2019-2022, The Tauri Programme in the Commons Conservancy |
| `@tauri-apps/plugin-store` | 2.5.0 | MIT OR Apache-2.0 | PackageCopyrightText: 2019-2022, The Tauri Programme in the Commons Conservancy |
| `csstype` | 3.2.3 | MIT | Copyright (c) 2017-2018 Fredrik Nicol |
| `events` | 3.3.0 | MIT | Copyright Joyent, Inc. and other Node contributors. |
| `jose` | 5.10.0 | MIT | Copyright (c) 2018 Filip Skokan |
| `jose` | 6.2.13 | MIT | Copyright (c) 2018 Filip Skokan |
| `livekit-client` | 2.23.0 | Apache-2.0 | "Licensor" shall mean the copyright owner or entity authorized by |
| `loglevel` | 1.9.2 | MIT | Copyright (c) 2013 Tim Perry |
| `machina` | 7.0.1 | MIT | Copyright (c) 2011-2023 Jim Cowart (MIT License) |
| `sdp` | 3.2.2 | MIT | Copyright (c) 2017 Philipp Hancke |
| `sdp-transform` | 2.15.0 | MIT | Copyright (c) 2013 Eirik Albrigtsen |
| `seroval` | 1.6.12 | MIT | MIT License Copyright (c) 2025 Alexis Munsayac <alexis.munsayac@gmail.com> |
| `seroval-plugins` | 1.6.12 | MIT | MIT License Copyright (c) 2025 Alexis Munsayac <alexis.munsayac@gmail.com> |
| `solid-icons` | 1.2.0 | MIT | Copyright (c) 2025 Ignacio Zsabo |
| `solid-js` | 1.9.17 | MIT | Copyright (c) 2016-2025 Ryan Carniato |
| `tslib` | 2.8.1 | 0BSD | Copyright (c) Microsoft Corporation. |
| `typed-emitter` | 2.1.0 | MIT | Copyright (c) 2018 Andy Wermke |
| `webrtc-adapter` | 9.0.6 | BSD-3-Clause | Copyright (c) 2014, The WebRTC project authors. All rights reserved. |

## 4. Build-time-only components (not distributed)

Used to compile and bundle VisualTalk but **not** included in any distributed artifact, so their license terms are not triggered by distribution. Listed for completeness and for developer-machine use.

| Component | Version | License |
| --- | --- | --- |
| `@babel/code-frame` | 7.29.7 | MIT |
| `@babel/compat-data` | 7.29.7 | MIT |
| `@babel/core` | 7.29.7 | MIT |
| `@babel/generator` | 7.29.8 | MIT |
| `@babel/helper-compilation-targets` | 7.29.7 | MIT |
| `@babel/helper-globals` | 7.29.7 | MIT |
| `@babel/helper-module-imports` | 7.18.6 | MIT |
| `@babel/helper-module-imports` | 7.29.7 | MIT |
| `@babel/helper-module-transforms` | 7.29.7 | MIT |
| `@babel/helper-plugin-utils` | 7.29.7 | MIT |
| `@babel/helper-string-parser` | 7.29.7 | MIT |
| `@babel/helper-validator-identifier` | 7.29.7 | MIT |
| `@babel/helper-validator-option` | 7.29.7 | MIT |
| `@babel/helpers` | 7.29.10 | MIT |
| `@babel/parser` | 7.29.9 | MIT |
| `@babel/plugin-syntax-jsx` | 7.29.7 | MIT |
| `@babel/template` | 7.29.7 | MIT |
| `@babel/traverse` | 7.29.10 | MIT |
| `@babel/types` | 7.29.8 | MIT |
| `@jridgewell/gen-mapping` | 0.3.13 | MIT |
| `@jridgewell/remapping` | 2.3.5 | MIT |
| `@jridgewell/resolve-uri` | 3.1.2 | MIT |
| `@jridgewell/sourcemap-codec` | 1.6.0 | MIT |
| `@jridgewell/trace-mapping` | 0.3.31 | MIT |
| `@oxc-project/types` | 0.155.0 | MIT |
| `@rolldown/pluginutils` | 1.0.1 | MIT |
| `@tailwindcss/node` | 4.3.3 | MIT |
| `@tailwindcss/oxide` | 4.3.3 | MIT |
| `@tailwindcss/vite` | 4.3.3 | MIT |
| `@tauri-apps/cli` | 2.13.0 | Apache-2.0 OR MIT |
| `@types/babel__core` | 7.20.5 | MIT |
| `@types/babel__generator` | 7.27.0 | MIT |
| `@types/babel__template` | 7.4.4 | MIT |
| `@types/babel__traverse` | 7.28.0 | MIT |
| `@types/dom-mediacapture-record` | 1.0.22 | MIT |
| `autoprefixer` | 10.6.1 | MIT |
| `babel-plugin-jsx-dom-expressions` | 0.40.11 | MIT |
| `babel-preset-solid` | 1.9.16 | MIT |
| `baseline-browser-mapping` | 2.11.31 | Apache-2.0 |
| `browserslist` | 4.29.4 | MIT |
| `caniuse-lite` | 1.0.30001819 | CC-BY-4.0 |
| `convert-source-map` | 2.0.0 | MIT |
| `debug` | 4.4.3 | MIT |
| `detect-libc` | 2.1.2 | Apache-2.0 |
| `electron-to-chromium` | 1.5.463 | ISC |
| `enhanced-resolve` | 5.26.0 | MIT |
| `entities` | 6.0.1 | BSD-2-Clause |
| `escalade` | 3.2.0 | MIT |
| `fdir` | 6.5.0 | MIT |
| `fraction.js` | 5.3.4 | MIT |
| `gensync` | 1.0.0-beta.2 | MIT |
| `graceful-fs` | 4.2.11 | ISC |
| `html-entities` | 2.3.3 | MIT |
| `is-what` | 4.1.16 | MIT |
| `jiti` | 2.7.0 | MIT |
| `js-tokens` | 4.0.0 | MIT |
| `jsesc` | 3.1.0 | MIT |
| `json5` | 2.2.3 | MIT |
| `lightningcss` | 1.32.0 | MPL-2.0 |
| `lightningcss` | 1.33.0 | MPL-2.0 |
| `livekit-server-sdk` | 2.19.3 | Apache-2.0 |
| `lru-cache` | 5.1.1 | ISC |
| `magic-string` | 0.30.21 | MIT |
| `merge-anything` | 5.1.7 | MIT |
| `ms` | 2.1.3 | MIT |
| `nanoid` | 3.3.20 | MIT |
| `node-releases` | 2.0.60 | MIT |
| `parse5` | 7.3.0 | MIT |
| `picocolors` | 1.1.1 | ISC |
| `picomatch` | 4.0.7 | MIT |
| `postcss` | 8.5.31 | MIT |
| `postcss-value-parser` | 4.2.0 | MIT |
| `rolldown` | 1.2.15 | MIT |
| `rxjs` | 7.8.2 | Apache-2.0 |
| `semver` | 6.3.1 | ISC |
| `solid-refresh` | 0.6.3 | MIT |
| `source-map-js` | 1.2.2 | BSD-3-Clause |
| `tailwindcss` | 4.3.3 | MIT |
| `tapable` | 2.3.3 | MIT |
| `tinyglobby` | 0.2.17 | MIT |
| `update-browserslist-db` | 1.3.4 | MIT |
| `vite` | 8.3.5 | MIT |
| `vite-plugin-solid` | 2.11.14 | MIT |
| `vitefu` | 1.1.3 | MIT |
| `yallist` | 3.1.1 | ISC |

## 5. License texts

### 0BSD

_Reproduced verbatim from: adler2 2.0.1 (`LICENSE-0BSD`)_

```
Copyright (C) Jonas Schievink <jonasschievink@gmail.com>

Permission to use, copy, modify, and/or distribute this software for
any purpose with or without fee is hereby granted.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN
AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT
OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

### Apache-2.0

_Reproduced verbatim from: allocator-api2 0.4.0 (`LICENSE-APACHE`)_

```
Apache License
                        Version 2.0, January 2004
                     http://www.apache.org/licenses/

TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

1. Definitions.

   "License" shall mean the terms and conditions for use, reproduction,
   and distribution as defined by Sections 1 through 9 of this document.

   "Licensor" shall mean the copyright owner or entity authorized by
   the copyright owner that is granting the License.

   "Legal Entity" shall mean the union of the acting entity and all
   other entities that control, are controlled by, or are under common
   control with that entity. For the purposes of this definition,
   "control" means (i) the power, direct or indirect, to cause the
   direction or management of such entity, whether by contract or
   otherwise, or (ii) ownership of fifty percent (50%) or more of the
   outstanding shares, or (iii) beneficial ownership of such entity.

   "You" (or "Your") shall mean an individual or Legal Entity
   exercising permissions granted by this License.

   "Source" form shall mean the preferred form for making modifications,
   including but not limited to software source code, documentation
   source, and configuration files.

   "Object" form shall mean any form resulting from mechanical
   transformation or translation of a Source form, including but
   not limited to compiled object code, generated documentation,
   and conversions to other media types.

   "Work" shall mean the work of authorship, whether in Source or
   Object form, made available under the License, as indicated by a
   copyright notice that is included in or attached to the work
   (an example is provided in the Appendix below).

   "Derivative Works" shall mean any work, whether in Source or Object
   form, that is based on (or derived from) the Work and for which the
   editorial revisions, annotations, elaborations, or other modifications
   represent, as a whole, an original work of authorship. For the purposes
   of this License, Derivative Works shall not include works that remain
   separable from, or merely link (or bind by name) to the interfaces of,
   the Work and Derivative Works thereof.

   "Contribution" shall mean any work of authorship, including
   the original version of the Work and any modifications or additions
   to that Work or Derivative Works thereof, that is intentionally
   submitted to Licensor for inclusion in the Work by the copyright owner
   or by an individual or Legal Entity authorized to submit on behalf of
   the copyright owner. For the purposes of this definition, "submitted"
   means any form of electronic, verbal, or written communication sent
   to the Licensor or its representatives, including but not limited to
   communication on electronic mailing lists, source code control systems,
   and issue tracking systems that are managed by, or on behalf of, the
   Licensor for the purpose of discussing and improving the Work, but
   excluding communication that is conspicuously marked or otherwise
   designated in writing by the copyright owner as "Not a Contribution."

   "Contributor" shall mean Licensor and any individual or Legal Entity
   on behalf of whom a Contribution has been received by Licensor and
   subsequently incorporated within the Work.

2. Grant of Copyright License. Subject to the terms and conditions of
   this License, each Contributor hereby grants to You a perpetual,
   worldwide, non-exclusive, no-charge, royalty-free, irrevocable
   copyright license to reproduce, prepare Derivative Works of,
   publicly display, publicly perform, sublicense, and distribute the
   Work and such Derivative Works in Source or Object form.

3. Grant of Patent License. Subject to the terms and conditions of
   this License, each Contributor hereby grants to You a perpetual,
   worldwide, non-exclusive, no-charge, royalty-free, irrevocable
   (except as stated in this section) patent license to make, have made,
   use, offer to sell, sell, import, and otherwise transfer the Work,
   where such license applies only to those patent claims licensable
   by such Contributor that are necessarily infringed by their
   Contribution(s) alone or by combination of their Contribution(s)
   with the Work to which such Contribution(s) was submitted. If You
   institute patent litigation against any entity (including a
   cross-claim or counterclaim in a lawsuit) alleging that the Work
   or a Contribution incorporated within the Work constitutes direct
   or contributory patent infringement, then any patent licenses
   granted to You under this License for that Work shall terminate
   as of the date such litigation is filed.

4. Redistribution. You may reproduce and distribute copies of the
   Work or Derivative Works thereof in any medium, with or without
   modifications, and in Source or Object form, provided that You
   meet the following conditions:

   (a) You must give any other recipients of the Work or
       Derivative Works a copy of this License; and

   (b) You must cause any modified files to carry prominent notices
       stating that You changed the files; and

   (c) You must retain, in the Source form of any Derivative Works
       that You distribute, all copyright, patent, trademark, and
       attribution notices from the Source form of the Work,
       excluding those notices that do not pertain to any part of
       the Derivative Works; and

   (d) If the Work includes a "NOTICE" text file as part of its
       distribution, then any Derivative Works that You distribute must
       include a readable copy of the attribution notices contained
       within such NOTICE file, excluding those notices that do not
       pertain to any part of the Derivative Works, in at least one
       of the following places: within a NOTICE text file distributed
       as part of the Derivative Works; within the Source form or
       documentation, if provided along with the Derivative Works; or,
       within a display generated by the Derivative Works, if and
       wherever such third-party notices normally appear. The contents
       of the NOTICE file are for informational purposes only and
       do not modify the License. You may add Your own attribution
       notices within Derivative Works that You distribute, alongside
       or as an addendum to the NOTICE text from the Work, provided
       that such additional attribution notices cannot be construed
       as modifying the License.

   You may add Your own copyright statement to Your modifications and
   may provide additional or different license terms and conditions
   for use, reproduction, or distribution of Your modifications, or
   for any such Derivative Works as a whole, provided Your use,
   reproduction, and distribution of the Work otherwise complies with
   the conditions stated in this License.

5. Submission of Contributions. Unless You explicitly state otherwise,
   any Contribution intentionally submitted for inclusion in the Work
   by You to the Licensor shall be under the terms and conditions of
   this License, without any additional terms or conditions.
   Notwithstanding the above, nothing herein shall supersede or modify
   the terms of any separate license agreement you may have executed
   with Licensor regarding such Contributions.

6. Trademarks. This License does not grant permission to use the trade
   names, trademarks, service marks, or product names of the Licensor,
   except as required for reasonable and customary use in describing the
   origin of the Work and reproducing the content of the NOTICE file.

7. Disclaimer of Warranty. Unless required by applicable law or
   agreed to in writing, Licensor provides the Work (and each
   Contributor provides its Contributions) on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
   implied, including, without limitation, any warranties or conditions
   of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
   PARTICULAR PURPOSE. You are solely responsible for determining the
   appropriateness of using or redistributing the Work and assume any
   risks associated with Your exercise of permissions under this License.

8. Limitation of Liability. In no event and under no legal theory,
   whether in tort (including negligence), contract, or otherwise,
   unless required by applicable law (such as deliberate and grossly
   negligent acts) or agreed to in writing, shall any Contributor be
   liable to You for damages, including any direct, indirect, special,
   incidental, or consequential damages of any character arising as a
   result of this License or out of the use or inability to use the
   Work (including but not limited to damages for loss of goodwill,
   work stoppage, computer failure or malfunction, or any and all
   other commercial damages or losses), even if such Contributor
   has been advised of the possibility of such damages.

9. Accepting Warranty or Additional Liability. While redistributing
   the Work or Derivative Works thereof, You may choose to offer,
   and charge a fee for, acceptance of support, warranty, indemnity,
   or other liability obligations and/or rights consistent with this
   License. However, in accepting such obligations, You may act only
   on Your own behalf and on Your sole responsibility, not on behalf
   of any other Contributor, and only if You agree to indemnify,
   defend, and hold each Contributor harmless for any liability
   incurred by, or claims asserted against, such Contributor by reason
   of your accepting any such warranty or additional liability.

END OF TERMS AND CONDITIONS
```

### BSD-2-Clause

_Reproduced verbatim from: num_enum 0.7.6 (`LICENSE-BSD`)_

```
Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.

* Neither the name of num_enum nor the names of its
  contributors may be used to endorse or promote products derived from
  this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### BSD-3-Clause

_Reproduced verbatim from: num_enum 0.7.6 (`LICENSE-BSD`)_

```
Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.

* Neither the name of num_enum nor the names of its
  contributors may be used to endorse or promote products derived from
  this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### CC0-1.0

_Reproduced verbatim from: dunce 1.0.5 (`LICENSE`)_

```
CC0 1.0 Universal

    CREATIVE COMMONS CORPORATION IS NOT A LAW FIRM AND DOES NOT PROVIDE
    LEGAL SERVICES. DISTRIBUTION OF THIS DOCUMENT DOES NOT CREATE AN
    ATTORNEY-CLIENT RELATIONSHIP. CREATIVE COMMONS PROVIDES THIS
    INFORMATION ON AN "AS-IS" BASIS. CREATIVE COMMONS MAKES NO WARRANTIES
    REGARDING THE USE OF THIS DOCUMENT OR THE INFORMATION OR WORKS
    PROVIDED HEREUNDER, AND DISCLAIMS LIABILITY FOR DAMAGES RESULTING FROM
    THE USE OF THIS DOCUMENT OR THE INFORMATION OR WORKS PROVIDED
    HEREUNDER.

Statement of Purpose

The laws of most jurisdictions throughout the world automatically confer
exclusive Copyright and Related Rights (defined below) upon the creator
and subsequent owner(s) (each and all, an "owner") of an original work of
authorship and/or a database (each, a "Work").

Certain owners wish to permanently relinquish those rights to a Work for
the purpose of contributing to a commons of creative, cultural and
scientific works ("Commons") that the public can reliably and without fear
of later claims of infringement build upon, modify, incorporate in other
works, reuse and redistribute as freely as possible in any form whatsoever
and for any purposes, including without limitation commercial purposes.
These owners may contribute to the Commons to promote the ideal of a free
culture and the further production of creative, cultural and scientific
works, or to gain reputation or greater distribution for their Work in
part through the use and efforts of others.

For these and/or other purposes and motivations, and without any
expectation of additional consideration or compensation, the person
associating CC0 with a Work (the "Affirmer"), to the extent that he or she
is an owner of Copyright and Related Rights in the Work, voluntarily
elects to apply CC0 to the Work and publicly distribute the Work under its
terms, with knowledge of his or her Copyright and Related Rights in the
Work and the meaning and intended legal effect of CC0 on those rights.

1. Copyright and Related Rights. A Work made available under CC0 may be
protected by copyright and related or neighboring rights ("Copyright and
Related Rights"). Copyright and Related Rights include, but are not
limited to, the following:

  i. the right to reproduce, adapt, distribute, perform, display,
     communicate, and translate a Work;
 ii. moral rights retained by the original author(s) and/or performer(s);
iii. publicity and privacy rights pertaining to a person's image or
     likeness depicted in a Work;
 iv. rights protecting against unfair competition in regards to a Work,
     subject to the limitations in paragraph 4(a), below;
  v. rights protecting the extraction, dissemination, use and reuse of data
     in a Work;
 vi. database rights (such as those arising under Directive 96/9/EC of the
     European Parliament and of the Council of 11 March 1996 on the legal
     protection of databases, and under any national implementation
     thereof, including any amended or successor version of such
     directive); and
vii. other similar, equivalent or corresponding rights throughout the
     world based on applicable law or treaty, and any national
     implementations thereof.

2. Waiver. To the greatest extent permitted by, but not in contravention
of, applicable law, Affirmer hereby overtly, fully, permanently,
irrevocably and unconditionally waives, abandons, and surrenders all of
Affirmer's Copyright and Related Rights and associated claims and causes
of action, whether now known or unknown (including existing as well as
future claims and causes of action), in the Work (i) in all territories
worldwide, (ii) for the maximum duration provided by applicable law or
treaty (including future time extensions), (iii) in any current or future
medium and for any number of copies, and (iv) for any purpose whatsoever,
including without limitation commercial, advertising or promotional
purposes (the "Waiver"). Affirmer makes the Waiver for the benefit of each
member of the public at large and to the detriment of Affirmer's heirs and
successors, fully intending that such Waiver shall not be subject to
revocation, rescission, cancellation, termination, or any other legal or
equitable action to disrupt the quiet enjoyment of the Work by the public
as contemplated by Affirmer's express Statement of Purpose.

3. Public License Fallback. Should any part of the Waiver for any reason
be judged legally invalid or ineffective under applicable law, then the
Waiver shall be preserved to the maximum extent permitted taking into
account Affirmer's express Statement of Purpose. In addition, to the
extent the Waiver is so judged Affirmer hereby grants to each affected
person a royalty-free, non transferable, non sublicensable, non exclusive,
irrevocable and unconditional license to exercise Affirmer's Copyright and
Related Rights in the Work (i) in all territories worldwide, (ii) for the
maximum duration provided by applicable law or treaty (including future
time extensions), (iii) in any current or future medium and for any number
of copies, and (iv) for any purpose whatsoever, including without
limitation commercial, advertising or promotional purposes (the
"License"). The License shall be deemed effective as of the date CC0 was
applied by Affirmer to the Work. Should any part of the License for any
reason be judged legally invalid or ineffective under applicable law, such
partial invalidity or ineffectiveness shall not invalidate the remainder
of the License, and in such case Affirmer hereby affirms that he or she
will not (i) exercise any of his or her remaining Copyright and Related
Rights in the Work or (ii) assert any associated claims and causes of
action with respect to the Work, in either case contrary to Affirmer's
express Statement of Purpose.

4. Limitations and Disclaimers.

 a. No trademark or patent rights held by Affirmer are waived, abandoned,
    surrendered, licensed or otherwise affected by this document.
 b. Affirmer offers the Work as-is and makes no representations or
    warranties of any kind concerning the Work, express, implied,
    statutory or otherwise, including without limitation warranties of
    title, merchantability, fitness for a particular purpose, non
    infringement, or the absence of latent or other defects, accuracy, or
    the present or absence of errors, whether or not discoverable, all to
    the greatest extent permissible under applicable law.
 c. Affirmer disclaims responsibility for clearing rights of other persons
    that may apply to the Work or any use thereof, including without
    limitation any person's Copyright and Related Rights in the Work.
    Further, Affirmer disclaims responsibility for obtaining any necessary
    consents, permissions or other rights required for any use of the
    Work.
 d. Affirmer understands and acknowledges that Creative Commons is not a
    party to this document and has no duty or obligation with respect to
    this CC0 or use of the Work.
```

### CDLA-Permissive-2.0

_Reproduced verbatim from: webpki-root-certs 1.0.9 (`LICENSE`)_

```
Community Data License Agreement - Permissive - Version 2.0

This is the Community Data License Agreement - Permissive, Version
2.0 (the "agreement"). Data Provider(s) and Data Recipient(s) agree
as follows:

## 1. Provision of the Data

1.1. A Data Recipient may use, modify, and share the Data made
available by Data Provider(s) under this agreement if that Data
Recipient follows the terms of this agreement.

1.2. This agreement does not impose any restriction on a Data
Recipient's use, modification, or sharing of any portions of the
Data that are in the public domain or that may be used, modified,
or shared under any other legal exception or limitation.

## 2. Conditions for Sharing Data

2.1. A Data Recipient may share Data, with or without modifications, so
long as the Data Recipient makes available the text of this agreement
with the shared Data.

## 3. No Restrictions on Results

3.1. This agreement does not impose any restriction or obligations
with respect to the use, modification, or sharing of Results.

## 4. No Warranty; Limitation of Liability

4.1. All Data Recipients receive the Data subject to the following
terms:

THE DATA IS PROVIDED ON AN "AS IS" BASIS, WITHOUT REPRESENTATIONS,
WARRANTIES OR CONDITIONS OF ANY KIND, EITHER EXPRESS OR IMPLIED
INCLUDING, WITHOUT LIMITATION, ANY WARRANTIES OR CONDITIONS OF TITLE,
NON-INFRINGEMENT, MERCHANTABILITY OR FITNESS FOR A PARTICULAR PURPOSE.

NO DATA PROVIDER SHALL HAVE ANY LIABILITY FOR ANY DIRECT, INDIRECT,
INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING
WITHOUT LIMITATION LOST PROFITS), HOWEVER CAUSED AND ON ANY THEORY OF
LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE DATA OR RESULTS,
EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.

## 5. Definitions

5.1. "Data" means the material received by a Data Recipient under
this agreement.

5.2. "Data Provider" means any person who is the source of Data
provided under this agreement and in reliance on a Data Recipient's
agreement to its terms.

5.3. "Data Recipient" means any person who receives Data directly
or indirectly from a Data Provider and agrees to the terms of this
agreement.

5.4. "Results" means any outcome obtained by computational analysis
of Data, including for example machine learning models and models'
insights.
```

### ISC

_Reproduced verbatim from: libloading 0.7.4 (`LICENSE`)_

```
Copyright © 2015, Simonas Kazlauskas

Permission to use, copy, modify, and/or distribute this software for any purpose with or without
fee is hereby granted, provided that the above copyright notice and this permission notice appear
in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS
SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE
AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT,
NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
```

### LLVM-exception

_Reproduced verbatim from: linux-raw-sys 0.4.15 (`LICENSE-Apache-2.0_WITH_LLVM-exception`)_

```
LLVM Exceptions to the Apache 2.0 License ----

As an exception, if, as a result of your compiling your source code, portions
of this Software are embedded into an Object form of such source code, you
may redistribute such embedded portions in such Object form without complying
with the conditions of Sections 4(a), 4(b) and 4(d) of the License.

In addition, if you combine or link compiled forms of this Software with
software that is licensed under the GPLv2 ("Combined Software") and if a
court of competent jurisdiction determines that the patent provision (Section
3), the indemnity provision (Section 9) or other Section of the License
conflicts with the conditions of the GPLv2, you may retroactively and
prospectively choose to deem waived or otherwise exclude such Section(s) of
the License, but only in their entirety and only with respect to the Combined
Software.
```

### MIT

_Reproduced verbatim from: aws-lc-sys 0.45.0 (`LICENSE`)_

```
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### MIT-0

_Reproduced verbatim from: aws-lc-sys 0.45.0 (`LICENSE`)_

```
MIT No Attribution (MIT-0)
--------------------------
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

### MPL-2.0

_Reproduced verbatim from: dtoa-short 0.3.5 (`LICENSE`)_

```
Mozilla Public License Version 2.0
==================================

1. Definitions
--------------

1.1. "Contributor"
    means each individual or legal entity that creates, contributes to
    the creation of, or owns Covered Software.

1.2. "Contributor Version"
    means the combination of the Contributions of others (if any) used
    by a Contributor and that particular Contributor's Contribution.

1.3. "Contribution"
    means Covered Software of a particular Contributor.

1.4. "Covered Software"
    means Source Code Form to which the initial Contributor has attached
    the notice in Exhibit A, the Executable Form of such Source Code
    Form, and Modifications of such Source Code Form, in each case
    including portions thereof.

1.5. "Incompatible With Secondary Licenses"
    means

    (a) that the initial Contributor has attached the notice described
        in Exhibit B to the Covered Software; or

    (b) that the Covered Software was made available under the terms of
        version 1.1 or earlier of the License, but not also under the
        terms of a Secondary License.

1.6. "Executable Form"
    means any form of the work other than Source Code Form.

1.7. "Larger Work"
    means a work that combines Covered Software with other material, in
    a separate file or files, that is not Covered Software.

1.8. "License"
    means this document.

1.9. "Licensable"
    means having the right to grant, to the maximum extent possible,
    whether at the time of the initial grant or subsequently, any and
    all of the rights conveyed by this License.

1.10. "Modifications"
    means any of the following:

    (a) any file in Source Code Form that results from an addition to,
        deletion from, or modification of the contents of Covered
        Software; or

    (b) any new file in Source Code Form that contains any Covered
        Software.

1.11. "Patent Claims" of a Contributor
    means any patent claim(s), including without limitation, method,
    process, and apparatus claims, in any patent Licensable by such
    Contributor that would be infringed, but for the grant of the
    License, by the making, using, selling, offering for sale, having
    made, import, or transfer of either its Contributions or its
    Contributor Version.

1.12. "Secondary License"
    means either the GNU General Public License, Version 2.0, the GNU
    Lesser General Public License, Version 2.1, the GNU Affero General
    Public License, Version 3.0, or any later versions of those
    licenses.

1.13. "Source Code Form"
    means the form of the work preferred for making modifications.

1.14. "You" (or "Your")
    means an individual or a legal entity exercising rights under this
    License. For legal entities, "You" includes any entity that
    controls, is controlled by, or is under common control with You. For
    purposes of this definition, "control" means (a) the power, direct
    or indirect, to cause the direction or management of such entity,
    whether by contract or otherwise, or (b) ownership of more than
    fifty percent (50%) of the outstanding shares or beneficial
    ownership of such entity.

2. License Grants and Conditions
--------------------------------

2.1. Grants

Each Contributor hereby grants You a world-wide, royalty-free,
non-exclusive license:

(a) under intellectual property rights (other than patent or trademark)
    Licensable by such Contributor to use, reproduce, make available,
    modify, display, perform, distribute, and otherwise exploit its
    Contributions, either on an unmodified basis, with Modifications, or
    as part of a Larger Work; and

(b) under Patent Claims of such Contributor to make, use, sell, offer
    for sale, have made, import, and otherwise transfer either its
    Contributions or its Contributor Version.

2.2. Effective Date

The licenses granted in Section 2.1 with respect to any Contribution
become effective for each Contribution on the date the Contributor first
distributes such Contribution.

2.3. Limitations on Grant Scope

The licenses granted in this Section 2 are the only rights granted under
this License. No additional rights or licenses will be implied from the
distribution or licensing of Covered Software under this License.
Notwithstanding Section 2.1(b) above, no patent license is granted by a
Contributor:

(a) for any code that a Contributor has removed from Covered Software;
    or

(b) for infringements caused by: (i) Your and any other third party's
    modifications of Covered Software, or (ii) the combination of its
    Contributions with other software (except as part of its Contributor
    Version); or

(c) under Patent Claims infringed by Covered Software in the absence of
    its Contributions.

This License does not grant any rights in the trademarks, service marks,
or logos of any Contributor (except as may be necessary to comply with
the notice requirements in Section 3.4).

2.4. Subsequent Licenses

No Contributor makes additional grants as a result of Your choice to
distribute the Covered Software under a subsequent version of this
License (see Section 10.2) or under the terms of a Secondary License (if
permitted under the terms of Section 3.3).

2.5. Representation

Each Contributor represents that the Contributor believes its
Contributions are its original creation(s) or it has sufficient rights
to grant the rights to its Contributions conveyed by this License.

2.6. Fair Use

This License is not intended to limit any rights You have under
applicable copyright doctrines of fair use, fair dealing, or other
equivalents.

2.7. Conditions

Sections 3.1, 3.2, 3.3, and 3.4 are conditions of the licenses granted
in Section 2.1.

3. Responsibilities
-------------------

3.1. Distribution of Source Form

All distribution of Covered Software in Source Code Form, including any
Modifications that You create or to which You contribute, must be under
the terms of this License. You must inform recipients that the Source
Code Form of the Covered Software is governed by the terms of this
License, and how they can obtain a copy of this License. You may not
attempt to alter or restrict the recipients' rights in the Source Code
Form.

3.2. Distribution of Executable Form

If You distribute Covered Software in Executable Form then:

(a) such Covered Software must also be made available in Source Code
    Form, as described in Section 3.1, and You must inform recipients of
    the Executable Form how they can obtain a copy of such Source Code
    Form by reasonable means in a timely manner, at a charge no more
    than the cost of distribution to the recipient; and

(b) You may distribute such Executable Form under the terms of this
    License, or sublicense it under different terms, provided that the
    license for the Executable Form does not attempt to limit or alter
    the recipients' rights in the Source Code Form under this License.

3.3. Distribution of a Larger Work

You may create and distribute a Larger Work under terms of Your choice,
provided that You also comply with the requirements of this License for
the Covered Software. If the Larger Work is a combination of Covered
Software with a work governed by one or more Secondary Licenses, and the
Covered Software is not Incompatible With Secondary Licenses, this
License permits You to additionally distribute such Covered Software
under the terms of such Secondary License(s), so that the recipient of
the Larger Work may, at their option, further distribute the Covered
Software under the terms of either this License or such Secondary
License(s).

3.4. Notices

You may not remove or alter the substance of any license notices
(including copyright notices, patent notices, disclaimers of warranty,
or limitations of liability) contained within the Source Code Form of
the Covered Software, except that You may alter any license notices to
the extent required to remedy known factual inaccuracies.

3.5. Application of Additional Terms

You may choose to offer, and to charge a fee for, warranty, support,
indemnity or liability obligations to one or more recipients of Covered
Software. However, You may do so only on Your own behalf, and not on
behalf of any Contributor. You must make it absolutely clear that any
such warranty, support, indemnity, or liability obligation is offered by
You alone, and You hereby agree to indemnify every Contributor for any
liability incurred by such Contributor as a result of warranty, support,
indemnity or liability terms You offer. You may include additional
disclaimers of warranty and limitations of liability specific to any
jurisdiction.

4. Inability to Comply Due to Statute or Regulation
---------------------------------------------------

If it is impossible for You to comply with any of the terms of this
License with respect to some or all of the Covered Software due to
statute, judicial order, or regulation then You must: (a) comply with
the terms of this License to the maximum extent possible; and (b)
describe the limitations and the code they affect. Such description must
be placed in a text file included with all distributions of the Covered
Software under this License. Except to the extent prohibited by statute
or regulation, such description must be sufficiently detailed for a
recipient of ordinary skill to be able to understand it.

5. Termination
--------------

5.1. The rights granted under this License will terminate automatically
if You fail to comply with any of its terms. However, if You become
compliant, then the rights granted under this License from a particular
Contributor are reinstated (a) provisionally, unless and until such
Contributor explicitly and finally terminates Your grants, and (b) on an
ongoing basis, if such Contributor fails to notify You of the
non-compliance by some reasonable means prior to 60 days after You have
come back into compliance. Moreover, Your grants from a particular
Contributor are reinstated on an ongoing basis if such Contributor
notifies You of the non-compliance by some reasonable means, this is the
first time You have received notice of non-compliance with this License
from such Contributor, and You become compliant prior to 30 days after
Your receipt of the notice.

5.2. If You initiate litigation against any entity by asserting a patent
infringement claim (excluding declaratory judgment actions,
counter-claims, and cross-claims) alleging that a Contributor Version
directly or indirectly infringes any patent, then the rights granted to
You by any and all Contributors for the Covered Software under Section
2.1 of this License shall terminate.

5.3. In the event of termination under Sections 5.1 or 5.2 above, all
end user license agreements (excluding distributors and resellers) which
have been validly granted by You or Your distributors under this License
prior to termination shall survive termination.

************************************************************************
*                                                                      *
*  6. Disclaimer of Warranty                                           *
*  -------------------------                                           *
*                                                                      *
*  Covered Software is provided under this License on an "as is"       *
*  basis, without warranty of any kind, either expressed, implied, or  *
*  statutory, including, without limitation, warranties that the       *
*  Covered Software is free of defects, merchantable, fit for a        *
*  particular purpose or non-infringing. The entire risk as to the     *
*  quality and performance of the Covered Software is with You.        *
*  Should any Covered Software prove defective in any respect, You     *
*  (not any Contributor) assume the cost of any necessary servicing,   *
*  repair, or correction. This disclaimer of warranty constitutes an   *
*  essential part of this License. No use of any Covered Software is   *
*  authorized under this License except under this disclaimer.         *
*                                                                      *
************************************************************************

************************************************************************
*                                                                      *
*  7. Limitation of Liability                                          *
*  --------------------------                                          *
*                                                                      *
*  Under no circumstances and under no legal theory, whether tort      *
*  (including negligence), contract, or otherwise, shall any           *
*  Contributor, or anyone who distributes Covered Software as          *
*  permitted above, be liable to You for any direct, indirect,         *
*  special, incidental, or consequential damages of any character      *
*  including, without limitation, damages for lost profits, loss of    *
*  goodwill, work stoppage, computer failure or malfunction, or any    *
*  and all other commercial damages or losses, even if such party      *
*  shall have been informed of the possibility of such damages. This   *
*  limitation of liability shall not apply to liability for death or   *
*  personal injury resulting from such party's negligence to the       *
*  extent applicable law prohibits such limitation. Some               *
*  jurisdictions do not allow the exclusion or limitation of           *
*  incidental or consequential damages, so this exclusion and          *
*  limitation may not apply to You.                                    *
*                                                                      *
************************************************************************

8. Litigation
-------------

Any litigation relating to this License may be brought only in the
courts of a jurisdiction where the defendant maintains its principal
place of business and such litigation shall be governed by laws of that
jurisdiction, without reference to its conflict-of-law provisions.
Nothing in this Section shall prevent a party's ability to bring
cross-claims or counter-claims.

9. Miscellaneous
----------------

This License represents the complete agreement concerning the subject
matter hereof. If any provision of this License is held to be
unenforceable, such provision shall be reformed only to the extent
necessary to make it enforceable. Any law or regulation which provides
that the language of a contract shall be construed against the drafter
shall not be used to construe this License against a Contributor.

10. Versions of the License
---------------------------

10.1. New Versions

Mozilla Foundation is the license steward. Except as provided in Section
10.3, no one other than the license steward has the right to modify or
publish new versions of this License. Each version will be given a
distinguishing version number.

10.2. Effect of New Versions

You may distribute the Covered Software under the terms of the version
of the License under which You originally received the Covered Software,
or under the terms of any subsequent version published by the license
steward.

10.3. Modified Versions

If you create software not governed by this License, and you want to
create a new license for such software, you may create and use a
modified version of this License if you rename the license and remove
any references to the name of the license steward (except to note that
such modified license differs from this License).

10.4. Distributing Source Code Form that is Incompatible With Secondary
Licenses

If You choose to distribute Source Code Form that is Incompatible With
Secondary Licenses under the terms of this version of the License, the
notice described in Exhibit B of this License must be attached.

Exhibit A - Source Code Form License Notice
-------------------------------------------

  This Source Code Form is subject to the terms of the Mozilla Public
  License, v. 2.0. If a copy of the MPL was not distributed with this
  file, You can obtain one at http://mozilla.org/MPL/2.0/.

If it is not possible or desirable to put the notice in a particular
file, then You may include the notice in a location (such as a LICENSE
file in a relevant directory) where a recipient would be likely to look
for such a notice.

You may add additional accurate notices of copyright ownership.

Exhibit B - "Incompatible With Secondary Licenses" Notice
---------------------------------------------------------

  This Source Code Form is "Incompatible With Secondary Licenses", as
  defined by the Mozilla Public License, v. 2.0.
```

### Unicode-3.0

_Reproduced verbatim from: icu_collator 2.4.0 (`LICENSE`)_

```
UNICODE LICENSE V3

COPYRIGHT AND PERMISSION NOTICE

Copyright © 2020-2024 Unicode, Inc.

NOTICE TO USER: Carefully read the following legal agreement. BY
DOWNLOADING, INSTALLING, COPYING OR OTHERWISE USING DATA FILES, AND/OR
SOFTWARE, YOU UNEQUIVOCALLY ACCEPT, AND AGREE TO BE BOUND BY, ALL OF THE
TERMS AND CONDITIONS OF THIS AGREEMENT. IF YOU DO NOT AGREE, DO NOT
DOWNLOAD, INSTALL, COPY, DISTRIBUTE OR USE THE DATA FILES OR SOFTWARE.

Permission is hereby granted, free of charge, to any person obtaining a
copy of data files and any associated documentation (the "Data Files") or
software and any associated documentation (the "Software") to deal in the
Data Files or Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, and/or sell
copies of the Data Files or Software, and to permit persons to whom the
Data Files or Software are furnished to do so, provided that either (a)
this copyright and permission notice appear with all copies of the Data
Files or Software, or (b) this copyright and permission notice appear in
associated Documentation.

THE DATA FILES AND SOFTWARE ARE PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF
THIRD PARTY RIGHTS.

IN NO EVENT SHALL THE COPYRIGHT HOLDER OR HOLDERS INCLUDED IN THIS NOTICE
BE LIABLE FOR ANY CLAIM, OR ANY SPECIAL INDIRECT OR CONSEQUENTIAL DAMAGES,
OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,
WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION,
ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THE DATA
FILES OR SOFTWARE.

Except as contained in this notice, the name of a copyright holder shall
not be used in advertising or otherwise to promote the sale, use or other
dealings in these Data Files or Software without prior written
authorization of the copyright holder.

SPDX-License-Identifier: Unicode-3.0

—

Portions of ICU4X may have been adapted from ICU4C and/or ICU4J.
ICU 1.8.1 to ICU 57.1 © 1995-2016 International Business Machines Corporation and others.
```

### Unlicense

_Reproduced verbatim from: aho-corasick 1.1.5 (`UNLICENSE`)_

```
free and unencumbered software released into the public domain.

Anyone is free to copy, modify, publish, use, compile, sell, or
distribute this software, either in source code form or as a compiled
binary, for any purpose, commercial or non-commercial, and by any
means.

In jurisdictions that recognize copyright laws, the author or authors
of this software dedicate any and all copyright interest in the
software to the public domain. We make this dedication for the benefit
of the public at large and to the detriment of our heirs and
successors. We intend this dedication to be an overt act of
relinquishment in perpetuity of all present and future rights to this
software under copyright law.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS BE LIABLE FOR ANY CLAIM, DAMAGES OR
OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,
ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.

For more information, please refer to <http://unlicense.org/>
```

### Zlib

_Reproduced verbatim from: bytemuck 1.25.2 (`LICENSE-ZLIB`)_

```
provided 'as-is', without any express or implied warranty. In no event will the authors be held liable for any damages arising from the use of this software.

Permission is granted to anyone to use this software for any purpose, including commercial applications, and to alter it and redistribute it freely, subject to the following restrictions:

1. The origin of this software must not be misrepresented; you must not claim that you wrote the original software. If you use this software in a product, an acknowledgment in the product documentation would be appreciated but is not required.

2. Altered source versions must be plainly marked as such, and must not be misrepresented as being the original software.

3. This notice may not be removed or altered from any source distribution.
```

### BSL-1.0

_The canonical text of this license is available at: https://spdx.org/licenses/BSL-1.0.html_

### or

_The canonical text of this license is available at: https://spdx.org/licenses/or.html_

## 6. MPL-2.0 covered files — source availability

The following components are licensed under the Mozilla Public License 2.0. MPL-2.0 is **file-scoped**: it covers only the source files of these components, not VisualTalk's own code, which remains under its own license.

| Component | Version | Source Code Form |
| --- | --- | --- |
| `cssparser` | 0.37.0 | https://github.com/servo/rust-cssparser |
| `cssparser-macros` | 0.7.1 | https://github.com/servo/rust-cssparser |
| `dtoa-short` | 0.3.5 | https://github.com/upsuper/dtoa-short |
| `option-ext` | 0.2.0 | https://github.com/soc/option-ext.git |
| `progenitor-client` | 0.15.1 | https://github.com/oxidecomputer/progenitor.git |
| `selectors` | 0.38.0 | https://github.com/servo/stylo |

VisualTalk does not modify these files. Their unmodified Source Code Form is available from the upstream repositories above and from crates.io / npmjs.com. The full MPL-2.0 text is reproduced in section 5.

## 7. Statically linked C cryptographic code

`ring` and `aws-lc-sys` embed C code derived from BoringSSL and OpenSSL. Their crates declare compound license expressions, so the component license files are reproduced verbatim below as required.

### ring 0.17.14 — `LICENSE`

```
*ring* uses an "ISC" license, like BoringSSL used to use, for new code
files. See LICENSE-other-bits for the text of that license.

See LICENSE-BoringSSL for code that was sourced from BoringSSL under the
Apache 2.0 license. Some code that was sourced from BoringSSL under the ISC
license. In each case, the license info is at the top of the file.

See src/polyfill/once_cell/LICENSE-APACHE and src/polyfill/once_cell/LICENSE-MIT
for the license to code that was sourced from the once_cell project.
```

### ring 0.17.14 — `LICENSE-BoringSSL`

```

                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.


Licenses for support code
-------------------------

Parts of the TLS test suite are under the Go license. This code is not included
in BoringSSL (i.e. libcrypto and libssl) when compiled, however, so
distributing code linked against BoringSSL does not trigger this license:

Copyright (c) 2009 The Go Authors. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

   * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
   * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.
   * Neither the name of Google Inc. nor the names of its
contributors may be used to endorse or promote products derived from
this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.


BoringSSL uses the Chromium test infrastructure to run a continuous build,
trybots etc. The scripts which manage this, and the script for generating build
metadata, are under the Chromium license. Distributing code linked against
BoringSSL does not trigger this license.

Copyright 2015 The Chromium Authors. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

   * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
   * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.
   * Neither the name of Google Inc. nor the names of its
contributors may be used to endorse or promote products derived from
this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### ring 0.17.14 — `LICENSE-other-bits`

```
Copyright 2015-2025 Brian Smith.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY
SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION
OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN
CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

### aws-lc-sys 0.45.0 — `LICENSE`

```
AWS Libcrypto (AWS-LC)

AWS-LC is a fork of BoringSSL, which is itself a fork of OpenSSL.
Content from these and other sources retains their original licensing,
as described below. New files from AWS-LC are made available under the Apache-2.0 license OR the ISC
license. These licenses are reproduced at the bottom of this file.

```
Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
SPDX-License-Identifier: Apache-2.0 OR ISC
```


================================================================================
BoringSSL
================================================================================

BoringSSL is a Google-maintained fork of OpenSSL. Historically, code
authored by Google for BoringSSL was licensed under the ISC License.
BoringSSL has since relicensed upstream to Apache License 2.0. Existing
AWS-LC code originating from BoringSSL retains its ISC license, while
newer code taken from BoringSSL is licensed under Apache License 2.0.

```
Copyright (c) 2014-2024 Google Inc.
SPDX-License-Identifier: ISC
```

Additional individual contributions to BoringSSL-derived code are
covered under the ISC license:

  - Brian Smith (Copyright 2016)
  - Robert Nagy (Copyright 2022)
  - Arm Ltd (Copyright 2020)

```
Copyright (c) 2025-2026 Google Inc.
SPDX-License-Identifier: Apache-2.0
```

================================================================================
OpenSSL
================================================================================

Code derived from the OpenSSL project is licensed under the
Apache License, Version 2.0.

```
Copyright (c) 1998-2011 The OpenSSL Project. All rights reserved.
SPDX-License-Identifier: Apache-2.0
```

Some OpenSSL-derived files also carry the original SSLeay copyright:

```
Copyright (c) 1995-1998 Eric Young (eay@cryptsoft.com). All rights reserved.
SPDX-License-Identifier: Apache-2.0
```

Portions of OpenSSL-derived code include contributions from:

  - Sun Microsystems, Inc. (Copyright 2002)
  - Nokia (Copyright 2005)
  - Intel Corporation (Copyright 2012-2021)

These contributions are covered under the Apache-2.0 license.

================================================================================
mlkem-native
================================================================================

Code from the mlkem-native project is licensed under Apache License 2.0 or MIT or ISC.

```
Copyright (c) The mlkem-native project authors.
SPDX-License-Identifier: Apache-2.0 OR ISC OR MIT
```

================================================================================
mldsa-native
================================================================================

Code from the mldsa-native project is licensed under Apache License 2.0 or MIT or ISC

```
Copyright (c) The mldsa-native project authors.
SPDX-License-Identifier: Apache-2.0 OR ISC OR MIT
```

================================================================================
Third-Party Libraries (compiled into libcrypto/libssl)
================================================================================

Fiat Cryptography
-----------------
Synthesizing Correct-by-Construction Code for Cryptographic Primitives.
See third_party/fiat/LICENSE.

```
Copyright (c) 2015-2020 the fiat-crypto authors.
SPDX-License-Identifier: MIT
```

s2n-bignum
----------
Integer arithmetic routines for cryptography.
See third_party/s2n-bignum/s2n-bignum-imported/LICENSE.

```
Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
SPDX-License-Identifier: Apache-2.0 OR ISC OR MIT-0
```

Note: ML-KEM/SHA3 code within s2n-bignum is licensed as
Apache-2.0 OR ISC OR MIT (with attribution), sourced from the
mlkem-native project.

Jitter Entropy RNG
-------------------
CPU Jitter Random Number Generator Library.
See third_party/jitterentropy/jitterentropy-library/LICENSE.

The Jitter Entropy library is dual-licensed under a BSD-style license
and the GNU General Public License Version 2. Amazon expressly elects
to distribute the package under the 3-Clause BSD License and NOT under
GNU General Public License Version 2.

```
Copyright (C) 2017 - 2025, Stephan Mueller <smueller@chronox.de>.
SPDX-License-Identifier: BSD-3-Clause
```

Keccak / AES Reference Implementations
---------------------------------------
Public domain (CC0) contributions.
https://creativecommons.org/public-domain/cc0

Code from sources and by authors listed in comments on top of the respective files.


================================================================================
Third-Party Libraries (NOT compiled into libcrypto/libssl)
================================================================================

The following are used for testing and build tooling only. Distributing
code linked against AWS-LC (libcrypto/libssl) does NOT trigger these
license obligations.

Google Test
-----------
See third_party/googletest/LICENSE.

```
Copyright 2008 Google Inc.
SPDX-License-Identifier: BSD-3-Clause
```

Go Standard Library
-------------------
Code in ssl/test/runner/ is derived from the Go standard library.

```
Copyright (c) The Go Authors. All rights reserved.
SPDX-License-Identifier: BSD-3-Clause
```

Wycheproof Test Vectors
------------------------
Project Wycheproof is a community managed repository of test vectors that can be used by cryptography library
developers to test against known attacks, specification inconsistencies, and other various implementation bugs.

See third_party/wycheproof_testvectors/LICENSE.

```
SPDX-License-Identifier: Apache-2.0
```


================================================================================
Full License Texts
================================================================================

Apache License 2.0
------------------
Apache License
Version 2.0, January 2004
http://www.apache.org/licenses/

TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

    1. Definitions.

        "License" shall mean the terms and conditions for use, reproduction, and distribution as defined by Sections 1 through 9 of this document.

        "Licensor" shall mean the copyright owner or entity authorized by the copyright owner that is granting the License.

        "Legal Entity" shall mean the union of the acting entity and all other entities that control, are controlled by, or are under common control with that entity. For the purposes of this definition, "control" means (i) the power, direct or indirect, to cause the direction or management of such entity, whether by contract or otherwise, or (ii) ownership of fifty percent (50%) or more of the outstanding shares, or (iii) beneficial ownership of such entity.

        "You" (or "Your") shall mean an individual or Legal Entity exercising permissions granted by this License.

        "Source" form shall mean the preferred form for making modifications, including but not limited to software source code, documentation source, and configuration files.

        "Object" form shall mean any form resulting from mechanical transformation or translation of a Source form, including but not limited to compiled object code, generated documentation, and conversions to other media types.

        "Work" shall mean the work of authorship, whether in Source or Object form, made available under the License, as indicated by a copyright notice that is included in or attached to the work (an example is provided in the Appendix below).

        "Derivative Works" shall mean any work, whether in Source or Object form, that is based on (or derived from) the Work and for which the editorial revisions, annotations, elaborations, or other modifications represent, as a whole, an original work of authorship. For the purposes of this License, Derivative Works shall not include works that remain separable from, or merely link (or bind by name) to the interfaces of, the Work and Derivative Works thereof.

        "Contribution" shall mean any work of authorship, including the original version of the Work and any modifications or additions to that Work or Derivative Works thereof, that is intentionally submitted to Licensor for inclusion in the Work by the copyright owner or by an individual or Legal Entity authorized to submit on behalf of the copyright owner. For the purposes of this definition, "submitted" means any form of electronic, verbal, or written communication sent to the Licensor or its representatives, including but not limited to communication on electronic mailing lists, source code control systems, and issue tracking systems that are managed by, or on behalf of, the Licensor for the purpose of discussing and improving the Work, but excluding communication that is conspicuously marked or otherwise designated in writing by the copyright owner as "Not a Contribution."

        "Contributor" shall mean Licensor and any individual or Legal Entity on behalf of whom a Contribution has been received by Licensor and subsequently incorporated within the Work.
    2. Grant of Copyright License. Subject to the terms and conditions of this License, each Contributor hereby grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare Derivative Works of, publicly display, publicly perform, sublicense, and distribute the Work and such Derivative Works in Source or Object form.
    3. Grant of Patent License. Subject to the terms and conditions of this License, each Contributor hereby grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable (except as stated in this section) patent license to make, have made, use, offer to sell, sell, import, and otherwise transfer the Work, where such license applies only to those patent claims licensable by such Contributor that are necessarily infringed by their Contribution(s) alone or by combination of their Contribution(s) with the Work to which such Contribution(s) was submitted. If You institute patent litigation against any entity (including a cross-claim or counterclaim in a lawsuit) alleging that the Work or a Contribution incorporated within the Work constitutes direct or contributory patent infringement, then any patent licenses granted to You under this License for that Work shall terminate as of the date such litigation is filed.
    4. Redistribution. You may reproduce and distribute copies of the Work or Derivative Works thereof in any medium, with or without modifications, and in Source or Object form, provided that You meet the following conditions:
        (a) You must give any other recipients of the Work or Derivative Works a copy of this License; and
        (b) You must cause any modified files to carry prominent notices stating that You changed the files; and
        (c) You must retain, in the Source form of any Derivative Works that You distribute, all copyright, patent, trademark, and attribution notices from the Source form of the Work, excluding those notices that do not pertain to any part of the Derivative Works; and
        (d) If the Work includes a "NOTICE" text file as part of its distribution, then any Derivative Works that You distribute must include a readable copy of the attribution notices contained within such NOTICE file, excluding those notices that do not pertain to any part of the Derivative Works, in at least one of the following places: within a NOTICE text file distributed as part of the Derivative Works; within the Source form or documentation, if provided along with the Derivative Works; or, within a display generated by the Derivative Works, if and wherever such third-party notices normally appear. The contents of the NOTICE file are for informational purposes only and do not modify the License. You may add Your own attribution notices within Derivative Works that You distribute, alongside or as an addendum to the NOTICE text from the Work, provided that such additional attribution notices cannot be construed as modifying the License.

    You may add Your own copyright statement to Your modifications and may provide additional or different license terms and conditions for use, reproduction, or distribution of Your modifications, or for any such Derivative Works as a whole, provided Your use, reproduction, and distribution of the Work otherwise complies with the conditions stated in this License.
    5. Submission of Contributions. Unless You explicitly state otherwise, any Contribution intentionally submitted for inclusion in the Work by You to the Licensor shall be under the terms and conditions of this License, without any additional terms or conditions. Notwithstanding the above, nothing herein shall supersede or modify the terms of any separate license agreement you may have executed with Licensor regarding such Contributions.
    6. Trademarks. This License does not grant permission to use the trade names, trademarks, service marks, or product names of the Licensor, except as required for reasonable and customary use in describing the origin of the Work and reproducing the content of the NOTICE file.
    7. Disclaimer of Warranty. Unless required by applicable law or agreed to in writing, Licensor provides the Work (and each Contributor provides its Contributions) on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied, including, without limitation, any warranties or conditions of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A PARTICULAR PURPOSE. You are solely responsible for determining the appropriateness of using or redistributing the Work and assume any risks associated with Your exercise of permissions under this License.
    8. Limitation of Liability. In no event and under no legal theory, whether in tort (including negligence), contract, or otherwise, unless required by applicable law (such as deliberate and grossly negligent acts) or agreed to in writing, shall any Contributor be liable to You for damages, including any direct, indirect, special, incidental, or consequential damages of any character arising as a result of this License or out of the use or inability to use the Work (including but not limited to damages for loss of goodwill, work stoppage, computer failure or malfunction, or any and all other commercial damages or losses), even if such Contributor has been advised of the possibility of such damages.
    9. Accepting Warranty or Additional Liability. While redistributing the Work or Derivative Works thereof, You may choose to offer, and charge a fee for, acceptance of support, warranty, indemnity, or other liability obligations and/or rights consistent with this License. However, in accepting such obligations, You may act only on Your own behalf and on Your sole responsibility, not on behalf of any other Contributor, and only if You agree to indemnify, defend, and hold each Contributor harmless for any liability incurred by, or claims asserted against, such Contributor by reason of your accepting any such warranty or additional liability.

END OF TERMS AND CONDITIONS

APPENDIX: How to apply the Apache License to your work.

To apply the Apache License to your work, attach the following boilerplate notice, with the fields enclosed by brackets "[]" replaced with your own identifying information. (Don't include the brackets!) The text should be enclosed in the appropriate comment syntax for the file format. We also recommend that a file or class name and description of purpose be included on the same "printed page" as the copyright notice for easier identification within third-party archives.

Copyright [yyyy] [name of copyright owner]

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.

ISC License
-----------
Permission to use, copy, modify, and/or distribute this software for
any purpose with or without fee is hereby granted, provided that the
above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL
WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE
AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL
DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR
PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.

MIT License
-----------
Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

BSD 3-Clause License
--------------------
Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:

1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright
   notice, this list of conditions and the following disclaimer in the
   documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived
   from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

MIT No Attribution (MIT-0)
--------------------------
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## 8. Platform system libraries (not statically linked)

Provided by the operating system at run time and **not** bundled inside VisualTalk
binaries, but their terms still apply to a distribution:

| Platform | Component | License | Obligation |
| --- | --- | --- | --- |
| Linux | GTK 3, WebKitGTK, libsoup, libappindicator, gdk-pixbuf, Pango, Cairo | LGPL-2.1+ / LGPL-3 | Dynamically linked, so users can relink. License texts ship with the `.deb`/AppImage. Reverse engineering *for the purpose of debugging modifications to these libraries* is permitted and is expressly carved out of the VisualTalk EULA. |
| Windows | Microsoft Edge WebView2 (Evergreen runtime) | Proprietary Microsoft license | Not open source. Installed/updated by Microsoft; redistributing the Fixed Version runtime requires a separate Microsoft agreement. |
| macOS / iOS | WKWebView, WebKit | LGPL-2.1+ (as an OS component) | Supplied by Apple with the OS; no separate redistribution obligation. |
| Android | Android System WebView | Proprietary Google / AOSP | Supplied by the platform. |

The Rust bindings for these libraries (`gtk-rs`, `webkit2gtk`, `soup3`, `objc2-*`,
`windows`, `webview2-com`, `wry`, `tao`) are themselves MIT/Apache-2.0 and are
listed in section 3.

## 9. Cryptography and export control notice

VisualTalk statically links cryptographic code (`ring`, `aws-lc-rs`/`aws-lc-sys`,
`rustls`, and — in the Pro Edition — `aes-gcm`, `p256`, `hmac`, `sha2`). These
implement standard published algorithms (AES-GCM, ECDH P-256, HKDF-SHA-256,
ChaCha20-Poly1305). Distribution of this software may be subject to export control
regulations, including the U.S. Export Administration Regulations (EAR,
15 CFR 730-774), Category 5 Part 2. Users and redistributors are responsible for
complying with all applicable export, re-export and sanctions laws in their
jurisdiction.

## 10. Generation warnings (review manually)

- `BSL-1.0`: unrecognised license identifier — review manually and add a signature to SIGNATURES in scripts/generate-notices.py.
- `or`: unrecognised license identifier — review manually and add a signature to SIGNATURES in scripts/generate-notices.py.
