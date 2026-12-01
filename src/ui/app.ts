import { MOD_STYLES } from './styles';
import { 
  notify, 
  updateNhanVat, 
  updateChiSo, 
  updateBatchChiSo,
  updateTongMon,
  addItem, 
  applyGodPack, 
  unlockAllProfessions, 
  unlockAllRecipes, 
  unlockAllSkills, 
  unlockAllMeridians, 
  setRealm, 
  setExtraRealm,
  setPhysique, 
  setLinhCan,
  resetLinhCan,
  updateMetaLuanHoi,
  unlockAllAchievementsAndFerrymen,
  setCultivationPath,
  maximizeDemonicIntent,
  purifyDemonicIntent,
  healAllFamiliars,
  maxBondAllFamiliars,
  upgradeAllFamiliars,
  addQuickFamiliar,
  removeFamiliar,
  addFamiliarFoodPack,
  clearBottleneckAndWounds,
  maxAllIntents,
  forgeOrUpgradeNatal,
  unlockAllPersonalTitles,
  expandFamiliarBagAndRituals,
  completeAllEggRituals,
  addTranVanAndEggsPack
} from '../core/mutator';
import { searchItems, getAllAvailableItems, filterItems, CATEGORY_NAMES, getItemInfo, ItemInfo } from '../data/items';
import { QUALITY_COLORS, THE_CHAT_DB, PRESET_ITEMS, FAMILIAR_PRESETS, ALL_TOP_SKILLS, NATAL_RUNES_LIST, PERSONAL_TITLES_LIST } from '../data/presets';
import { autoOptimizeFromBag, applyElementalBuild, ELEMENT_BUILDS } from '../modules/optimizer';
import { getAllRecipes, giveIngredientsForRecipe, giveCraftedProduct, RecipeInfo } from '../data/recipes';
import { 
  setGameSpeed, 
  getGameSpeed, 
  toggleAutoCultivate, 
  isAutoCultivateEnabled, 
  toggleAutoRecovery, 
  isAutoRecoveryEnabled 
} from '../modules/automation';
import { exportSaveFile, importSaveJson, clearGameCache } from '../modules/backup';
import { getGameState, copyObj, mergeObj, setGameState, persistGameSave } from '../core/bridge';

export function initUI(): void {
  // 1. Inject Styles
  const styleEl = document.createElement('style');
  styleEl.innerText = MOD_STYLES;
  document.head.appendChild(styleEl);

  // 2. Inject FAB
  const fab = document.createElement('div');
  fab.id = 'vktt-fab';
  fab.innerHTML = '☯';
  fab.title = 'Vạn Kiếp Tu Tiên MOD v4.0';
  document.body.appendChild(fab);

  // 3. Inject Backdrop
  const backdrop = document.createElement('div');
  backdrop.id = 'vktt-backdrop';
  document.body.appendChild(backdrop);

  // 4. Inject Bottom Sheet Drawer
  const drawer = document.createElement('div');
  drawer.id = 'vktt-drawer';
  drawer.innerHTML = `
    <div class="vktt-drag-handle">
      <div class="vktt-drag-bar"></div>
    </div>
    <div class="vktt-header">
      <div class="vktt-title-wrap">
        <span class="vktt-title">☯ VẠN KIẾP TU TIÊN</span>
        <span class="vktt-badge">v4.0 BẢN MỚI</span>
      </div>
      <button class="vktt-close-btn" id="vktt-btn-close">✕</button>
    </div>
    <div class="vktt-tabs">
      <button class="vktt-tab-btn active" data-tab="tab-nhan-vat">👑 Tu Tiên</button>
      <button class="vktt-tab-btn" data-tab="tab-ngu-linh">🐾 Ngự Linh</button>
      <button class="vktt-tab-btn" data-tab="tab-kho-do">🎒 Kho Đồ</button>
      <button class="vktt-tab-btn" data-tab="tab-kinh-mach">📜 Kinh Mạch</button>
      <button class="vktt-tab-btn" data-tab="tab-tu-dong">⚡ Tự Động</button>
      <button class="vktt-tab-btn" data-tab="tab-sao-luu">💾 Sao Lưu</button>
    </div>
    <div class="vktt-content" id="vktt-tab-content">
      <!-- DYNAMIC TAB PANELS WILL BE RENDERED HERE -->
    </div>
  `;
  document.body.appendChild(drawer);

  // Setup FAB touch dragging along edges
  setupFabTouchDrag(fab);

  // Toggle Drawer
  function openDrawer() {
    drawer.classList.add('open');
    backdrop.classList.add('open');
    const activeTab = drawer.querySelector('.vktt-tab-btn.active')?.getAttribute('data-tab') || 'tab-nhan-vat';
    renderTabContent(activeTab);
  }

  function closeDrawer() {
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
  }

  fab.onclick = (e) => {
    e.stopPropagation();
    if (drawer.classList.contains('open')) {
      closeDrawer();
    } else {
      openDrawer();
    }
  };

  backdrop.onclick = closeDrawer;
  const closeBtn = document.getElementById('vktt-btn-close');
  if (closeBtn) closeBtn.onclick = closeDrawer;

  // Setup Tabs
  const tabBtns = drawer.querySelectorAll<HTMLButtonElement>('.vktt-tab-btn');
  tabBtns.forEach(btn => {
    btn.onclick = () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tabId = btn.getAttribute('data-tab');
      renderTabContent(tabId || 'tab-nhan-vat');
    };
  });

  // Render initial tab
  renderTabContent('tab-nhan-vat');
}

function setupFabTouchDrag(fab: HTMLElement) {
  let isDragging = false;
  let startY = 0;
  let currentY = 0;
  let initialBottom = 80;

  fab.addEventListener('touchstart', (e) => {
    isDragging = false;
    startY = e.touches[0].clientY;
  }, { passive: true });

  fab.addEventListener('touchmove', (e) => {
    currentY = e.touches[0].clientY;
    const deltaY = startY - currentY;
    if (Math.abs(deltaY) > 8) {
      isDragging = true;
      const newBottom = Math.max(20, Math.min(window.innerHeight - 70, initialBottom + deltaY));
      fab.style.bottom = `${newBottom}px`;
    }
  }, { passive: true });

  fab.addEventListener('touchend', () => {
    if (isDragging) {
      initialBottom = parseInt(fab.style.bottom || '80', 10);
    }
  });
}

function readInputOrPlaceholder(id: string, fallbackVal: number): number {
  const el = document.getElementById(id) as HTMLInputElement | null;
  if (!el) return fallbackVal;
  const v = parseInt(el.value, 10);
  if (!isNaN(v)) return v;
  const p = parseInt(el.placeholder, 10);
  return !isNaN(p) ? p : fallbackVal;
}

function renderTabContent(tabId: string): void {
  const container = document.getElementById('vktt-tab-content');
  if (!container) return;

  if (tabId === 'tab-nhan-vat') {
    container.innerHTML = getTabNhanVatHtml();
    bindTabNhanVatEvents();
  } else if (tabId === 'tab-ngu-linh') {
    container.innerHTML = getTabNguLinhHtml();
    bindTabNguLinhEvents();
  } else if (tabId === 'tab-kho-do') {
    container.innerHTML = getTabKhoDoHtml();
    bindTabKhoDoEvents();
  } else if (tabId === 'tab-kinh-mach') {
    container.innerHTML = getTabKinhMachHtml();
    bindTabKinhMachEvents();
  } else if (tabId === 'tab-tu-dong') {
    container.innerHTML = getTabTuDongHtml();
    bindTabTuDongEvents();
  } else if (tabId === 'tab-sao-luu') {
    container.innerHTML = getTabSaoLuuHtml();
    bindTabSaoLuuEvents();
  }
}

