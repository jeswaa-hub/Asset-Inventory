const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxeH5jH2WS_IHJJvg0UvgMcxCXrUNmHT65HjKQG7e89AA8XGvz8Oh2o6OF0IG3qRd26/exec';

// State
const state = {
  currentSheet: 'masterlist',
  records: [],
  filtered: [],
  headers: [],
  currentPage: 1,
  itemsPerPage: 10,
  editRow: null, // For tracking edit
  deleteRow: null // For tracking delete
};

// Elements
const els = {
  navItems: document.querySelectorAll('.nav-item'),
  pageTitle: document.getElementById('pageTitle'),
  searchInput: document.getElementById('searchInput'),
  refreshBtn: document.getElementById('refreshBtn'),
  addBtn: document.getElementById('addBtn'),
  thead: document.getElementById('thead'),
  tbody: document.getElementById('tbody'),
  statTotal: document.getElementById('statTotal'),
  statActive: document.getElementById('statActive'),
  statMaintenance: document.getElementById('statMaintenance'),
  loader: document.getElementById('loader'),
  mobileMenuBtn: document.getElementById('mobileMenuBtn'),
  sidebar: document.getElementById('sidebar'),
  sidebarOverlay: document.getElementById('sidebarOverlay'),
  // Pagination
  rowsPerPage: document.getElementById('rowsPerPage'),
  prevBtn: document.getElementById('prevBtn'),
  nextBtn: document.getElementById('nextBtn'),
  paginationNumbers: document.getElementById('paginationNumbers'),
  pageInfoStart: document.getElementById('pageInfoStart'),
  pageInfoEnd: document.getElementById('pageInfoEnd'),
  pageInfoTotal: document.getElementById('pageInfoTotal'),
  // Modals
  itemModal: document.getElementById('itemModal'),
  modalTitle: document.getElementById('modalTitle'),
  modalFields: document.getElementById('modalFields'),
  saveBtn: document.getElementById('saveBtn'),
  cancelBtn: document.getElementById('cancelBtn'),
  modalBackdrop: document.getElementById('modalBackdrop'),
  deleteModal: document.getElementById('deleteModal'),
  confirmDeleteBtn: document.getElementById('confirmDeleteBtn'),
  cancelDeleteBtn: document.getElementById('cancelDeleteBtn'),
  // QR Modal
  qrScanBtn: document.getElementById('qrScanBtn'),
  qrModal: document.getElementById('qrModal'),
  closeQrBtn: document.getElementById('closeQrBtn'),
  qrBackdrop: document.getElementById('qrBackdrop'),
  // Theme
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeIconSun: document.getElementById('themeIconSun'),
  themeIconMoon: document.getElementById('themeIconMoon'),
  // Toast
  toastContainer: document.getElementById('toastContainer'),
};

// --- Theme Logic ---
function toggleTheme() {
   if (document.documentElement.classList.contains('dark')) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
   } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
   }
}

// Event Listeners
if (els.themeToggleBtn) {
   els.themeToggleBtn.addEventListener('click', toggleTheme);
}

els.navItems.forEach(item => {
  item.addEventListener('click', () => {
    // Styling active state
    els.navItems.forEach(n => {
       n.classList.remove('active', 'text-royal-blue-600', 'bg-royal-blue-50', 'dark:bg-royal-blue-900/30', 'shadow-sm');
       n.classList.add('text-slate-400');
    });
    item.classList.add('active', 'text-royal-blue-600', 'bg-royal-blue-50', 'dark:bg-royal-blue-900/30', 'shadow-sm');
    item.classList.remove('text-slate-400');
    
    const sheet = item.dataset.sheet;
    const label = item.querySelector('span').innerText.trim();
    switchSheet(sheet, label);

    // Close mobile sidebar if open
    toggleSidebar(false);
  });
});

els.mobileMenuBtn.addEventListener('click', () => toggleSidebar(true));
els.sidebarOverlay.addEventListener('click', () => toggleSidebar(false));

els.searchInput.addEventListener('input', (e) => {
  filterRecords(e.target.value);
});

