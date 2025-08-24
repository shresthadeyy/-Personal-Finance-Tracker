// ========== SIMPLE PERSONAL FINANCE TRACKER (localStorage) ==========
const STORAGE_KEY = "pft_transactions_v1";
const CURRENCY = "₹";

// DOM refs
const totalIncomeEl = document.getElementById("total-income");
const totalExpenseEl = document.getElementById("total-expense");
const balanceEl = document.getElementById("balance");

const monthFilterEl = document.getElementById("monthFilter");
const clearFilterBtn = document.getElementById("clearFilter");

const formTitleEl = document.getElementById("formTitle");
const formEl = document.getElementById("txnForm");
const typeEl = document.getElementById("type");
const amountEl = document.getElementById("amount");
const categoryEl = document.getElementById("category");
const dateEl = document.getElementById("date");
const noteEl = document.getElementById("note");
const saveBtn = document.getElementById("saveBtn");
const resetBtn = document.getElementById("resetBtn");

const searchBoxEl = document.getElementById("searchBox");
const tbodyEl = document.getElementById("txnBody");
const emptyStateEl = document.getElementById("emptyState");

const exportBtn = document.getElementById("exportCSV");
const importInput = document.getElementById("importCSV");

// State
let transactions = load();
let editingId = null;

// Set default date to today
dateEl.value = new Date().toISOString().slice(0, 10);

// ----- Storage helpers -----
function load(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  }catch(e){
    console.error("Failed to load storage", e);
    return [];
  }
}
function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

// ----- Utility -----
function formatCurrency(num){
  if (isNaN(num)) return `${CURRENCY}0`;
  return `${CURRENCY}${Number(num).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
function monthKey(dateStr){
  // "2025-08-24" -> "2025-08"
  return dateStr.slice(0, 7);
}
function uid(){
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ----- Render -----
function render(){
  // Filter by month
  const monthFilter = monthFilterEl.value; // "" or "YYYY-MM"
  const q = searchBoxEl.value.trim().toLowerCase();

  let list = [...transactions];
  if (monthFilter){
    list = list.filter(t => monthKey(t.date) === monthFilter);
  }
  if (q){
    list = list.filter(t =>
      (t.note && t.note.toLowerCase().includes(q)) ||
      (t.category && t.category.toLowerCase().includes(q))
    );
  }

  // Sort by date desc
  list.sort((a,b) => b.date.localeCompare(a.date));

  // Totals
  const totals = list.reduce((acc, t) => {
    if (t.type === "income") acc.income += Number(t.amount);
    else acc.expense += Number(t.amount);
    return acc;
  }, { income: 0, expense: 0 });

  totalIncomeEl.textContent = formatCurrency(totals.income);
  totalExpenseEl.textContent = formatCurrency(totals.expense);
  balanceEl.textContent = formatCurrency(totals.income - totals.expense);

  // Table
  tbodyEl.innerHTML = "";
  if (list.length === 0){
    emptyStateEl.style.display = "block";
  } else {
    emptyStateEl.style.display = "none";
    for (const t of list){
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${t.date}</td>
        <td><span class="badge ${t.type}">${t.type}</span></td>
        <td>${t.category}</td>
        <td class="right">${formatCurrency(t.amount)}</td>
        <td>${t.note || ""}</td>
        <td>
          <div class="actions">
            <button class="icon-btn" data-edit="${t.id}" title="Edit">✏️</button>
            <button class="icon-btn" data-del="${t.id}" title="Delete">🗑️</button>
          </div>
        </td>
      `;
      tbodyEl.appendChild(tr);
    }
  }
}

