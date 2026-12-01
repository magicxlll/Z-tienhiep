import esbuild from 'esbuild';
import fs from 'fs';

const banner = `// ==UserScript==
// @name         Vạn Kiếp Tu Tiên - MOD Assistant Suite v4.0 (Bản Mệnh, Huyết Mạch & Ngự Linh)
// @namespace    https://github.com/magicxlll/Z-tienhiep
// @version      4.0.0
// @description  Bảng MOD & Tự Động Hóa Vạn Kiếp Tu Tiên v4.0 - Đồng bộ 2,090 Vật Phẩm, 536 Công Pháp, 349 Công Thức, 27 Thể Chất/Huyết Mạch, Bản Mệnh Pháp Bảo & 31 Đạo Văn, 13 Ý Cảnh, Trận Văn Khôi Lỗi & Ấp Trứng Ngự Linh
// @author       Z-TienHiep & VKTT Team
// @match        https://van-kiep-tu-tien.vuhaiquan2k1.workers.dev/*
// @grant        unsafeWindow
// @grant        GM_addStyle
// @run-at       document-end
// @updateURL    https://raw.githubusercontent.com/magicxlll/Z-tienhiep/main/dist/van-kiep-tu-tien-mod.user.js
// @downloadURL  https://raw.githubusercontent.com/magicxlll/Z-tienhiep/main/dist/van-kiep-tu-tien-mod.user.js
// ==/UserScript==
`;

async function build() {
  fs.mkdirSync('dist', { recursive: true });

  await esbuild.build({
    entryPoints: ['src/index.ts'],
    bundle: true,
    outfile: 'dist/van-kiep-tu-tien-mod.user.js',
    banner: { js: banner },
    target: ['es2020'],
    format: 'iife',
    minify: false,
    sourcemap: false
  });

  console.log('✅ Build hoàn tất: dist/van-kiep-tu-tien-mod.user.js');
}

build().catch((err) => {
  console.error('❌ Build thất bại:', err);
  process.exit(1);
});