els.refreshBtn.addEventListener('click', () => {
  fetchData(state.currentSheet);
  showToast('Syncing data...', 'info');
});

els.addBtn.addEventListener('click', () => {
  openModal('add');
});

// Pagination Events
els.rowsPerPage.addEventListener('change', (e) => {
   state.itemsPerPage = parseInt(e.target.value);
   state.currentPage = 1;
   renderTable();
});

els.prevBtn.addEventListener('click', () => {
   if (state.currentPage > 1) {
      state.currentPage--;
      renderTable();
   }
});

els.nextBtn.addEventListener('click', () => {
   const maxPage = Math.ceil(state.filtered.length / state.itemsPerPage);
   if (state.currentPage < maxPage) {
      state.currentPage++;
      renderTable();
   }
});

// Modal Events
els.cancelBtn.addEventListener('click', closeModal);
els.modalBackdrop.addEventListener('click', closeModal);
els.saveBtn.addEventListener('click', saveItem);

els.cancelDeleteBtn.addEventListener('click', closeDeleteModal);
els.confirmDeleteBtn.addEventListener('click', deleteItem);

// QR Modal Events
if (els.qrScanBtn) {
   els.qrScanBtn.addEventListener('click', () => {
      els.qrModal.classList.remove('hidden');
   });
}
if (els.closeQrBtn) els.closeQrBtn.addEventListener('click', () => els.qrModal.classList.add('hidden'));
if (els.qrBackdrop) els.qrBackdrop.addEventListener('click', () => els.qrModal.classList.add('hidden'));


// Functions
function toggleSidebar(show) {
  if (show) {
    els.sidebar.classList.remove('-translate-x-full');
    els.sidebarOverlay.classList.remove('hidden');
  } else {
    els.sidebar.classList.add('-translate-x-full');
    els.sidebarOverlay.classList.add('hidden');
  }
}

async function switchSheet(sheetKey, label) {
  state.currentSheet = sheetKey;
  els.pageTitle.textContent = label;
  els.searchInput.value = '';
  state.currentPage = 1; // Reset to page 1
  await fetchData(sheetKey);
}

async function fetchData(sheetKey) {
  showLoader(true);
  try {
    const url = new URL(WEB_APP_URL);
    url.searchParams.set('action', 'list');
    url.searchParams.set('sheet', sheetKey);

    const res = await fetch(url.toString());
    const data = await res.json();

    if (!data.ok) throw new Error(data.error || 'Unknown error');

    state.records = data.records || [];
    state.headers = state.records.length > 0 ? Object.keys(state.records[0]).filter(k => k !== '_row') : [];
    
    filterRecords(''); // Reset filter and render
  } catch (err) {
    console.error(err);
    showToast(err.message, 'error');
    renderTable([]); // Render empty
  } finally {
    showLoader(false);
  }
}

function filterRecords(query) {
  const q = query.toLowerCase().trim();
  
  if (!q) {
    state.filtered = state.records;
  } else {
    state.filtered = state.records.filter(rec => {
      return Object.entries(rec).some(([key, val]) => 
        key !== '_row' && String(val).toLowerCase().includes(q)
      );
    });
  }
  
  state.currentPage = 1; // Reset to page 1 on filter
  renderTable();
  updateStats();
}