/* ================= TAB 1: NHÂN VẬT ================= */
function getTabNhanVatHtml(): string {
  const state = getGameState();
  const nv = state?.run?.nhanVat || {};
  const meta = state?.meta || {};
  const cs = nv.chiSo || {};

  const REALM_NAMES: Record<number, string> = {
    0: 'Phàm Nhân', 1: 'Luyện Khí', 2: 'Trúc Cơ', 3: 'Kết Đan', 4: 'Nguyên Anh', 5: 'Hóa Thần'
  };
  const SUB_NAMES: Record<number, string> = {
    0: 'Sơ kỳ', 1: 'Trung kỳ', 2: 'Hậu kỳ', 3: 'Đại viên mãn'
  };

  const realmStr = `${REALM_NAMES[nv.canhGioi] || 'Chưa rõ'} (${SUB_NAMES[nv.tieuCanhGioi] || '0'})`;
  const tcName = THE_CHAT_DB[nv.theChat]?.ten || nv.theChat || 'Phàm thể';
  const lcPham = (nv.linhCan?.pham || 'Chưa có').toUpperCase();
  const lcHe = (nv.linhCan?.he && nv.linhCan.he.length) ? nv.linhCan.he.join('/') : 'Vô';
  const congTichVal = state?.run?.tongMon?.congTich ?? 0;

  return `
    <!-- BẢNG TỔNG QUAN CHỈ SỐ NHÂN VẬT HIỆN TẠI -->
    <div class="vktt-stat-overview">
      <div>💎 Linh Thạch: <b>${(nv.linhThach || 0).toLocaleString()}</b></div>
      <div>✨ Tu Vi: <b>${Math.floor(nv.tuVi || 0).toLocaleString()}</b></div>
      <div>⚡ Cảnh Giới: <b style="color:var(--vktt-vang-kim-nhat);">${realmStr}</b></div>
      <div>⏳ Tuổi: <b>${Math.floor(nv.tuoi || 18)}</b></div>
      <div>📜 Cống Hiến: <b>${(nv.congHien || 0).toLocaleString()}</b></div>
      <div>🏛️ Công Tích: <b style="color:var(--vktt-ngoc-luc-nhat);">${congTichVal.toLocaleString()}</b></div>
      <div style="grid-column: span 2;">🧬 Thể Chất: <b style="color:var(--vktt-vang-kim-nhat);">${tcName}</b></div>
      <div style="grid-column: span 2;">🌱 Linh Căn: <b style="color:var(--vktt-ngoc-luc-nhat);">${lcPham} (${lcHe})</b></div>
    </div>

    <!-- NÚT BUFF NHANH TOÀN DIỆN -->
    <div style="display:flex;gap:6px;margin-bottom:8px;">
      <button id="vktt-btn-all-in-one" class="vktt-btn vktt-btn-gold" style="flex:1;">🚀 Siêu Buff Toàn Diện 1-Click</button>
      <button id="vktt-btn-clear-binh-canh" class="vktt-btn vktt-btn-jade">🩺 Phá Chướng & Chữa Thương</button>
    </div>

    <!-- KHỐI 1: TÀI NGUYÊN & MÔN PHÁI -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">💰 1. Tài Nguyên, Tuổi Thọ & Môn Phái</div>
      <div class="vktt-row">
        <span class="vktt-lbl">Đạo Hiệu:</span>
        <input type="text" id="vktt-inp-ten" class="vktt-inp" placeholder="${nv.ten || 'Đạo Hữu'}" />
        <button id="vktt-btn-ten" class="vktt-btn vktt-btn-sm">Đổi</button>
      </div>
      <div class="vktt-row">
        <span class="vktt-lbl">Linh Thạch:</span>
        <input type="number" id="vktt-inp-lt" class="vktt-inp" placeholder="${nv.linhThach || 999999}" />
        <button id="vktt-btn-lt" class="vktt-btn vktt-btn-sm">Gán</button>
      </div>
      <div class="vktt-row">
        <span class="vktt-lbl">Tu Vi:</span>
        <input type="number" id="vktt-inp-tv" class="vktt-inp" placeholder="${Math.floor(nv.tuVi || 999999)}" />
        <button id="vktt-btn-tv" class="vktt-btn vktt-btn-sm">Gán</button>
      </div>
      <div class="vktt-row">
        <span class="vktt-lbl">Thọ Nguyên+:</span>
        <input type="number" id="vktt-inp-tnt" class="vktt-inp" placeholder="${nv.thoNguyenThem || 5000}" />
        <button id="vktt-btn-tnt" class="vktt-btn vktt-btn-sm">Gán</button>
      </div>
      <div class="vktt-row">
        <span class="vktt-lbl">Tuổi:</span>
        <input type="number" id="vktt-inp-tuoi" class="vktt-inp" placeholder="${Math.floor(nv.tuoi || 18)}" />
        <button id="vktt-btn-tuoi" class="vktt-btn vktt-btn-sm">Gán</button>
      </div>
      <div class="vktt-row">
        <span class="vktt-lbl">Cống Hiến:</span>
        <input type="number" id="vktt-inp-ch" class="vktt-inp" placeholder="${nv.congHien || 99999}" />
        <button id="vktt-btn-ch" class="vktt-btn vktt-btn-sm">Gán</button>
      </div>
      <div class="vktt-row">
        <span class="vktt-lbl">Công Tích:</span>
        <input type="number" id="vktt-inp-ct" class="vktt-inp" placeholder="${congTichVal || 99999}" />
        <button id="vktt-btn-ct" class="vktt-btn vktt-btn-sm">Gán</button>
      </div>
      <div class="vktt-row">
        <span class="vktt-lbl">Chức Vị Phái:</span>
        <select id="vktt-sel-capbac" class="vktt-select" style="flex:1;">
          <option value="0">0 - Ngoại Môn / Tán Tu</option>
          <option value="1">1 - Đệ Tử Nội Môn</option>
          <option value="2">2 - Chân Truyền Đệ Tử</option>
          <option value="3">3 - Chấp Sự / Đường Chủ</option>
          <option value="4" selected>4 - Trưởng Lão</option>
          <option value="5">5 - Thái Thượng Trưởng Lão</option>
        </select>
        <button id="vktt-btn-capbac" class="vktt-btn vktt-btn-sm">Gán</button>
      </div>
    </div>

    <!-- KHỐI 2: CẢNH GIỚI, KIM ĐAN, Ý CẢNH & DỊ TƯỢNG -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">🌟 2. Cảnh Giới & Đột Phá</div>
      <div class="vktt-row">
        <span class="vktt-lbl">Đại Cảnh Giới:</span>
        <select id="vktt-sel-cg" class="vktt-select" style="flex:1;">
          <option value="5" ${nv.canhGioi === 5 ? 'selected' : ''}>5 - Hóa Thần</option>
          <option value="4" ${nv.canhGioi === 4 ? 'selected' : ''}>4 - Nguyên Anh</option>
          <option value="3" ${nv.canhGioi === 3 ? 'selected' : ''}>3 - Kết Đan (Kim Đan)</option>
          <option value="2" ${nv.canhGioi === 2 ? 'selected' : ''}>2 - Trúc Cơ</option>
          <option value="1" ${nv.canhGioi === 1 ? 'selected' : ''}>1 - Luyện Khí</option>
          <option value="0" ${nv.canhGioi === 0 ? 'selected' : ''}>0 - Phàm Nhân</option>
        </select>
      </div>
      <div class="vktt-row">
        <span class="vktt-lbl">Tiểu Cảnh Giới:</span>
        <select id="vktt-sel-tcg" class="vktt-select" style="flex:1;">
          <option value="3" ${nv.tieuCanhGioi === 3 ? 'selected' : ''}>3 - Đại viên mãn</option>
          <option value="2" ${nv.tieuCanhGioi === 2 ? 'selected' : ''}>2 - Hậu kỳ</option>
          <option value="1" ${nv.tieuCanhGioi === 1 ? 'selected' : ''}>1 - Trung kỳ</option>
          <option value="0" ${nv.tieuCanhGioi === 0 ? 'selected' : ''}>0 - Sơ kỳ</option>
        </select>
        <button id="vktt-btn-cg" class="vktt-btn vktt-btn-jade vktt-btn-sm">Đột Phá</button>
      </div>
      <div class="vktt-row">
        <span class="vktt-lbl">Kim Đan / Ý:</span>
        <select id="vktt-sel-kimdan" class="vktt-select" style="flex:1;">
          <option value="1" ${nv.kimDan === 1 ? 'selected' : ''}>Nhất Phẩm (Hoàn Mỹ)</option>
          <option value="2" ${nv.kimDan === 2 ? 'selected' : ''}>Nhị Phẩm (Thượng)</option>
          <option value="3" ${nv.kimDan === 3 ? 'selected' : ''}>Tam Phẩm (Thượng)</option>
          <option value="4" ${nv.kimDan === 4 ? 'selected' : ''}>Tứ Phẩm (Trung)</option>
          <option value="5" ${nv.kimDan === 5 ? 'selected' : ''}>Ngũ Phẩm (Trung)</option>
          <option value="6" ${nv.kimDan === 6 ? 'selected' : ''}>Lục Phẩm (Trung)</option>
          <option value="7" ${nv.kimDan === 7 ? 'selected' : ''}>Thất Phẩm (Hạ)</option>
          <option value="8" ${nv.kimDan === 8 ? 'selected' : ''}>Bát Phẩm (Hạ)</option>
          <option value="9" ${nv.kimDan === 9 ? 'selected' : ''}>Cửu Phẩm (Hạ)</option>
        </select>
        <select id="vktt-sel-ycanh" class="vktt-select" style="flex:1;">
          <option value="kiem" ${(nv.mainIntent || nv.yCanh) === 'kiem' ? 'selected' : ''}>Kiếm Ý</option>
          <option value="ngu_hanh" ${(nv.mainIntent || nv.yCanh) === 'ngu_hanh' ? 'selected' : ''}>Ngũ Hành Ý</option>
          <option value="sat" ${(nv.mainIntent || nv.yCanh) === 'sat' ? 'selected' : ''}>Sát Ý</option>
          <option value="tu_bi" ${(nv.mainIntent || nv.yCanh) === 'tu_bi' ? 'selected' : ''}>Từ Bi Ý</option>
          <option value="loi" ${(nv.mainIntent || nv.yCanh) === 'loi' ? 'selected' : ''}>Lôi Ý</option>
          <option value="bang" ${(nv.mainIntent || nv.yCanh) === 'bang' ? 'selected' : ''}>Băng Ý</option>
          <option value="phong" ${(nv.mainIntent || nv.yCanh) === 'phong' ? 'selected' : ''}>Phong Ý</option>
          <option value="am" ${(nv.mainIntent || nv.yCanh) === 'am' ? 'selected' : ''}>Ám Ý</option>
          <option value="vo_sac" ${(nv.mainIntent || nv.yCanh) === 'vo_sac' ? 'selected' : ''}>Hư Vô Ý</option>
          <option value="kim" ${(nv.mainIntent || nv.yCanh) === 'kim' ? 'selected' : ''}>Kim Ý</option>
          <option value="moc" ${(nv.mainIntent || nv.yCanh) === 'moc' ? 'selected' : ''}>Mộc Ý</option>
          <option value="thuy" ${(nv.mainIntent || nv.yCanh) === 'thuy' ? 'selected' : ''}>Thủy Ý</option>
          <option value="hoa" ${(nv.mainIntent || nv.yCanh) === 'hoa' ? 'selected' : ''}>Hỏa Ý</option>
          <option value="tho" ${(nv.mainIntent || nv.yCanh) === 'tho' ? 'selected' : ''}>Thổ Ý</option>
        </select>
      </div>
      <div class="vktt-row">
        <span class="vktt-lbl">Dị Tượng / Túc:</span>
        <select id="vktt-sel-dituong" class="vktt-select" style="flex:1;">
          <option value="kim" ${nv.diTuong === 'kim' ? 'selected' : ''}>Kiếm Anh (Kim)</option>
          <option value="loi" ${nv.diTuong === 'loi' ? 'selected' : ''}>Lôi Anh (Lôi)</option>
          <option value="bang" ${nv.diTuong === 'bang' ? 'selected' : ''}>Băng Anh (Băng)</option>
          <option value="phong" ${nv.diTuong === 'phong' ? 'selected' : ''}>Phong Anh (Phong)</option>
          <option value="am" ${nv.diTuong === 'am' ? 'selected' : ''}>Ám Anh (Ám)</option>
          <option value="hoa" ${nv.diTuong === 'hoa' ? 'selected' : ''}>Xích Diễm Anh (Hỏa)</option>
          <option value="moc" ${nv.diTuong === 'moc' ? 'selected' : ''}>Thanh Liên Anh (Mộc)</option>
          <option value="thuy" ${nv.diTuong === 'thuy' ? 'selected' : ''}>Huyền Thủy Anh (Thủy)</option>
          <option value="tho" ${nv.diTuong === 'tho' ? 'selected' : ''}>Hậu Thổ Anh (Thổ)</option>
        </select>
        <input type="number" id="vktt-inp-tuctue" class="vktt-inp" step="0.1" placeholder="${nv.tucTue || 1.0}" style="width:50px;flex:none;" />
        <button id="vktt-btn-extra-realm" class="vktt-btn vktt-btn-sm">Lưu</button>
      </div>
      <button id="vktt-btn-max-intents" class="vktt-btn vktt-btn-gold vktt-btn-block" style="margin-top:6px;">
        🌠 Ngộ Thông Thần Toàn Bộ 13 Hệ Ý Cảnh (2,000 điểm)
      </button>
    </div>

    
    <!-- KHỐI MA ĐẠO (TÀ TU / CHÍNH ĐẠO) -->
    <div class="vktt-card vktt-card-madao">
      <div class="vktt-card-hdr">
        <span>☯ Đạo Cơ: Chính Đạo ⇋ Ma Đạo (Tà Tu)</span>
        <span class="vktt-badge" style="${nv.path === 'ta' ? 'background:rgba(163,29,29,0.3);color:#ff9e9e;' : 'background:rgba(47,122,92,0.3);color:#a7dfc9;'}">
          ${nv.path === 'ta' ? '🩸 Tà Tu (Ma Đạo)' : '✨ Chính Đạo'}
        </span>
      </div>
      <div style="font-size:11.5px;color:var(--vktt-chu-nhat);margin-bottom:8px;line-height:1.4;">
        Cơ chế: Khi là <b>Tà Tu</b>, Tâm Ma biến thành <b>Ma Niệm</b> buff uy lực chiêu thức. Đạo Tâm giữ bản tâm không bị phản phệ.
      </div>
      <div class="vktt-row" style="margin-bottom:6px;">
        <button id="vktt-btn-path-ta" class="vktt-btn vktt-btn-madao" style="flex:1;">🩸 Nhập Ma Đạo (Tà Tu)</button>
        <button id="vktt-btn-path-chinh" class="vktt-btn vktt-btn-jade" style="flex:1;">✨ Quy Y Chính Đạo</button>
      </div>
      <div class="vktt-row">
        <button id="vktt-btn-max-demon" class="vktt-btn vktt-btn-madao" style="flex:1;">🔥 Max Ma Niệm (600) + Bất Hoại (600 Đạo Tâm)</button>
        <button id="vktt-btn-purify-demon" class="vktt-btn vktt-btn-phu" style="flex:1;">🕊️ Tịnh Hóa Ma Niệm</button>
      </div>
    </div>

    <!-- KHỐI 3: 11 THỂ CHẤT, 16 HUYẾT MẠCH & LINH CĂN -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">🧬 3. Thể Chất, Huyết Mạch (27) & Linh Căn</div>
      <div class="vktt-row">
        <select id="vktt-sel-tc" class="vktt-select" style="flex:1;">
          <optgroup label="🌟 11 Thể Chất Tiên Thiên">
            <option value="the_chat.hoang_co" ${nv.theChat === 'the_chat.hoang_co' ? 'selected' : ''}>👑 Hoang Cổ Thánh Thể (121 ô)</option>
            <option value="the_chat.cuu_am" ${nv.theChat === 'the_chat.cuu_am' ? 'selected' : ''}>❄️ Cửu Âm Tuyệt Mạch (Băng)</option>
            <option value="the_chat.kiem_cot" ${nv.theChat === 'the_chat.kiem_cot' ? 'selected' : ''}>⚔️ Kiếm Cốt Thể (Kiếm +25%)</option>
            <option value="the_chat.bach_thao" ${nv.theChat === 'the_chat.bach_thao' ? 'selected' : ''}>🌿 Bách Thảo Thể (Đan tu)</option>
            <option value="the_chat.thiet_cot" ${nv.theChat === 'the_chat.thiet_cot' ? 'selected' : ''}>🛡️ Thiết Cốt Thể (Khí huyết)</option>
            <option value="the_chat.am_hon" ${nv.theChat === 'the_chat.am_hon' ? 'selected' : ''}>👻 Âm Hồn Thể (+1 Slot Thi/Quỷ)</option>
            <option value="the_chat.huyen_vu" ${nv.theChat === 'the_chat.huyen_vu' ? 'selected' : ''}>🐢 Huyền Vũ Thể (Kháng Phản Phệ 50%)</option>
            <option value="the_chat.liet_duong" ${nv.theChat === 'the_chat.liet_duong' ? 'selected' : ''}>☀️ Liệt Dương Thể (Tu Luyện +25%)</option>
            <option value="the_chat.van_doc" ${nv.theChat === 'the_chat.van_doc' ? 'selected' : ''}>☠️ Vạn Độc Chi Thể (Độc hệ - Mới)</option>
            <option value="the_chat.cuu_u" ${nv.theChat === 'the_chat.cuu_u' ? 'selected' : ''}>🌑 Cửu U Thánh Thể (Ám hệ - Mới)</option>
            <option value="the_chat.pham_the" ${nv.theChat === 'the_chat.pham_the' ? 'selected' : ''}>👤 Phàm Thể</option>
          </optgroup>
          <optgroup label="🩸 16 Huyết Mạch Yêu Tộc (Mới)">
            ${Object.entries(THE_CHAT_DB)
              .filter(([id]) => id.startsWith('the_chat.huyet_'))
              .map(([id, info]) => `<option value="${id}" ${nv.theChat === id ? 'selected' : ''}>🩸 ${info.ten}</option>`)
              .join('')}
          </optgroup>
        </select>
        <button id="vktt-btn-tc" class="vktt-btn vktt-btn-phu vktt-btn-sm">Gán Thể Chất</button>
      </div>

      <div style="margin-top:6px;padding-top:6px;border-top:1px dashed rgba(212,163,75,0.25);">
        <label class="vktt-label">Tích chọn Hệ Linh Căn:</label>
        <div class="vktt-linhcan-grid">
          <label class="vktt-chk-label"><input type="checkbox" name="vktt-lc-he" value="kim" ${nv.linhCan?.he?.includes('kim') ? 'checked' : ''}> ⚔️Kim</label>
          <label class="vktt-chk-label"><input type="checkbox" name="vktt-lc-he" value="moc" ${nv.linhCan?.he?.includes('moc') ? 'checked' : ''}> 🌿Mộc</label>
          <label class="vktt-chk-label"><input type="checkbox" name="vktt-lc-he" value="thuy" ${nv.linhCan?.he?.includes('thuy') ? 'checked' : ''}> 💧Thủy</label>
          <label class="vktt-chk-label"><input type="checkbox" name="vktt-lc-he" value="hoa" ${nv.linhCan?.he?.includes('hoa') ? 'checked' : ''}> 🔥Hỏa</label>
          <label class="vktt-chk-label"><input type="checkbox" name="vktt-lc-he" value="tho" ${nv.linhCan?.he?.includes('tho') ? 'checked' : ''}> ⛰️Thổ</label>
          <label class="vktt-chk-label" style="color:#9ad9ea;"><input type="checkbox" name="vktt-lc-he" value="bang" ${nv.linhCan?.he?.includes('bang') ? 'checked' : ''}> ❄️Băng</label>
          <label class="vktt-chk-label" style="color:#a7dfc9;"><input type="checkbox" name="vktt-lc-he" value="phong" ${nv.linhCan?.he?.includes('phong') ? 'checked' : ''}> 🌪️Phong</label>
          <label class="vktt-chk-label" style="color:var(--vktt-vang-kim-nhat);"><input type="checkbox" name="vktt-lc-he" value="loi" ${nv.linhCan?.he?.includes('loi') ? 'checked' : ''}> ⚡Lôi</label>
          <label class="vktt-chk-label" style="color:#c4b5fd;"><input type="checkbox" name="vktt-lc-he" value="am" ${nv.linhCan?.he?.includes('am') ? 'checked' : ''}> 🌑Ám</label>
        </div>
        <div style="display:flex;gap:6px;margin-top:6px;">
          <button id="vktt-btn-gan-lc" class="vktt-btn vktt-btn-jade vktt-btn-sm" style="flex:1;">🌱 Gán Linh Căn Đã Tích</button>
          <button id="vktt-btn-go-lc" class="vktt-btn vktt-btn-ghost vktt-btn-sm">Gỡ (Vô)</button>
        </div>

        <!-- MẪU LINH CĂN CÓ SẴN (PRESETS) -->
        <div style="margin-top:8px;padding-top:6px;border-top:1px dashed rgba(212,163,75,0.25);">
          <label class="vktt-label">📋 Mẫu Linh Căn Có Sẵn (Song Linh, Biến Dị, Ngũ Hành...):</label>
          <div class="vktt-row">
            <select id="vktt-sel-lc-preset" class="vktt-select" style="flex:1;">
              <option value="">-- Chọn Mẫu Linh Căn --</option>
              <optgroup label="🌟 Toàn Hệ & Ngũ Hành">
                <option value="bat_hoang">🌟 Cửu Hoang Tiên Căn (Toàn Bộ 9 Hệ)</option>
                <option value="ngu_hanh">☯️ Ngũ Hành Linh Căn (Kim Mộc Thủy Hỏa Thổ)</option>
              </optgroup>
              <optgroup label="⚡ Biến Dị Linh Căn">
                <option value="am">🌑 Thiên Ám Linh Căn (Mới)</option>
                <option value="loi">⚡ Thiên Lôi Linh Căn</option>
                <option value="bang">❄️ Thiên Băng Linh Căn</option>
                <option value="phong">🌪️ Thiên Phong Linh Căn</option>
                <option value="tu_di">⚡❄️🌪️🌑 Tứ Dị Linh Căn (Lôi+Băng+Phong+Ám)</option>
              </optgroup>
              <optgroup label="👑 Thiên Linh Căn (Thuần Hệ)">
                <option value="kim">⚔️ Thiên Kim Linh Căn</option>
                <option value="moc">🌿 Thiên Mộc Linh Căn</option>
                <option value="thuy">🌊 Thiên Thủy Linh Căn</option>
                <option value="hoa">🔥 Thiên Hỏa Linh Căn</option>
                <option value="tho">⛰️ Thiên Thổ Linh Căn</option>
              </optgroup>
              <optgroup label="🤝 Song Linh Căn (Tương Sinh Tối Ưu)">
                <option value="kim_thuy">⚔️🌊 Kim Thủy Song Linh (Kim sinh Thủy)</option>
                <option value="thuy_moc">🌊🌿 Thủy Mộc Song Linh (Thủy sinh Mộc)</option>
                <option value="moc_hoa">🌿🔥 Mộc Hỏa Song Linh (Mộc sinh Hỏa)</option>
                <option value="hoa_tho">🔥⛰️ Hỏa Thổ Song Linh (Hỏa sinh Thổ)</option>
                <option value="tho_kim">⛰️⚔️ Thổ Kim Song Linh (Thổ sinh Kim)</option>
              </optgroup>
            </select>
            <button id="vktt-btn-apply-lc-preset" class="vktt-btn vktt-btn-jade vktt-btn-sm">Gán Mẫu</button>
          </div>
        </div>
      </div>
    </div>

    <!-- KHỐI 3B: BẢN MỆNH PHÁP BẢO & VĂN TỰ -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">
        <span>⚔️ Bản Mệnh Pháp Bảo & Văn Tự</span>
        <span class="vktt-badge">${nv.natal ? `Phẩm ${nv.natal.grade} · ${Object.keys(nv.natalRunes || {}).length}/${NATAL_RUNES_LIST.length} Văn` : 'Chưa Rèn'}</span>
      </div>
      <div style="font-size:11.5px;color:var(--vktt-chu-nhat);margin-bottom:8px;">
        ${nv.natal ? `Bản mệnh hiện tại: <b style="color:var(--vktt-vang-kim-nhat);">${PRESET_ITEMS[nv.natal.item]?.name || nv.natal.item}</b> · Linh Khí ${nv.natal.exp || 0}` : 'Chưa kết tinh Bản Mệnh Pháp Bảo (vốn cần Kết Đan/Nguyên Anh).'}
      </div>
      <button id="vktt-btn-natal-max" class="vktt-btn vktt-btn-gold vktt-btn-block">
        ⚔️ Rèn / Thăng Hoa Bản Mệnh + Mở ${NATAL_RUNES_LIST.length} Đạo Văn (Bậc 5 Biến Dị)
      </button>
    </div>

    <!-- KHỐI 4: THẤT ĐẠI CHỈ SỐ TU CHÂN (TÍCH CHỌN THUỘC TÍNH) -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">
        <span>📊 4. Thất Đại Chỉ Số Tu Chân</span>
        <button id="vktt-btn-toggle-all-stat" class="vktt-btn vktt-btn-ghost" style="height:24px;padding:0 7px;font-size:10.5px;">Tích Tất Cả</button>
      </div>

      <div class="vktt-stat-row">
        <label class="vktt-stat-chk-wrap"><input type="checkbox" class="vktt-stat-chk" data-stat="ngo_tinh" checked> 💡 Ngộ tính:</label>
        <input type="number" id="vktt-inp-ngo-tinh" class="vktt-inp" placeholder="${cs.ngo_tinh || 500}">
        <button class="vktt-btn vktt-btn-sm vktt-btn-set-stat" data-stat="ngo_tinh">Gán</button>
      </div>
      <div class="vktt-stat-row">
        <label class="vktt-stat-chk-wrap"><input type="checkbox" class="vktt-stat-chk" data-stat="can_cot" checked> 🦴 Căn cốt:</label>
        <input type="number" id="vktt-inp-can-cot" class="vktt-inp" placeholder="${cs.can_cot || 500}">
        <button class="vktt-btn vktt-btn-sm vktt-btn-set-stat" data-stat="can_cot">Gán</button>
      </div>
      <div class="vktt-stat-row">
        <label class="vktt-stat-chk-wrap"><input type="checkbox" class="vktt-stat-chk" data-stat="dao_tam" checked> 🧘 Đạo tâm:</label>
        <input type="number" id="vktt-inp-dao-tam" class="vktt-inp" placeholder="${cs.dao_tam || 500}">
        <button class="vktt-btn vktt-btn-sm vktt-btn-set-stat" data-stat="dao_tam">Gán</button>
      </div>
      <div class="vktt-stat-row">
        <label class="vktt-stat-chk-wrap"><input type="checkbox" class="vktt-stat-chk" data-stat="than_phap" checked> ⚡ Thân pháp:</label>
        <input type="number" id="vktt-inp-than-phap" class="vktt-inp" placeholder="${cs.than_phap || 500}">
        <button class="vktt-btn vktt-btn-sm vktt-btn-set-stat" data-stat="than_phap">Gán</button>
      </div>
      <div class="vktt-stat-row">
        <label class="vktt-stat-chk-wrap"><input type="checkbox" class="vktt-stat-chk" data-stat="khi_van" checked> 🍀 Khí vận:</label>
        <input type="number" id="vktt-inp-khi-van" class="vktt-inp" placeholder="${cs.khi_van || 500}">
        <button class="vktt-btn vktt-btn-sm vktt-btn-set-stat" data-stat="khi_van">Gán</button>
      </div>
      <div class="vktt-stat-row">
        <label class="vktt-stat-chk-wrap"><input type="checkbox" class="vktt-stat-chk" data-stat="tam_ma"> 👹 Tâm ma:</label>
        <input type="number" id="vktt-inp-tam-ma" class="vktt-inp" placeholder="${cs.tam_ma || 0}">
        <button class="vktt-btn vktt-btn-sm vktt-btn-set-stat" data-stat="tam_ma">Gán</button>
      </div>
      <div class="vktt-stat-row">
        <label class="vktt-stat-chk-wrap"><input type="checkbox" class="vktt-stat-chk" data-stat="than_thuc" checked> 👁️ Thần thức:</label>
        <input type="number" id="vktt-inp-than-thuc" class="vktt-inp" placeholder="${cs.than_thuc || 500}">
        <button class="vktt-btn vktt-btn-sm vktt-btn-set-stat" data-stat="than_thuc">Gán</button>
      </div>

      <div style="display:flex;gap:6px;margin-top:8px;">
        <button id="vktt-btn-stat-200" class="vktt-btn vktt-btn-phu vktt-btn-sm" style="flex:1;">⚡ Đã Tích = 200</button>
        <button id="vktt-btn-stat-600" class="vktt-btn vktt-btn-gold vktt-btn-sm" style="flex:1;">🔥 Đã Tích = 600</button>
      </div>
      <button id="vktt-btn-clear-tam-ma" class="vktt-btn vktt-btn-ghost vktt-btn-block" style="margin-top:5px;height:30px;font-size:11px;">
        🧹 Xóa Sạch Tâm Ma (= 0)
      </button>
    </div>

    <!-- KHỐI 5: LUÂN HỒI, LÃO ĐÒ & THÀNH TỰU -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">🌌 5. Điểm Luân Hồi, Lão Đò, Thành Tựu & Danh Hiệu</div>
      <div class="vktt-row">
        <span class="vktt-lbl">Điểm Luân Hồi:</span>
        <input type="number" id="vktt-inp-dlh" class="vktt-inp" placeholder="${meta.diemLuanHoi || 999999}" />
        <button id="vktt-btn-dlh" class="vktt-btn vktt-btn-sm">Gán</button>
      </div>
      <div class="vktt-row">
        <span class="vktt-lbl">Số Kiếp:</span>
        <input type="number" id="vktt-inp-kiep" class="vktt-inp" placeholder="${meta.kiep || 38}" />
        <button id="vktt-btn-kiep" class="vktt-btn vktt-btn-sm">Gán</button>
      </div>
      <button id="vktt-btn-all-achieve" class="vktt-btn vktt-btn-phu vktt-btn-block" style="margin-top:6px;">
        🌌 Max 999,999 Điểm + Mở Khóa 30 Phẩm Mở Khóa & 37 Thành Tựu
      </button>
      <button id="vktt-btn-all-titles" class="vktt-btn vktt-btn-gold vktt-btn-block" style="margin-top:6px;">
        🏅 Mở Khóa Toàn Bộ ${PERSONAL_TITLES_LIST.length} Danh Hiệu Cá Nhân
      </button>
    </div>
  `;
}

