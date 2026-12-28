Liver alignment check | Vo Ba Hoang Minh
HCC_014 | TCIA HCC-TACE-Seg | 63 planes at 2.5 mm

Run from this folder with Rust 1.93.1 or compatible.
rustc --edition=2021 -O --test check.rs -o test
./test

Browser module
rustup target add wasm32-unknown-unknown
rustc --edition=2021 --target wasm32-unknown-unknown --crate-type cdylib -O -C panic=abort -C strip=symbols check.rs -o check.wasm
Serve this folder over HTTP and open index.html. The recording and site links belong to the hosted portfolio.

Inputs
ref.runs is the union of the clinical liver and mass labels. ai.runs is the unedited TotalSegmentator liver mask. Each 6-byte run stores a little-endian u32 voxel index and a u16 length. The original shape is 63 x 512 x 512 in Z,Y,X order. Empty margins were cropped to Y 128..368 and X 64..416 (exclusive end). The packer checks that no occupied voxel was lost. All 63 slices remain. The displayed sections use original Y 188 or X 137, intensity window -94 to 236 HU. The CT is fixed throughout the test.

Expected
Original Dice 0.92631434. +5 test Dice 0.74178298. Detected correction -5 slices. Restore from the original rather than translating clipped data. The alarm thresholds are engineering choices. This is an educational synthetic fault, not a clinical correction.

Moawad et al. (2021), HCC-TACE-Seg, The Cancer Imaging Archive.
https://doi.org/10.7937/TCIA.5FNA-0924
CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
Modifications include cropping, CT windowing, combined annotation masks and a separate AI prediction.
Wasserthal et al., TotalSegmentator 2.18.0 https://doi.org/10.1148/ryai.230024