function renderTable() {
  // Pagination logic
  const total = state.filtered.length;
  const totalPages = Math.ceil(total / state.itemsPerPage);
  
  // Ensure current page is valid
  if (state.currentPage > totalPages) state.currentPage = totalPages || 1;
  if (state.currentPage < 1) state.currentPage = 1;

  const startIdx = (state.currentPage - 1) * state.itemsPerPage;
  const endIdx = Math.min(startIdx + state.itemsPerPage, total);
  const pageRecords = state.filtered.slice(startIdx, endIdx);

  // Update Info Text
  els.pageInfoStart.textContent = total === 0 ? 0 : startIdx + 1;
  els.pageInfoEnd.textContent = endIdx;
  els.pageInfoTotal.textContent = total;

  // Update Buttons
  els.prevBtn.disabled = state.currentPage === 1;
  els.nextBtn.disabled = state.currentPage === totalPages || total === 0;

  // Render Pagination Numbers
  renderPaginationNumbers(totalPages);

  // Clear Table
  els.thead.innerHTML = '';
  els.tbody.innerHTML = '';

  if (total === 0) {
    els.tbody.innerHTML = '<tr><td colspan="100%" class="text-center py-10 text-slate-400 dark:text-slate-500">No records found.</td></tr>';
    return;
  }

  // Render Headers
  // Add Avatar Header first
  const thAvatar = document.createElement('th');
  thAvatar.className = "px-6 py-4 font-semibold text-slate-400 dark:text-slate-500 whitespace-nowrap w-16";
  thAvatar.textContent = "";
  els.thead.appendChild(thAvatar);

  state.headers.forEach(h => {
    const th = document.createElement('th');
    th.className = "px-6 py-4 font-semibold text-slate-400 dark:text-slate-500 whitespace-nowrap";
    th.textContent = h;
    els.thead.appendChild(th);
  });
  
  // Add Actions Header
  const thAction = document.createElement('th');
  thAction.className = "px-6 py-4 font-semibold text-slate-400 dark:text-slate-500 whitespace-nowrap text-right";
  thAction.textContent = "Actions";
  els.thead.appendChild(thAction);

  // Render Rows
  pageRecords.forEach(rec => {
    const tr = document.createElement('tr');
    tr.className = "hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors group/row border-b border-slate-50 dark:border-slate-700 last:border-none";
    
    // Avatar Column
    const tdAvatar = document.createElement('td');
    tdAvatar.className = "px-6 py-4 whitespace-nowrap";
    tdAvatar.innerHTML = getAvatarHTML(rec);
    tr.appendChild(tdAvatar);

    state.headers.forEach(h => {
      const td = document.createElement('td');
      td.className = "px-6 py-4 whitespace-nowrap text-slate-600 dark:text-slate-300";
      const val = rec[h] || '';
      
      // Auto-detect status for styling
      if (h.toLowerCase().includes('status')) {
        const statusSpan = document.createElement('span');
        const lowerVal = val.toLowerCase();
        
        let baseClasses = "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border";
        
        if (lowerVal.includes('active') || lowerVal.includes('working') || lowerVal.includes('good')) {
          statusSpan.className = `${baseClasses} bg-green-50 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800`;
        } else if (lowerVal.includes('repair') || lowerVal.includes('maintenance') || lowerVal.includes('broken')) {
          statusSpan.className = `${baseClasses} bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800`;
        } else if (lowerVal.includes('inactive') || lowerVal.includes('lost')) {
          statusSpan.className = `${baseClasses} bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800`;
        } else {
           statusSpan.className = `${baseClasses} bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600`;
        }
        
        statusSpan.textContent = val;
        td.appendChild(statusSpan);
      } else {
        td.textContent = val;
      }
      
      tr.appendChild(td);
    });

    // Actions Column
    const tdAction = document.createElement('td');
    tdAction.className = "px-6 py-4 whitespace-nowrap text-right";
    
    const divAction = document.createElement('div');
    divAction.className = "flex items-center justify-end gap-2 opacity-0 group-hover/row:opacity-100 transition-opacity";
    
    // Edit Button
    const editBtn = document.createElement('button');
    editBtn.className = "p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-royal-blue-600 dark:text-royal-blue-400 transition-colors";
    editBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" /></svg>`;
    editBtn.onclick = () => openModal('edit', rec);
    
    // Delete Button
    const deleteBtn = document.createElement('button');
    deleteBtn.className = "p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-red-500 dark:text-red-400 transition-colors";
    deleteBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>`;
    deleteBtn.onclick = () => openDeleteModal(rec);

    divAction.appendChild(editBtn);
    divAction.appendChild(deleteBtn);
    tdAction.appendChild(divAction);
    tr.appendChild(tdAction);

    els.tbody.appendChild(tr);
  });
}

function getAvatarHTML(record) {
   // Simple logic to determine icon based on content
   const str = Object.values(record).join(' ').toLowerCase();
   let icon = '';
   let colorClass = 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400';

   if (str.includes('laptop') || str.includes('computer') || str.includes('pc')) {
      icon = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5"><path stroke-linecap="round" stroke-linejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 12V5.25" /></svg>`;
      colorClass = 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400';
   } else if (str.includes('phone') || str.includes('mobile') || str.includes('android') || str.includes('ios')) {
      icon = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5"><path stroke-linecap="round" stroke-linejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3" /></svg>`;
      colorClass = 'bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400';
   } else if (str.includes('network') || str.includes('router') || str.includes('switch') || str.includes('server')) {
      icon = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5"><path stroke-linecap="round" stroke-linejoin="round" d="M5.25 14.25h13.5m-13.5 0a3 3 0 01-3-3m3 3a3 3 0 100 6h13.5a3 3 0 100-6m-16.5-3a3 3 0 013-3h13.5a3 3 0 013 3m-19.5 0a4.5 4.5 0 01.9-2.7L5.737 5.1a3.375 3.375 0 012.7-1.35h7.126c1.062 0 2.062.5 2.7 1.35l2.587 3.45a4.5 4.5 0 01.9 2.7m0 0a3 3 0 01-3 3m0 3h.008v.008h-.008v-.008zm0-6h.008v.008h-.008v-.008zm-3 6h.008v.008h-.008v-.008zm0-6h.008v.008h-.008v-.008z" /></svg>`;
      colorClass = 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400';
   } else if (str.includes('security') || str.includes('camera') || str.includes('cctv')) {
      icon = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" /></svg>`;
      colorClass = 'bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400';
   } else {
      // Default Box
      icon = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5"><path stroke-linecap="round" stroke-linejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" /></svg>`;
   }

   return `<div class="w-10 h-10 rounded-full flex items-center justify-center ${colorClass}">${icon}</div>`;
}

function renderPaginationNumbers(totalPages) {
   els.paginationNumbers.innerHTML = '';
   
   // Simple pagination logic: show max 5 buttons
   let startPage = Math.max(1, state.currentPage - 2);
   let endPage = Math.min(totalPages, startPage + 4);
   
   if (endPage - startPage < 4) {
      startPage = Math.max(1, endPage - 4);
   }

   for (let i = startPage; i <= endPage; i++) {
      const btn = document.createElement('button');
      btn.className = `w-8 h-8 rounded-lg text-xs font-medium transition-colors ${i === state.currentPage ? 'bg-royal-blue-600 text-white shadow-lg' : 'bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-300'}`;
      btn.textContent = i;
      btn.onclick = () => {
         state.currentPage = i;
         renderTable();
      };
      els.paginationNumbers.appendChild(btn);
   }
}

function updateStats() {
  // Total
  els.statTotal.textContent = state.records.length;

  // Mock calculation
  let activeCount = 0;
  let maintenanceCount = 0;

  state.records.forEach(rec => {
     const val = Object.values(rec).join(' ').toLowerCase();
     if (val.includes('active') || val.includes('working')) activeCount++;
     if (val.includes('maintenance') || val.includes('repair')) maintenanceCount++;
  });

  // Fallback
  if (activeCount === 0 && state.records.length > 0) activeCount = Math.floor(state.records.length * 0.8);
  if (maintenanceCount === 0 && state.records.length > 0) maintenanceCount = Math.floor(state.records.length * 0.1);

  els.statActive.textContent = activeCount;
  els.statMaintenance.textContent = maintenanceCount;
}

function showLoader(show) {
  if (show) els.loader.classList.remove('hidden');
  else els.loader.classList.add('hidden');
}

// --- CRUD Operations ---

function openModal(mode, record = null) {
   els.modalTitle.textContent = mode === 'add' ? 'Add Item' : 'Edit Item';
   els.modalFields.innerHTML = '';
   state.editRow = record ? record._row : null;

   state.headers.forEach(h => {
      const div = document.createElement('div');
      div.className = "flex flex-col gap-1";
      
      const label = document.createElement('label');
      label.className = "text-xs uppercase text-slate-400 dark:text-slate-500 font-bold tracking-wider";
      label.textContent = h;
      
      const input = document.createElement('input');
      input.type = "text";
      input.name = h;
      input.className = "w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-800 focus:outline-none focus:border-royal-blue-500 focus:ring-1 focus:ring-royal-blue-500 transition-all dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:placeholder-slate-400";
      if (record) input.value = record[h] || '';
      
      div.appendChild(label);
      div.appendChild(input);
      els.modalFields.appendChild(div);
   });

   els.itemModal.classList.remove('hidden');
}

function closeModal() {
   els.itemModal.classList.add('hidden');
}

function openDeleteModal(record) {
   state.deleteRow = record._row;
   els.deleteModal.classList.remove('hidden');
}

function closeDeleteModal() {
   els.deleteModal.classList.add('hidden');
}

async function saveItem() {
   const inputs = els.modalFields.querySelectorAll('input');
   const itemData = {};
   inputs.forEach(input => {
      itemData[input.name] = input.value;
   });

   const action = state.editRow ? 'edit' : 'add';
   const payload = {
      action: action,
      sheet: state.currentSheet,
      item: itemData,
      row: state.editRow
   };

   closeModal();
   showLoader(true);

   try {
      const res = await fetch(WEB_APP_URL, {
         method: 'POST',
         body: JSON.stringify(payload)
      });
      const data = await res.json();
      
      if (!data.ok) throw new Error(data.error || 'Operation failed');
      
      showToast(data.message, 'success');
      await fetchData(state.currentSheet); // Reload data
   } catch (err) {
      console.error(err);
      showToast(err.message, 'error');
   } finally {
      showLoader(false);
   }
}

async function deleteItem() {
   if (!state.deleteRow) return;
   
   closeDeleteModal();
   showLoader(true);

   try {
      const payload = {
         action: 'delete',
         sheet: state.currentSheet,
         row: state.deleteRow
      };

      const res = await fetch(WEB_APP_URL, {
         method: 'POST',
         body: JSON.stringify(payload)
      });
      const data = await res.json();
      
      if (!data.ok) throw new Error(data.error || 'Delete failed');
      
      showToast(data.message, 'success');
      await fetchData(state.currentSheet);
   } catch (err) {
      console.error(err);
      showToast(err.message, 'error');
   } finally {
      showLoader(false);
   }
}

function showToast(message, type = 'info') {
   const toast = document.createElement('div');
   
   let bgClass = 'bg-white border-slate-100 dark:bg-slate-800 dark:border-slate-700';
   let textClass = 'text-slate-800 dark:text-white';
   let icon = '';
   
   if (type === 'success') {
      bgClass = 'bg-white border-l-4 border-l-green-500 dark:bg-slate-800 dark:border-slate-700 dark:border-l-green-500';
      textClass = 'text-slate-800 dark:text-white';
      icon = `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 text-green-500" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" /></svg>`;
   } else if (type === 'error') {
      bgClass = 'bg-white border-l-4 border-l-red-500 dark:bg-slate-800 dark:border-slate-700 dark:border-l-red-500';
      textClass = 'text-slate-800 dark:text-white';
      icon = `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 text-red-500" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd" /></svg>`;
   } else {
      bgClass = 'bg-white border-l-4 border-l-royal-blue-500 dark:bg-slate-800 dark:border-slate-700 dark:border-l-royal-blue-500';
      icon = `<svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 text-royal-blue-500" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd" /></svg>`;
   }

   toast.className = `${bgClass} shadow-lg px-6 py-4 rounded-xl transform transition-all duration-300 translate-x-full opacity-0 flex items-center gap-3 min-w-[300px] border border-slate-100 dark:border-slate-700`;
   toast.innerHTML = `
      ${icon}
      <span class="${textClass} font-medium text-sm">${message}</span>
   `;

   els.toastContainer.appendChild(toast);

   // Animate in
   requestAnimationFrame(() => {
      toast.classList.remove('translate-x-full', 'opacity-0');
   });

   // Remove after 5s
   setTimeout(() => {
      toast.classList.add('translate-x-full', 'opacity-0');
      setTimeout(() => {
         toast.remove();
      }, 300);
   }, 5000);
}

// Init
fetchData('masterlist');