function bindTabNhanVatEvents(): void {
  // 1. Tài nguyên
  const btnTen = document.getElementById('vktt-btn-ten');
  if (btnTen) {
    btnTen.onclick = () => {
      const inp = document.getElementById('vktt-inp-ten') as HTMLInputElement;
      const v = (inp?.value || inp?.placeholder || '').trim();
      if (v) { updateNhanVat({ ten: v }); notify(`✅ Đã đổi Đạo Hiệu thành: ${v}`); renderTabContent('tab-nhan-vat'); }
    };
  }

  const btnLt = document.getElementById('vktt-btn-lt');
  if (btnLt) {
    btnLt.onclick = () => {
      const v = readInputOrPlaceholder('vktt-inp-lt', 999999);
      updateNhanVat({ linhThach: v });
      notify(`💎 Đã gán Linh Thạch = ${v.toLocaleString()}!`);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnTv = document.getElementById('vktt-btn-tv');
  if (btnTv) {
    btnTv.onclick = () => {
      const v = readInputOrPlaceholder('vktt-inp-tv', 999999);
      updateNhanVat({ tuVi: v });
      notify(`✨ Đã gán Tu Vi = ${v.toLocaleString()}!`);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnTnt = document.getElementById('vktt-btn-tnt');
  if (btnTnt) {
    btnTnt.onclick = () => {
      const v = readInputOrPlaceholder('vktt-inp-tnt', 5000);
      updateNhanVat({ thoNguyenThem: v });
      notify(`⏳ Đã gán Thọ Nguyên Thêm = +${v} năm!`);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnTuoi = document.getElementById('vktt-btn-tuoi');
  if (btnTuoi) {
    btnTuoi.onclick = () => {
      const v = readInputOrPlaceholder('vktt-inp-tuoi', 18);
      updateNhanVat({ tuoi: v });
      notify(`⏳ Đã gán Tuổi = ${v}!`);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnCh = document.getElementById('vktt-btn-ch');
  if (btnCh) {
    btnCh.onclick = () => {
      const v = readInputOrPlaceholder('vktt-inp-ch', 99999);
      updateNhanVat({ congHien: v });
      notify(`📜 Đã gán Cống Hiến = ${v.toLocaleString()}!`);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnCt = document.getElementById('vktt-btn-ct');
  if (btnCt) {
    btnCt.onclick = () => {
      const v = readInputOrPlaceholder('vktt-inp-ct', 99999);
      updateTongMon(v);
      notify(`🏛️ Đã gán ${v.toLocaleString()} điểm Công Tích! Hãy Cáo lui rồi mở lại Chấp sự đường.`);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnCapbac = document.getElementById('vktt-btn-capbac');
  if (btnCapbac) {
    btnCapbac.onclick = () => {
      const sel = document.getElementById('vktt-sel-capbac') as HTMLSelectElement;
      const cb = parseInt(sel?.value || '4', 10);
      const curCt = readInputOrPlaceholder('vktt-inp-ct', 5000);
      updateTongMon(curCt, cb);
      notify(`🏛️ Đã gán Chức Vị Tông Môn = Cấp ${cb}!`);
      renderTabContent('tab-nhan-vat');
    };
  }

  // 2. Cảnh Giới
  const btnCg = document.getElementById('vktt-btn-cg');
  if (btnCg) {
    btnCg.onclick = () => {
      const cg = parseInt((document.getElementById('vktt-sel-cg') as HTMLSelectElement)?.value || '5', 10);
      const tcg = parseInt((document.getElementById('vktt-sel-tcg') as HTMLSelectElement)?.value || '3', 10);
      setRealm(cg, tcg);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnExtraRealm = document.getElementById('vktt-btn-extra-realm');
  if (btnExtraRealm) {
    btnExtraRealm.onclick = () => {
      const kd = parseInt((document.getElementById('vktt-sel-kimdan') as HTMLSelectElement)?.value || '1', 10);
      const yc = (document.getElementById('vktt-sel-ycanh') as HTMLSelectElement)?.value || 'kiem';
      const dt = (document.getElementById('vktt-sel-dituong') as HTMLSelectElement)?.value || 'kim';
      const tt = parseFloat((document.getElementById('vktt-inp-tuctue') as HTMLInputElement)?.value || '1.0');
      setExtraRealm(kd, yc, dt, tt);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnMaxIntents = document.getElementById('vktt-btn-max-intents');
  if (btnMaxIntents) {
    btnMaxIntents.onclick = () => {
      const yc = (document.getElementById('vktt-sel-ycanh') as HTMLSelectElement)?.value || 'ngu_hanh';
      maxAllIntents(yc);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnClearBinhCanh = document.getElementById('vktt-btn-clear-binh-canh');
  if (btnClearBinhCanh) {
    btnClearBinhCanh.onclick = () => {
      clearBottleneckAndWounds();
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnNatalMax = document.getElementById('vktt-btn-natal-max');
  if (btnNatalMax) {
    btnNatalMax.onclick = () => {
      forgeOrUpgradeNatal();
      renderTabContent('tab-nhan-vat');
    };
  }

  // 3. Thể Chất & Linh Căn
  const btnTc = document.getElementById('vktt-btn-tc');
  if (btnTc) {
    btnTc.onclick = () => {
      const tcKey = (document.getElementById('vktt-sel-tc') as HTMLSelectElement)?.value || 'the_chat.hoang_co';
      setPhysique(tcKey);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnGanLc = document.getElementById('vktt-btn-gan-lc');
  if (btnGanLc) {
    btnGanLc.onclick = () => {
      const chks = document.querySelectorAll<HTMLInputElement>('input[name="vktt-lc-he"]:checked');
      const sel: string[] = [];
      chks.forEach(c => sel.push(c.value));
      setLinhCan(sel);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnGoLc = document.getElementById('vktt-btn-go-lc');
  if (btnGoLc) {
    btnGoLc.onclick = () => {
      resetLinhCan();
      renderTabContent('tab-nhan-vat');
    };
  }

  const LC_PRESETS: Record<string, { name: string; elements: string[] }> = {
    bat_hoang: { name: 'Cửu Hoang Tiên Căn (9 Hệ)', elements: ['kim', 'moc', 'thuy', 'hoa', 'tho', 'bang', 'phong', 'loi', 'am'] },
    ngu_hanh: { name: 'Ngũ Hành Linh Căn', elements: ['kim', 'moc', 'thuy', 'hoa', 'tho'] },
    am: { name: 'Thiên Ám Linh Căn', elements: ['am'] },
    loi: { name: 'Thiên Lôi Linh Căn', elements: ['loi'] },
    bang: { name: 'Thiên Băng Linh Căn', elements: ['bang'] },
    phong: { name: 'Thiên Phong Linh Căn', elements: ['phong'] },
    tu_di: { name: 'Tứ Dị Linh Căn (Lôi+Băng+Phong+Ám)', elements: ['loi', 'bang', 'phong', 'am'] },
    kim: { name: 'Thiên Kim Linh Căn', elements: ['kim'] },
    moc: { name: 'Thiên Mộc Linh Căn', elements: ['moc'] },
    thuy: { name: 'Thiên Thủy Linh Căn', elements: ['thuy'] },
    hoa: { name: 'Thiên Hỏa Linh Căn', elements: ['hoa'] },
    tho: { name: 'Thiên Thổ Linh Căn', elements: ['tho'] },
    kim_thuy: { name: 'Kim Thủy Song Linh', elements: ['kim', 'thuy'] },
    thuy_moc: { name: 'Thủy Mộc Song Linh', elements: ['thuy', 'moc'] },
    moc_hoa: { name: 'Mộc Hỏa Song Linh', elements: ['moc', 'hoa'] },
    hoa_tho: { name: 'Hỏa Thổ Song Linh', elements: ['hoa', 'tho'] },
    tho_kim: { name: 'Thổ Kim Song Linh', elements: ['tho', 'kim'] }
  };

  const btnApplyLcPreset = document.getElementById('vktt-btn-apply-lc-preset');
  if (btnApplyLcPreset) {
    btnApplyLcPreset.onclick = () => {
      const sel = (document.getElementById('vktt-sel-lc-preset') as HTMLSelectElement)?.value;
      if (!sel || !LC_PRESETS[sel]) {
        return notify('⚠️ Vui lòng chọn một mẫu linh căn từ danh sách!');
      }
      const preset = LC_PRESETS[sel];
      setLinhCan(preset.elements);
      notify(`🌱 Đã gán thành công: ${preset.name}!`);
      renderTabContent('tab-nhan-vat');
    };
  }

  // 4. Thất Đại Chỉ Số
  const statBtns = document.querySelectorAll<HTMLButtonElement>('.vktt-btn-set-stat');
  statBtns.forEach(btn => {
    btn.onclick = () => {
      const statKey = btn.getAttribute('data-stat');
      if (!statKey) return;
      const domKey = statKey.replace('_', '-');
      const v = readInputOrPlaceholder(`vktt-inp-${domKey}`, statKey === 'tam_ma' ? 0 : 500);
      updateChiSo(statKey, v);
      notify(`📊 Đã gán ${statKey} = ${v}!`);
      renderTabContent('tab-nhan-vat');
    };
  });

  const btnToggleAllStat = document.getElementById('vktt-btn-toggle-all-stat');
  if (btnToggleAllStat) {
    let allCheckedState = false;
    btnToggleAllStat.onclick = () => {
      const chks = document.querySelectorAll<HTMLInputElement>('.vktt-stat-chk');
      allCheckedState = !allCheckedState;
      chks.forEach(c => c.checked = allCheckedState);
      btnToggleAllStat.innerText = allCheckedState ? 'Bỏ Tích Hết' : 'Tích Tất Cả';
    };
  }

  function applyCheckedStats(val: number) {
    const chks = document.querySelectorAll<HTMLInputElement>('.vktt-stat-chk:checked');
    if (!chks.length) {
      return notify('⚠️ Hãy tích chọn ít nhất 1 thuộc tính để gán!');
    }
    const patch: Record<string, number> = {};
    chks.forEach(c => {
      const stat = c.getAttribute('data-stat');
      if (stat) patch[stat] = (stat === 'tam_ma' ? 0 : val);
    });
    updateBatchChiSo(patch);
    notify(`⚡ Đã gán ${Object.keys(patch).length} chỉ số đã tích = ${val}!`);
    renderTabContent('tab-nhan-vat');
  }

  const btnStat200 = document.getElementById('vktt-btn-stat-200');
  if (btnStat200) btnStat200.onclick = () => applyCheckedStats(200);

  const btnStat600 = document.getElementById('vktt-btn-stat-600');
  if (btnStat600) btnStat600.onclick = () => applyCheckedStats(600);

  const btnClearTamMa = document.getElementById('vktt-btn-clear-tam-ma');
  if (btnClearTamMa) {
    btnClearTamMa.onclick = () => {
      updateChiSo('tam_ma', 0);
      notify('🧹 Đã xóa sạch Tâm Ma = 0!');
      renderTabContent('tab-nhan-vat');
    };
  }

  // 5. Luân Hồi, Lão Đò & Thành Tựu
  const btnDlh = document.getElementById('vktt-btn-dlh');
  if (btnDlh) {
    btnDlh.onclick = () => {
      const v = readInputOrPlaceholder('vktt-inp-dlh', 999999);
      updateMetaLuanHoi(v);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnKiep = document.getElementById('vktt-btn-kiep');
  if (btnKiep) {
    btnKiep.onclick = () => {
      const state = getGameState();
      const curDiem = state?.meta?.diemLuanHoi || 999999;
      const v = readInputOrPlaceholder('vktt-inp-kiep', 38);
      updateMetaLuanHoi(curDiem, v);
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnAchieve = document.getElementById('vktt-btn-all-achieve');
  if (btnAchieve) {
    btnAchieve.onclick = () => {
      unlockAllAchievementsAndFerrymen();
      renderTabContent('tab-nhan-vat');
    };
  }

  const btnAllTitles = document.getElementById('vktt-btn-all-titles');
  if (btnAllTitles) {
    btnAllTitles.onclick = () => {
      unlockAllPersonalTitles();
      renderTabContent('tab-nhan-vat');
    };
  }

  // 6. Siêu Buff Toàn Diện
  const btnAllInOne = document.getElementById('vktt-btn-all-in-one');
  if (btnAllInOne) {
    btnAllInOne.onclick = () => {
      updateNhanVat({
        linhThach: 999999999,
        tuVi: 999999999,
        thoNguyenThem: 9999,
        congHien: 999999,
        binhCanh: 0,
        thuongThe: 0,
        chiSo: {
          ngo_tinh: 600,
          can_cot: 600,
          dao_tam: 600,
          than_phap: 600,
          khi_van: 600,
          than_thuc: 600,
          tam_ma: 0
        }
      });
      unlockAllMeridians();
      unlockAllProfessions();
      unlockAllRecipes();
      unlockAllSkills();
      clearBottleneckAndWounds();
      maxAllIntents('ngu_hanh');
      forgeOrUpgradeNatal();
      expandFamiliarBagAndRituals();
      unlockAllAchievementsAndFerrymen();
      unlockAllPersonalTitles();
      notify('🚀 SIÊU BUFF TOÀN DIỆN v4.0 THÀNH CÔNG! Đầy đủ tu vi, 600 chỉ số, 13 Ý Cảnh, Bản Mệnh, 4 Nghề, 349 Công Thức, 536 Công Pháp, Kinh Mạch, Thành Tựu & Danh Hiệu!');
      renderTabContent('tab-nhan-vat');
    };
  }
}


/* ================= TAB: NGỰ LINH & THÚ CƯNG ================= */
function getTabNguLinhHtml(): string {
  const state = getGameState();
  const nv = state?.run?.nhanVat || {};
  const familiars: any[] = nv.familiars || [];
  const rituals: any[] = nv.rituals || [];
  const famBagCap = 25 + [0, 5, 10, 15].slice(0, nv.familiarBagLevel || 0).reduce((s, x) => s + x, 0);
  const ritualCap = 3 + [0, 1, 2].slice(0, nv.ritualLevel || 0).reduce((s, x) => s + x, 0);
  const petSlot = nv.petSlot;

  const KIND_NAMES: Record<string, string> = {
    linh_thu: 'Linh Thú',
    thu: 'Ngự Thú',
    trung: 'Cổ Trùng',
    khoi_loi: 'Khôi Lỗi',
    thi: 'Thi Khôi',
    hon: 'Quỷ Hồn'
  };

  const REALM_NAMES: Record<number, string> = {
    0: 'Nhất Giai', 1: 'Nhị Giai', 2: 'Tam Giai', 3: 'Tứ Giai', 4: 'Ngũ Giai', 5: 'Lục Giai'
  };
  const STAGE_NAMES: Record<number, string> = {
    0: 'Sơ kỳ', 1: 'Trung kỳ', 2: 'Hậu kỳ', 3: 'Đại viên mãn'
  };
  const APTITUDE_NAMES: Record<number, string> = {
    1: 'Phàm Huyết / Hạ',
    2: 'Linh Huyết / Trung',
    3: 'Dị Huyết / Thượng',
    4: 'Chân Huyết / Cực',
    5: 'Thần Huyết / Hoàn Mỹ'
  };

  const INJURY_DESC = ['Lành lặn 100%', 'Thương nhẹ', 'Thương nặng', 'Trọng thương', 'Hấp hối'];

  return `
    <!-- KHỐI TỔNG QUAN NGỰ LINH -->
    <div class="vktt-stat-overview">
      <div>🐾 Túi Ngự Thú: <b>${familiars.length}/${famBagCap}</b></div>
      <div>🥚 Đàn Ấp Trứng: <b>${rituals.length}/${ritualCap}</b></div>
      <div>⚔️ Xuất Trận: <b style="color:#a7dfc9;">${familiars.filter(f => f.state === 'field').length} con</b></div>
      <div>🌟 Chủ Lực: <b style="color:var(--vktt-vang-kim-nhat);">${familiars.find(f => f.id === petSlot)?.name || 'Chưa gán'}</b></div>
    </div>

    <!-- CÁC THAO TÁC 1-CLICK -->
    <div class="vktt-card vktt-card-ngulinh">
      <div class="vktt-card-hdr">⚡ Thao Tác Thần Tốc Toàn Bộ Ngự Linh</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">
        <button id="vktt-btn-heal-familiars" class="vktt-btn vktt-btn-jade">💖 Chữa Lành 100%</button>
        <button id="vktt-btn-bond-familiars" class="vktt-btn vktt-btn-gold">🌟 Max Thân Mật (100)</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">
        <button id="vktt-btn-upgrade-familiars" class="vktt-btn vktt-btn-block">⚡ Lên Thần Huyết (Phẩm 5)</button>
        <button id="vktt-btn-feed-familiars" class="vktt-btn vktt-btn-phu">🍱 Túi Thức Ăn (x99)</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">
        <button id="vktt-btn-expand-fambag" class="vktt-btn vktt-btn-jade">🎒 Túi 40 Ô & Đàn Ấp 5 Ô</button>
        <button id="vktt-btn-hatch-eggs" class="vktt-btn vktt-btn-gold">🥚 Thu Hoạch Trứng (${rituals.length})</button>
      </div>
      <button id="vktt-btn-tranvan-eggs" class="vktt-btn vktt-btn-phu vktt-btn-block">
        🔮 Nhận 27 Trận Văn Khôi Lỗi & 41 Trứng Thú / Cổ Trùng
      </button>
    </div>

    <!-- KHỐI KHẾ ƯỚC NHANH LINH THÚ / MA THI / QUỶ HỒN -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">✨ Khế Ước Nhanh Thần Thú / Khôi Lỗi / Ma Thi / Quỷ Hồn</div>
      <div class="vktt-row">
        <select id="vktt-sel-quick-familiar" class="vktt-select" style="flex:1;">
          ${FAMILIAR_PRESETS.map((p, idx) => `
            <option value="${idx}">${p.icon} ${p.name} [${KIND_NAMES[p.kind] || p.kind} - ${p.element.toUpperCase()}]</option>
          `).join('')}
        </select>
        <button id="vktt-btn-add-quick-fam" class="vktt-btn vktt-btn-jade vktt-btn-sm">+ Khế Ước</button>
      </div>
      <div id="vktt-fam-preset-desc" style="font-size:11px;color:var(--vktt-chu-nhat);margin-top:4px;">
        ${FAMILIAR_PRESETS[0]?.desc || ''}
      </div>
    </div>

    <!-- DANH SÁCH LINH THÚ HIỆN TẠI -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">
        <span>📋 Danh Sách Ngự Linh Đang Nuôi (${familiars.length})</span>
      </div>
      <div id="vktt-familiar-list">
        ${familiars.length === 0 ? `
          <div style="font-size:12px;color:var(--vktt-chu-nhat);text-align:center;padding:16px;">
            Đạo hữu chưa có linh thú hay khôi lỗi nào. Hãy chọn mục "Khế Ước Nhanh" phía trên để triệu hồi!
          </div>
        ` : familiars.map(f => {
          const kindName = KIND_NAMES[f.kind] || f.kind;
          const realmName = REALM_NAMES[f.realm] || `${f.realm} Giai`;
          const stageName = STAGE_NAMES[f.stage] || '';
          const aptName = APTITUDE_NAMES[f.aptitude] || `Phẩm ${f.aptitude}`;
          const injuryLvl = f.injury?.level || 0;
          const isMain = petSlot === f.id;

          return `
            <div class="vktt-familiar-card">
              <div class="vktt-familiar-hdr">
                <span class="vktt-familiar-title">
                  ${isMain ? '👑 ' : '🐾 '}${f.name || f.template}
                  <span class="vktt-badge" style="margin-left:4px;">${kindName}</span>
                </span>
                <span style="font-size:10.5px;color:${injuryLvl > 0 ? '#ff8585' : '#5ce3af'};">
                  ${INJURY_DESC[injuryLvl] || 'Lành lặn'}
                </span>
              </div>
              <div class="vktt-familiar-meta">
                <span>Cảnh Giới: <b>${realmName} ${stageName}</b></span>
                <span>Huyết Mạch: <b style="color:var(--vktt-vang-kim);">${aptName}</b></span>
                <span>Hệ: <b>${(f.element || 'vô sắc').toUpperCase()}</b></span>
                ${f.bond !== undefined ? `<span>Thân Mật: <b>${f.bond}/100</b></span>` : ''}
                ${f.temper ? `<span>Tính cách: <b>${f.temper}</b></span>` : ''}
              </div>
              <div class="vktt-familiar-actions">
                <button class="vktt-btn vktt-btn-sm vktt-btn-phu vktt-act-fam-heal" data-id="${f.id}">💖 Trị Thương</button>
                <button class="vktt-btn vktt-btn-sm vktt-btn-phu vktt-act-fam-max" data-id="${f.id}">🌟 Thần Huyết</button>
                ${!isMain && (f.kind === 'linh_thu' || f.kind === 'thu') ? `
                  <button class="vktt-btn vktt-btn-sm vktt-btn-gold vktt-act-fam-setmain" data-id="${f.id}">👑 Đặt Chủ Lực</button>
                ` : ''}
                <button class="vktt-btn vktt-btn-sm vktt-btn-ghost vktt-act-fam-del" data-id="${f.id}" style="color:#ff8585;margin-left:auto;">Thả Về Rừng</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function bindTabNguLinhEvents(): void {
  const selPreset = document.getElementById('vktt-sel-quick-familiar') as HTMLSelectElement | null;
  const descEl = document.getElementById('vktt-fam-preset-desc');
  if (selPreset && descEl) {
    selPreset.onchange = () => {
      const idx = parseInt(selPreset.value, 10);
      if (FAMILIAR_PRESETS[idx]) {
        descEl.innerText = FAMILIAR_PRESETS[idx].desc;
      }
    };
  }

  const btnAddQuick = document.getElementById('vktt-btn-add-quick-fam');
  if (btnAddQuick && selPreset) {
    btnAddQuick.onclick = () => {
      const idx = parseInt(selPreset.value, 10);
      const p = FAMILIAR_PRESETS[idx];
      if (p) {
        addQuickFamiliar({
          name: p.name,
          kind: p.kind as any,
          template: p.template,
          element: p.element,
          realm: p.realm,
          stage: p.stage,
          aptitude: p.aptitude,
          temper: p.temper
        });
        renderTabContent('tab-ngu-linh');
      }
    };
  }

  const btnHealAll = document.getElementById('vktt-btn-heal-familiars');
  if (btnHealAll) {
    btnHealAll.onclick = () => {
      healAllFamiliars();
      renderTabContent('tab-ngu-linh');
    };
  }

  const btnBondAll = document.getElementById('vktt-btn-bond-familiars');
  if (btnBondAll) {
    btnBondAll.onclick = () => {
      maxBondAllFamiliars();
      renderTabContent('tab-ngu-linh');
    };
  }

  const btnUpgradeAll = document.getElementById('vktt-btn-upgrade-familiars');
  if (btnUpgradeAll) {
    btnUpgradeAll.onclick = () => {
      upgradeAllFamiliars();
      renderTabContent('tab-ngu-linh');
    };
  }

  const btnFeed = document.getElementById('vktt-btn-feed-familiars');
  if (btnFeed) {
    btnFeed.onclick = () => {
      addFamiliarFoodPack();
    };
  }

  const btnExpandFam = document.getElementById('vktt-btn-expand-fambag');
  if (btnExpandFam) {
    btnExpandFam.onclick = () => {
      expandFamiliarBagAndRituals();
      renderTabContent('tab-ngu-linh');
    };
  }

  const btnHatchEggs = document.getElementById('vktt-btn-hatch-eggs');
  if (btnHatchEggs) {
    btnHatchEggs.onclick = () => {
      completeAllEggRituals();
      renderTabContent('tab-ngu-linh');
    };
  }

  const btnTranVanEggs = document.getElementById('vktt-btn-tranvan-eggs');
  if (btnTranVanEggs) {
    btnTranVanEggs.onclick = () => {
      addTranVanAndEggsPack();
    };
  }

  // Individual familiar actions
  document.querySelectorAll<HTMLButtonElement>('.vktt-act-fam-heal').forEach(btn => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-id');
      if (!id) return;
      const state = getGameState();
      const nv = state?.run?.nhanVat;
      if (!nv) return;
      const fam = (nv.familiars || []).find((f: any) => f.id === id);
      if (fam) {
        delete fam.injury;
        if (fam.state === 'down') fam.state = 'field';
        updateNhanVat({ familiars: nv.familiars });
        notify(`💖 Đã chữa lành cho ${fam.name || id}!`);
        renderTabContent('tab-ngu-linh');
      }
    };
  });

  document.querySelectorAll<HTMLButtonElement>('.vktt-act-fam-max').forEach(btn => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-id');
      if (!id) return;
      const state = getGameState();
      const nv = state?.run?.nhanVat;
      if (!nv) return;
      const fam = (nv.familiars || []).find((f: any) => f.id === id);
      if (fam) {
        fam.aptitude = 5;
        fam.stage = 3;
        fam.exp = 999999;
        fam.bond = 100;
        delete fam.injury;
        updateNhanVat({ familiars: nv.familiars });
        notify(`🌟 ${fam.name || id} đã thức tỉnh Thần Huyết phẩm 5 & Đại viên mãn!`);
        renderTabContent('tab-ngu-linh');
      }
    };
  });

  document.querySelectorAll<HTMLButtonElement>('.vktt-act-fam-setmain').forEach(btn => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-id');
      if (!id) return;
      updateNhanVat({ petSlot: id });
      notify('👑 Đã đặt làm linh thú bản mệnh!');
      renderTabContent('tab-ngu-linh');
    };
  });

  document.querySelectorAll<HTMLButtonElement>('.vktt-act-fam-del').forEach(btn => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-id');
      if (!id) return;
      removeFamiliar(id);
      renderTabContent('tab-ngu-linh');
    };
  });
}

/* ================= TAB 3: KHO ĐỒ ================= */

// Catalog state
let catalogCatFilter = 'all';
let catalogQualityFilter = 0;
let catalogSearchQuery = '';
let catalogOffset = 0;
const CATALOG_LIMIT = 30;

function renderCatalogCards(append: boolean = false): void {
  const listEl = document.getElementById('vktt-catalog-list');
  const moreBtn = document.getElementById('vktt-btn-catalog-more');
  const badgeEl = document.getElementById('vktt-catalog-total-badge');
  if (!listEl) return;

  const { items, total } = filterItems(
    catalogCatFilter,
    catalogQualityFilter,
    catalogSearchQuery,
    catalogOffset,
    CATALOG_LIMIT
  );

  if (badgeEl) {
    badgeEl.innerText = `(${total.toLocaleString()} món)`;
  }

  if (!append) {
    listEl.innerHTML = '';
  }

  if (items.length === 0 && !append) {
    listEl.innerHTML = '<div style="padding:14px;text-align:center;color:var(--vktt-chu-mo);font-size:12px;">Không tìm thấy vật phẩm nào phù hợp.</div>';
    if (moreBtn) moreBtn.style.display = 'none';
    return;
  }

  const fragment = document.createDocumentFragment();
  items.forEach(item => {
    const color = QUALITY_COLORS[item.quality] || '#9c927d';
    const catName = CATEGORY_NAMES[item.cat] || item.cat;
    const elStr = item.he && item.he.length ? `[${item.he.join('/')}]` : '';

    const card = document.createElement('div');
    card.className = 'vktt-catalog-item';
    card.innerHTML = `
      <div class="vktt-item-main">
        <div class="vktt-item-name" style="color:${color};">
          <span class="vktt-quality-tag" style="background:${color};color:#16120f;">P.${item.quality}</span>
          <span>${item.name}</span>
        </div>
        <div class="vktt-item-meta">
          <span>${catName}</span>
          ${elStr ? `<span style="color:var(--vktt-ngoc-luc-nhat);">${elStr}</span>` : ''}
          ${item.desc ? `<span style="color:var(--vktt-chu-mo);max-width:140px;overflow:hidden;text-overflow:ellipsis;" title="${item.desc}">${item.desc}</span>` : ''}
        </div>
      </div>
      <div class="vktt-item-actions">
        <button class="vktt-btn vktt-btn-sm vktt-btn-ghost vktt-btn-fast-add" data-id="${item.id}" data-count="1">+1</button>
        <button class="vktt-btn vktt-btn-sm vktt-btn-jade vktt-btn-fast-add" data-id="${item.id}" data-count="10">+10</button>
        <button class="vktt-btn vktt-btn-sm vktt-btn-phu vktt-btn-fast-add" data-id="${item.id}" data-count="99">+99</button>
      </div>
    `;

    card.querySelectorAll<HTMLButtonElement>('.vktt-btn-fast-add').forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute('data-id') || '';
        const count = parseInt(btn.getAttribute('data-count') || '1', 10);
        addItem(id, count);
      };
    });

    fragment.appendChild(card);
  });

  listEl.appendChild(fragment);

  if (moreBtn) {
    const remaining = total - (catalogOffset + items.length);
    if (remaining > 0) {
      moreBtn.style.display = 'block';
      moreBtn.innerText = `Xem thêm (${remaining.toLocaleString()} món còn lại)...`;
    } else {
      moreBtn.style.display = 'none';
    }
  }
}

function getTabKhoDoHtml(): string {
  const totalPresetItems = Object.keys(PRESET_ITEMS).length;
  const catOptionsHtml = Object.entries(CATEGORY_NAMES)
    .map(([k, label]) => `<option value="${k}">${label}</option>`)
    .join('');

  return `
    <!-- KHỐI 1: BỐ TRÍ KINH MẠCH & TRANG BỊ TỐI ƯU -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">⚡ Tự Động Bố Trí Kinh Mạch & Trang Bị</div>
      <p style="font-size:11.5px;color:var(--vktt-chu-nhat);margin-bottom:8px;">
        Thuật toán kết nối mạch từ Đan Điền: 100% thông mạch (KHÔNG bị hatch chéo), ghép cặp tương sinh, triệt tiêu 100% tương khắc và tự động trang bị 7 món đồ tốt nhất.
      </p>
      <button id="vktt-btn-auto-opt-bag" class="vktt-btn vktt-btn-jade vktt-btn-block" style="margin-bottom:8px;">
        ⚡ BỐ TRÍ MẢNH TỪ TÚI LÊN NGƯỜI TỐI ƯU NHẤT
      </button>

      <div style="padding-top:6px;border-top:1px dashed rgba(212,163,75,0.25);">
        <label class="vktt-label">🎯 Hoặc Tự Động Gán & Bố Trí Theo Hệ Tùy Chọn (14 Build):</label>
        <div class="vktt-row">
          <select id="vktt-sel-opt-build" class="vktt-select" style="flex:1;">
            <option value="toan_nang">🌟 Toàn Năng Thần Cấp (Top Phẩm 8 + Ngũ Hành)</option>
            <option value="kim">⚔️ Kiếm Tông / Kim Tu (Full Kim/Lôi Phẩm 7-8)</option>
            <option value="hoa">🔥 Hỏa Tu / Viêm Đế (Full Hỏa Phẩm 7-8)</option>
            <option value="thuy">❄️ Thủy / Băng Tu (Full Thủy/Băng Phẩm 7-8)</option>
            <option value="moc">🌿 Mộc Tu / Trường Sinh (Full Mộc/Phong Phẩm 7-8)</option>
            <option value="tho">⛰️ Thổ Tu / Bất Diệt (Full Thổ Phẩm 7-8)</option>
            <option value="loi_phong">⚡ Lôi / Phong Tu (Full Biến Dị Phẩm 7-8)</option>
            <option value="am_tu">🌑 Cửu U / Ám Tu (Ám Linh Căn & Quỷ Đạo)</option>
            <option value="doc_tu">☠️ Vạn Độc / Cổ Sư (Độc Đan & Cổ Trùng)</option>
            <option value="nhac_tu">🎵 Cầm Tiêu / Nhạc Tu (Âm Luật & Phật Âm)</option>
            <option value="tran_tu">🧭 Trận Sư / Bát Quái (Trận Bàn & Chiến Kỳ)</option>
            <option value="ma_dao">🩸 Huyết Ma / Ma Tu (Ma Đạo Tối Thượng)</option>
            <option value="ngu_linh">🐾 Ngự Linh / Vạn Thú (Thần Thú Triều Phụng)</option>
            <option value="luyen_thi">🧟 Thi Khôi / Quỷ Đạo (Luyện Thi & Câu Hồn)</option>
          </select>
          <button id="vktt-btn-apply-opt-build" class="vktt-btn vktt-btn-jade vktt-btn-sm">Gán Build</button>
        </div>
      </div>
    </div>

    <!-- KHỐI 2: GÓI CỰC PHẨM TOÀN NĂNG & THÊM NHANH -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">🎁 Gói Cực Phẩm & Nhận Nhanh</div>
      <button id="vktt-btn-godpack" class="vktt-btn vktt-btn-gold vktt-btn-block">
        👑 KÍCH HOẠT GÓI THẦN ĐẠO v4.0 (7 Trang Bị + Phẩm 7-8 + 99 Đan)
      </button>
      <div style="display:flex;gap:6px;margin-top:6px;">
        <button id="vktt-btn-all-items" class="vktt-btn vktt-btn-jade" style="flex:1;">🌟 Nhận ${totalPresetItems.toLocaleString()} Vật Phẩm</button>
        <button id="vktt-btn-bag-99" class="vktt-btn vktt-btn-ghost" style="flex:1;">🔢 Mọi Đồ x99</button>
      </div>
    </div>

    <!-- KHỐI 3: DANH MỤC TOÀN BỘ VẬT PHẨM GAME HỖ TRỢ -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">
        <span>📋 Danh Mục Toàn Bộ Vật Phẩm Game</span>
        <span id="vktt-catalog-total-badge" style="font-size:10.5px;color:var(--vktt-vang-kim-nhat);">(Đang tải...)</span>
      </div>
      <div class="vktt-filter-bar">
        <select id="vktt-cat-filter" class="vktt-select" style="flex:1;">
          <option value="all">Tất Cả Loại (${Object.keys(CATEGORY_NAMES).length})</option>
          ${catOptionsHtml}
        </select>
        <select id="vktt-quality-filter" class="vktt-select" style="width:110px;flex:none;">
          <option value="0">Tất Cả Phẩm</option>
          <option value="8">🌟 Phẩm 8</option>
          <option value="7">👑 Phẩm 7</option>
          <option value="6">✨ Phẩm 6</option>
          <option value="5">💎 Phẩm 5</option>
          <option value="4">🌿 Phẩm 4</option>
          <option value="3">🔹 Phẩm 3</option>
          <option value="2">🔸 Phẩm 2</option>
          <option value="1">⚪ Phẩm 1</option>
        </select>
      </div>
      <div style="margin-bottom:6px;">
        <input type="text" id="vktt-catalog-search" class="vktt-inp" placeholder="🔍 Tìm theo tên hoặc ID (gõ không dấu)..." style="width:100%;" />
      </div>
      <div id="vktt-catalog-list" class="vktt-catalog-list">
        <!-- Rendered items with +1, +10, +99 -->
      </div>
      <button id="vktt-btn-catalog-more" class="vktt-btn vktt-btn-ghost vktt-btn-block" style="margin-top:6px;display:none;">
        Xem thêm vật phẩm...
      </button>
    </div>

    <!-- KHỐI 4: THÊM NHANH THEO ID TỰ DO -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">🔍 Nhập ID Tự Do</div>
      <div class="vktt-row">
        <input type="text" id="vktt-custom-item-id" class="vktt-inp" placeholder="item.xxxx..." style="flex:1;" />
        <input type="number" id="vktt-custom-item-count" class="vktt-inp" value="10" style="width:65px;flex:none;" />
        <button id="vktt-btn-add-custom-item" class="vktt-btn vktt-btn-sm vktt-btn-jade">Thêm</button>
      </div>
    </div>
  `;
}

function bindTabKhoDoEvents(): void {
  // 1. Optimizer buttons
  const btnAutoOpt = document.getElementById('vktt-btn-auto-opt-bag');
  if (btnAutoOpt) {
    btnAutoOpt.onclick = () => {
      autoOptimizeFromBag();
    };
  }

  const btnApplyBuild = document.getElementById('vktt-btn-apply-opt-build');
  if (btnApplyBuild) {
    btnApplyBuild.onclick = () => {
      const buildKey = (document.getElementById('vktt-sel-opt-build') as HTMLSelectElement)?.value || 'toan_nang';
      applyElementalBuild(buildKey);
    };
  }

  // 2. Godpack & Presets
  const btnGodPack = document.getElementById('vktt-btn-godpack');
  if (btnGodPack) btnGodPack.onclick = applyGodPack;

  const btnAllItems = document.getElementById('vktt-btn-all-items');
  if (btnAllItems) {
    btnAllItems.onclick = () => {
      const state = getGameState();
      if (!state?.run?.nhanVat) return notify('⚠️ Hãy bước vào trong kiếp tu tiên trước!');
      const nhanVat = copyObj(state.run.nhanVat);
      const tuiDo = copyObj(nhanVat.tuiDo || {});
      let countTotal = 0;

      for (const id in PRESET_ITEMS) {
        const info = PRESET_ITEMS[id];
        const isStackable =
          info.cat === 'dan_duoc' ||
          info.cat === 'linh_duoc' ||
          info.cat === 'phu_luc' ||
          info.cat === 'yeu_tai' ||
          info.cat === 'nguyen_lieu';
        const q = isStackable ? 50 : 1;
        tuiDo[id] = Math.max(tuiDo[id] || 0, q);
        countTotal++;
      }
      nhanVat.tuiDo = tuiDo;
      nhanVat.oTuiThem = Math.max(nhanVat.oTuiThem || 0, countTotal + 200);
      nhanVat.xepTui = Array.from(new Set([...(nhanVat.xepTui || []), ...Object.keys(tuiDo)]));
      updateNhanVat(nhanVat);
      notify(`🌟 Đã thêm trọn bộ ${countTotal.toLocaleString()} vật phẩm vào túi đồ (+${nhanVat.oTuiThem} ô túi)!`);
    };
  }

  const btnBag99 = document.getElementById('vktt-btn-bag-99');
  if (btnBag99) {
    btnBag99.onclick = () => {
      const state = getGameState();
      if (!state?.run?.nhanVat) return notify('⚠️ Hãy bước vào trong kiếp tu tiên trước!');
      const nhanVat = copyObj(state.run.nhanVat);
      const tuiDo = copyObj(nhanVat.tuiDo || {});
      for (const k in tuiDo) {
        tuiDo[k] = 99;
      }
      nhanVat.tuiDo = tuiDo;
      updateNhanVat(nhanVat);
      notify('🔢 Đã đặt số lượng mọi vật phẩm trong túi = 99!');
    };
  }

  // 3. Catalog controls & rendering
  catalogOffset = 0;
  renderCatalogCards(false);

  const catFilterSel = document.getElementById('vktt-cat-filter') as HTMLSelectElement;
  if (catFilterSel) {
    catFilterSel.value = catalogCatFilter;
    catFilterSel.onchange = () => {
      catalogCatFilter = catFilterSel.value;
      catalogOffset = 0;
      renderCatalogCards(false);
    };
  }

  const qualityFilterSel = document.getElementById('vktt-quality-filter') as HTMLSelectElement;
  if (qualityFilterSel) {
    qualityFilterSel.value = String(catalogQualityFilter);
    qualityFilterSel.onchange = () => {
      catalogQualityFilter = parseInt(qualityFilterSel.value, 10) || 0;
      catalogOffset = 0;
      renderCatalogCards(false);
    };
  }

  const catalogSearchInp = document.getElementById('vktt-catalog-search') as HTMLInputElement;
  if (catalogSearchInp) {
    catalogSearchInp.value = catalogSearchQuery;
    let deb: any = null;
    catalogSearchInp.oninput = () => {
      clearTimeout(deb);
      deb = setTimeout(() => {
        catalogSearchQuery = catalogSearchInp.value.trim();
        catalogOffset = 0;
        renderCatalogCards(false);
      }, 180);
    };
  }

  const catalogMoreBtn = document.getElementById('vktt-btn-catalog-more');
  if (catalogMoreBtn) {
    catalogMoreBtn.onclick = () => {
      catalogOffset += CATALOG_LIMIT;
      renderCatalogCards(true);
    };
  }

  // 4. Custom item add
  const btnCustomAdd = document.getElementById('vktt-btn-add-custom-item');
  if (btnCustomAdd) {
    btnCustomAdd.onclick = () => {
      const idInp = document.getElementById('vktt-custom-item-id') as HTMLInputElement;
      const cntInp = document.getElementById('vktt-custom-item-count') as HTMLInputElement;
      const id = idInp?.value?.trim() || '';
      const count = parseInt(cntInp?.value || '10', 10);
      if (!id) return notify('⚠️ Vui lòng nhập ID vật phẩm!');
      addItem(id, count);
    };
  }
}

/* ================= TAB 3: KINH MẠCH & CHẾ TÁC ================= */

// Recipe state
let currentCraftType = 'luyen_dan';
let recipeSearchQuery = '';

function renderRecipeList(): void {
  const container = document.getElementById('vktt-recipe-list');
  if (!container) return;

  const state = getGameState();
  const tuiDo = state?.run?.nhanVat?.tuiDo || {};
  const allRecipes = getAllRecipes();

  let filtered = allRecipes.filter(r => r.nghe === currentCraftType);

  if (recipeSearchQuery && recipeSearchQuery.trim()) {
    const qNorm = recipeSearchQuery.trim().toLowerCase();
    filtered = filtered.filter(r => {
      const outInfo = getItemInfo(r.ra);
      const nameMatch = r.ten.toLowerCase().includes(qNorm);
      const outMatch = outInfo.name.toLowerCase().includes(qNorm);
      const idMatch = r.id.toLowerCase().includes(qNorm) || r.ra.toLowerCase().includes(qNorm);
      return nameMatch || outMatch || idMatch;
    });
  }

  if (filtered.length === 0) {
    container.innerHTML = '<div style="padding:14px;text-align:center;color:var(--vktt-chu-mo);font-size:12px;">Không tìm thấy công thức nào.</div>';
    return;
  }

  container.innerHTML = filtered.map(recipe => {
    const outItem = getItemInfo(recipe.ra);
    const color = QUALITY_COLORS[outItem.quality] || '#9c927d';

    // Primary materials (chu)
    const chuTags = (recipe.chu || []).map(c => {
      const cInfo = getItemInfo(c.id);
      const stock = tuiDo[c.id] || 0;
      const hasEnough = stock >= c.so;
      return `<span class="vktt-ing-tag ${hasEnough ? 'has' : 'lack'}">
        ${cInfo.name} x${c.so} (${stock}/${c.so})
      </span>`;
    }).join('');

    // Secondary materials (phu)
    const phuTags = (recipe.phu || []).map(p => {
      const typeStr = CATEGORY_NAMES[p.loai || ''] || p.loai || 'Vật phẩm';
      const elStr = p.he && p.he.length ? `[${p.he.join('/')}]` : '';
      const phamStr = p.pham ? `P.${p.pham}` : '';
      return `<span class="vktt-ing-tag" style="border-color:rgba(47,122,92,0.5);color:var(--vktt-ngoc-luc-nhat);">
        Phụ: ${typeStr} ${elStr} ${phamStr} x${p.so || 1}
      </span>`;
    }).join('');

    const hoaStr = recipe.hoa === 'van' ? 'Văn Hỏa' : recipe.hoa === 'vu' ? 'Vũ Hỏa' : '';
    const ltStr = recipe.linh_thach ? `💎 ${recipe.linh_thach} LT` : '';

    return `
      <div class="vktt-recipe-card">
        <div class="vktt-recipe-hdr">
          <span style="color:${color};font-size:12.5px;">
            <span class="vktt-quality-tag" style="background:${color};color:#16120f;">P.${outItem.quality}</span>
            <b>${outItem.name}</b> <small style="color:var(--vktt-chu-mo);font-weight:400;">(${recipe.ten})</small>
          </span>
          <span style="font-size:10.5px;color:var(--vktt-chu-nhat);">${[hoaStr, ltStr].filter(Boolean).join(' · ')}</span>
        </div>
        ${recipe.mo_ta ? `<div style="font-size:10.5px;color:var(--vktt-chu-mo);font-style:italic;">${recipe.mo_ta}</div>` : ''}
        <div class="vktt-recipe-ing-list">
          ${chuTags}
          ${phuTags}
        </div>
        <div class="vktt-recipe-actions">
          <button class="vktt-btn vktt-btn-sm vktt-btn-jade vktt-btn-give-ing" data-recipe-id="${recipe.id}" style="flex:1;">
            📦 Nhận Đủ Nguyên Liệu (x10)
          </button>
          <button class="vktt-btn vktt-btn-sm vktt-btn-ghost vktt-btn-craft-product" data-recipe-id="${recipe.id}" style="flex:1;">
            ✨ Nhận Thành Phẩm (x5)
          </button>
        </div>
      </div>
    `;
  }).join('');

  // Bind recipe action buttons
  container.querySelectorAll<HTMLButtonElement>('.vktt-btn-give-ing').forEach(btn => {
    btn.onclick = () => {
      const rId = btn.getAttribute('data-recipe-id');
      if (rId) {
        giveIngredientsForRecipe(rId, 10);
        renderRecipeList(); // Refresh stock counts immediately
      }
    };
  });

  container.querySelectorAll<HTMLButtonElement>('.vktt-btn-craft-product').forEach(btn => {
    btn.onclick = () => {
      const rId = btn.getAttribute('data-recipe-id');
      if (rId) {
        giveCraftedProduct(rId, 5);
        renderRecipeList();
      }
    };
  });
}

function getTabKinhMachHtml(): string {
  const allRecipes = getAllRecipes();
  const countByType = {
    luyen_dan: allRecipes.filter(r => r.nghe === 'luyen_dan').length,
    luyen_bao: allRecipes.filter(r => r.nghe === 'luyen_bao').length,
    che_phu: allRecipes.filter(r => r.nghe === 'che_phu').length,
    tran_phap: allRecipes.filter(r => r.nghe === 'tran_phap').length
  };

  return `
    <!-- KHỐI 1: ĐÃ THÔNG KINH MẠCH & NGHỀ -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">🌀 Đã Thông Kinh Mạch & Đột Phá Nghề</div>
      <div style="display:flex;gap:6px;margin-bottom:6px;">
        <button id="vktt-btn-meridian" class="vktt-btn vktt-btn-jade" style="flex:1;">
          🌀 ĐÃ THÔNG KINH MẠCH (100% AN TOÀN)
        </button>
        <button id="vktt-btn-km-auto-opt" class="vktt-btn vktt-btn-gold" style="flex:1;">
          ⚡ BỐ TRÍ TÚI LÊN NGƯỜI
        </button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
        <button id="vktt-btn-all-profs" class="vktt-btn vktt-btn-ghost">⚒️ Thánh Sư 4 Nghề</button>
        <button id="vktt-btn-all-recipes" class="vktt-btn vktt-btn-ghost">🔥 Học ${allRecipes.length} Đơn Phương & Trận Đồ</button>
      </div>
      <button id="vktt-btn-all-skills" class="vktt-btn vktt-btn-phu vktt-btn-block" style="margin-top:6px;">
        ⚡ Học Toàn Bộ ${ALL_TOP_SKILLS.length} Kỹ Pháp & Công Pháp
      </button>
    </div>

    <!-- KHỐI 2: SỔ TAY CHẾ TÁC (LUYỆN ĐAN, LUYỆN KHÍ, CHẾ PHÙ, TRẬN PHÁP) -->
    <div class="vktt-card">
      <div class="vktt-card-hdr">
        <span>📖 Sổ Tay Chế Tác (${allRecipes.length} Công Thức)</span>
      </div>
      <!-- 4 SUB-TABS -->
      <div class="vktt-subtabs" id="vktt-craft-subtabs">
        <button class="vktt-subtab-btn ${currentCraftType === 'luyen_dan' ? 'active' : ''}" data-craft="luyen_dan">🌿 Luyện Đan (${countByType.luyen_dan})</button>
        <button class="vktt-subtab-btn ${currentCraftType === 'luyen_bao' ? 'active' : ''}" data-craft="luyen_bao">⚔️ Luyện Khí (${countByType.luyen_bao})</button>
        <button class="vktt-subtab-btn ${currentCraftType === 'che_phu' ? 'active' : ''}" data-craft="che_phu">📜 Chế Phù (${countByType.che_phu})</button>
        <button class="vktt-subtab-btn ${currentCraftType === 'tran_phap' ? 'active' : ''}" data-craft="tran_phap">🔯 Trận Pháp (${countByType.tran_phap})</button>
      </div>

      <div style="margin-bottom:6px;">
        <input type="text" id="vktt-recipe-search" class="vktt-inp" placeholder="🔍 Tìm công thức hoặc thành phẩm..." style="width:100%;" />
      </div>

      <div id="vktt-recipe-list" class="vktt-recipe-list">
        <!-- Recipe cards dynamically populated -->
      </div>
    </div>
  `;
}

function bindTabKinhMachEvents(): void {
  const btnM = document.getElementById('vktt-btn-meridian');
  if (btnM) btnM.onclick = unlockAllMeridians;

  const btnOpt = document.getElementById('vktt-btn-km-auto-opt');
  if (btnOpt) {
    btnOpt.onclick = () => {
      autoOptimizeFromBag();
    };
  }

  const btnP = document.getElementById('vktt-btn-all-profs');
  if (btnP) btnP.onclick = unlockAllProfessions;

  const btnR = document.getElementById('vktt-btn-all-recipes');
  if (btnR) btnR.onclick = unlockAllRecipes;

  const btnS = document.getElementById('vktt-btn-all-skills');
  if (btnS) btnS.onclick = unlockAllSkills;

  // Recipe subtabs
  const subtabBtns = document.querySelectorAll<HTMLButtonElement>('#vktt-craft-subtabs .vktt-subtab-btn');
  subtabBtns.forEach(btn => {
    btn.onclick = () => {
      subtabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentCraftType = btn.getAttribute('data-craft') || 'luyen_dan';
      renderRecipeList();
    };
  });

  const recipeSearchInp = document.getElementById('vktt-recipe-search') as HTMLInputElement;
  if (recipeSearchInp) {
    recipeSearchInp.value = recipeSearchQuery;
    let rDeb: any = null;
    recipeSearchInp.oninput = () => {
      clearTimeout(rDeb);
      rDeb = setTimeout(() => {
        recipeSearchQuery = recipeSearchInp.value.trim();
        renderRecipeList();
      }, 180);
    };
  }

  renderRecipeList();
}

/* ================= TAB 4: TỰ ĐỘNG HÓA ================= */
function getTabTuDongHtml(): string {
  const speed = getGameSpeed();
  const autoC = isAutoCultivateEnabled();
  const autoR = isAutoRecoveryEnabled();

  return `
    <div class="vktt-card">
      <div class="vktt-card-hdr">⚡ Tăng Tốc Độ Game (Speed Hack)</div>
      <p style="font-size:11.5px;color:var(--vktt-chu-nhat);margin-bottom:8px;">
        Tua nhanh tốc độ di chuyển và vòng lặp thời gian trong game.
      </p>
      <div style="display:grid;grid-template-columns:repeat(4, 1fr);gap:5px;">
        <button class="vktt-btn vktt-speed-btn ${speed === 1 ? 'vktt-btn-gold' : 'vktt-btn-ghost'}" data-speed="1">1x</button>
        <button class="vktt-btn vktt-speed-btn ${speed === 2 ? 'vktt-btn-gold' : 'vktt-btn-ghost'}" data-speed="2">2x</button>
        <button class="vktt-btn vktt-speed-btn ${speed === 3 ? 'vktt-btn-gold' : 'vktt-btn-ghost'}" data-speed="3">3x</button>
        <button class="vktt-btn vktt-speed-btn ${speed === 5 ? 'vktt-btn-gold' : 'vktt-btn-ghost'}" data-speed="5">5x</button>
      </div>
    </div>

    <div class="vktt-card">
      <div class="vktt-card-hdr">🧘 Tự Động Tu Luyện</div>
      <p style="font-size:11.5px;color:var(--vktt-chu-nhat);margin-bottom:8px;">
        Tự động tăng tu vi liên tục theo thời gian thực mà không cần người chơi phải canh bấm.
      </p>
      <button id="vktt-btn-auto-cultivate" class="vktt-btn vktt-btn-block ${autoC ? 'vktt-btn-madao' : 'vktt-btn-jade'}">
        ${autoC ? '⏹️ DỪNG Tự Động Tu Luyện' : '▶️ BẮT ĐẦU Tự Động Tu Luyện'}
      </button>
    </div>

    <div class="vktt-card">
      <div class="vktt-card-hdr">💖 Tự Động Hồi Phục Sinh Lực & Chân Nguyên</div>
      <p style="font-size:11.5px;color:var(--vktt-chu-nhat);margin-bottom:8px;">
        Khi Khí Huyết hoặc Chân Nguyên giảm dưới 60%, tự động hồi phục về mức tối đa ngay lập tức.
      </p>
      <button id="vktt-btn-auto-recovery" class="vktt-btn vktt-btn-block ${autoR ? 'vktt-btn-madao' : 'vktt-btn-jade'}">
        ${autoR ? '⏹️ DỪNG Tự Động Hồi Phục' : '▶️ BẮT ĐẦU Tự Động Hồi Phục'}
      </button>
    </div>
  `;
}

function bindTabTuDongEvents(): void {
  const speedBtns = document.querySelectorAll('.vktt-speed-btn');
  speedBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const spd = parseInt(btn.getAttribute('data-speed') || '1', 10);
      setGameSpeed(spd);
      renderTabContent('tab-tu-dong');
    });
  });

  const btnAutoC = document.getElementById('vktt-btn-auto-cultivate');
  if (btnAutoC) {
    btnAutoC.onclick = () => {
      toggleAutoCultivate();
      renderTabContent('tab-tu-dong');
    };
  }

  const btnAutoR = document.getElementById('vktt-btn-auto-recovery');
  if (btnAutoR) {
    btnAutoR.onclick = () => {
      toggleAutoRecovery();
      renderTabContent('tab-tu-dong');
    };
  }
}

/* ================= TAB 5: SAO LƯU & HỆ THỐNG ================= */
function getTabSaoLuuHtml(): string {
  return `
    <div class="vktt-card">
      <div class="vktt-card-hdr">💾 Xuất File Save</div>
      <p style="font-size:11.5px;color:var(--vktt-chu-nhat);margin-bottom:8px;">
        Tải toàn bộ tiến trình tu tiên ra file JSON về máy của bạn.
      </p>
      <button id="vktt-btn-export-save" class="vktt-btn vktt-btn-jade vktt-btn-block">
        📥 Xuất Save JSON Về Máy
      </button>
    </div>

    <div class="vktt-card">
      <div class="vktt-card-hdr">📂 Nạp File Save</div>
      <p style="font-size:11.5px;color:var(--vktt-chu-nhat);margin-bottom:8px;">
        Chọn file save JSON đã xuất từ trước để khôi phục tiến trình.
      </p>
      <input type="file" id="vktt-inp-save-file" accept=".json" style="display:none;" />
      <button id="vktt-btn-import-file" class="vktt-btn vktt-btn-phu vktt-btn-block" style="margin-bottom:6px;">
        📤 Chọn File Save JSON Để Nạp
      </button>
      <div class="vktt-field">
        <label class="vktt-label">Hoặc Dán Nội Dung Save JSON Trực Tiếp</label>
        <textarea id="vktt-txt-save" class="vktt-inp" style="height:65px;padding:6px;font-size:11px;width:100%;" placeholder='Dán chuỗi JSON vào đây...'></textarea>
        <button id="vktt-btn-import-text" class="vktt-btn vktt-btn-ghost vktt-btn-block" style="margin-top:5px;">
          Khôi Phục Từ Chuỗi Dán
        </button>
      </div>
    </div>

    <div class="vktt-card">
      <div class="vktt-card-hdr" style="color:#ff8f8f;">⚠️ Tẩy Tủy & Khôi Phục Khẩn Cấp</div>
      <p style="font-size:11.5px;color:var(--vktt-chu-nhat);margin-bottom:8px;">
        Xóa toàn bộ bộ nhớ đệm game để khắc phục màn hình crash/đơ.
      </p>
      <button id="vktt-btn-clear-cache" class="vktt-btn vktt-btn-madao vktt-btn-block">
        🌀 TẨY TỦY (XÓA CACHE & TẢI LẠI TRANG)
      </button>
    </div>
  `;
}

function bindTabSaoLuuEvents(): void {
  const btnExp = document.getElementById('vktt-btn-export-save');
  if (btnExp) btnExp.onclick = exportSaveFile;

  const btnImpFile = document.getElementById('vktt-btn-import-file');
  const fileInp = document.getElementById('vktt-inp-save-file') as HTMLInputElement;

  if (btnImpFile && fileInp) {
    btnImpFile.onclick = () => fileInp.click();
    fileInp.onchange = () => {
      const file = fileInp.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        if (text) importSaveJson(text);
      };
      reader.readAsText(file);
    };
  }

  const btnImpText = document.getElementById('vktt-btn-import-text');
  if (btnImpText) {
    btnImpText.onclick = () => {
      const text = (document.getElementById('vktt-txt-save') as HTMLTextAreaElement)?.value || '';
      if (text.trim()) importSaveJson(text);
    };
  }

  const btnClear = document.getElementById('vktt-btn-clear-cache');
  if (btnClear) btnClear.onclick = clearGameCache;
}