// ----- Form handling -----
formEl.addEventListener("submit", (e) => {
  e.preventDefault();
  const type = typeEl.value;
  const amount = parseFloat(amountEl.value);
  const category = categoryEl.value;
  const date = dateEl.value;
  const note = noteEl.value.trim();

  if (!date || isNaN(amount) || amount <= 0){
    alert("Please enter a valid date and amount.");
    return;
  }

  if (editingId){
    // update
    const idx = transactions.findIndex(t => t.id === editingId);
    if (idx !== -1){
      transactions[idx] = { ...transactions[idx], type, amount, category, date, note };
      save();
    }
    editingId = null;
    formTitleEl.textContent = "Add Transaction";
    saveBtn.textContent = "Save";
  } else {
    // create
    transactions.push({
      id: uid(),
      type, amount, category, date, note
    });
    save();
  }

  formEl.reset();
  dateEl.value = new Date().toISOString().slice(0, 10);
  render();
});

resetBtn.addEventListener("click", () => {
  editingId = null;
  formTitleEl.textContent = "Add Transaction";
  saveBtn.textContent = "Save";
  formEl.reset();
  dateEl.value = new Date().toISOString().slice(0, 10);
});

// ----- Table actions (edit/delete) -----
tbodyEl.addEventListener("click", (e) => {
  const editId = e.target.getAttribute("data-edit");
  const delId  = e.target.getAttribute("data-del");

  if (editId){
    const t = transactions.find(x => x.id === editId);
    if (!t) return;
    editingId = t.id;
    formTitleEl.textContent = "Edit Transaction";
    saveBtn.textContent = "Update";
    typeEl.value = t.type;
    amountEl.value = t.amount;
    categoryEl.value = t.category;
    dateEl.value = t.date;
    noteEl.value = t.note || "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  if (delId){
    const ok = confirm("Delete this transaction?");
    if (!ok) return;
    transactions = transactions.filter(x => x.id !== delId);
    save();
    render();
  }
});

// ----- Filters / search -----
monthFilterEl.addEventListener("change", render);
clearFilterBtn.addEventListener("click", () => {
  monthFilterEl.value = "";
  render();
});
searchBoxEl.addEventListener("input", () => {
  // small debounce
  clearTimeout(searchBoxEl._t);
  searchBoxEl._t = setTimeout(render, 150);
});

// ----- CSV export/import -----
exportBtn.addEventListener("click", () => {
  if (transactions.length === 0) { alert("No data to export."); return; }
  const header = ["id","type","amount","category","date","note"];
  const rows = transactions.map(t => [
    t.id, t.type, t.amount, t.category, t.date, (t.note || "").replaceAll('"','""')
  ]);
  const csv = [header, ...rows].map(r => r.map(x => `"${x}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const ts = new Date().toISOString().slice(0,10).replaceAll("-","");
  a.download = `transactions_${ts}.csv`;
  a.click();
});

importInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  try{
    const lines = text.split(/\r?\n/).filter(Boolean);
    const [hdr, ...rows] = lines;
    const header = hdr.split(",").map(x => x.replaceAll('"','').trim());
    const req = ["id","type","amount","category","date","note"];
    const ok = req.every((k,i) => (header[i]||"").toLowerCase() === k);
    if (!ok) throw new Error("CSV header mismatch");
    const parsed = rows.map(line => {
      const cols = line.match(/("([^"]|"")*"|[^,]+)/g).map(x => x.replace(/^"|"$/g,'').replaceAll('""','"'));
      return {
        id: cols[0] || uid(),
        type: cols[1],
        amount: Number(cols[2] || 0),
        category: cols[3] || "Other",
        date: cols[4] || new Date().toISOString().slice(0,10),
        note: cols[5] || ""
      };
    });
    // merge by id (update existing or append)
    const map = new Map(transactions.map(t => [t.id, t]));
    for (const t of parsed){
      map.set(t.id, t);
    }
    transactions = Array.from(map.values());
    save();
    render();
    alert("Import complete!");
  }catch(err){
    console.error(err);
    alert("Import failed. Make sure the CSV was exported by this app.");
  }finally{
    importInput.value = "";
  }
});

// Initial render
render();
