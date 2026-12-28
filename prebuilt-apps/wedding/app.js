/* =========================================================
   PROJECT MANAGEMENT
   APP.JS
========================================================= */


/* =========================================================
   DATA
========================================================= */

let appData = {
    clients: [],
    projects: [],
    vendors: [],
    payments: [],
    vendorPayments: [],
    schedules: [],
    invoices: [],
    checklists: [],
    packages: [],
    decorations: [],
    additionalCatalog: [],
    bankAccounts: [],
    documentSettings: null,
    expenseCategories: [],
    expenses: [],
    vendorCatalog: []
};

let databaseDataBound = false;
const ID_NUMBER_FORMATTER = new Intl.NumberFormat("id-ID");
const ID_SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
});

let currentVendorHistoryId = null;
let currentProjectHistoryId = null;
let currentProjectHistoryTab = "expenses";
let lockedExpenseProjectId = "";
let currentProjectVendorListId = "";


async function bindSupabaseData() {
    if (databaseDataBound) return appData;

    if (typeof window.waitForDatabaseReady !== "function") {
        throw new Error("database.js belum dimuat sebelum app.js.");
    }

    const databaseData = await window.waitForDatabaseReady();
    if (!databaseData || typeof databaseData !== "object") {
        throw new Error("Data Supabase tidak dapat dimuat.");
    }

    appData = databaseData;
    databaseDataBound = true;
    window.appData = appData;
    return appData;
}

function initializeWithDatabase(callback) {
    return bindSupabaseData()
        .then(() => callback())
        .catch(error => {
            console.error("Aplikasi tidak dapat diinisialisasi:", error);
        });
}

const pendingListRenders = new Map();
function scheduleListRender(key, callback, delay = 90) {
    window.clearTimeout(pendingListRenders.get(key));
    pendingListRenders.set(key, window.setTimeout(() => {
        pendingListRenders.delete(key);
        callback();
    }, delay));
}


/* =========================================================
   NAVIGATION
========================================================= */

function showPage(pageId) {
    const pages = document.querySelectorAll(".page");
    const menuItems = document.querySelectorAll(".menu-item");

    /* Hide all pages */
    pages.forEach(page => {
        page.classList.remove("active");
    });

    /* Remove active menu */
    menuItems.forEach(item => {
        item.classList.remove("active");
    });

    /* Show selected page */
    const selectedPage = document.getElementById(pageId);
    if (!selectedPage) return;

    selectedPage.classList.add("active");

    /* Active menu */
    const selectedMenu = document.querySelector(
        `.sidebar-menu .menu-item[onclick="showPage('${pageId}')"]`
    );
    if (selectedMenu) {
        selectedMenu.classList.add("active");
    }

    /* Update header */
    updatePageHeader(pageId);

    if (pageId === "dashboard") {
        updateDashboard();
        renderUpcomingSchedules();
        renderRecentPayments();
    } else if (pageId === "clients") {
        renderClients();
    } else if (pageId === "projects") {
        renderProjects();
    } else if (pageId === "payments") {
        renderPayments();
        updatePaymentSummary();
    } else if (pageId === "vendors") {
        renderVendors();
    } else if (pageId === "settings") {
        renderPackages();
    }

    /* Update URL hash */
    const currentHash = window.location.hash.replace("#", "").trim();
    if (currentHash !== pageId) {
        history.replaceState(
            null,
            "",
            `#${pageId}`
        );
    }
}


/* =========================================================
   PAGE HEADER
========================================================= */

const pageInfo = {
payments: {
    title: "Pembayaran",
    subtitle: "Kelola DP, cicilan, dan pelunasan klien"
},
    dashboard: {
        title: "Dashboard",
        subtitle: "Ringkasan seluruh proyek kamu"
    },

    clients: {
        title: "Data Klien",
        subtitle: "Kelola seluruh data klien dan pelanggan"
    },

    projects: {
        title: "Proyek",
        subtitle: "Kelola proyek dan pekerjaan klien"
    },

    vendors: {
        title: "Vendor",
        subtitle: "Kelola vendor yang terlibat dalam proyek"
    },

    expenses: {
        title: "Pengeluaran",
        subtitle: "Catat biaya umum dan biaya setiap proyek"
    },

    invoices: {
        title: "Invoice",
        subtitle: "Kelola invoice dan tagihan klien"
    },

    schedules: {
        title: "Jadwal",
        subtitle: "Survey, fitting, technical meeting, dan agenda lainnya"
    },

    checklist: {
        title: "Checklist",
        subtitle: "Pantau pekerjaan yang harus diselesaikan"
    },

    settings: {
        title: "Setting",
        subtitle: "Kelola layanan, vendor, dan rekening pembayaran"
    }

};


function updatePageHeader(pageId) {

    const info = pageInfo[pageId];

    if (!info) return;


    const title =
        document.getElementById("pageTitle");

    const subtitle =
        document.getElementById("pageSubtitle");


    if (title) {

        title.textContent = info.title;

    }

    if (subtitle) {

        subtitle.textContent = info.subtitle;

    }

}


/* =========================================================
   PACKAGE MANAGEMENT
========================================================= */

function openPackageModal(packageId = null) {
    const modal = document.getElementById("packageModal");
    const form = document.getElementById("packageForm");
    if (!modal || !form) return;

    form.reset();
    document.getElementById("packageId").value = "";

    if (packageId) {
        const packageItem = appData.packages.find(item => item.id === packageId);
        if (!packageItem) return;

        document.getElementById("packageModalTitle").textContent = "Edit Paket";
        document.getElementById("packageId").value = packageItem.id;
        document.getElementById("packageName").value = packageItem.name || "";
        setCurrencyInputValue("packagePrice", packageItem.price);
        document.getElementById("packageCapacity").value = packageItem.capacity || "";
        document.getElementById("packageDescription").value = packageItem.description || "";
        document.getElementById("packageServices").value = (packageItem.services || []).join("\n");
    } else {
        document.getElementById("packageModalTitle").textContent = "Tambah Paket";
    }

    modal.classList.add("show");
}

function closePackageModal() {
    const modal = document.getElementById("packageModal");
    if (modal) modal.classList.remove("show");
}

function savePackage(event) {
    event.preventDefault();

    const id = document.getElementById("packageId").value;
    const packageData = {
        id: id || `package_${Date.now()}`,
        name: document.getElementById("packageName").value.trim(),
        price: getCurrencyInputValue("packagePrice"),
        capacity: Number(document.getElementById("packageCapacity").value) || 0,
        description: document.getElementById("packageDescription").value.trim(),
        services: document.getElementById("packageServices").value
            .split("\n")
            .map(service => service.trim())
            .filter(Boolean)
    };

    const existingIndex = appData.packages.findIndex(item => item.id === id);
    if (existingIndex >= 0) {
        appData.packages[existingIndex] = packageData;
    } else {
        appData.packages.push(packageData);
    }

    window.savePackages(appData.packages);
    renderPackages();
    closePackageModal();
}

function deletePackage(packageId) {
    const packageItem = appData.packages.find(item => item.id === packageId);
    if (!packageItem || !confirm(`Hapus paket "${packageItem.name}"?`)) return;

    appData.packages = appData.packages.filter(item => item.id !== packageId);
    window.savePackages(appData.packages);
    renderPackages();
}

function renderPackages() {
    const grid = document.getElementById("packagesGrid");
    const emptyState = document.getElementById("packagesEmpty");
    const count = document.getElementById("packageCount");
    const search = (document.getElementById("packageSearch")?.value || "").toLowerCase().trim();
    if (!grid || !emptyState || !count) return;

    const packages = appData.packages.filter(packageItem => {
        const servicesText = (packageItem.services || []).join(" ");
        const searchable = `${packageItem.name || ""} ${packageItem.description || ""} ${servicesText}`.toLowerCase();
        return searchable.includes(search);
    });

    count.textContent = `${packages.length} paket`;
    grid.innerHTML = packages.map(packageItem => `
        <article class="package-card">
            <div class="package-card-top">
                <div>
                    <span class="package-label">PAKET LAYANAN</span>
                    <h3>${escapeHTML(packageItem.name)}</h3>
                </div>
                <div class="table-actions">
                    <button class="action-button" type="button" onclick="openPackageModal('${packageItem.id}')">Edit</button>
                    <button class="action-button delete" type="button" onclick="deletePackage('${packageItem.id}')">Hapus</button>
                </div>
            </div>
            <strong class="package-price">${formatRupiah(packageItem.price)}</strong>
            <p class="package-description">${escapeHTML(packageItem.description || "Paket layanan untuk kebutuhan acara kamu.")}</p>
            ${packageItem.capacity ? `<span class="package-capacity">Hingga ${packageItem.capacity} tamu</span>` : ""}
            <ul class="package-services">${(packageItem.services || []).map(service => `<li>${escapeHTML(service)}</li>`).join("")}</ul>
        </article>
    `).join("");

    emptyState.style.display = packages.length ? "none" : "flex";
}


/* =========================================================
   VENDOR COST MANAGEMENT
========================================================= */

function updateVendorProjectDropdown(selectedProject = "") {
    const select = document.getElementById("vendorProject");
    if (!select) return;

    select.innerHTML = `<option value="">Pilih Proyek</option>`;
    appData.projects.forEach(project => {
        const option = document.createElement("option");
        option.value = project.id;
        option.textContent = project.name;
        select.appendChild(option);
    });
    select.value = selectedProject;
}

function openVendorModal(vendorId = null) {
    const modal = document.getElementById("vendorModal");
    const form = document.getElementById("vendorForm");
    if (!modal || !form) return;

    form.reset();
    document.getElementById("vendorId").value = "";
    updateVendorProjectDropdown();

    if (vendorId) {
        const vendor = appData.vendors.find(item => item.id === vendorId);
        if (!vendor) return;

        document.getElementById("vendorModalTitle").textContent = "Edit Vendor";
        document.getElementById("vendorId").value = vendor.id;
        document.getElementById("vendorName").value = vendor.name || "";
        updateVendorProjectDropdown(vendor.projectId || "");
        setCurrencyInputValue("vendorCost", vendor.cost);
        document.getElementById("vendorNotes").value = vendor.notes || "";
    } else {
        document.getElementById("vendorModalTitle").textContent = "Tambah Vendor";
    }

    modal.classList.add("show");
}

function closeVendorModal() {
    const modal = document.getElementById("vendorModal");
    if (modal) modal.classList.remove("show");
    closeProjectSelects();
}

function saveVendor(event) {
    event.preventDefault();

    const id = document.getElementById("vendorId").value;
    const existingVendor = appData.vendors.find(item => item.id === id);
    const vendorData = {
        id: id || `vendor_${Date.now()}`,
        name: document.getElementById("vendorName").value.trim(),
        projectId: document.getElementById("vendorProject").value,
        cost: getCurrencyInputValue("vendorCost"),
        dp: existingVendor?.dp || 0,
        settlement: existingVendor?.settlement || 0,
        notes: document.getElementById("vendorNotes").value.trim()
    };

    const existingIndex = appData.vendors.findIndex(item => item.id === id);
    if (existingIndex >= 0) {
        appData.vendors[existingIndex] = vendorData;
    } else {
        appData.vendors.push(vendorData);
    }

    window.saveVendors(appData.vendors);
    renderVendors();
    updateDashboard();
    closeVendorModal();
}

function deleteVendor(vendorId) {
    const vendor = appData.vendors.find(item => item.id === vendorId);
    if (!vendor || !confirm(`Hapus vendor "${vendor.name}"?`)) return;

    appData.vendors = appData.vendors.filter(item => item.id !== vendorId);
    appData.vendorPayments = appData.vendorPayments.filter(item => item.vendorId !== vendorId);
    const savePromise = window.saveVendors(appData.vendors);
    renderVendors();
    if (currentProjectVendorListId) renderProjectVendorList();
    updateDashboard();
    return savePromise;
}

function renderVendors() {
    const tableBody = document.getElementById("vendorsTableBody");
    const emptyState = document.getElementById("vendorsEmpty");
    if (!tableBody || !emptyState) return;

    let totalCost = 0;
    let totalRemaining = 0;

    tableBody.innerHTML = appData.vendors.map(vendor => {
        const ledgerPaid = appData.vendorPayments
            .filter(payment => payment.vendorId === vendor.id)
            .reduce((total, payment) => total + (Number(payment.amount) || 0), 0);
      const paid =
    ledgerPaid +
    (Number(vendor.dp) || 0) +
    (Number(vendor.settlement) || 0);
        const remaining = Math.max((Number(vendor.cost) || 0) - paid, 0);
        const project = appData.projects.find(item => item.id === vendor.projectId);
        totalCost += Number(vendor.cost) || 0;
        totalRemaining += remaining;

        return `
            <tr>
                <td><strong>${escapeHTML(vendor.name)}</strong><span class="client-sub">${escapeHTML(vendor.notes || "Vendor proyek")}</span></td>
                <td>${escapeHTML(project?.name || "Proyek tidak ditemukan")}</td>
                <td>${formatRupiah(vendor.cost)}</td>
                <td>${formatRupiah(paid)}</td>
                <td>${formatRupiah(remaining)}</td>
                <td><div class="table-actions"><button class="action-button" type="button" onclick="openVendorModal('${vendor.id}')">Edit</button><button class="action-button" type="button" onclick="openVendorPaymentModal('${vendor.id}')">Bayar</button><button class="action-button" type="button" onclick="openVendorHistoryModal('${vendor.id}')">Riwayat</button><button class="action-button delete" type="button" onclick="deleteVendor('${vendor.id}')">Hapus</button></div></td>
            </tr>
        `;
    }).join("");

    document.getElementById("totalVendors").textContent = appData.vendors.length;
    document.getElementById("totalVendorCost").textContent = formatRupiah(totalCost);
    document.getElementById("totalVendorRemaining").textContent = formatRupiah(totalRemaining);
    emptyState.style.display = appData.vendors.length ? "none" : "flex";
}

function openVendorHistoryModal(vendorId) {
    const vendor = appData.vendors.find(item => item.id === vendorId);
    const modal = document.getElementById("vendorHistoryModal");
    if (!vendor || !modal) return;

    currentVendorHistoryId = vendorId;
    document.getElementById("vendorHistoryTitle").textContent = `Riwayat ${vendor.name}`;
    renderVendorHistory(vendorId);
    modal.classList.add("show");
}

function closeVendorHistoryModal() {
    const modal = document.getElementById("vendorHistoryModal");
    if (modal) modal.classList.remove("show");
    currentVendorHistoryId = null;
}

function renderVendorHistory(vendorId) {
    const tableBody = document.getElementById("vendorHistoryTableBody");
    const emptyState = document.getElementById("vendorHistoryEmpty");
    if (!tableBody || !emptyState) return;

    const payments = appData.vendorPayments
        .filter(payment => payment.vendorId === vendorId)
        .slice()
        .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    tableBody.innerHTML = payments
        .map(payment => {
            const proof = payment.proof?.data
                ? (payment.proof.data.startsWith("data:image/")
                    ? `<a href="${payment.proof.data}" download="${escapeHTML(payment.proof.name || "bukti-pembayaran.jpg")}" target="_blank" rel="noopener"><img class="proof-thumbnail" src="${payment.proof.data}" alt="Bukti pembayaran"></a>`
                    : `<a class="proof-link" href="${payment.proof.data}" download="${escapeHTML(payment.proof.name || "bukti-pembayaran")}" target="_blank" rel="noopener">Download bukti</a>`)
                : "-";
            return `
                <tr>
                    <td>${formatDate(payment.date)}</td>
                    <td><span class="status-badge proses">${escapeHTML(payment.type || "-")}</span></td>
                    <td class="payment-value">${formatRupiah(payment.amount)}</td>
                    <td>${escapeHTML(payment.method || "-")}</td>
                    <td>${proof}</td>
                    <td><div class="table-actions"><button class="action-button" type="button" onclick="editVendorPayment('${payment.id}')">Edit</button><button class="action-button delete" type="button" onclick="deleteVendorPayment('${payment.id}')">Hapus</button></div></td>
                </tr>
            `;
        }).join("");

    emptyState.style.display = payments.length ? "none" : "flex";
}

function deleteVendorPayment(paymentId) {
    if (!confirm("Hapus transaksi pembayaran vendor ini?")) return;
    appData.vendorPayments = appData.vendorPayments.filter(item => item.id !== paymentId);
    const savePromise = window.saveVendorPayments(appData.vendorPayments);
    renderVendors();
    if (currentProjectVendorListId) renderProjectVendorList();
    renderVendorPaymentsPage();
    updateDashboard();
    if (currentVendorHistoryId) renderVendorHistory(currentVendorHistoryId);
    if (currentProjectHistoryId && currentProjectHistoryTab === "vendorPayments") renderProjectVendorPaymentHistory(currentProjectHistoryId);
    return savePromise;
}

let financeFilterMode = "all";
let currentFinanceDetailType = "";
let currentFinanceDetailGroup = "all";

function getFinanceTransactions() {
    const income = appData.payments.map(payment => {
        const project = appData.projects.find(item => item.id === payment.projectId);
        const client = appData.clients.find(item => item.id === project?.clientId);
        return { date: payment.date || "", type: payment.type || "Pembayaran Customer", amount: Number(payment.amount) || 0, project: project?.name || "-", party: client?.name || "Customer", direction: "income", source: "client", group: "customer_income", proof: payment.proof?.name || "" };
    });
    const vendorPayments = appData.vendorPayments.map(payment => {
        const vendor = appData.vendors.find(item => item.id === payment.vendorId);
        const project = appData.projects.find(item => item.id === vendor?.projectId);
        return { date: payment.date || "", type: payment.type || "Pembayaran Vendor", amount: Number(payment.amount) || 0, project: project?.name || "-", party: vendor?.name || "Vendor", direction: "expense", source: "vendor", group: "operational_vendor", proof: payment.proof?.name || "" };
    });
    const directExpenses = appData.expenses.map(expense => {
        const project = appData.projects.find(item => item.id === expense.projectId);
        return { date: expense.date || "", type: expense.categoryName || "Tanpa kategori", amount: Number(expense.amount) || 0, project: project?.name || (expense.projectId ? "Proyek tidak ditemukan" : "Pengeluaran umum"), party: expense.description || "Pengeluaran", direction: "expense", source: "expense", group: expense.projectId ? "operational_project" : "non_operational", proof: expense.proof?.name || "" };
    });
    const refunds = appData.projects
        .filter(project => project.cancellation?.refundDate && Number(project.cancellation?.refundAmount) > 0)
        .map(project => {
            const client = appData.clients.find(item => item.id === project.clientId);
            return { date: project.cancellation.refundDate, type: "Pengembalian dana klien", amount: Number(project.cancellation.refundAmount) || 0, project: project.name || "-", party: client?.name || "Customer", direction: "expense", source: "refund", group: "client_refund", proof: "" };
        });
    const vendorCancellations = appData.vendors
        .filter(vendor => ["vendor_refund", "wo_payment"].includes(vendor.cancellation?.mode) && Number(vendor.cancellation?.amount) > 0)
        .map(vendor => {
            const project = getVendorProject(vendor);
            const isRefund = vendor.cancellation.mode === "vendor_refund";
            return {
                date: vendor.cancellation.date || vendor.updatedAt?.slice(0, 10) || vendor.createdAt?.slice(0, 10) || getLocalDateKey(),
                type: isRefund ? "Pengembalian dana dari vendor" : "Denda dibayar ke vendor",
                amount: Number(vendor.cancellation.amount) || 0,
                project: project?.name || "-",
                party: vendor.name || "Vendor",
                direction: isRefund ? "income" : "expense",
                source: isRefund ? "vendor_refund" : "vendor_penalty",
                group: isRefund ? "vendor_refund" : "vendor_penalty",
                proof: ""
            };
        });
    return [...income, ...vendorPayments, ...directExpenses, ...refunds, ...vendorCancellations].filter(item => item.date && item.amount > 0);
}

const FINANCE_MONTH_NAMES = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function getFinanceYearValue() {
    const value = String(document.getElementById("financeYear")?.value || "").trim();
    return /^\d{4}$/.test(value) ? value : String(new Date().getFullYear());
}

function getFinanceMonthRange() {
    const fromValue = Number(document.getElementById("financeMonthFrom")?.value) || 0;
    const toValue = Number(document.getElementById("financeMonthTo")?.value) || 0;
    return { from: fromValue || 1, to: toValue || 12, hasFrom: Boolean(fromValue), hasTo: Boolean(toValue) };
}

function updateFinanceMonthRange(changedField) {
    const fromInput = document.getElementById("financeMonthFrom");
    const toInput = document.getElementById("financeMonthTo");
    const from = Number(fromInput?.value) || 0;
    const to = Number(toInput?.value) || 0;
    if (from && to && from > to) {
        if (changedField === "from" && toInput) toInput.value = String(from);
        else if (fromInput) fromInput.value = String(to);
    }
    setFinanceFilterMode("year");
}

function getFilteredFinanceTransactions() {
    const year = getFinanceYearValue();
    const monthRange = getFinanceMonthRange();
    const start = document.getElementById("financeStart")?.value || "";
    const end = document.getElementById("financeEnd")?.value || "";
    return getFinanceTransactions().filter(transaction => {
        if (financeFilterMode === "year") {
            const month = Number(transaction.date.slice(5, 7));
            return transaction.date.startsWith(`${year}-`) && month >= monthRange.from && month <= monthRange.to;
        }
        if (financeFilterMode === "range") return (!start || transaction.date >= start) && (!end || transaction.date <= end);
        return true;
    });
}

function populateFinanceYears() {
    const yearInput = document.getElementById("financeYear");
    if (yearInput && !yearInput.value) yearInput.value = String(new Date().getFullYear());
}

function setFinanceFilterMode(mode) {
    financeFilterMode = ["year", "range"].includes(mode) ? mode : "all";
    document.querySelectorAll("[data-finance-mode]").forEach(button => {
        const active = button.dataset.financeMode === financeFilterMode;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
    });
    const yearField = document.getElementById("financeYearField");
    const rangeFields = document.getElementById("financeRangeFields");
    if (yearField) yearField.hidden = financeFilterMode !== "year";
    if (rangeFields) rangeFields.hidden = financeFilterMode !== "range";
    renderFinanceReport();
}

function getFinanceChartBuckets(transactions) {
    const year = getFinanceYearValue();
    const monthRange = getFinanceMonthRange();
    const start = document.getElementById("financeStart")?.value || "";
    const end = document.getElementById("financeEnd")?.value || "";
    let buckets = [];

    if (financeFilterMode === "year") {
        buckets = Array.from({ length: monthRange.to - monthRange.from + 1 }, (_, index) => {
            const month = monthRange.from + index;
            const key = `${year}-${String(month).padStart(2, "0")}`;
            return { key, label: FINANCE_MONTH_NAMES[month - 1] };
        });
    } else if (financeFilterMode === "range" && start && end && start <= end) {
        const [startYear, startMonth, startDay] = start.split("-").map(Number);
        const [endYear, endMonth, endDay] = end.split("-").map(Number);
        const cursor = new Date(startYear, startMonth - 1, startDay);
        const lastDate = new Date(endYear, endMonth - 1, endDay);
        while (cursor <= lastDate) {
            const key = getLocalDateKey(cursor);
            const crossesYear = startYear !== endYear;
            buckets.push({ key, label: cursor.toLocaleDateString("id-ID", { day: "2-digit", month: "short", ...(crossesYear ? { year: "2-digit" } : {}) }) });
            cursor.setDate(cursor.getDate() + 1);
        }
    } else {
        const keys = [...new Set(transactions.map(item => item.date).filter(Boolean))].sort();
        buckets = keys.map(key => {
            const [dateYear, dateMonth, dateDay] = key.split("-").map(Number);
            const date = new Date(dateYear, dateMonth - 1, dateDay);
            return { key, label: date.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "2-digit" }) };
        });
    }

    if (!buckets.length) {
        const key = financeFilterMode === "year" ? `${year}-01` : getLocalDateKey();
        buckets = [{ key, label: financeFilterMode === "year" ? "Januari" : formatDate(key) }];
    }

    const totals = new Map(buckets.map(bucket => [bucket.key, { ...bucket, income: 0, expense: 0, net: 0 }]));
    transactions.forEach(transaction => {
        const key = financeFilterMode === "year" ? transaction.date.slice(0, 7) : transaction.date;
        const bucket = totals.get(key);
        if (bucket) bucket[transaction.direction] += transaction.amount;
    });
    return [...totals.values()].map(bucket => ({ ...bucket, net: bucket.income - bucket.expense }));
}

function formatFinanceAxisValue(value) {
    const absolute = Math.abs(value);
    const sign = value < 0 ? "−" : "";
    if (absolute >= 1000000000) return `${sign}Rp${(absolute / 1000000000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} M`;
    if (absolute >= 1000000) return `${sign}Rp${(absolute / 1000000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
    if (absolute >= 1000) return `${sign}Rp${(absolute / 1000).toLocaleString("id-ID", { maximumFractionDigits: 0 })} rb`;
    return `${sign}Rp${absolute.toLocaleString("id-ID")}`;
}

function renderFinanceTrendChart(transactions, availableWidth = 0) {
    const buckets = getFinanceChartBuckets(transactions);
    const compactChart = typeof window !== "undefined" && window.matchMedia("(max-width: 560px)").matches;
    const pointSpacing = buckets.length > 45 ? 36 : buckets.length > 16 ? 40 : 72;
    const width = compactChart
        ? Math.max(260, Number(availableWidth) || 0)
        : Math.max(820, Number(availableWidth) || 0, 110 + Math.max(buckets.length - 1, 1) * pointSpacing);
    const height = compactChart ? 248 : 350;
    const padding = compactChart
        ? { top: 22, right: 10, bottom: 48, left: 52 }
        : { top: 28, right: 32, bottom: 72, left: 78 };
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    const values = buckets.flatMap(bucket => [bucket.income, bucket.expense, bucket.net]);
    let maxValue = Math.max(0, ...values);
    let minValue = Math.min(0, ...values);
    if (maxValue === minValue) maxValue = minValue + 1;
    const paddingValue = (maxValue - minValue) * .12;
    maxValue += paddingValue;
    if (minValue < 0) minValue -= paddingValue;
    const valueRange = maxValue - minValue || 1;
    const xFor = index => buckets.length === 1 ? padding.left + plotWidth / 2 : padding.left + (index / (buckets.length - 1)) * plotWidth;
    const yFor = value => padding.top + ((maxValue - value) / valueRange) * plotHeight;
    const zeroY = yFor(0);
    const pointSets = {
        income: buckets.map((bucket, index) => ({ x: xFor(index), y: yFor(bucket.income), value: bucket.income, label: bucket.label })),
        expense: buckets.map((bucket, index) => ({ x: xFor(index), y: yFor(bucket.expense), value: bucket.expense, label: bucket.label })),
        net: buckets.map((bucket, index) => ({ x: xFor(index), y: yFor(bucket.net), value: bucket.net, label: bucket.label }))
    };
    const linePoints = points => points.length === 1
        ? [{ ...points[0], x: points[0].x - 28 }, { ...points[0], x: points[0].x + 28 }]
        : points;
    const makeLine = points => linePoints(points).map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
    const makeArea = points => {
        const plotPoints = linePoints(points);
        return `M${plotPoints[0].x.toFixed(1)},${zeroY.toFixed(1)} ${plotPoints.map(point => `L${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ")} L${plotPoints[plotPoints.length - 1].x.toFixed(1)},${zeroY.toFixed(1)} Z`;
    };
    const ticks = Array.from({ length: 6 }, (_, index) => maxValue - (index / 5) * valueRange);
    const grid = ticks.map(value => {
        const y = yFor(value);
        return `<g class="finance-axis-row"><line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}"/><text x="${padding.left - 12}" y="${y + 3}" text-anchor="end">${escapeHTML(formatFinanceAxisValue(value))}</text></g>`;
    }).join("");
    const labelStep = compactChart ? Math.max(1, Math.ceil(buckets.length / 5)) : 1;
    const labels = buckets.map((bucket, index) => {
        if (compactChart && index !== buckets.length - 1 && index % labelStep !== 0) return "";
        return `<text class="finance-axis-date" x="${xFor(index)}" y="${height - 24}" text-anchor="end" transform="rotate(-38 ${xFor(index)} ${height - 24})">${escapeHTML(bucket.label)}</text>`;
    }).join("");
    const markers = Object.entries(pointSets).map(([series, points]) => points.map((point, index) => {
        const bucket = buckets[index];
        return `<g class="finance-point-group ${series}" data-key="${escapeHTML(bucket.key)}" data-label="${escapeHTML(point.label)}" data-income="${bucket.income}" data-expense="${bucket.expense}" data-net="${bucket.net}" role="button" tabindex="0" aria-label="Lihat rincian arus kas ${escapeHTML(point.label)}" onpointerenter="handleFinanceChartPointerEnter(event)" onpointermove="handleFinanceChartPointerMove(event)" onpointerleave="handleFinanceChartPointerLeave(event)" onclick="openFinanceChartPeriodDetail(event)" onkeydown="handleFinanceChartPointKeydown(event)"><circle class="finance-point-hit" cx="${point.x}" cy="${point.y}" r="${compactChart ? 16 : 11}"/><circle class="finance-point ${series}" cx="${point.x}" cy="${point.y}" r="4"/></g>`;
    }).join("")).join("");
    const valueLabels = ["income", "expense"].map(series => pointSets[series].map(point => point.value ? `<text class="finance-point-value ${series}" x="${point.x}" y="${point.y + (series === "income" ? -11 : 17)}" text-anchor="middle">${escapeHTML(formatFinanceAxisValue(point.value))}</text>` : "").join("")).join("");

    return `<svg class="finance-trend-svg${compactChart ? " compact" : ""}" viewBox="0 0 ${width} ${height}" style="min-width:${width}px" role="img" aria-label="Grafik arus kas berdasarkan periode terpilih">
        <defs>
            <linearGradient id="financeIncomeArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#55a875" stop-opacity=".34"/><stop offset="1" stop-color="#55a875" stop-opacity=".03"/></linearGradient>
            <linearGradient id="financeExpenseArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dd715c" stop-opacity=".3"/><stop offset="1" stop-color="#dd715c" stop-opacity=".03"/></linearGradient>
        </defs>
        ${grid}
        <line class="finance-zero-line" x1="${padding.left}" y1="${zeroY}" x2="${width - padding.right}" y2="${zeroY}"/>
        <path class="finance-area income" d="${makeArea(pointSets.income)}"/>
        <path class="finance-area expense" d="${makeArea(pointSets.expense)}"/>
        <path class="finance-line income" d="${makeLine(pointSets.income)}"/>
        <path class="finance-line expense" d="${makeLine(pointSets.expense)}"/>
        <path class="finance-line net" d="${makeLine(pointSets.net)}"/>
        ${markers}
        ${valueLabels}
        ${labels}
    </svg>`;
}

function getFinanceChartTooltipElement() {
    let tooltip = document.getElementById("financeChartTooltip");
    if (!tooltip) {
        tooltip = document.createElement("div");
        tooltip.id = "financeChartTooltip";
        tooltip.className = "finance-chart-tooltip";
        tooltip.hidden = true;
    }
    if (tooltip.parentElement !== document.body) document.body.appendChild(tooltip);
    return tooltip;
}

function moveFinanceChartTooltip(event) {
    const tooltip = getFinanceChartTooltipElement();
    if (!tooltip || tooltip.hidden) return;
    const tooltipWidth = tooltip.offsetWidth || 190;
    const tooltipHeight = tooltip.offsetHeight || 105;
    const viewportWidth = window.visualViewport?.width || document.documentElement.clientWidth || window.innerWidth;
    const viewportHeight = window.visualViewport?.height || document.documentElement.clientHeight || window.innerHeight;
    const left = Math.max(10, Math.min(event.clientX + 14, viewportWidth - tooltipWidth - 10));
    const preferredTop = event.clientY - tooltipHeight - 14;
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${preferredTop >= 10 ? preferredTop : Math.min(viewportHeight - tooltipHeight - 10, event.clientY + 16)}px`;
}

function showFinanceChartTooltip(event) {
    const tooltip = getFinanceChartTooltipElement();
    const point = event.currentTarget;
    if (!tooltip || !point) return;
    tooltip.innerHTML = `<strong>${escapeHTML(point.dataset.label || "Tanggal")}</strong><span class="income"><i></i>Pemasukan <b>${formatRupiah(point.dataset.income)}</b></span><span class="expense"><i></i>Pengeluaran <b>${formatRupiah(point.dataset.expense)}</b></span><span class="net"><i></i>Bersih <b>${formatRupiah(point.dataset.net)}</b></span>`;
    tooltip.hidden = false;
    moveFinanceChartTooltip(event);
}

function setActiveFinanceChartPoint(point = null) {
    document.querySelectorAll(".finance-point-group.is-active").forEach(item => {
        if (item !== point) item.classList.remove("is-active");
    });
    if (point) point.classList.add("is-active");
}

function handleFinanceChartPointerEnter(event) {
    if (event.pointerType && event.pointerType !== "mouse") return;
    showFinanceChartTooltip(event);
}

function handleFinanceChartPointerMove(event) {
    if (event.pointerType && event.pointerType !== "mouse") return;
    moveFinanceChartTooltip(event);
}

function handleFinanceChartPointerLeave(event) {
    if (event.pointerType && event.pointerType !== "mouse") return;
    hideFinanceChartTooltip();
}

function toggleFinanceChartTooltip(event) {
    event.preventDefault();
    event.stopPropagation();
    const point = event.currentTarget;
    const tooltip = getFinanceChartTooltipElement();
    const wasActive = point?.classList.contains("is-active") && !tooltip.hidden;
    if (wasActive) {
        hideFinanceChartTooltip();
        return;
    }
    setActiveFinanceChartPoint(point);
    showFinanceChartTooltip(event);
}

function getFinanceChartPeriodTitle(periodKey) {
    const parts = String(periodKey || "").split("-").map(Number);
    if (financeFilterMode === "year" && parts.length >= 2 && parts[0] && parts[1]) {
        return new Date(parts[0], parts[1] - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    }
    if (parts.length >= 3 && parts[0] && parts[1] && parts[2]) {
        return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }
    return "Periode terpilih";
}

function getFinanceTransactionsForChartPeriod(periodKey) {
    return getFilteredFinanceTransactions().filter(item => {
        const itemKey = financeFilterMode === "year" ? String(item.date || "").slice(0, 7) : String(item.date || "").slice(0, 10);
        return itemKey === periodKey;
    });
}

function renderFinanceChartPeriodRows(items, direction) {
    if (!items.length) return `<div class="finance-chart-day-empty">Belum ada ${direction === "income" ? "pemasukan" : "pengeluaran"} pada periode ini.</div>`;
    const sign = direction === "income" ? "+" : "−";
    const icon = direction === "income" ? "↓" : "↑";
    return items.map(item => `<article class="finance-chart-day-row ${direction}">
        <span class="finance-chart-day-row-icon" aria-hidden="true">${icon}</span>
        <span class="finance-chart-day-row-copy">
            <strong>${escapeHTML(item.type || "Transaksi")}</strong>
            <small>${escapeHTML(getFinanceReportGroupLabel(item.group))}</small>
            <em>${item.date ? formatDate(item.date) : "Tanggal belum diatur"} · ${escapeHTML(item.party || "-")} · ${escapeHTML(item.project || "-")}</em>
        </span>
        <strong class="finance-chart-day-row-amount">${sign} ${formatRupiah(item.amount)}</strong>
    </article>`).join("");
}

function setDashboardDetailModalMode(mode = "default") {
    const panel = document.querySelector("#dashboardDetailModal > .modal");
    if (!panel) return;
    panel.classList.toggle("finance-chart-day-modal", mode === "finance-chart-day");
}

function openFinanceChartPeriodDetail(event) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    const point = event?.currentTarget;
    const periodKey = point?.dataset.key || "";
    if (!periodKey) return;

    const modal = document.getElementById("dashboardDetailModal");
    const title = document.getElementById("dashboardDetailTitle");
    const subtitle = document.getElementById("dashboardDetailSubtitle");
    const content = document.getElementById("dashboardDetailContent");
    if (!modal || !title || !subtitle || !content) return;

    hideFinanceChartTooltip();
    setActiveFinanceChartPoint(point);
    window.setTimeout(() => point?.classList.remove("is-active"), 260);

    const transactions = getFinanceTransactionsForChartPeriod(periodKey)
        .sort((a, b) => `${a.direction}${a.type}${a.party}`.localeCompare(`${b.direction}${b.type}${b.party}`, "id-ID"));
    const incomeItems = transactions.filter(item => item.direction === "income");
    const expenseItems = transactions.filter(item => item.direction === "expense");
    const incomeTotal = incomeItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const expenseTotal = expenseItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const netTotal = incomeTotal - expenseTotal;
    const periodTitle = getFinanceChartPeriodTitle(periodKey);

    setDashboardDetailModalMode("finance-chart-day");
    title.textContent = "Rincian Arus Kas";
    subtitle.textContent = `${periodTitle} · ${transactions.length} transaksi`;
    content.classList.remove("single-activity-detail", "finance-detail-content");
    content.classList.add("finance-chart-day-detail");
    content.innerHTML = `<div class="finance-chart-day-shell">
        <section class="finance-chart-day-summary">
            <div class="finance-chart-day-date"><span>Periode transaksi</span><strong>${escapeHTML(periodTitle)}</strong></div>
            <div class="finance-chart-day-totals">
                <article class="income"><span>Total Pemasukan</span><strong>${formatRupiah(incomeTotal)}</strong></article>
                <article class="expense"><span>Total Pengeluaran</span><strong>${formatRupiah(expenseTotal)}</strong></article>
                <article class="net ${netTotal < 0 ? "negative" : "positive"}"><span>Total Bersih</span><strong>${formatRupiah(netTotal)}</strong></article>
            </div>
        </section>
        <section class="finance-chart-day-ledger">
            <div class="finance-chart-day-ledger-title"><strong>Rincian transaksi</strong><span>Geser ke bawah untuk melihat seluruh data.</span></div>
            <div class="finance-chart-day-ledger-scroll">
                <section class="finance-chart-day-section income"><header><span>Pemasukan</span><strong>${incomeItems.length} transaksi</strong></header>${renderFinanceChartPeriodRows(incomeItems, "income")}</section>
                <section class="finance-chart-day-section expense"><header><span>Pengeluaran</span><strong>${expenseItems.length} transaksi</strong></header>${renderFinanceChartPeriodRows(expenseItems, "expense")}</section>
            </div>
        </section>
    </div>`;
    modal.classList.add("show");
}

function handleFinanceChartPointKeydown(event) {
    if (event.key !== "Enter" && event.key !== " ") return;
    openFinanceChartPeriodDetail(event);
}

function hideFinanceChartTooltip() {
    const tooltip = document.getElementById("financeChartTooltip");
    if (tooltip) tooltip.hidden = true;
    setActiveFinanceChartPoint();
}

document.addEventListener("click", event => {
    if (!event.target.closest(".finance-point-group, #financeChartTooltip")) hideFinanceChartTooltip();
});

let financeChartResizeTimer = 0;
window.addEventListener("resize", () => {
    window.clearTimeout(financeChartResizeTimer);
    financeChartResizeTimer = window.setTimeout(() => {
        const chart = document.getElementById("financeChart");
        if (chart?.offsetParent) renderFinanceReport();
    }, 160);
});

function renderFinanceReport() {
    populateFinanceYears();
    const transactions = getFilteredFinanceTransactions();
    const income = transactions.filter(item => item.direction === "income").reduce((sum, item) => sum + item.amount, 0);
    const expense = transactions.filter(item => item.direction === "expense").reduce((sum, item) => sum + item.amount, 0);
    const setText = (id, value) => { const element = document.getElementById(id); if (element) element.textContent = formatRupiah(value); };
    setText("financeIncome", income);
    setText("financeExpense", expense);
    setText("financeNet", income - expense);

    const periodLabel = document.getElementById("financePeriodLabel");
    if (periodLabel) periodLabel.textContent = `${getFinanceReportLabel()} · ${transactions.length} transaksi`;
    const chart = document.getElementById("financeChart");
    if (chart) chart.innerHTML = renderFinanceTrendChart(transactions, Math.max(chart.clientWidth - 28, 0));
    const caption = document.getElementById("financeChartCaption");
    if (caption) {
        if (financeFilterMode === "year") {
            const monthRange = getFinanceMonthRange();
            caption.textContent = `${FINANCE_MONTH_NAMES[monthRange.from - 1]} sampai ${FINANCE_MONTH_NAMES[monthRange.to - 1]} · Tahun ${getFinanceYearValue()}.`;
        }
        else if (financeFilterMode === "range") caption.textContent = `Setiap tanggal pada ${getFinanceReportLabel().toLowerCase()}.`;
        else caption.textContent = "Seluruh tanggal transaksi, diurutkan dari tanggal paling awal hingga terbaru.";
    }
}

function openFinanceDetail(type, requestedGroup = "all") {
    const modal = document.getElementById("dashboardDetailModal");
    const title = document.getElementById("dashboardDetailTitle");
    const subtitle = document.getElementById("dashboardDetailSubtitle");
    const content = document.getElementById("dashboardDetailContent");
    if (!modal || !title || !subtitle || !content) return;
    setDashboardDetailModalMode();

    const transactions = getFilteredFinanceTransactions();
    const income = transactions.filter(item => item.direction === "income");
    const expenses = transactions.filter(item => item.direction === "expense");
    const incomeTotal = income.reduce((sum, item) => sum + item.amount, 0);
    const expenseTotal = expenses.reduce((sum, item) => sum + item.amount, 0);
    const net = incomeTotal - expenseTotal;
    const count = type === "income" ? income.length : type === "expense" ? expenses.length : transactions.length;
    const groupDefinitions = type === "income" ? [
        { key: "customer_income", tab: "Pemasukan Customer", title: "Pemasukan Customer", note: "Pembayaran yang diterima dari klien.", tone: "income" },
        { key: "vendor_refund", tab: "Refund Vendor", title: "Pengembalian Dana Vendor", note: "Uang yang dikembalikan vendor kepada WO.", tone: "income" }
    ] : [
        { key: "operational_project", tab: "Operasional Proyek", title: "Operasional · Pengeluaran Proyek", note: "Pengeluaran yang memilih proyek tertentu.", tone: "expense" },
        { key: "operational_vendor", tab: "Pembayaran Vendor", title: "Operasional · Pembayaran Vendor", note: "Pembayaran dan penyelesaian kepada vendor.", tone: "expense" },
        { key: "non_operational", tab: "Non-operasional", title: "Non-operasional · Pengeluaran Umum", note: "Pengeluaran tanpa proyek atau pengeluaran umum.", tone: "expense" },
        { key: "client_refund", tab: "Refund Klien", title: "Penyesuaian · Refund Klien", note: "Dana yang dikembalikan kepada klien.", tone: "expense" },
        { key: "vendor_penalty", tab: "Denda Vendor", title: "Penyesuaian · Denda Vendor", note: "Denda atau penyelesaian yang dibayarkan WO kepada vendor.", tone: "expense" }
    ];

    content.classList.remove("single-activity-detail", "finance-detail-content", "finance-chart-day-detail");
    content.classList.add("finance-detail-content");
    title.textContent = type === "income" ? "Rincian Total Pemasukan" : type === "expense" ? "Rincian Total Pengeluaran" : "Rincian Total Bersih";
    subtitle.textContent = `${getFinanceReportLabel()} · ${count} transaksi`;

    if (type === "net") {
        currentFinanceDetailType = "net";
        currentFinanceDetailGroup = "all";
        content.innerHTML = `<section class="finance-net-detail">
            <div class="finance-net-detail-card income"><span>Total Pemasukan</span><strong>${formatRupiah(incomeTotal)}</strong></div>
            <span class="finance-net-operator">−</span>
            <div class="finance-net-detail-card expense"><span>Total Pengeluaran</span><strong>${formatRupiah(expenseTotal)}</strong></div>
            <span class="finance-net-operator">=</span>
            <div class="finance-net-detail-card net ${net < 0 ? "negative" : "positive"}"><span>Total Bersih</span><strong>${formatRupiah(net)}</strong></div>
        </section>`;
        modal.classList.add("show");
        return;
    }

    if (currentFinanceDetailType !== type) currentFinanceDetailGroup = "all";
    currentFinanceDetailType = type;
    currentFinanceDetailGroup = requestedGroup === "all" || groupDefinitions.some(group => group.key === requestedGroup)
        ? requestedGroup
        : "all";

    const direction = type === "income" ? "income" : "expense";
    const activeDefinition = groupDefinitions.find(group => group.key === currentFinanceDetailGroup);
    const items = transactions
        .filter(item => item.direction === direction && (currentFinanceDetailGroup === "all" || item.group === currentFinanceDetailGroup))
        .sort((a, b) => `${b.date}${b.type}`.localeCompare(`${a.date}${a.type}`));
    const total = items.reduce((sum, item) => sum + item.amount, 0);
    const activeTitle = activeDefinition?.title || (type === "income" ? "Semua Pemasukan" : "Semua Pengeluaran");
    const activeNote = activeDefinition?.note || (type === "income" ? "Seluruh pemasukan pada periode terpilih." : "Seluruh pengeluaran pada periode terpilih.");
    const rows = items.length ? items.map(item => `<div class="finance-ledger-row">
        <span><strong>${escapeHTML(item.type)}</strong><small>${item.date ? formatDate(item.date) : "Tanggal belum diatur"} · ${escapeHTML(item.party || "-")} · ${escapeHTML(item.project || "-")}</small></span>
        <strong class="${direction}">${direction === "income" ? "+" : "−"} ${formatRupiah(item.amount)}</strong>
    </div>`).join("") : `<div class="finance-ledger-empty">Belum ada transaksi pada kategori ini.</div>`;
    const tabs = [{ key: "all", tab: "Semua" }, ...groupDefinitions].map(group => {
        const isActive = group.key === currentFinanceDetailGroup;
        return `<button type="button" role="tab" aria-selected="${isActive}" class="${isActive ? "active" : ""}" onclick="switchFinanceDetailGroup('${group.key}')">${escapeHTML(group.tab)}</button>`;
    }).join("");

    subtitle.textContent = `${getFinanceReportLabel()} · ${items.length} transaksi`;
    content.innerHTML = `<div class="finance-detail-tabs" role="tablist" aria-label="Kelompok rincian ${type === "income" ? "pemasukan" : "pengeluaran"}">${tabs}</div>
        <section class="finance-detail-group ${direction}">
            <header><span><strong>${escapeHTML(activeTitle)}</strong><small>${escapeHTML(activeNote)} · ${items.length} transaksi</small></span><strong>${formatRupiah(total)}</strong></header>
            <div class="finance-ledger-list">${rows}</div>
        </section>`;
    modal.classList.add("show");
}

function switchFinanceDetailGroup(groupKey) {
    if (currentFinanceDetailType !== "income" && currentFinanceDetailType !== "expense") return;
    openFinanceDetail(currentFinanceDetailType, groupKey);
}

function clearFinanceDates() {
    const start = document.getElementById("financeStart");
    const end = document.getElementById("financeEnd");
    if (start) start.value = "";
    if (end) end.value = "";
    setFinanceFilterMode("all");
}

const FINANCE_REPORT_GROUPS = [
    { key: "customer_income", label: "Pemasukan Customer", shortLabel: "Customer", direction: "income" },
    { key: "vendor_refund", label: "Pemasukan - Refund Vendor", shortLabel: "Refund Vendor", direction: "income" },
    { key: "operational_project", label: "Pengeluaran Operasional - Proyek", shortLabel: "Operasional Proyek", direction: "expense" },
    { key: "operational_vendor", label: "Pengeluaran Operasional - Pembayaran Vendor", shortLabel: "Operasional Pembayaran Vendor", direction: "expense" },
    { key: "non_operational", label: "Pengeluaran Non-operasional", shortLabel: "Non-operasional", direction: "expense" },
    { key: "client_refund", label: "Pengeluaran - Refund Klien", shortLabel: "Refund Klien", direction: "expense" },
    { key: "vendor_penalty", label: "Pengeluaran - Denda Vendor", shortLabel: "Denda Vendor", direction: "expense" }
];

function getFinanceReportGroupLabel(group) {
    return FINANCE_REPORT_GROUPS.find(item => item.key === group)?.label || "Kategori lainnya";
}

function buildFinanceReportPdf() {
    const transactions = [...getFilteredFinanceTransactions()].sort((a, b) => {
        const dateOrder = String(a.date || "").localeCompare(String(b.date || ""));
        if (dateOrder) return dateOrder;
        const groupOrder = String(a.group || "").localeCompare(String(b.group || ""), "id-ID");
        if (groupOrder) return groupOrder;
        return String(a.type || "").localeCompare(String(b.type || ""), "id-ID");
    });
    const incomeTotal = transactions.filter(item => item.direction === "income").reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const expenseTotal = transactions.filter(item => item.direction === "expense").reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const netTotal = incomeTotal - expenseTotal;
    const categoryTotals = Object.fromEntries(FINANCE_REPORT_GROUPS.map(group => [group.key, transactions.filter(item => item.group === group.key).reduce((sum, item) => sum + (Number(item.amount) || 0), 0)]));
    const firstPageCapacity = 10;
    const nextPageCapacity = 14;
    const chunks = [];
    if (!transactions.length) chunks.push([]);
    else {
        chunks.push(transactions.slice(0, firstPageCapacity));
        for (let index = firstPageCapacity; index < transactions.length; index += nextPageCapacity) chunks.push(transactions.slice(index, index + nextPageCapacity));
    }

    const cocoa = [0.24, 0.17, 0.12];
    const brown = [0.36, 0.25, 0.17];
    const muted = [0.53, 0.43, 0.35];
    const cream = [1, 0.985, 0.95];
    const softCream = [0.985, 0.956, 0.91];
    const yolk = [0.98, 0.68, 0.12];
    const softYolk = [1, 0.94, 0.74];
    const green = [0.22, 0.52, 0.34];
    const softGreen = [0.91, 0.97, 0.92];
    const red = [0.72, 0.28, 0.22];
    const softRed = [0.99, 0.93, 0.91];
    const white = [1, 1, 1];
    const border = [0.88, 0.79, 0.67];
    const pageWidth = 842;
    const pageHeight = 595;
    const left = 33;
    const right = 809;
    const color = values => values.join(" ");
    const textWidth = (value, size, bold = false) => toPdfAscii(value).replace(/\\[()\\]/g, "x").length * size * (bold ? 0.56 : 0.51);
    const clipText = (value, maxLength) => {
        const text = String(value ?? "-").replace(/\s+/g, " ").trim() || "-";
        return text.length <= maxLength ? text : `${text.slice(0, Math.max(1, maxLength - 3)).trim()}...`;
    };
    const drawText = (page, value, x, y, size = 8, options = {}) => page.push(`${color(options.color || brown)} rg BT /${options.bold ? "F2" : "F1"} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${toPdfAscii(value)}) Tj ET`);
    const drawRightText = (page, value, rightX, y, size = 8, options = {}) => drawText(page, value, Math.max(left, rightX - textWidth(value, size, options.bold)), y, size, options);
    const fillRect = (page, x, y, width, height, fillColor) => page.push(`${color(fillColor)} rg ${x} ${y} ${width} ${height} re f`);
    const strokeRect = (page, x, y, width, height, lineColor = border, lineWidth = 0.7) => page.push(`${color(lineColor)} RG ${lineWidth} w ${x} ${y} ${width} ${height} re S`);
    const line = (page, x1, y1, x2, y2, lineColor = border, lineWidth = 0.7) => page.push(`${color(lineColor)} RG ${lineWidth} w ${x1} ${y1} m ${x2} ${y2} l S`);
    const columns = [
        { label: "NO", width: 30, align: "center" },
        { label: "TANGGAL", width: 68 },
        { label: "ARUS KAS", width: 76 },
        { label: "KATEGORI", width: 142 },
        { label: "RINCIAN", width: 128 },
        { label: "PROYEK", width: 105 },
        { label: "PIHAK / KETERANGAN", width: 105 },
        { label: "NOMINAL", width: 122, align: "right" }
    ];
    const pages = chunks.map((items, pageIndex) => {
        const page = [];
        fillRect(page, 0, 0, pageWidth, pageHeight, cream);
        fillRect(page, 28, 520, 786, 48, cocoa);
        fillRect(page, 28, 516, 786, 4, yolk);
        fillRect(page, 43, 535, 23, 23, yolk);
        drawText(page, "17", 49, 543, 7, { bold: true, color: cocoa });
        drawText(page, "1.7 ONE DECORATION", 77, 548, 12, { bold: true, color: white });
        drawText(page, "RINGKASAN TRANSAKSI", 77, 534, 6.8, { bold: true, color: [0.86, 0.79, 0.71] });
        drawText(page, "LAPORAN KEUANGAN ARUS KAS", 515, 545, 17, { bold: true, color: [1, 0.78, 0.28] });
        drawRightText(page, `Halaman ${pageIndex + 1} dari ${chunks.length}`, 798, 530, 7.2, { bold: true, color: white });
        drawText(page, "PERIODE", 34, 500, 6.8, { bold: true, color: muted });
        drawText(page, getFinanceReportLabel(), 81, 500, 8.2, { bold: true, color: brown });
        drawRightText(page, `Dicetak ${formatDate(getLocalDateKey())}`, 808, 500, 7.8, { color: muted });

        let tableTop;
        if (pageIndex === 0) {
            const summaryY = 438;
            const summaryWidth = 250;
            const summaries = [
                { label: "TOTAL PEMASUKAN", value: formatRupiah(incomeTotal), fill: softGreen, valueColor: green },
                { label: "TOTAL PENGELUARAN", value: formatRupiah(expenseTotal), fill: softRed, valueColor: red },
                { label: "TOTAL BERSIH", value: formatRupiah(netTotal), fill: softYolk, valueColor: netTotal < 0 ? red : brown }
            ];
            summaries.forEach((summary, index) => {
                const x = left + (index * 263);
                fillRect(page, x, summaryY, summaryWidth, 47, summary.fill);
                strokeRect(page, x, summaryY, summaryWidth, 47);
                drawText(page, summary.label, x + 12, summaryY + 30, 7, { bold: true, color: muted });
                drawText(page, summary.value, x + 12, summaryY + 11, 14.5, { bold: true, color: summary.valueColor });
            });
            drawText(page, "RINGKASAN PER KATEGORI", left, 421, 7.2, { bold: true, color: muted });
            const categoryGap = 5;
            const boxWidth = ((right - left) - (categoryGap * (FINANCE_REPORT_GROUPS.length - 1))) / FINANCE_REPORT_GROUPS.length;
            FINANCE_REPORT_GROUPS.forEach((group, index) => {
                const x = left + (index * (boxWidth + categoryGap));
                fillRect(page, x, 378, boxWidth, 34, softCream);
                strokeRect(page, x, 378, boxWidth, 34);
                drawText(page, clipText(group.shortLabel, 25), x + 6, 399, 5.8, { bold: true, color: muted });
                drawText(page, formatRupiah(categoryTotals[group.key] || 0), x + 6, 383, 7.6, { bold: true, color: group.direction === "income" ? green : red });
            });
            tableTop = 360;
        } else {
            tableTop = 484;
        }

        fillRect(page, left, tableTop - 23, right - left, 23, cocoa);
        let headerX = left;
        columns.forEach(column => {
            const textX = column.align === "center" ? headerX + (column.width / 2) - (textWidth(column.label, 6.7, true) / 2) : column.align === "right" ? headerX + column.width - textWidth(column.label, 6.7, true) - 7 : headerX + 7;
            drawText(page, column.label, textX, tableTop - 15, 6.7, { bold: true, color: white });
            headerX += column.width;
        });

        if (!items.length) {
            fillRect(page, left, tableTop - 55, right - left, 32, white);
            strokeRect(page, left, tableTop - 55, right - left, 32);
            drawText(page, "Belum ada transaksi pada periode yang dipilih.", left + 12, tableTop - 43, 9, { color: muted });
        } else {
            const rowHeight = 29;
            const priorRows = pageIndex === 0 ? 0 : firstPageCapacity + ((pageIndex - 1) * nextPageCapacity);
            items.forEach((item, rowIndex) => {
                const rowTop = tableTop - 23 - (rowIndex * rowHeight);
                const rowBottom = rowTop - rowHeight;
                fillRect(page, left, rowBottom, right - left, rowHeight, rowIndex % 2 ? softCream : white);
                line(page, left, rowBottom, right, rowBottom, border, 0.45);
                const isIncome = item.direction === "income";
                const values = [
                    String(priorRows + rowIndex + 1),
                    item.date ? formatDate(item.date) : "-",
                    isIncome ? "Pemasukan" : "Pengeluaran",
                    getFinanceReportGroupLabel(item.group),
                    item.type || "-",
                    item.project || "-",
                    item.party || "-",
                    `${isIncome ? "+" : "-"} ${formatRupiah(item.amount)}`
                ];
                const limits = [4, 16, 14, 35, 31, 26, 26, 24];
                let cellX = left;
                values.forEach((value, columnIndex) => {
                    const column = columns[columnIndex];
                    const clipped = clipText(value, limits[columnIndex]);
                    const cellColor = columnIndex === 2 || columnIndex === 7 ? (isIncome ? green : red) : brown;
                    const options = { bold: [0, 2, 7].includes(columnIndex), color: cellColor };
                    const textX = column.align === "center" ? cellX + (column.width / 2) - (textWidth(clipped, 7.1, options.bold) / 2) : column.align === "right" ? cellX + column.width - textWidth(clipped, 7.1, options.bold) - 7 : cellX + 7;
                    drawText(page, clipped, textX, rowBottom + 11, 7.1, options);
                    cellX += column.width;
                });
            });
        }

        line(page, left, 34, right, 34, border, 0.6);
        drawText(page, "Transaksi diurutkan berdasarkan tanggal dari paling lama ke terbaru (ASC).", left, 20, 7, { color: muted });
        drawRightText(page, "Copyright 2026 Daysheet", right, 20, 7, { bold: true, color: brown });
        return page;
    });

    const pageCount = pages.length;
    const regularFontObject = 3 + (pageCount * 2);
    const boldFontObject = regularFontObject + 1;
    const objects = new Array(boldFontObject + 1);
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objects[2] = `<< /Type /Pages /Kids [${pages.map((_, index) => `${3 + (index * 2)} 0 R`).join(" ")}] /Count ${pageCount} >>`;
    pages.forEach((page, index) => {
        const pageObject = 3 + (index * 2);
        const contentObject = pageObject + 1;
        const stream = page.join("\n");
        objects[pageObject] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${regularFontObject} 0 R /F2 ${boldFontObject} 0 R >> >> /Contents ${contentObject} 0 R >>`;
        objects[contentObject] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
    });
    objects[regularFontObject] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objects[boldFontObject] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
    let pdf = "%PDF-1.4\n%1234\n";
    const offsets = [0];
    for (let index = 1; index < objects.length; index += 1) {
        offsets[index] = pdf.length;
        pdf += `${index} 0 obj\n${objects[index]}\nendobj\n`;
    }
    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let index = 1; index < objects.length; index += 1) pdf += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
    pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    return new Blob([pdf], { type: "application/pdf" });
}

function downloadFinancePDF(button) {
    const originalText = button?.textContent || "Download PDF";
    if (button) {
        button.disabled = true;
        button.textContent = "Membuat PDF...";
    }
    try {
        const blob = buildFinanceReportPdf();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `laporan-keuangan-${getLocalDateKey()}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (error) {
        console.error("Gagal membuat PDF laporan keuangan:", error);
        alert("PDF laporan keuangan gagal dibuat. Silakan coba lagi.");
    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = originalText.trim();
        }
    }
}

async function shareFinancePDF(button) {
    const originalText = button?.textContent || "Kirim";
    if (button) {
        button.disabled = true;
        button.textContent = "Menyiapkan...";
    }
    try {
        const blob = buildFinanceReportPdf();
        const fileName = `laporan-keuangan-${getLocalDateKey()}.pdf`;
        const periodLabel = getFinanceReportLabel();
        await sharePdfToClient({
            blob,
            fileName,
            client: null,
            message: `Berikut laporan keuangan arus kas Daysheet untuk periode ${periodLabel}.`
        });
    } catch (error) {
        if (error?.name !== "AbortError") {
            console.error("Gagal mengirim PDF laporan keuangan:", error);
            showDaysheetMessage("Laporan gagal dikirim", "PDF laporan keuangan belum berhasil disiapkan. Silakan coba kembali.");
        }
    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = originalText.trim();
        }
    }
}

function getFinanceReportLabel() {
    const start = document.getElementById("financeStart")?.value;
    const end = document.getElementById("financeEnd")?.value;
    if (financeFilterMode === "range") return `Rentang ${start ? formatDate(start) : "awal"} sampai ${end ? formatDate(end) : "sekarang"}`;
    if (financeFilterMode === "year") {
        const monthRange = getFinanceMonthRange();
        const year = getFinanceYearValue();
        if (!monthRange.hasFrom && !monthRange.hasTo) return `Tahun ${year}`;
        return `${FINANCE_MONTH_NAMES[monthRange.from - 1]} sampai ${FINANCE_MONTH_NAMES[monthRange.to - 1]} ${year}`;
    }
    return "Semua tanggal";
}

function openProjectPaymentHistory(projectId, initialTab = "expenses") {
    const project = appData.projects.find(item => item.id === projectId);
    const modal = document.getElementById("projectPaymentHistoryModal");
    if (!project || !modal) return;
    currentProjectHistoryId = projectId;
    document.getElementById("projectPaymentHistoryTitle").textContent = `Riwayat ${project.name}`;
    const client = appData.clients.find(item => item.id === project.clientId);
    const subtitle = document.getElementById("projectHistorySubtitle");
    if (subtitle) subtitle.textContent = `${client?.name || "Tanpa klien"}${project.eventDate ? ` · ${formatDate(project.eventDate)}` : ""}`;
    switchProjectHistoryTab(initialTab);
    modal.classList.add("show");
}

function renderProjectPaymentHistory(projectId) {
    const body = document.getElementById("projectPaymentHistoryBody");
    const empty = document.getElementById("projectPaymentHistoryEmpty");
    if (!body || !empty) return;
    const payments = appData.payments.filter(item => item.projectId === projectId).sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    body.innerHTML = payments.map(payment => {
        const proof = payment.proof?.data
            ? (payment.proof.data.startsWith("data:image/")
                ? `<a href="${payment.proof.data}" download="${escapeHTML(payment.proof.name || "bukti-pembayaran.jpg")}" target="_blank" rel="noopener"><img class="proof-thumbnail" src="${payment.proof.data}" alt="Bukti"></a>`
                : `<a class="proof-link" href="${payment.proof.data}" download="${escapeHTML(payment.proof.name || "bukti-pembayaran")}" target="_blank" rel="noopener">Download bukti</a>`)
            : "-";
        return `<tr><td>${formatDate(payment.date)}</td><td><span class="status-badge proses">${escapeHTML(payment.type || "-")}</span></td><td class="payment-value">${formatRupiah(payment.amount)}</td><td>${proof}</td><td>${escapeHTML(payment.notes || "-")}</td><td><div class="table-actions"><button class="action-button" type="button" onclick="editProjectPaymentFromHistory('${escapeHTML(payment.id)}')">Edit</button><button class="action-button delete" type="button" onclick="deletePayment('${escapeHTML(payment.id)}')">Hapus</button></div></td></tr>`;
    }).join("");
    empty.style.display = payments.length ? "none" : "flex";
}

function renderProjectExpenseHistory(projectId) {
    const body = document.getElementById("projectExpenseHistoryBody");
    const empty = document.getElementById("projectExpenseHistoryEmpty");
    if (!body || !empty) return;
    const expenses = appData.expenses
        .filter(item => item.projectId === projectId)
        .sort((a, b) => `${b.date || ""}${b.createdAt || ""}`.localeCompare(`${a.date || ""}${a.createdAt || ""}`));
    body.innerHTML = expenses.map(expense => {
        return `<tr><td>${formatDate(expense.date)}</td><td>${renderExpenseCategory(expense)}</td><td>${renderExpenseDescription(expense)}</td><td class="payment-value">${formatRupiah(expense.amount)}</td><td>${renderExpenseProof(expense.proof)}</td><td><div class="table-actions"><button class="action-button" type="button" onclick="editProjectExpenseFromHistory('${escapeHTML(expense.id)}')">Edit</button><button class="action-button delete" type="button" onclick="deleteExpense('${escapeHTML(expense.id)}')">Hapus</button></div></td></tr>`;
    }).join("");
    empty.style.display = expenses.length ? "none" : "flex";
}

function renderProjectVendorPaymentHistory(projectId) {
    const body = document.getElementById("projectVendorPaymentHistoryBody");
    const empty = document.getElementById("projectVendorPaymentHistoryEmpty");
    if (!body || !empty) return;
    const vendorIds = new Set(appData.vendors.filter(item => item.projectId === projectId).map(item => item.id));
    const payments = appData.vendorPayments
        .filter(item => vendorIds.has(item.vendorId))
        .sort((a, b) => `${b.date || ""}${b.createdAt || ""}`.localeCompare(`${a.date || ""}${a.createdAt || ""}`));
    body.innerHTML = payments.map(payment => {
        const vendor = appData.vendors.find(item => item.id === payment.vendorId);
        const proof = payment.proof?.data
            ? (String(payment.proof.mimeType || "").startsWith("image/")
                ? `<a href="${payment.proof.data}" download="${escapeHTML(payment.proof.name || "bukti-vendor.jpg")}" target="_blank" rel="noopener"><img class="proof-thumbnail" src="${payment.proof.data}" alt="Bukti pembayaran vendor"></a>`
                : `<a class="proof-link" href="${payment.proof.data}" download="${escapeHTML(payment.proof.name || "bukti-vendor")}" target="_blank" rel="noopener">Download bukti</a>`)
            : "-";
        return `<tr><td>${formatDate(payment.date)}</td><td><strong>${escapeHTML(vendor?.name || "Vendor tidak ditemukan")}</strong></td><td><span class="status-badge proses">${escapeHTML(payment.type || "-")}</span></td><td class="payment-value">${formatRupiah(payment.amount)}</td><td>${escapeHTML(payment.method || "-")}</td><td>${proof}</td><td>${escapeHTML(payment.notes || "-")}</td><td><div class="table-actions"><button class="action-button" type="button" onclick="editProjectVendorPaymentFromHistory('${escapeHTML(payment.id)}')">Edit</button><button class="action-button delete" type="button" onclick="deleteVendorPayment('${escapeHTML(payment.id)}')">Hapus</button></div></td></tr>`;
    }).join("");
    empty.style.display = payments.length ? "none" : "flex";
}

function switchProjectHistoryTab(tab) {
    currentProjectHistoryTab = tab === "vendorPayments" ? "vendorPayments" : tab === "payments" ? "payments" : "expenses";
    const expenseActive = currentProjectHistoryTab === "expenses";
    const paymentActive = currentProjectHistoryTab === "payments";
    const vendorPaymentActive = currentProjectHistoryTab === "vendorPayments";
    const expenseTab = document.getElementById("projectExpenseHistoryTab");
    const paymentTab = document.getElementById("projectPaymentHistoryTab");
    const vendorPaymentTab = document.getElementById("projectVendorPaymentHistoryTab");
    const expensePanel = document.getElementById("projectExpenseHistoryPanel");
    const paymentPanel = document.getElementById("projectPaymentHistoryPanel");
    const vendorPaymentPanel = document.getElementById("projectVendorPaymentHistoryPanel");
    expenseTab?.classList.toggle("active", expenseActive);
    paymentTab?.classList.toggle("active", paymentActive);
    vendorPaymentTab?.classList.toggle("active", vendorPaymentActive);
    expenseTab?.setAttribute("aria-selected", String(expenseActive));
    paymentTab?.setAttribute("aria-selected", String(paymentActive));
    vendorPaymentTab?.setAttribute("aria-selected", String(vendorPaymentActive));
    if (expensePanel) { expensePanel.hidden = !expenseActive; expensePanel.classList.toggle("active", expenseActive); }
    if (paymentPanel) { paymentPanel.hidden = !paymentActive; paymentPanel.classList.toggle("active", paymentActive); }
    if (vendorPaymentPanel) { vendorPaymentPanel.hidden = !vendorPaymentActive; vendorPaymentPanel.classList.toggle("active", vendorPaymentActive); }
    if (!currentProjectHistoryId) return;
    if (expenseActive) renderProjectExpenseHistory(currentProjectHistoryId);
    else if (paymentActive) renderProjectPaymentHistory(currentProjectHistoryId);
    else renderProjectVendorPaymentHistory(currentProjectHistoryId);
}

function closeProjectPaymentHistory() {
    document.getElementById("projectPaymentHistoryModal")?.classList.remove("show");
    currentProjectHistoryId = null;
}

function editVendorPayment(paymentId) {
    const payment = appData.vendorPayments.find(item => item.id === paymentId);
    if (!payment) return;
    closeVendorHistoryModal();
    openVendorPaymentModal(payment.vendorId, payment.id);
}

function editProjectVendorPaymentFromHistory(paymentId) {
    const payment = appData.vendorPayments.find(item => item.id === paymentId);
    if (!payment) return alert("Data pembayaran vendor tidak ditemukan.");
    closeProjectPaymentHistory();
    openVendorPaymentModal(payment.vendorId, payment.id);
}

function editProjectPaymentFromHistory(paymentId) {
    const payment = appData.payments.find(item => item.id === paymentId);
    if (!payment) return alert("Data pembayaran tidak ditemukan.");
    closeProjectPaymentHistory();
    openPaymentModal(paymentId);
    const select = document.getElementById("paymentProject");
    if (select) {
        select.value = payment.projectId || "";
        select.disabled = true;
        select.closest(".project-custom-select")?.classList.add("is-locked");
    }
    const lockedHint = document.getElementById("paymentProjectLockedHint");
    if (lockedHint) {
        lockedHint.textContent = "Proyek mengikuti transaksi yang sedang diedit.";
        lockedHint.hidden = false;
    }
    syncProjectSelect(select);
    updatePaymentAmountState();
}

function editProjectExpenseFromHistory(expenseId) {
    const expense = appData.expenses.find(item => item.id === expenseId);
    if (!expense) return alert("Data pengeluaran tidak ditemukan.");
    closeProjectPaymentHistory();
    openExpenseModal(expense.id, expense.projectId || "");
}

function openProjectPaymentModal(projectId) {
    openPaymentModal();
    const projectSelect = document.getElementById("paymentProject");
    if (projectSelect) projectSelect.value = projectId;
}

function openVendorPaymentModal(vendorId = "", paymentId = null) {
    const payment = paymentId ? appData.vendorPayments.find(item => item.id === paymentId) : null;
    const selectedVendorId = vendorId || payment?.vendorId || "";
    const editableVendorId = payment?.vendorId || "";
    const modal = document.getElementById("vendorPaymentModal");
    const form = document.getElementById("vendorPaymentForm");
    if (!modal || !form) return;
    const availableVendors = appData.vendors.filter(vendor => (
        (!isVendorProjectCancelled(vendor) && getVendorRemaining(vendor) > 0)
        || vendor.id === editableVendorId
    ));
    if (!availableVendors.length) return showDaysheetMessage(
        "Tidak ada tagihan vendor",
        "Semua kewajiban pembayaran vendor sudah lunas."
    );
    if (selectedVendorId && !availableVendors.some(vendor => vendor.id === selectedVendorId)) {
        return showDaysheetMessage(
            "Vendor sudah lunas",
            "Vendor ini tidak mempunyai sisa kewajiban pembayaran."
        );
    }

    form.reset();
    document.getElementById("vendorPaymentId").value = payment?.id || "";
    const vendorSelect = document.getElementById("vendorPaymentVendorSelect");
    vendorSelect.disabled = Boolean(selectedVendorId);
    vendorSelect.innerHTML = `<option value="">Pilih Vendor</option>${availableVendors.map(vendor => {
        const project = getVendorProject(vendor);
        const client = appData.clients.find(item => item.id === project?.clientId);
        return `<option value="${escapeHTML(vendor.id)}" ${vendor.id === selectedVendorId ? "selected" : ""}>${escapeHTML(`${vendor.name} - ${client?.name || "Tanpa klien"} - ${project?.name || "Tanpa proyek"}`)}</option>`;
    }).join("")}`;
    enhanceProjectSelect(vendorSelect);
    syncProjectSelect(vendorSelect);
    onVendorPaymentVendorChange();
    document.getElementById("vendorPaymentDate").value = payment?.date || new Date().toISOString().split("T")[0];
    document.getElementById("vendorPaymentType").value = payment?.type || "";
    setCurrencyInputValue("vendorPaymentAmount", payment?.amount || 0);
    document.getElementById("vendorPaymentMethod").value = payment?.method || "";
    document.getElementById("vendorPaymentNotes").value = payment?.notes || "";
    updateVendorPaymentProofLabel(document.getElementById("vendorPaymentProof"), payment?.proof?.name || "");
    [document.getElementById("vendorPaymentType"), document.getElementById("vendorPaymentMethod")].forEach(select => {
        enhanceProjectSelect(select);
        syncProjectSelect(select);
    });
    document.getElementById("vendorPaymentModalTitle").textContent = payment ? "Edit Pembayaran Vendor" : "Tambah Pembayaran Vendor";
    document.getElementById("vendorPaymentSubmitButton").textContent = payment ? "Update Pembayaran" : "Simpan Pembayaran";
    modal.classList.add("show");
}

function onVendorPaymentVendorChange() {
    const vendorId = document.getElementById("vendorPaymentVendorSelect")?.value || "";
    const vendor = appData.vendors.find(item => item.id === vendorId);
    const project = getVendorProject(vendor);
    const client = appData.clients.find(item => item.id === project?.clientId);
    const eventDate = project?.eventDate || client?.eventDate || "";
    document.getElementById("vendorPaymentVendor").value = vendor?.id || "";
    document.getElementById("vendorPaymentClientName").value = client?.name || "-";
    document.getElementById("vendorPaymentProjectName").value = project?.name || "-";
    document.getElementById("vendorPaymentEventDate").value = eventDate ? formatDate(eventDate) : "-";
}

function closeVendorPaymentModal() {
    const modal = document.getElementById("vendorPaymentModal");
    if (modal) modal.classList.remove("show");
    closeProjectSelects();
}

function updateVendorPaymentProofLabel(input, existingName = "") {
    const label = document.getElementById("vendorPaymentProofName");
    if (!label) return;
    const selectedName = input?.files?.[0]?.name || existingName;
    label.textContent = selectedName || "Belum ada file dipilih";
    label.classList.toggle("has-file", Boolean(selectedName));
}

const PROOF_IMAGE_MAX_EDGE = 1400;
const PROOF_IMAGE_QUALITY = 0.78;

function readBlobAsProofData(blob, name) {
    return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve({
            name,
            data: reader.result,
            mimeType: blob.type || "application/octet-stream",
            size: blob.size
        });
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
    });
}

function loadProofImage(file) {
    return new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(image);
        };
        image.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error("Gambar tidak dapat dibaca."));
        };
        image.src = objectUrl;
    });
}

function canvasToProofBlob(canvas) {
    return new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", PROOF_IMAGE_QUALITY));
}

async function readFileAsData(file) {
    if (!file) return null;
    if (!String(file.type || "").startsWith("image/")) {
        return readBlobAsProofData(file, file.name);
    }

    try {
        const image = await loadProofImage(file);
        const scale = Math.min(1, PROOF_IMAGE_MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) return readBlobAsProofData(file, file.name);

        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        const compressedBlob = await canvasToProofBlob(canvas);
        if (!compressedBlob || compressedBlob.size >= file.size) {
            return readBlobAsProofData(file, file.name);
        }

        const baseName = file.name.replace(/\.[^.]+$/, "") || "bukti";
        return readBlobAsProofData(compressedBlob, `${baseName}.jpg`);
    } catch (error) {
        console.warn("Foto bukti tidak dapat dikompres, file asli digunakan.", error);
        return readBlobAsProofData(file, file.name);
    }
}

async function saveVendorPayment(event) {
    event.preventDefault();

    const paymentId = document.getElementById("vendorPaymentId").value;
    const existing = paymentId ? appData.vendorPayments.find(item => item.id === paymentId) : null;
    const proofFile = document.getElementById("vendorPaymentProof").files[0];
    const date = document.getElementById("vendorPaymentDate").value;
    const type = document.getElementById("vendorPaymentType").value;
    const amount = getCurrencyInputValue("vendorPaymentAmount");
    const vendorId = document.getElementById("vendorPaymentVendor").value;
    if (!vendorId) return alert("Pilih vendor terlebih dahulu.");
    if (!date) return alert("Masukkan tanggal pembayaran vendor.");
    if (!type) return alert("Pilih jenis pembayaran vendor.");
    if (!amount) return alert("Masukkan nominal pembayaran vendor.");
    const proof = proofFile ? await readFileAsData(proofFile) : existing?.proof || null;

    const payment = {
        ...existing,
        id: paymentId || `vendor_payment_${Date.now()}`,
        vendorId,
        date,
        type,
        amount,
        method: document.getElementById("vendorPaymentMethod").value,
        proof,
        notes: document.getElementById("vendorPaymentNotes").value.trim()
    };

    const paymentIndex = appData.vendorPayments.findIndex(item => item.id === paymentId);
    if (paymentIndex >= 0) appData.vendorPayments[paymentIndex] = payment;
    else appData.vendorPayments.push(payment);
    const savePromise = window.saveVendorPayments(appData.vendorPayments);
    renderVendors();
    if (currentProjectVendorListId) renderProjectVendorList();
    renderVendorPaymentsPage();
    updateDashboard();
    if (currentVendorHistoryId) renderVendorHistory(currentVendorHistoryId);
    if (currentProjectHistoryId && currentProjectHistoryTab === "vendorPayments") renderProjectVendorPaymentHistory(currentProjectHistoryId);
    closeVendorPaymentModal();
    return savePromise;
}


/* =========================================================
   CURRENCY
========================================================= */

function formatRupiah(value) {

    const number =
        Number(value) || 0;


    return `Rp. ${ID_NUMBER_FORMATTER.format(number)}`;

}

function parseRupiah(value) {
    return Number(String(value || "").replace(/\D/g, "")) || 0;
}

function getCurrencyInputValue(inputId) {
    return parseRupiah(document.getElementById(inputId)?.value);
}

function setCurrencyInputValue(inputId, value) {
    const input = document.getElementById(inputId);
    if (input) input.value = value ? ID_NUMBER_FORMATTER.format(value) : "";
}

function formatCurrencyInput(event) {
    const input = event.target;
    const digits = input.value.replace(/\D/g, "");
    input.value = digits ? ID_NUMBER_FORMATTER.format(Number(digits)) : "";
}


/* =========================================================
   DASHBOARD
========================================================= */

function updateDashboard() {
    renderFinanceReport();
    const totalUpcomingProjects = appData.projects.filter(project => project.eventStatus === "belum").length;
    const totalActiveProjects = appData.projects.filter(project => (project.eventStatus || "aktif") === "aktif").length;
    const totalCurrentDebt = appData.vendors.reduce((total, vendor) => total + getVendorRemaining(vendor), 0);
    const totalReceivable = appData.projects.reduce((total, project) => total + getProjectRemaining(project), 0);
    const upcomingProjectsElement = document.getElementById("totalUpcomingProjects");
    const activeProjectsElement = document.getElementById("totalActiveProjects");
    const debtElement = document.getElementById("totalCurrentDebt");
    const receivableElement = document.getElementById("totalCurrentReceivable");
    if (upcomingProjectsElement) upcomingProjectsElement.textContent = totalUpcomingProjects;
    if (activeProjectsElement) activeProjectsElement.textContent = totalActiveProjects;
    if (debtElement) debtElement.textContent = formatRupiah(totalCurrentDebt);
    if (receivableElement) receivableElement.textContent = formatRupiah(totalReceivable);
}

function openDashboardDetail(type) {
    const modal = document.getElementById("dashboardDetailModal");
    const title = document.getElementById("dashboardDetailTitle");
    const subtitle = document.getElementById("dashboardDetailSubtitle");
    const content = document.getElementById("dashboardDetailContent");
    if (!modal || !title || !subtitle || !content) return;
    setDashboardDetailModalMode();
    content.classList.remove("single-activity-detail", "finance-detail-content", "finance-chart-day-detail");

    const configs = {
        clients: { title: "Total Klien", subtitle: "Daftar klien dan informasi acara" },
        projects: { title: "Total Proyek", subtitle: "Daftar proyek yang tercatat" },
        payments: { title: "Pembayaran Klien", subtitle: "Riwayat pembayaran yang masuk" },
        upcomingProjects: { title: "Proyek Belum Berjalan", subtitle: "Daftar proyek yang belum mulai berjalan" },
        activeProjects: { title: "Proyek Aktif / Berjalan", subtitle: "Daftar proyek yang masih berjalan" },
        debts: { title: "Total Hutang Saat Ini", subtitle: "Rincian sisa kewajiban pembayaran ke vendor" },
        receivables: { title: "Total Piutang Saat Ini", subtitle: "Rincian sisa pembayaran dari klien" },
        schedules: { title: "Jadwal Terdekat", subtitle: "Rincian agenda proyek berikutnya" },
        recentPayments: { title: "Pembayaran Customer Terbaru", subtitle: "Rincian lima pembayaran terbaru" }
    };
    const config = configs[type];
    if (!config) return;
    title.textContent = config.title;
    subtitle.textContent = config.subtitle;

    let cards = [];
    if (type === "activeProjects" || type === "upcomingProjects") {
        const expectedStatus = type === "upcomingProjects" ? "belum" : "aktif";
        const statusLabel = expectedStatus === "belum" ? "Belum Berjalan" : "Aktif / Berjalan";
        cards = appData.projects
            .filter(project => (project.eventStatus || "aktif") === expectedStatus)
            .sort((a, b) => `${a.eventDate || "9999-99-99"}${a.name || ""}`.localeCompare(`${b.eventDate || "9999-99-99"}${b.name || ""}`))
            .map(project => {
                const client = appData.clients.find(item => item.id === project.clientId);
                return `<article class="dashboard-detail-card"><strong>${escapeHTML(project.name || "Proyek tanpa nama")}</strong><div class="detail-card-grid"><span><b>Klien</b>${escapeHTML(client?.name || "-")}</span><span><b>Tanggal Acara</b>${project.eventDate ? formatDate(project.eventDate) : "Belum diatur"}</span><span><b>Menuju Acara</b>${project.eventDate ? escapeHTML(getDashboardDayDistance(project.eventDate)) : "-"}</span><span><b>Total Proyek</b>${formatRupiah(project.total)}</span><span><b>Status</b><em class="status-badge ${expectedStatus === "belum" ? "belum" : "proses"}">${statusLabel}</em></span></div></article>`;
            });
    } else if (type === "debts") {
        cards = appData.vendors
            .map(vendor => ({ vendor, remaining: getVendorRemaining(vendor), project: getVendorProject(vendor) }))
            .filter(item => item.remaining > 0)
            .sort((a, b) => b.remaining - a.remaining)
            .map(({ vendor, remaining, project }) => {
                const client = appData.clients.find(item => item.id === project?.clientId);
                return `<article class="dashboard-detail-card"><strong>${escapeHTML(vendor.name || "Vendor tanpa nama")}</strong><div class="detail-card-grid"><span><b>Klien</b>${escapeHTML(client?.name || "-")}</span><span><b>Proyek</b>${escapeHTML(project?.name || "-")}</span><span><b>Total Vendor</b>${formatRupiah(getVendorCalculatedCost(vendor))}</span><span><b>Sudah Dibayar</b>${formatRupiah(getVendorPaid(vendor.id))}</span><span><b>Sisa Hutang</b><strong class="text-danger">${formatRupiah(remaining)}</strong></span></div></article>`;
            });
    } else if (type === "clients") {
        cards = appData.clients.map(client => `
            <article class="dashboard-detail-card">
                <strong>${escapeHTML(client.name || "Tanpa nama")}</strong>
                <div class="detail-card-grid">
                    <span><b>Acara</b>${escapeHTML(client.event || "-")}</span>
                    <span><b>Tanggal</b>${client.eventDate ? formatDate(client.eventDate) : "-"}</span>
                    <span><b>Lokasi</b>${escapeHTML(client.location || "-")}</span>
                    <span><b>No. HP</b>${escapeHTML(client.phone || "-")}</span>
                    <span><b>Status</b><em class="status-badge ${(client.status || "aktif") === "selesai" ? "lunas" : (client.status || "aktif") === "cancel" || (client.status || "aktif") === "belum" ? "belum" : "proses"}">${(client.status || "aktif") === "selesai" ? "Selesai" : (client.status || "aktif") === "cancel" ? "Cancel" : (client.status || "aktif") === "belum" ? "Belum Berjalan" : "Aktif / Berjalan"}</em></span>
                </div>
            </article>`);
    } else if (type === "projects") {
        cards = appData.projects.map(project => {
            const client = appData.clients.find(item => item.id === project.clientId);
            return `<article class="dashboard-detail-card"><strong>${escapeHTML(project.name || "Tanpa nama")}</strong><div class="detail-card-grid"><span><b>Klien</b>${escapeHTML(client?.name || "-")}</span><span><b>Paket</b>${escapeHTML(project.package || getProjectPackages(project).map(item => item.name).join(", ") || "-")}</span><span><b>Total Proyek</b>${formatRupiah(project.total)}</span></div></article>`;
        });
    } else if (type === "payments") {
        cards = appData.payments.map(payment => {
            const project = appData.projects.find(item => item.id === payment.projectId);
            const client = appData.clients.find(item => item.id === project?.clientId);
            return `<article class="dashboard-detail-card"><strong>${escapeHTML(project?.name || "Proyek tidak ditemukan")}</strong><div class="detail-card-grid"><span><b>Tgl Bayar</b>${payment.date ? formatDate(payment.date) : "-"}</span><span><b>Klien</b>${escapeHTML(client?.name || "-")}</span><span><b>Jenis</b>${escapeHTML(payment.type || "-")}</span><span><b>Nominal</b>${formatRupiah(payment.amount)}</span><span><b>Metode</b>${escapeHTML(payment.method || "-")}</span><span><b>Bukti</b>${payment.proof ? "Tersedia" : "-"}</span></div></article>`;
        });
    } else if (type === "receivables") {
        cards = appData.projects
            .map(project => ({ project, remaining: getProjectRemaining(project) }))
            .filter(item => item.remaining > 0)
            .sort((a, b) => b.remaining - a.remaining)
            .map(({ project, remaining }) => {
                const client = appData.clients.find(item => item.id === project.clientId);
                return `<article class="dashboard-detail-card"><strong>${escapeHTML(client?.name || "Tanpa klien")}</strong><div class="detail-card-grid"><span><b>Proyek</b>${escapeHTML(project.name || "-")}</span><span><b>Paket</b>${escapeHTML(project.package || getProjectPackages(project).map(item => item.name).join(", ") || "-")}</span><span><b>Total Proyek</b>${formatRupiah(project.total)}</span><span><b>Total Bayar</b>${formatRupiah(getProjectPaid(project))}</span><span><b>Sisa Piutang</b><strong class="text-danger">${formatRupiah(remaining)}</strong></span></div></article>`;
            });
    } else if (type === "schedules") {
        cards = [...appData.schedules]
            .filter(item => item.date)
            .sort((a, b) => new Date(a.date) - new Date(b.date))
            .slice(0, 5)
            .map(item => {
                const project = appData.projects.find(projectItem => projectItem.id === item.projectId);
                return `<article class="dashboard-detail-card"><strong>${escapeHTML(item.title || "Agenda")}</strong><div class="detail-card-grid"><span><b>Tanggal</b>${formatDate(item.date)}</span><span><b>Kategori</b>${escapeHTML(item.category || "-")}</span><span><b>Proyek</b>${escapeHTML(project?.name || "Agenda umum")}</span><span><b>Lokasi</b>${escapeHTML(item.location || "-")}</span><span><b>Catatan</b>${escapeHTML(item.notes || "-")}</span></div></article>`;
            });
    } else if (type === "recentPayments") {
        cards = [...appData.payments]
            .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
            .slice(0, 5)
            .map(payment => {
                const project = appData.projects.find(item => item.id === payment.projectId);
                const client = appData.clients.find(item => item.id === project?.clientId);
                return `<article class="dashboard-detail-card"><strong>${escapeHTML(project?.name || "Proyek tidak ditemukan")}</strong><div class="detail-card-grid"><span><b>Tgl Bayar</b>${payment.date ? formatDate(payment.date) : "-"}</span><span><b>Klien</b>${escapeHTML(client?.name || "-")}</span><span><b>Jenis</b>${escapeHTML(payment.type || "-")}</span><span><b>Nominal</b>${formatRupiah(payment.amount)}</span><span><b>Metode</b>${escapeHTML(payment.method || "-")}</span><span><b>Bukti</b>${payment.proof ? "Tersedia" : "-"}</span><span><b>Keterangan</b>${escapeHTML(payment.notes || "-")}</span></div></article>`;
            });
    }
    subtitle.textContent = `${config.subtitle} · ${cards.length} data`;
    content.innerHTML = cards.length ? cards.join("") : `<div class="empty-state"><strong>Belum ada data</strong><span>Data akan muncul setelah ditambahkan.</span></div>`;
    modal.classList.add("show");
}

function closeDashboardDetail() {
    document.getElementById("dashboardDetailModal")?.classList.remove("show");
    setDashboardDetailModalMode();
    hideFinanceChartTooltip();
}


/* =========================================================
   UPCOMING SCHEDULES
========================================================= */

function renderUpcomingSchedulesLegacy() {

    const container =
        document.getElementById(
            "upcomingSchedules"
        );

    if (!container) return;


    if (appData.schedules.length === 0) {

        container.innerHTML = `
            <div class="empty-icon">
                ○
            </div>

            <strong>
                Belum ada jadwal
            </strong>

            <span>
                Jadwal proyek akan muncul di sini.
            </span>
        `;

        return;

    }


    const schedules =
        [...appData.schedules]
            .filter(item => item.date)
            .sort(
                (a, b) =>
                    new Date(a.date) -
                    new Date(b.date)
            )
            .slice(0, 5);


    container.innerHTML = "";


    schedules.forEach(item => {

        const row =
            document.createElement("div");

        row.className = "dashboard-list-item";
        row.setAttribute("role", "button");
        row.setAttribute("tabindex", "0");
        row.onclick = () => openDashboardDetail("schedules");
        row.onkeydown = event => {
            if (event.key === "Enter" || event.key === " ") openDashboardDetail("schedules");
        };
        row.style.width = "100%";
        row.style.padding = "10px 0";
        row.style.borderBottom =
            "1px solid var(--border)";


        row.innerHTML = `
            <strong style="font-size:12px;">
                ${escapeHTML(item.title || "Agenda")}
            </strong>

            <span style="display:block;margin-top:4px;">
                ${formatDate(item.date)}
            </span>
        `;


        container.appendChild(row);

    });

}


/* =========================================================
   RECENT PAYMENTS
========================================================= */

function renderRecentPaymentsLegacy() {

    const container =
        document.getElementById(
            "recentPayments"
        );

    if (!container) return;


    if (appData.payments.length === 0) {

        container.innerHTML = `
            <div class="empty-icon">
                Rp
            </div>

            <strong>
                Belum ada transaksi
            </strong>

            <span>
                Pembayaran klien akan muncul di sini.
            </span>
        `;

        return;

    }


    const payments =
        [...appData.payments]
            .sort(
                (a, b) =>
                    new Date(b.date || 0) -
                    new Date(a.date || 0)
            )
            .slice(0, 5);


    container.innerHTML = "";


    payments.forEach(payment => {

        const row =
            document.createElement("div");

        row.className = "dashboard-list-item";
        row.setAttribute("role", "button");
        row.setAttribute("tabindex", "0");
        row.onclick = () => openDashboardDetail("recentPayments");
        row.onkeydown = event => {
            if (event.key === "Enter" || event.key === " ") openDashboardDetail("recentPayments");
        };
        row.style.width = "100%";
        row.style.padding = "10px 0";
        row.style.borderBottom =
            "1px solid var(--border)";


        row.innerHTML = `
            <strong style="font-size:12px;">
                ${escapeHTML(payment.type || "Pembayaran")}
            </strong>

            <strong
                style="
                    display:block;
                    margin-top:4px;
                    font-size:12px;
                "
            >
                ${formatRupiah(payment.amount)}
            </strong>

            <span>
                ${payment.date ? formatDate(payment.date) : "-"}
            </span>
        `;


        container.appendChild(row);

    });

}


function getDashboardDateBadge(date) {
    if (!date) return '<span class="dashboard-feed-date"><strong>--</strong><span>---</span></span>';
    const [year, month, day] = date.split("-").map(Number);
    const parsed = new Date(year, month - 1, day);
    return `<span class="dashboard-feed-date"><strong>${String(day).padStart(2, "0")}</strong><span>${escapeHTML(parsed.toLocaleDateString("id-ID", { month: "short" }))}</span></span>`;
}

function setDashboardFeedCount(id, visibleCount, totalCount) {
    const output = document.getElementById(id);
    if (output) output.textContent = totalCount > visibleCount ? `${visibleCount} dari ${totalCount}` : `${totalCount} data`;
}

function renderDashboardFeedEmpty(container, icon, title, description) {
    container.innerHTML = `<div class="dashboard-feed-empty"><span>${escapeHTML(icon)}</span><strong>${escapeHTML(title)}</strong><small>${escapeHTML(description)}</small></div>`;
}

function openDashboardPaymentLedger(ledger) {
    currentPaymentLedger = ledger === "vendor" ? "vendor" : "client";
    showPage("payments");
}

function getDashboardDayDistance(dateKey) {
    const parseKey = key => {
        const [year, month, day] = String(key || "").split("-").map(Number);
        return year && month && day ? new Date(year, month - 1, day) : null;
    };
    const target = parseKey(dateKey);
    const today = parseKey(getLocalDateKey());
    if (!target || !today) return "";
    const days = Math.round((target.getTime() - today.getTime()) / 86400000);
    if (days === 0) return "Hari ini";
    if (days === 1) return "Besok";
    return days > 1 ? `${days} hari lagi` : `${Math.abs(days)} hari lalu`;
}

function renderDashboardDetailProof(proof) {
    if (!proof?.data) return "Tidak ada bukti";
    const data = String(proof.data);
    const isRemote = /^https?:\/\//i.test(data);
    const isImage = data.startsWith("data:image/") || (
        isRemote && (/^image\//i.test(proof.mimeType || "") || /\.(?:jpe?g|png|webp)(?:$|\?)/i.test(proof.name || ""))
    );
    const isPdf = data.startsWith("data:application/pdf");
    if (!isImage && !isPdf && !isRemote) return "Bukti tidak dapat dibuka";
    const name = escapeHTML(proof.name || (isImage ? "bukti.jpg" : "bukti.pdf"));
    return isImage
        ? `<a class="dashboard-detail-proof" href="${data}" download="${name}" target="_blank" rel="noopener"><img src="${data}" alt="Bukti transaksi"><span>Lihat foto bukti</span></a>`
        : `<a class="dashboard-detail-proof file" href="${data}" download="${name}" target="_blank" rel="noopener"><span>Download bukti</span></a>`;
}

function openDashboardActivityDetail(type, recordId) {
    const modal = document.getElementById("dashboardDetailModal");
    const title = document.getElementById("dashboardDetailTitle");
    const subtitle = document.getElementById("dashboardDetailSubtitle");
    const content = document.getElementById("dashboardDetailContent");
    if (!modal || !title || !subtitle || !content) return;
    setDashboardDetailModalMode();
    let heading = "Detail Aktivitas";
    let subheading = "Rincian transaksi yang dipilih.";
    let amount = 0;
    let amountClass = "expense";
    let fields = "";
    let proof = null;

    if (type === "clientPayment") {
        const payment = appData.payments.find(item => item.id === recordId);
        if (!payment) return alert("Data pembayaran customer tidak ditemukan.");
        const project = appData.projects.find(item => item.id === payment.projectId);
        const client = appData.clients.find(item => item.id === project?.clientId);
        heading = "Detail Pembayaran Customer";
        subheading = `${client?.name || "Klien tidak ditemukan"} · ${project?.name || "Proyek tidak ditemukan"}`;
        amount = Number(payment.amount) || 0;
        amountClass = "income";
        proof = payment.proof;
        fields = `<span><b>Tanggal Pembayaran</b>${payment.date ? formatDate(payment.date) : "-"}</span><span><b>Jenis Pembayaran</b>${escapeHTML(payment.type || "-")}</span><span><b>Nama Klien</b>${escapeHTML(client?.name || "-")}</span><span><b>Nama Proyek</b>${escapeHTML(project?.name || "-")}</span><span><b>Metode Pembayaran</b>${escapeHTML(payment.method || "-")}</span><span class="dashboard-detail-wide"><b>Keterangan</b>${escapeHTML(payment.notes || "-")}</span>`;
    } else if (type === "expense") {
        const expense = appData.expenses.find(item => item.id === recordId);
        if (!expense) return alert("Data pengeluaran tidak ditemukan.");
        const project = appData.projects.find(item => item.id === expense.projectId);
        const client = appData.clients.find(item => item.id === project?.clientId);
        heading = "Detail Pengeluaran";
        subheading = project ? `${project.name || "Proyek"} · ${client?.name || "Tanpa klien"}` : "Pengeluaran umum";
        amount = Number(expense.amount) || 0;
        proof = expense.proof;
        const source = expense.categoryName ? (expense.categorySource === "setting" ? "Dari Setting" : "Manual / luar Setting") : "Tanpa kategori";
        fields = `<span><b>Tanggal Pengeluaran</b>${expense.date ? formatDate(expense.date) : "-"}</span><span><b>Kategori</b>${escapeHTML(expense.categoryName || "Tanpa kategori")}</span><span><b>Sumber Kategori</b>${escapeHTML(source)}</span><span><b>Proyek</b>${escapeHTML(project?.name || "Pengeluaran umum")}</span><span class="dashboard-detail-wide"><b>Deskripsi</b>${escapeHTML(expense.description || "-")}</span><span class="dashboard-detail-wide"><b>Keterangan Tambahan</b>${escapeHTML(expense.notes || "-")}</span>`;
    } else if (type === "vendorPayment") {
        const payment = appData.vendorPayments.find(item => item.id === recordId);
        if (!payment) return alert("Data pembayaran vendor tidak ditemukan.");
        const vendor = appData.vendors.find(item => item.id === payment.vendorId);
        const project = appData.projects.find(item => item.id === vendor?.projectId);
        const client = appData.clients.find(item => item.id === project?.clientId);
        heading = "Detail Pembayaran Vendor";
        subheading = `${vendor?.name || "Vendor tidak ditemukan"} · ${project?.name || "Proyek tidak ditemukan"}`;
        amount = Number(payment.amount) || 0;
        proof = payment.proof;
        fields = `<span><b>Tanggal Pembayaran</b>${payment.date ? formatDate(payment.date) : "-"}</span><span><b>Jenis Pembayaran</b>${escapeHTML(payment.type || "-")}</span><span><b>Nama Vendor</b>${escapeHTML(vendor?.name || "-")}</span><span><b>Nama Klien</b>${escapeHTML(client?.name || "-")}</span><span><b>Nama Proyek</b>${escapeHTML(project?.name || "-")}</span><span><b>Metode Pembayaran</b>${escapeHTML(payment.method || "-")}</span><span class="dashboard-detail-wide"><b>Keterangan</b>${escapeHTML(payment.notes || "-")}</span>`;
    } else {
        return;
    }

    title.textContent = heading;
    subtitle.textContent = subheading;
    content.classList.remove("finance-detail-content", "finance-chart-day-detail");
    content.classList.add("single-activity-detail");
    content.innerHTML = `<article class="dashboard-activity-detail-card"><div class="dashboard-activity-detail-total"><span>Nominal Transaksi</span><strong class="${amountClass}">${amountClass === "income" ? "+ " : "− "}${formatRupiah(amount)}</strong></div><div class="detail-card-grid">${fields}<span class="dashboard-detail-wide"><b>Bukti</b>${renderDashboardDetailProof(proof)}</span></div></article>`;
    modal.classList.add("show");
}

function renderUpcomingSchedules() {
    const container = document.getElementById("upcomingSchedules");
    if (!container) return;
    const today = getLocalDateKey();
    const allSchedules = getAllSchedules()
        .filter(item => {
            const project = appData.projects.find(projectItem => projectItem.id === item.projectId);
            return item.date >= today && !item.completed && (item.source !== "project" || project?.eventStatus !== "cancel");
        })
        .sort((a, b) => `${a.date || ""}${a.title || ""}`.localeCompare(`${b.date || ""}${b.title || ""}`));
    const schedules = allSchedules.slice(0, 10);
    setDashboardFeedCount("upcomingSchedulesCount", schedules.length, allSchedules.length);
    if (!schedules.length) return renderDashboardFeedEmpty(container, "○", "Belum ada jadwal terdekat", "Agenda mulai hari ini akan muncul di sini.");
    container.innerHTML = schedules.map(item => {
        const project = appData.projects.find(projectItem => projectItem.id === item.projectId);
        const client = appData.clients.find(clientItem => clientItem.id === project?.clientId);
        const meta = [project?.name || "Agenda umum", client?.name].filter(Boolean).join(" · ");
        return `<button class="dashboard-feed-item" type="button" onclick="openScheduleDetail('${escapeHTML(item.id)}', '${escapeHTML(item.date)}')">${getDashboardDateBadge(item.date)}<span class="dashboard-feed-copy"><strong>${escapeHTML(item.title || "Agenda")}</strong><small><b class="dashboard-day-distance">${escapeHTML(getDashboardDayDistance(item.date))}</b>${meta ? ` · ${escapeHTML(meta)}` : ""}</small></span><span class="dashboard-feed-tag">${escapeHTML(item.source === "project" ? "Acara" : item.category || "Agenda")}</span></button>`;
    }).join("");
}

function renderRecentPayments() {
    const container = document.getElementById("recentPayments");
    if (!container) return;
    const allPayments = [...appData.payments].sort((a, b) => `${b.date || ""}${b.createdAt || ""}`.localeCompare(`${a.date || ""}${a.createdAt || ""}`));
    const payments = allPayments.slice(0, 10);
    setDashboardFeedCount("recentPaymentsCount", payments.length, allPayments.length);
    if (!payments.length) return renderDashboardFeedEmpty(container, "Rp", "Belum ada pembayaran customer", "Transaksi pembayaran klien akan muncul di sini.");
    container.innerHTML = payments.map(payment => {
        const project = appData.projects.find(item => item.id === payment.projectId);
        const client = appData.clients.find(item => item.id === project?.clientId);
        const meta = [client?.name || "Klien tidak ditemukan", project?.name || "Proyek tidak ditemukan", payment.method].filter(Boolean).join(" · ");
        return `<button class="dashboard-feed-item" type="button" onclick="openDashboardActivityDetail('clientPayment', '${escapeHTML(payment.id)}')">${getDashboardDateBadge(payment.date)}<span class="dashboard-feed-copy"><strong>${escapeHTML(payment.type || "Pembayaran Customer")}</strong><small>${escapeHTML(meta)}</small></span><span class="dashboard-feed-amount income">+ ${formatRupiah(payment.amount)}</span></button>`;
    }).join("");
}

function renderRecentExpenses() {
    const container = document.getElementById("recentExpenses");
    if (!container) return;
    const allExpenses = [...appData.expenses].sort((a, b) => `${b.date || ""}${b.createdAt || ""}`.localeCompare(`${a.date || ""}${a.createdAt || ""}`));
    const expenses = allExpenses.slice(0, 10);
    setDashboardFeedCount("recentExpensesCount", expenses.length, allExpenses.length);
    if (!expenses.length) return renderDashboardFeedEmpty(container, "−", "Belum ada pengeluaran", "Biaya umum dan proyek akan muncul di sini.");
    container.innerHTML = expenses.map(expense => {
        const project = appData.projects.find(item => item.id === expense.projectId);
        const meta = [expense.categoryName || "Tanpa kategori", project?.name || "Pengeluaran umum"].join(" · ");
        return `<button class="dashboard-feed-item" type="button" onclick="openDashboardActivityDetail('expense', '${escapeHTML(expense.id)}')">${getDashboardDateBadge(expense.date)}<span class="dashboard-feed-copy"><strong>${escapeHTML(expense.description || "Pengeluaran")}</strong><small>${escapeHTML(meta)}</small></span><span class="dashboard-feed-amount expense">− ${formatRupiah(expense.amount)}</span></button>`;
    }).join("");
}

function renderRecentVendorPayments() {
    const container = document.getElementById("recentVendorPayments");
    if (!container) return;
    const allPayments = [...appData.vendorPayments].sort((a, b) => `${b.date || ""}${b.createdAt || ""}`.localeCompare(`${a.date || ""}${a.createdAt || ""}`));
    const payments = allPayments.slice(0, 10);
    setDashboardFeedCount("recentVendorPaymentsCount", payments.length, allPayments.length);
    if (!payments.length) return renderDashboardFeedEmpty(container, "V", "Belum ada pembayaran vendor", "Transaksi pembayaran vendor akan muncul di sini.");
    container.innerHTML = payments.map(payment => {
        const vendor = appData.vendors.find(item => item.id === payment.vendorId);
        const project = appData.projects.find(item => item.id === vendor?.projectId);
        const client = appData.clients.find(item => item.id === project?.clientId);
        const meta = [project?.name || "Proyek tidak ditemukan", client?.name, payment.method].filter(Boolean).join(" · ");
        return `<button class="dashboard-feed-item" type="button" onclick="openDashboardActivityDetail('vendorPayment', '${escapeHTML(payment.id)}')">${getDashboardDateBadge(payment.date)}<span class="dashboard-feed-copy"><strong>${escapeHTML(vendor?.name || "Vendor tidak ditemukan")} · ${escapeHTML(payment.type || "Pembayaran")}</strong><small>${escapeHTML(meta)}</small></span><span class="dashboard-feed-amount expense">− ${formatRupiah(payment.amount)}</span></button>`;
    }).join("");
}

/* Restore the requested menu immediately, before Supabase finishes loading. */
function restoreInitialPageFromHash() {
    const requestedPage = window.location.hash.replace("#", "").trim();
    const pageId = requestedPage && pageInfo[requestedPage] ? requestedPage : "dashboard";
    document.querySelectorAll(".page").forEach(page => page.classList.toggle("active", page.id === pageId));
    document.querySelectorAll(".sidebar-menu .menu-item").forEach(item => {
        item.classList.toggle("active", item.getAttribute("onclick")?.includes(`showPage('${pageId}')`));
    });
    updatePageHeader(pageId);
}

restoreInitialPageFromHash();


/* =========================================================
   DATE
========================================================= */

function formatDate(date) {

    if (!date) return "-";


    const parsed =
        new Date(date);


    if (Number.isNaN(parsed.getTime())) {

        return date;

    }


    return ID_SHORT_DATE_FORMATTER.format(parsed);

}


/* =========================================================
   ESCAPE HTML
========================================================= */

function escapeHTML(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

}


/* =========================================================
   REFRESH APP
========================================================= */

function refreshApp() {

    updateDashboard();

    renderUpcomingSchedules();

    renderRecentPayments();

    renderRecentExpenses();

    renderRecentVendorPayments();

}


/* =========================================================
   INITIALIZE
========================================================= */

function initializeApp() {
    const hash =
        window.location.hash
            .replace("#", "")
            .trim();

    if (hash && pageInfo[hash]) {
        showPage(hash);
    } else {
        showPage("dashboard");
    }
}


/* =========================================================
   START
========================================================= */

/* Startup is registered once at the end of this file. */

/* =========================================================
   CLIENT MODULE
========================================================= */


/* =========================================================
   OPEN CLIENT MODAL
========================================================= */

function openClientModal(clientId = null) {
    const modal = document.getElementById("clientModal");
    const form = document.getElementById("clientForm");
    const title = document.getElementById("clientModalTitle");
    if (!modal || !form || !title) return;

    form.reset();
    document.getElementById("clientId").value = "";

    if (clientId) {
        const client = appData.clients.find(item => item.id === clientId);
        if (!client) return;

        title.textContent = "Edit Klien";
        document.getElementById("clientId").value = client.id;
        document.getElementById("clientName").value = client.name || "";
        document.getElementById("clientPhone").value = client.phone || "";
        document.getElementById("clientEmail").value = client.email || "";
        document.getElementById("clientAddress").value = client.address || "";
    } else {
        title.textContent = "Tambah Klien";
    }

    modal.classList.add("show");
}


/* =========================================================
   CLOSE CLIENT MODAL
========================================================= */

function closeClientModal() {

    const modal =
        document.getElementById("clientModal");

    if (!modal) return;

    modal.classList.remove("show");

}


/* =========================================================
   SAVE CLIENT
========================================================= */

function saveClient(event) {

    event.preventDefault();


    const id =
        document.getElementById("clientId").value;


    const existingClient = id
        ? appData.clients.find(item => item.id === id)
        : null;

    const clientData = {
        name: document.getElementById("clientName").value.trim(),
        phone: document.getElementById("clientPhone").value.trim(),
        email: document.getElementById("clientEmail").value.trim(),
        address: document.getElementById("clientAddress").value.trim(),

        /* Preserve legacy project information when editing an existing client. */
        event: existingClient?.event || "",
        eventDate: existingClient?.eventDate || "",
        location: existingClient?.location || "",
        pic: existingClient?.pic || "",
        notes: existingClient?.notes || "",
        status: existingClient?.status || "aktif"
    };


    /* =========================
       EDIT
    ========================== */

    if (id) {

        const index =
            appData.clients.findIndex(
                item => item.id === id
            );

        if (index !== -1) {

            appData.clients[index] = {

                ...appData.clients[index],

                ...clientData,

                updatedAt:
                    new Date().toISOString()

            };

        }

    }


    /* =========================
       TAMBAH
    ========================== */

    else {

        appData.clients.push({

            id: generateClientId(),

            ...clientData,

            createdAt:
                new Date().toISOString(),

            updatedAt:
                new Date().toISOString()

        });

        clientCurrentPage = clientSortDirection === "desc"
            ? 1
            : Math.max(1, Math.ceil(appData.clients.length / clientRowsPerPage));
        clientPageWindowStart = clientCurrentPage === 1
            ? 1
            : Math.max(1, clientCurrentPage - 4);

    }

    /* =========================
       SAVE
    ========================== */

    const savePromise = window.saveClients(appData.clients);


    /* =========================
       REFRESH
    ========================== */

    renderClients();

    renderProjects();

    renderInvoices();

    renderScheduleViews();

    updateDashboard();

    closeClientModal();

    return savePromise;

}


/* =========================================================
   RENDER CLIENTS
========================================================= */

function renderClients() {

    const tbody =
        document.getElementById(
            "clientsTableBody"
        );

    const empty =
        document.getElementById(
            "clientsEmpty"
        );

    const searchInput =
        document.getElementById(
            "clientSearch"
        );


    if (!tbody) return;


    const search =
        searchInput
            ? searchInput.value
                .trim()
                .toLowerCase()
            : "";


    const clients =
        appData.clients.filter(client => {

            const searchableText = [

                client.name,
                client.phone,
                client.email,
                client.event,
                client.location,
                client.pic

            ]
                .join(" ")
                .toLowerCase();


            const statusMatch =
                clientStatusFilter === "all" ||
                (client.status || "aktif") === clientStatusFilter;

            return statusMatch && searchableText.includes(search);

        });


    tbody.innerHTML = "";


    /* =========================
       TIDAK ADA DATA
    ========================== */

    if (clients.length === 0) {

        empty.style.display = "flex";

        return;

    }


    empty.style.display = "none";


    /* =========================
       RENDER
    ========================== */

    clients.forEach(client => {

        const row =
            document.createElement("tr");


        row.innerHTML = `

            <td>

                <div class="client-name">
                    ${escapeHTML(client.name)}
                </div>

                <span class="client-sub">
                    ${escapeHTML(client.email || "-")}
                </span>

            </td>


            <td>
                ${escapeHTML(client.event || "-")}
            </td>


            <td>
                ${formatDate(client.eventDate)}
            </td>


            <td>
                ${escapeHTML(client.location || "-")}
            </td>


            <td>
                ${escapeHTML(client.phone || "-")}
            </td>

            <td>
                <span class="status-badge ${(client.status || "aktif") === "selesai" ? "lunas" : (client.status || "aktif") === "cancel" || (client.status || "aktif") === "belum" ? "belum" : "proses"}">
                    ${(client.status || "aktif") === "selesai" ? "Selesai" : (client.status || "aktif") === "cancel" ? "Cancel" : (client.status || "aktif") === "belum" ? "Belum Berjalan" : "Aktif"}
                </span>
            </td>


            <td>

                <div class="table-actions">

                    <button
                        class="action-button"
                        onclick="openClientModal('${client.id}')">

                        Edit

                    </button>


                    <button
                        class="action-button"
                        onclick="toggleClientVendors('${client.id}')">

                        Vendor

                    </button>


                    <button
                        class="action-button delete"
                        onclick="deleteClient('${client.id}')">

                        Hapus

                    </button>

                </div>

            </td>

        `;


        tbody.appendChild(row);

        const detailRow = document.createElement("tr");
        detailRow.id = `client-vendors-${client.id}`;
        detailRow.className = "client-detail-row";
        detailRow.innerHTML = `<td colspan="7"><div class="client-vendor-details">${renderClientVendorDetails(client.id)}</div></td>`;
        tbody.appendChild(detailRow);

    });

}

function renderClientVendorDetails(clientId) {
    const projects = appData.projects.filter(project => project.clientId === clientId);
    const vendors = appData.vendors.filter(vendor => projects.some(project => project.id === vendor.projectId));

    if (!vendors.length) {
        return `<span class="detail-muted">Belum ada vendor yang terhubung ke proyek client ini.</span>`;
    }

    return vendors.map(vendor => {
        const project = projects.find(item => item.id === vendor.projectId);
        const ledgerPaid = appData.vendorPayments
            .filter(payment => payment.vendorId === vendor.id)
            .reduce((total, payment) => total + (Number(payment.amount) || 0), 0);
       const paid =
    ledgerPaid +
    (Number(vendor.dp) || 0) +
    (Number(vendor.settlement) || 0);
        const vendorCost = getVendorCalculatedCost(vendor);
        const remaining = getVendorRemaining(vendor);
        return `<div class="client-vendor-item"><div><strong>${escapeHTML(vendor.name)}</strong><span>${escapeHTML(project?.name || "-")}</span></div><div><strong>${formatRupiah(vendorCost)}</strong><span>Sisa ${formatRupiah(remaining)}</span></div></div>`;
    }).join("");
}

function toggleClientVendors(clientId) {
    const row = document.getElementById(`client-vendors-${clientId}`);
    if (row) row.classList.toggle("show");
}


/* =========================================================
   DELETE CLIENT
========================================================= */

function deleteClient(clientId) {

    const client =
        appData.clients.find(
            item => item.id === clientId
        );


    if (!client) return;

    const linkedProjects = appData.projects.filter(project => project.clientId === clientId);
    if (linkedProjects.length) {
        showDaysheetMessage(
            "Klien masih digunakan",
            `Klien ini masih terhubung ke ${linkedProjects.length} proyek. Hapus atau pindahkan proyeknya terlebih dahulu.`
        );
        return;
    }


    const confirmed =
        confirm(
            `Hapus data klien "${client.name}"?`
        );


    if (!confirmed) return;


    appData.clients =
        appData.clients.filter(
            item => item.id !== clientId
        );


    const savePromise = window.saveClients(appData.clients);


    renderClients();

    updateDashboard();

    return savePromise;

}


/* =========================================================
   CLIENT ID
========================================================= */

function generateClientId() {

    return (
        "CL-" +
        Date.now().toString(36) +
        "-" +
        Math.random()
            .toString(36)
            .substring(2, 7)
    ).toUpperCase();

}



/* =========================================================
   PROJECT MODULE
========================================================= */


/* =========================================================
   OPEN PROJECT MODAL
========================================================= */

function openProjectModal(projectId = null) {

    const modal =
        document.getElementById("projectModal");

    const form =
        document.getElementById("projectForm");

    const title =
        document.getElementById("projectModalTitle");

    if (!modal || !form) return;

    form.reset();

    document.getElementById("projectId").value = "";

    updateProjectClientDropdown();
    updateProjectPackageDropdown();


    if (projectId) {

        const project =
            appData.projects.find(
                item => item.id === projectId
            );

        if (!project) return;

        title.textContent = "Edit Proyek";

        document.getElementById("projectId").value =
            project.id;

        document.getElementById("projectClient").value =
            project.clientId || "";

        document.getElementById("projectName").value =
            project.name || "";

        document.getElementById("projectEvent").value =
            project.event || "";

        updateProjectPackageDropdown(project.package || "");

        setCurrencyInputValue("projectTotal", project.total);

        document.getElementById("projectIncludes").value =
            project.includes || "";

        setCurrencyInputValue("projectDP", project.dp);

        setCurrencyInputValue("projectInstallment", project.installment);

        setCurrencyInputValue("projectSettlement", project.settlement);

        document.getElementById("projectNotes").value =
            project.notes || "";

    } else {

        title.textContent = "Tambah Proyek";

    }


    modal.classList.add("show");

}


/* =========================================================
   CLOSE
========================================================= */

function closeProjectModal() {

    const modal =
        document.getElementById("projectModal");

    if (!modal) return;

    modal.classList.remove("show");
    closeProjectMapPicker();
    closeVendorUnitMenus();

}


/* =========================================================
   CLIENT DROPDOWN
========================================================= */

function updateProjectClientDropdown() {

    const select =
        document.getElementById("projectClient");

    if (!select) return;

    select.innerHTML = `
        <option value="">
            Pilih Klien
        </option>
    `;


    appData.clients.forEach(client => {

        const option =
            document.createElement("option");

        option.value = client.id;

        option.textContent = client.name;

        select.appendChild(option);

    });

    enhanceProjectSelect(select);

}


function updateProjectPackageDropdown(selectedPackage = "") {
    const select = document.getElementById("projectPackage");
    if (!select) return;

    select.innerHTML = `
        <option value="">
            Pilih Paket
        </option>
    `;

    appData.packages.forEach(packageItem => {
        const option = document.createElement("option");
        option.value = packageItem.name;
        option.dataset.packageId = packageItem.id;
        option.textContent = packageItem.name;
        select.appendChild(option);
    });

    if (selectedPackage && !appData.packages.some(item => item.name === selectedPackage)) {
        const legacyOption = document.createElement("option");
        legacyOption.value = selectedPackage;
        legacyOption.textContent = `${selectedPackage} (paket lama)`;
        select.appendChild(legacyOption);
    }

    select.value = selectedPackage;
}


function updateProjectPackageDetails() {
    const select = document.getElementById("projectPackage");
    const includes = document.getElementById("projectIncludes");
    if (!select) return;

    const packageItem = appData.packages.find(item => item.name === select.value);
    if (!packageItem) return;

    setCurrencyInputValue("projectTotal", packageItem.price);
    if (includes && Array.isArray(packageItem.services) && packageItem.services.length) {
        includes.value = packageItem.services.map(service => `- ${service}`).join("\n");
    }
}


/* =========================================================
   SAVE PROJECT
========================================================= */

function saveProject(event) {

    event.preventDefault();


    const id =
        document.getElementById("projectId").value;


    const total = getCurrencyInputValue("projectTotal");

const clientId =
    document.getElementById("projectClient").value;

const projectData = {

    clientId,

    name:
        document
            .getElementById("projectName")
            .value
            .trim(),

    event:
        document
            .getElementById("projectEvent")
            .value
            .trim(),

    package:
        document
            .getElementById("projectPackage")
            .value
            .trim(),

    total,

    includes:
        document
            .getElementById("projectIncludes")
            .value
            .trim(),

    dp:
        getCurrencyInputValue("projectDP"),

    installment:
        getCurrencyInputValue("projectInstallment"),

    settlement:
        getCurrencyInputValue("projectSettlement"),

    notes:
        document
            .getElementById("projectNotes")
            .value
            .trim(),

    updatedAt:
        new Date().toISOString()
};

    /* =========================
       EDIT
    ========================== */

    if (id) {

        const index =
            appData.projects.findIndex(
                item => item.id === id
            );

        if (index !== -1) {

            appData.projects[index] = {

                ...appData.projects[index],

                ...projectData

            };

        }

    }


    /* =========================
       TAMBAH
    ========================== */

    else {

        appData.projects.push({

            id: generateProjectId(),

            ...projectData,

            createdAt:
                new Date().toISOString()

        });

    }


    window.saveProjects(appData.projects);


    renderProjects();

    updateDashboard();

    closeProjectModal();

}


/* =========================================================
   GET PROJECT PAID
========================================================= */
function getProjectPaid(project) {
    const ledgerPaid = appData.payments
        .filter(payment => payment.projectId === project.id)
        .reduce(
            (total, payment) =>
                total + (Number(payment.amount) || 0),
            0
        );

    if (ledgerPaid > 0) return ledgerPaid;

    return (Number(project.dp) || 0) +
        (Number(project.installment) || 0) +
        (Number(project.settlement) || 0);
}

function getProjectRemaining(project) {
    if ((project?.eventStatus || "aktif") === "cancel") return 0;
    return Math.max((Number(project?.total) || 0) - getProjectPaid(project), 0);
}

/* =========================================================
   PROJECT STATUS
========================================================= */

function getProjectStatus(project) {

    const total =
        Number(project.total) || 0;

    const paid =
        getProjectPaid(project);


    if (total <= 0) {

        return "belum";

    }


    if (paid >= total) {

        return "lunas";

    }


    if (paid > 0) {

        return "proses";

    }


    return "belum";

}


/* =========================================================
   RENDER PROJECTS
========================================================= */

function renderProjects() {

    const tbody =
        document.getElementById(
            "projectsTableBody"
        );

    const empty =
        document.getElementById(
            "projectsEmpty"
        );

    const searchInput =
        document.getElementById(
            "projectSearch"
        );


    if (!tbody) return;


    const search =
        searchInput
            ? searchInput.value
                .trim()
                .toLowerCase()
            : "";


    const projects =
        appData.projects.filter(project => {

            const client =
                appData.clients.find(
                    item => item.id === project.clientId
                );


            const searchable = [

                project.name,

                project.event,

                project.package,

                appData.vendors
                    .filter(vendor => vendor.projectId === project.id)
                    .map(vendor => vendor.name)
                    .join(" "),

                client?.name,

                client?.phone

            ]
                .join(" ")
                .toLowerCase();


            return searchable.includes(search);

        });


    tbody.innerHTML = "";


    if (projects.length === 0) {

        empty.style.display = "flex";

        return;

    }


    empty.style.display = "none";


    projects.forEach(project => {

        const client =
            appData.clients.find(
                item => item.id === project.clientId
            );

        const projectVendors =
            appData.vendors
                .filter(vendor => vendor.projectId === project.id)
                .map(vendor => vendor.name);


        const paid =
            getProjectPaid(project);


        const remaining =
            Math.max(
                (Number(project.total) || 0) - paid,
                0
            );


        const status =
            getProjectStatus(project);


        let statusText = "Belum Bayar";

        if (status === "proses") {
            statusText = "Berjalan";
        }

        if (status === "lunas") {
            statusText = "Lunas";
        }


        const row =
            document.createElement("tr");


        row.innerHTML = `

            <td>

                <div class="project-name">
                    ${escapeHTML(project.name)}
                </div>

                <span class="project-sub">
                    ${escapeHTML(project.event || "-")}
                </span>

            </td>


            <td>
                ${escapeHTML(client?.name || "-")}
            </td>


            <td>
                ${escapeHTML(project.package || "-")}
            </td>


            <td>
                ${escapeHTML(projectVendors.join(", ") || "-")}
            </td>


            <td>
                ${formatRupiah(project.total)}
            </td>


            <td class="payment-value">
                ${formatRupiah(paid)}
            </td>


            <td class="payment-remaining">
                ${formatRupiah(remaining)}
            </td>


            <td>

                <span
                    class="status-badge ${status}">

                    ${statusText}

                </span>

            </td>


            <td>

                <div class="table-actions">

                    <button
                        class="action-button"
                        onclick="openProjectModal('${project.id}')">

                        Edit

                    </button>

                    <button
                        class="action-button"
                        onclick="openProjectPaymentHistory('${project.id}')">

                        Riwayat

                    </button>

                    <button
                        class="action-button"
                        onclick="openProjectPaymentModal('${project.id}')">

                        Input Klien Bayar

                    </button>


                    <button
                        class="action-button delete"
                        onclick="deleteProject('${project.id}')">

                        Hapus

                    </button>

                </div>

            </td>

        `;


        tbody.appendChild(row);

    });

}


/* =========================================================
   DELETE PROJECT
========================================================= */

function deleteProject(projectId) {

    const project =
        appData.projects.find(
            item => item.id === projectId
        );


    if (!project) return;


    if (
        !confirm(
            `Hapus proyek "${project.name}"?`
        )
    ) {

        return;

    }


    const removedVendorIds = new Set(appData.vendors.filter(item => item.projectId === projectId).map(item => item.id));
    appData.projects = appData.projects.filter(item => item.id !== projectId);
    appData.payments = appData.payments.filter(item => item.projectId !== projectId);
    appData.invoices = appData.invoices.filter(item => item.projectId !== projectId);
    appData.vendors = appData.vendors.filter(item => item.projectId !== projectId);
    appData.vendorPayments = appData.vendorPayments.filter(item => !removedVendorIds.has(item.vendorId));
    appData.schedules = appData.schedules.filter(item => item.projectId !== projectId);
    appData.expenses.forEach(item => {
        if (item.projectId === projectId) item.projectId = "";
    });

    const savePromise = window.saveProjects(appData.projects);


    renderProjects();

    updateDashboard();

    return savePromise;

}


/* =========================================================
   PROJECT ID
========================================================= */

function generateProjectId() {

    return (
        "PR-" +
        Date.now().toString(36) +
        "-" +
        Math.random()
            .toString(36)
            .substring(2, 7)
    ).toUpperCase();

}


/* =========================================================
   PAYMENT MODULE
========================================================= */


/* =========================================================
   OPEN MODAL
========================================================= */

function openPaymentModal(paymentId = null) {

    const modal =
        document.getElementById("paymentModal");

    const form =
        document.getElementById("paymentForm");

    const title =
        document.getElementById("paymentModalTitle");

    if (!modal || !form) return;

    const payment = paymentId
        ? appData.payments.find(item => item.id === paymentId)
        : null;

    if (paymentId && !payment) return;

    form.reset();

    document.getElementById("paymentId").value = "";

    const projectSelect = document.getElementById("paymentProject");
    projectSelect.disabled = false;
    projectSelect.closest(".project-custom-select")?.classList.remove("is-locked");
    const lockedHint = document.getElementById("paymentProjectLockedHint");
    if (lockedHint) {
        lockedHint.textContent = "Proyek otomatis mengikuti tombol Bayar yang dipilih.";
        lockedHint.hidden = true;
    }

    updatePaymentProjectDropdown(payment?.projectId || "");


    /* DEFAULT DATE */

    document.getElementById("paymentDate").value =
        new Date().toISOString().split("T")[0];


    if (paymentId) {

        title.textContent =
            "Edit Pembayaran";

        document.getElementById("paymentId").value =
            payment.id;

        document.getElementById("paymentProject").value =
            payment.projectId || "";

        document.getElementById("paymentDate").value =
            payment.date || "";

        document.getElementById("paymentType").value =
            payment.type || "";

        setCurrencyInputValue("paymentAmount", payment.amount);

        document.getElementById("paymentMethod").value =
            payment.method || "";

        document.getElementById("paymentNotes").value =
            payment.notes || "";

    } else {

        title.textContent =
            "Tambah Pembayaran";

    }

    updatePaymentAmountState();
    enhanceProjectSelect(document.getElementById("paymentProject"));
    enhanceProjectSelect(document.getElementById("paymentType"));
    enhanceProjectSelect(document.getElementById("paymentMethod"));
    syncProjectSelect(document.getElementById("paymentProject"));
    syncProjectSelect(document.getElementById("paymentType"));
    syncProjectSelect(document.getElementById("paymentMethod"));
    modal.classList.add("show");

}


/* =========================================================
   CLOSE
========================================================= */

function closePaymentModal() {

    const modal =
        document.getElementById("paymentModal");

    if (!modal) return;

    modal.classList.remove("show");
    closeProjectSelects();

}


/* =========================================================
   PROJECT DROPDOWN
========================================================= */

function updatePaymentProjectDropdown(selectedProjectId = "") {

    const select =
        document.getElementById("paymentProject");

    if (!select) return;


    select.innerHTML = `
        <option value="">
            Pilih Proyek
        </option>
    `;


    appData.projects
        .filter(project => getProjectRemaining(project) > 0 || project.id === selectedProjectId)
        .forEach(project => {

            const client =
                appData.clients.find(
                    item => item.id === project.clientId
                );


            const option =
                document.createElement("option");

            option.value =
                project.id;

            option.textContent =
                `${project.name} - ${client?.name || "Tanpa Klien"}`;

            select.appendChild(option);

        });

    enhanceProjectSelect(select);

}


/* =========================================================
   SAVE PAYMENT
========================================================= */

async function savePayment(event) {

    event.preventDefault();

    if (!document.getElementById("paymentProject").value) return alert("Pilih proyek terlebih dahulu.");
    if (!document.getElementById("paymentType").value) return alert("Pilih jenis pembayaran terlebih dahulu.");


    const id =
        document.getElementById("paymentId").value;


    const proofFile = document.getElementById("paymentProof").files[0];
    const proof = await readFileAsData(proofFile);
    const paymentData = {

        projectId:
            document
                .getElementById("paymentProject")
                .value,

        date:
            document
                .getElementById("paymentDate")
                .value,

        type:
            document
                .getElementById("paymentType")
                .value,

        amount: getCurrencyInputValue("paymentAmount"),

        proof,

        method:
            document
                .getElementById("paymentMethod")
                .value,

        notes:
            document
                .getElementById("paymentNotes")
                .value
                .trim(),

        updatedAt:
            new Date().toISOString()

    };


    /* EDIT */

    if (id) {

        const index =
            appData.payments.findIndex(
                item => item.id === id
            );


        if (index !== -1) {

            appData.payments[index] = {

                ...appData.payments[index],

                ...paymentData,

                proof: proof || appData.payments[index].proof || null

            };

        }

    }


    /* TAMBAH */

    else {

        appData.payments.push({

            id:
                generatePaymentId(),

            ...paymentData,

            createdAt:
                new Date().toISOString()

        });

    }


    const savePromise = window.savePayments(appData.payments);


    renderPayments();

    renderProjects();
    renderRecentPayments();

    updatePaymentSummary();

    updateDashboard();

    if (currentProjectHistoryId) renderProjectPaymentHistory(currentProjectHistoryId);

    closePaymentModal();

    return savePromise;

}


/* =========================================================
   RENDER
========================================================= */

let paymentCurrentPage = 1;
let paymentRowsPerPage = 10;
let paymentPageWindowStart = 1;
let paymentTypeFilter = "all";
let paymentSortField = "payment";
let paymentSortDirection = "desc";

function isDateWithinRange(value, from, to) {
    const date = String(value || "").slice(0, 10);
    if (!from && !to) return true;
    if (!date) return false;
    return (!from || date >= from) && (!to || date <= to);
}

function compareRecordsByDate(a, b, getValue, direction = "desc") {
    const aRaw = getValue(a);
    const bRaw = getValue(b);
    const aTime = Date.parse(aRaw || "");
    const bTime = Date.parse(bRaw || "");
    const aMissing = Number.isNaN(aTime);
    const bMissing = Number.isNaN(bTime);
    if (aMissing && bMissing) return 0;
    if (aMissing) return 1;
    if (bMissing) return -1;
    const order = aTime - bTime;
    return direction === "asc" ? order : -order;
}

function syncDateSortControls(group, activeField, direction) {
    document.querySelectorAll(`[data-date-sort-group="${group}"]`).forEach(button => {
        const active = button.dataset.dateSortField === activeField;
        button.classList.toggle("active", active);
        button.dataset.direction = active ? direction : "";
        button.setAttribute("aria-pressed", String(active));
        const header = button.closest("th");
        if (header) header.setAttribute("aria-sort", active ? (direction === "asc" ? "ascending" : "descending") : "none");
    });
}

function getFilteredPayments() {
    const search = (document.getElementById("paymentSearch")?.value || "").trim().toLowerCase();
    const dateFrom = document.getElementById("paymentDateFrom")?.value || "";
    const dateTo = document.getElementById("paymentDateTo")?.value || "";
    const dateField = document.getElementById("paymentDateFilterField")?.value || "payment";
    return appData.payments
        .filter(payment => {
            const project = appData.projects.find(item => item.id === payment.projectId);
            const client = appData.clients.find(item => item.id === project?.clientId);
            const matchesSearch = `${project?.name || ""} ${client?.name || ""}`
                .toLowerCase()
                .includes(search);
            const matchesType = paymentTypeFilter === "all" || payment.type === paymentTypeFilter;
            const filterDate = dateField === "created" ? payment.createdAt : payment.date;
            const matchesDate = isDateWithinRange(filterDate, dateFrom, dateTo);
            return matchesSearch && matchesType && matchesDate;
        })
        .sort((a, b) => compareRecordsByDate(
            a,
            b,
            item => paymentSortField === "created" ? item.createdAt : item.date,
            paymentSortDirection
        ));
}

function renderPayments() {

    const tbody =
        document.getElementById(
            "paymentsTableBody"
        );

    const empty =
        document.getElementById(
            "paymentsEmpty"
        );

    if (!tbody) return;
    const pagination = document.getElementById("paymentPagination");
    const payments = getFilteredPayments();
    updatePaymentSummary(payments);
    syncDateSortControls("payment", paymentSortField, paymentSortDirection);


    tbody.innerHTML = "";


    if (payments.length === 0) {

        empty.style.display = "flex";
        if (pagination) pagination.hidden = true;

        return;

    }


    empty.style.display = "none";


    const totalPages = Math.max(1, Math.ceil(payments.length / paymentRowsPerPage));
    paymentCurrentPage = Math.min(Math.max(paymentCurrentPage, 1), totalPages);
    const firstIndex = (paymentCurrentPage - 1) * paymentRowsPerPage;
    const visiblePayments = payments.slice(firstIndex, firstIndex + paymentRowsPerPage);

    visiblePayments.forEach(payment => {

        const project =
            appData.projects.find(
                item =>
                    item.id === payment.projectId
            );


        const client =
            appData.clients.find(
                item =>
                    item.id === project?.clientId
            );


        const row =
            document.createElement("tr");


        row.innerHTML = `

            <td>
                ${formatDate(payment.date)}
            </td>

            <td>
                ${payment.createdAt ? formatDate(payment.createdAt) : "-"}
            </td>


            <td>

                <div class="project-name">
                    ${escapeHTML(
                        project?.name || "-"
                    )}
                </div>

            </td>


            <td>
                ${escapeHTML(
                    client?.name || "-"
                )}
            </td>


            <td>

                <span class="status-badge proses">
                    ${escapeHTML(
                        payment.type || "-"
                    )}
                </span>

            </td>


            <td class="payment-value">

                ${formatRupiah(
                    payment.amount
                )}

            </td>


            <td>
                ${escapeHTML(
                    payment.method || "-"
                )}
            </td>


            <td>
                ${payment.proof?.data
                    ? `<a class="proof-link" href="${payment.proof.data}" download="${escapeHTML(payment.proof.name || "bukti-pembayaran")}" target="_blank" rel="noopener">Download bukti</a>`
                    : "-"}
            </td>


            <td>
                ${escapeHTML(
                    payment.notes || "-"
                )}
            </td>


            <td>

                <div class="table-actions">

                    <button
                        class="action-button"
                        onclick="openPaymentModal('${payment.id}')">

                        Edit

                    </button>


                    <button
                        class="action-button delete"
                        onclick="deletePayment('${payment.id}')">

                        Hapus

                    </button>

                    <button
                        class="action-button receipt-button"
                        onclick="downloadPaymentReceipt('${payment.id}', this)">

                        Download Kwitansi

                    </button>

                    <button class="action-button" onclick="sharePaymentReceipt('${payment.id}', this)">Kirim Kwitansi</button>

                </div>

            </td>

        `;


        tbody.appendChild(row);

    });

    renderPaymentPagination(payments.length);

}

function handlePaymentSearch() {
    paymentCurrentPage = 1;
    paymentPageWindowStart = 1;
    scheduleListRender("payments", renderPayments);
}

function togglePaymentDateSort(field = "payment") {
    const nextField = field === "created" ? "created" : "payment";
    if (paymentSortField === nextField) paymentSortDirection = paymentSortDirection === "asc" ? "desc" : "asc";
    else {
        paymentSortField = nextField;
        paymentSortDirection = "desc";
    }
    paymentCurrentPage = 1;
    paymentPageWindowStart = 1;
    renderPayments();
}

function setPaymentTypeFilter(type) {
    paymentTypeFilter = ["DP", "Cicilan", "Pelunasan"].includes(type) ? type : "all";
    paymentCurrentPage = 1;
    paymentPageWindowStart = 1;
    document.querySelectorAll("#paymentTypeTabs .filter-tab").forEach(button => {
        button.classList.toggle("active", button.dataset.paymentType === paymentTypeFilter);
    });
    renderPayments();
}

function resetPaymentFilters() {
    const search = document.getElementById("paymentSearch");
    const dateField = document.getElementById("paymentDateFilterField");
    const dateFrom = document.getElementById("paymentDateFrom");
    const dateTo = document.getElementById("paymentDateTo");
    if (search) search.value = "";
    if (dateField) dateField.value = "payment";
    if (dateFrom) dateFrom.value = "";
    if (dateTo) dateTo.value = "";
    syncProjectSelect(dateField);
    setPaymentTypeFilter("all");
}

function setPaymentRowsPerPage(value) {
    paymentRowsPerPage = Number(value) === 5 ? 5 : 10;
    paymentCurrentPage = 1;
    paymentPageWindowStart = 1;
    const valueElement = document.getElementById("paymentRowsPerPageValue");
    if (valueElement) valueElement.textContent = paymentRowsPerPage;
    document.querySelectorAll("#paymentPageSizeOptions [role='option']").forEach(option => {
        const isActive = Number(option.dataset.value) === paymentRowsPerPage;
        option.classList.toggle("active", isActive);
        option.setAttribute("aria-selected", String(isActive));
    });
    closePaymentRowsMenu();
    renderPayments();
}

function togglePaymentRowsMenu(event) {
    event?.stopPropagation();
    const dropdown = document.getElementById("paymentPageSizeDropdown");
    const trigger = document.getElementById("paymentPageSizeTrigger");
    if (!dropdown || !trigger) return;
    const isOpen = dropdown.classList.toggle("show");
    trigger.setAttribute("aria-expanded", String(isOpen));
}

function closePaymentRowsMenu() {
    document.getElementById("paymentPageSizeDropdown")?.classList.remove("show");
    document.getElementById("paymentPageSizeTrigger")?.setAttribute("aria-expanded", "false");
}

function choosePaymentRowsPerPage(value) {
    setPaymentRowsPerPage(value);
}

function changePaymentPage(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredPayments().length / paymentRowsPerPage));
    paymentCurrentPage = Math.min(totalPages, Math.max(1, paymentCurrentPage + Number(direction)));
    updatePaymentPageWindow(paymentCurrentPage, totalPages);
    renderPayments();
}

function goToPaymentPage(page) {
    const totalPages = Math.max(1, Math.ceil(getFilteredPayments().length / paymentRowsPerPage));
    paymentCurrentPage = Math.min(totalPages, Math.max(1, Number(page) || 1));
    updatePaymentPageWindow(paymentCurrentPage, totalPages);
    renderPayments();
}

function updatePaymentPageWindow(page, totalPages) {
    const windowSize = 3;
    if (totalPages <= 5 || page <= windowSize) {
        paymentPageWindowStart = 1;
        return;
    }
    if (page >= totalPages - windowSize + 1) {
        paymentPageWindowStart = Math.max(1, totalPages - windowSize + 1);
        return;
    }
    paymentPageWindowStart = Math.floor((page - 1) / windowSize) * windowSize + 1;
}

function shiftPaymentPageWindow(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredPayments().length / paymentRowsPerPage));
    const windowSize = 3;
    const lastWindowStart = Math.max(1, totalPages - windowSize + 1);
    paymentPageWindowStart = Math.min(lastWindowStart, Math.max(1, paymentPageWindowStart + (Number(direction) * windowSize)));
    paymentCurrentPage = paymentPageWindowStart;
    renderPayments();
}

function renderPaymentPagination(totalItems) {
    const pagination = document.getElementById("paymentPagination");
    const pageButtons = document.getElementById("paymentPageButtons");
    const summary = document.getElementById("paymentPageSummary");
    const previous = document.getElementById("paymentPrevPage");
    const next = document.getElementById("paymentNextPage");
    if (!pagination || !pageButtons || !summary || !previous || !next) return;

    const totalPages = Math.max(1, Math.ceil(totalItems / paymentRowsPerPage));
    updatePaymentPageWindow(paymentCurrentPage, totalPages);
    const firstItem = ((paymentCurrentPage - 1) * paymentRowsPerPage) + 1;
    const lastItem = Math.min(paymentCurrentPage * paymentRowsPerPage, totalItems);
    const controls = [];
    const addPageButton = page => controls.push(`<button type="button" class="${page === paymentCurrentPage ? "active" : ""}" onclick="goToPaymentPage(${page})" ${page === paymentCurrentPage ? 'aria-current="page"' : ""}>${page}</button>`);

    if (totalPages <= 5) {
        for (let page = 1; page <= totalPages; page += 1) addPageButton(page);
    } else {
        const windowEnd = Math.min(totalPages, paymentPageWindowStart + 2);
        addPageButton(1);
        if (paymentPageWindowStart > 2) controls.push('<button type="button" class="client-page-jump" onclick="shiftPaymentPageWindow(-1)" aria-label="Tampilkan tiga halaman sebelumnya">\u2026</button>');
        for (let page = Math.max(2, paymentPageWindowStart); page <= Math.min(totalPages - 1, windowEnd); page += 1) addPageButton(page);
        if (windowEnd < totalPages - 1) controls.push('<button type="button" class="client-page-jump" onclick="shiftPaymentPageWindow(1)" aria-label="Tampilkan tiga halaman berikutnya">\u2026</button>');
        addPageButton(totalPages);
    }

    pageButtons.innerHTML = controls.join("");
    summary.textContent = `${firstItem}\u2013${lastItem} dari ${totalItems} pembayaran`;
    previous.disabled = paymentCurrentPage === 1;
    next.disabled = paymentCurrentPage === totalPages;
    pagination.hidden = false;
}

let currentPaymentLedger = "client";
let vendorPaymentCurrentPage = 1;
let vendorPaymentRowsPerPage = 10;
let vendorPaymentPageWindowStart = 1;
let vendorPaymentTypeFilter = "all";
let vendorPaymentSortField = "payment";
let vendorPaymentSortDirection = "desc";

function switchPaymentLedger(ledger = "client") {
    currentPaymentLedger = ledger === "vendor" ? "vendor" : "client";
    closePaymentRowsMenu();
    closeVendorPaymentRowsMenu();
    const isVendor = currentPaymentLedger === "vendor";
    const clientSection = document.getElementById("paymentClientSection");
    const vendorSection = document.getElementById("paymentVendorSection");
    if (clientSection) clientSection.hidden = isVendor;
    if (vendorSection) vendorSection.hidden = !isVendor;
    const clientTab = document.getElementById("paymentClientTab");
    const vendorTab = document.getElementById("paymentVendorTab");
    clientTab?.classList.toggle("active", !isVendor);
    vendorTab?.classList.toggle("active", isVendor);
    clientTab?.setAttribute("aria-selected", String(!isVendor));
    vendorTab?.setAttribute("aria-selected", String(isVendor));
    const title = document.getElementById("paymentPageTitle");
    const subtitle = document.getElementById("paymentPageSubtitle");
    const action = document.getElementById("paymentPageAction");
    if (title) title.textContent = isVendor ? "Pembayaran Vendor" : "Pembayaran Klien";
    if (subtitle) subtitle.textContent = isVendor ? "Catat DP, cicilan, dan pelunasan kepada vendor." : "Catat DP, cicilan, dan pelunasan dari setiap klien.";
    if (action) {
        action.textContent = isVendor ? "+ Tambah Pembayaran Vendor" : "+ Tambah Pembayaran";
        action.onclick = isVendor ? () => openVendorPaymentModal() : () => openPaymentModal();
    }
    if (isVendor) renderVendorPaymentsPage();
    else renderPayments();
}

function getFilteredVendorPayments() {
    const search = (document.getElementById("vendorPaymentSearch")?.value || "").trim().toLocaleLowerCase("id-ID");
    const dateFrom = document.getElementById("vendorPaymentDateFrom")?.value || "";
    const dateTo = document.getElementById("vendorPaymentDateTo")?.value || "";
    const dateField = document.getElementById("vendorPaymentDateFilterField")?.value || "payment";
    return appData.vendorPayments.filter(payment => {
        const vendor = appData.vendors.find(item => item.id === payment.vendorId);
        const project = getVendorProject(vendor);
        const client = appData.clients.find(item => item.id === project?.clientId);
        const matchesSearch = `${vendor?.name || ""} ${project?.name || ""} ${client?.name || ""}`.toLocaleLowerCase("id-ID").includes(search);
        const matchesType = vendorPaymentTypeFilter === "all" || payment.type === vendorPaymentTypeFilter;
        const filterDate = dateField === "created" ? payment.createdAt : payment.date;
        return matchesSearch && matchesType && isDateWithinRange(filterDate, dateFrom, dateTo);
    }).sort((a, b) => compareRecordsByDate(
        a,
        b,
        item => vendorPaymentSortField === "created" ? item.createdAt : item.date,
        vendorPaymentSortDirection
    ));
}

function updateVendorPaymentPageSummary(payments) {
    const sumType = type => payments.filter(item => !type || item.type === type).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const values = {
        vendorPaymentPageTotal: sumType(""),
        vendorPaymentPageDP: sumType("DP"),
        vendorPaymentPageInstallment: sumType("Cicilan"),
        vendorPaymentPageSettlement: sumType("Pelunasan")
    };
    Object.entries(values).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = formatRupiah(value);
    });
}

function renderVendorPaymentsPage() {
    const tbody = document.getElementById("vendorPaymentsTableBody");
    const empty = document.getElementById("vendorPaymentsEmpty");
    const pagination = document.getElementById("vendorPaymentPagination");
    if (!tbody) return;
    const payments = getFilteredVendorPayments();
    syncDateSortControls("vendor-payment", vendorPaymentSortField, vendorPaymentSortDirection);
    updateVendorPaymentPageSummary(payments);
    const totalPages = Math.max(1, Math.ceil(payments.length / vendorPaymentRowsPerPage));
    vendorPaymentCurrentPage = Math.min(Math.max(vendorPaymentCurrentPage, 1), totalPages);
    const start = (vendorPaymentCurrentPage - 1) * vendorPaymentRowsPerPage;
    const visible = payments.slice(start, start + vendorPaymentRowsPerPage);
    tbody.innerHTML = visible.map(payment => {
        const vendor = appData.vendors.find(item => item.id === payment.vendorId);
        const project = getVendorProject(vendor);
        const client = appData.clients.find(item => item.id === project?.clientId);
        const proof = payment.proof?.data ? `<a class="proof-link" href="${payment.proof.data}" download="${escapeHTML(payment.proof.name || "bukti-pembayaran-vendor")}" target="_blank" rel="noopener">Download bukti</a>` : "-";
        return `<tr><td>${formatDate(payment.date)}</td><td>${payment.createdAt ? formatDate(payment.createdAt) : "-"}</td><td><strong>${escapeHTML(vendor?.name || "Vendor tidak ditemukan")}</strong></td><td>${escapeHTML(project?.name || "-")}</td><td>${escapeHTML(client?.name || "-")}</td><td><span class="status-badge proses">${escapeHTML(payment.type || "-")}</span></td><td class="payment-value">${formatRupiah(payment.amount)}</td><td>${escapeHTML(payment.method || "-")}</td><td>${proof}</td><td>${escapeHTML(payment.notes || "-")}</td><td><div class="table-actions"><button class="action-button" type="button" onclick="editVendorPayment('${payment.id}')">Edit</button><button class="action-button delete" type="button" onclick="deleteVendorPayment('${payment.id}')">Hapus</button></div></td></tr>`;
    }).join("");
    if (empty) empty.style.display = payments.length ? "none" : "flex";
    if (!payments.length) {
        if (pagination) pagination.hidden = true;
        return;
    }
    renderVendorPaymentPagination(payments.length);
}

function handleVendorPaymentSearch() {
    vendorPaymentCurrentPage = 1;
    vendorPaymentPageWindowStart = 1;
    scheduleListRender("vendor-payments", renderVendorPaymentsPage);
}

function toggleVendorPaymentDateSort(field = "payment") {
    const nextField = field === "created" ? "created" : "payment";
    if (vendorPaymentSortField === nextField) vendorPaymentSortDirection = vendorPaymentSortDirection === "asc" ? "desc" : "asc";
    else {
        vendorPaymentSortField = nextField;
        vendorPaymentSortDirection = "desc";
    }
    vendorPaymentCurrentPage = 1;
    vendorPaymentPageWindowStart = 1;
    renderVendorPaymentsPage();
}

function setVendorPaymentTypeFilter(type) {
    vendorPaymentTypeFilter = ["DP", "Cicilan", "Pelunasan"].includes(type) ? type : "all";
    vendorPaymentCurrentPage = 1;
    vendorPaymentPageWindowStart = 1;
    document.querySelectorAll("#vendorPaymentTypeTabs .filter-tab").forEach(button => button.classList.toggle("active", button.dataset.vendorPaymentType === vendorPaymentTypeFilter));
    renderVendorPaymentsPage();
}

function resetVendorPaymentFilters() {
    ["vendorPaymentSearch", "vendorPaymentDateFrom", "vendorPaymentDateTo"].forEach(id => {
        const input = document.getElementById(id);
        if (input) input.value = "";
    });
    const dateField = document.getElementById("vendorPaymentDateFilterField");
    if (dateField) dateField.value = "payment";
    syncProjectSelect(dateField);
    setVendorPaymentTypeFilter("all");
}

function setVendorPaymentRowsPerPage(value) {
    vendorPaymentRowsPerPage = Number(value) === 5 ? 5 : 10;
    vendorPaymentCurrentPage = 1;
    vendorPaymentPageWindowStart = 1;
    const valueElement = document.getElementById("vendorPaymentRowsPerPageValue");
    if (valueElement) valueElement.textContent = vendorPaymentRowsPerPage;
    document.querySelectorAll("#vendorPaymentPageSizeOptions [role='option']").forEach(option => {
        const active = Number(option.dataset.value) === vendorPaymentRowsPerPage;
        option.classList.toggle("active", active);
        option.setAttribute("aria-selected", String(active));
    });
    closeVendorPaymentRowsMenu();
    renderVendorPaymentsPage();
}

function toggleVendorPaymentRowsMenu(event) {
    event?.stopPropagation();
    const dropdown = document.getElementById("vendorPaymentPageSizeDropdown");
    const trigger = document.getElementById("vendorPaymentPageSizeTrigger");
    if (!dropdown || !trigger) return;
    const open = dropdown.classList.toggle("show");
    trigger.setAttribute("aria-expanded", String(open));
}

function closeVendorPaymentRowsMenu() {
    document.getElementById("vendorPaymentPageSizeDropdown")?.classList.remove("show");
    document.getElementById("vendorPaymentPageSizeTrigger")?.setAttribute("aria-expanded", "false");
}

function chooseVendorPaymentRowsPerPage(value) {
    setVendorPaymentRowsPerPage(value);
}

function updateVendorPaymentPageWindow(page, totalPages) {
    const windowSize = 3;
    if (totalPages <= 5 || page <= windowSize) vendorPaymentPageWindowStart = 1;
    else if (page >= totalPages - windowSize + 1) vendorPaymentPageWindowStart = Math.max(1, totalPages - windowSize + 1);
    else vendorPaymentPageWindowStart = Math.floor((page - 1) / windowSize) * windowSize + 1;
}

function changeVendorPaymentPage(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredVendorPayments().length / vendorPaymentRowsPerPage));
    vendorPaymentCurrentPage = Math.min(totalPages, Math.max(1, vendorPaymentCurrentPage + Number(direction)));
    updateVendorPaymentPageWindow(vendorPaymentCurrentPage, totalPages);
    renderVendorPaymentsPage();
}

function goToVendorPaymentPage(page) {
    const totalPages = Math.max(1, Math.ceil(getFilteredVendorPayments().length / vendorPaymentRowsPerPage));
    vendorPaymentCurrentPage = Math.min(totalPages, Math.max(1, Number(page) || 1));
    updateVendorPaymentPageWindow(vendorPaymentCurrentPage, totalPages);
    renderVendorPaymentsPage();
}

function shiftVendorPaymentPageWindow(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredVendorPayments().length / vendorPaymentRowsPerPage));
    const lastWindowStart = Math.max(1, totalPages - 2);
    vendorPaymentPageWindowStart = Math.min(lastWindowStart, Math.max(1, vendorPaymentPageWindowStart + (Number(direction) * 3)));
    vendorPaymentCurrentPage = vendorPaymentPageWindowStart;
    renderVendorPaymentsPage();
}

function renderVendorPaymentPagination(totalItems) {
    const pagination = document.getElementById("vendorPaymentPagination");
    const buttons = document.getElementById("vendorPaymentPageButtons");
    const summary = document.getElementById("vendorPaymentPageSummary");
    const previous = document.getElementById("vendorPaymentPrevPage");
    const next = document.getElementById("vendorPaymentNextPage");
    if (!pagination || !buttons || !summary || !previous || !next) return;
    const totalPages = Math.max(1, Math.ceil(totalItems / vendorPaymentRowsPerPage));
    updateVendorPaymentPageWindow(vendorPaymentCurrentPage, totalPages);
    const controls = [];
    const addPage = page => controls.push(`<button type="button" class="${page === vendorPaymentCurrentPage ? "active" : ""}" onclick="goToVendorPaymentPage(${page})" ${page === vendorPaymentCurrentPage ? 'aria-current="page"' : ""}>${page}</button>`);
    if (totalPages <= 5) {
        for (let page = 1; page <= totalPages; page += 1) addPage(page);
    } else {
        const windowEnd = Math.min(totalPages, vendorPaymentPageWindowStart + 2);
        addPage(1);
        if (vendorPaymentPageWindowStart > 2) controls.push('<button type="button" class="client-page-jump" onclick="shiftVendorPaymentPageWindow(-1)">\u2026</button>');
        for (let page = Math.max(2, vendorPaymentPageWindowStart); page <= Math.min(totalPages - 1, windowEnd); page += 1) addPage(page);
        if (windowEnd < totalPages - 1) controls.push('<button type="button" class="client-page-jump" onclick="shiftVendorPaymentPageWindow(1)">\u2026</button>');
        addPage(totalPages);
    }
    buttons.innerHTML = controls.join("");
    const first = ((vendorPaymentCurrentPage - 1) * vendorPaymentRowsPerPage) + 1;
    const last = Math.min(vendorPaymentCurrentPage * vendorPaymentRowsPerPage, totalItems);
    summary.textContent = `${first}\u2013${last} dari ${totalItems} pembayaran`;
    previous.disabled = vendorPaymentCurrentPage === 1;
    next.disabled = vendorPaymentCurrentPage === totalPages;
    pagination.hidden = false;
}

function getPaymentReceiptNumber(payment) {
    const datePart = String(payment?.date || payment?.createdAt || new Date().toISOString()).slice(0, 10).replace(/-/g, "");
    const idPart = String(payment?.id || "PAY").replace(/[^a-z0-9]/gi, "").slice(-5).toUpperCase() || "PAY";
    return `KWT-${datePart}-${idPart}`;
}

function numberToIndonesianWords(value) {
    const number = Math.floor(Math.abs(Number(value) || 0));
    const words = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
    const spell = amount => {
        if (amount < 12) return words[amount];
        if (amount < 20) return `${spell(amount - 10)} belas`;
        if (amount < 100) return `${spell(Math.floor(amount / 10))} puluh ${spell(amount % 10)}`;
        if (amount < 200) return `seratus ${spell(amount - 100)}`;
        if (amount < 1000) return `${spell(Math.floor(amount / 100))} ratus ${spell(amount % 100)}`;
        if (amount < 2000) return `seribu ${spell(amount - 1000)}`;
        if (amount < 1000000) return `${spell(Math.floor(amount / 1000))} ribu ${spell(amount % 1000)}`;
        if (amount < 1000000000) return `${spell(Math.floor(amount / 1000000))} juta ${spell(amount % 1000000)}`;
        if (amount < 1000000000000) return `${spell(Math.floor(amount / 1000000000))} miliar ${spell(amount % 1000000000)}`;
        return `${spell(Math.floor(amount / 1000000000000))} triliun ${spell(amount % 1000000000000)}`;
    };
    const result = number ? `${spell(number).replace(/\s+/g, " ").trim()} rupiah` : "nol rupiah";
    return result.charAt(0).toUpperCase() + result.slice(1);
}

async function buildPaymentReceiptPdf(paymentId) {
    const payment = appData.payments.find(item => item.id === paymentId);
    if (!payment) throw new Error("Data pembayaran tidak ditemukan.");
    const project = appData.projects.find(item => item.id === payment.projectId);
    const client = appData.clients.find(item => item.id === project?.clientId);
    const receiptNumber = getPaymentReceiptNumber(payment);
    const documentSettings = getDocumentSettings();
    const signatureAsset = documentSettings.signature?.data
        ? await loadPdfJpegAsset(documentSettings.signature.data).catch(error => { console.warn(error); return null; })
        : null;
    const logoBytes = await loadInvoiceLogoBytes();
    const logoHex = Array.from(logoBytes, byte => byte.toString(16).padStart(2, "0")).join("");
    const page = [];
    const cocoa = [0.24, 0.17, 0.12];
    const brown = [0.35, 0.26, 0.2];
    const muted = [0.52, 0.43, 0.35];
    const cream = [1, 0.985, 0.95];
    const softYolk = [1, 0.95, 0.79];
    const accent = [0.98, 0.68, 0.12];
    const border = [0.87, 0.77, 0.62];
    const white = [1, 1, 1];
    const color = values => values.join(" ");
    const textWidth = (text, size, bold = false) => toPdfAscii(text).replace(/\\[()\\]/g, "x").length * size * (bold ? 0.56 : 0.51);
    const drawText = (text, x, y, size = 10, options = {}) => {
        page.push(`${color(options.color || cocoa)} rg BT /${options.bold ? "F2" : "F1"} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${toPdfAscii(text)}) Tj ET`);
    };
    const drawRightText = (text, rightX, y, size = 10, options = {}) => {
        drawText(text, Math.max(24, rightX - textWidth(text, size, options.bold)), y, size, options);
    };
    const drawCenteredText = (text, centerX, y, size = 10, options = {}) => {
        drawText(text, centerX - (textWidth(text, size, options.bold) / 2), y, size, options);
    };
    const fillRect = (x, y, width, height, fillColor) => page.push(`${color(fillColor)} rg ${x} ${y} ${width} ${height} re f`);
    const line = (x1, y1, x2, y2, lineColor = border, width = 0.7) => page.push(`${color(lineColor)} RG ${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
    const roundedPath = (x, y, width, height, radius) => {
        const r = Math.min(radius, width / 2, height / 2), k = r * 0.5522847498;
        return `${x + r} ${y} m ${x + width - r} ${y} l ${x + width - r + k} ${y} ${x + width} ${y + r - k} ${x + width} ${y + r} c ${x + width} ${y + height - r} l ${x + width} ${y + height - r + k} ${x + width - r + k} ${y + height} ${x + width - r} ${y + height} c ${x + r} ${y + height} l ${x + r - k} ${y + height} ${x} ${y + height - r + k} ${x} ${y + height - r} c ${x} ${y + r} l ${x} ${y + r - k} ${x + r - k} ${y} ${x + r} ${y} c h`;
    };
    const fillRounded = (x, y, width, height, radius, fillColor) => page.push(`${color(fillColor)} rg ${roundedPath(x, y, width, height, radius)} f`);
    const strokeRounded = (x, y, width, height, radius) => page.push(`${color(border)} RG 0.8 w ${roundedPath(x, y, width, height, radius)} S`);
    const drawWrapped = (text, x, y, maxLength, size = 8, maxLines = 2, options = {}) => {
        wrapPdfText(text, maxLength).slice(0, maxLines).forEach((entry, index) => drawText(entry, x, y - (index * (size + 3)), size, options));
    };

    fillRounded(18, 18, 559, 324, 13, cream);
    strokeRounded(18, 18, 559, 324, 13);
    fillRounded(18, 260, 559, 82, 13, cocoa);
    fillRect(18, 260, 559, 41, cocoa);
    fillRect(18, 260, 559, 5, accent);
    page.push("q 42 0 0 42 38 280 cm /Logo Do Q");
    drawText("Satu Tujuan", 92, 309, 15, { bold: true, color: white });
    drawText("WEDDING DECORATION & EVENT PLANNER", 92, 291, 6.5, { bold: true, color: [0.85, 0.79, 0.72] });
    const receiptContact = [documentSettings.phone, documentSettings.email].filter(Boolean).join(" | ");
    if (receiptContact) drawText(receiptContact.slice(0, 58), 92, 279, 5.5, { color: [0.85, 0.79, 0.72] });
    drawRightText("KWITANSI", 552, 307, 20, { bold: true, color: [1, 0.77, 0.26] });
    drawRightText(receiptNumber, 552, 286, 8, { bold: true, color: white });

    drawText("Sudah diterima dari", 42, 235, 7.5, { bold: true, color: muted });
    drawText(client?.name || "-", 162, 234, 11, { bold: true, color: cocoa });
    line(162, 228, 552, 228);
    drawText("Untuk proyek", 42, 207, 7.5, { bold: true, color: muted });
    drawText(project?.name || "-", 162, 206, 10, { bold: true, color: brown });
    line(162, 200, 552, 200);

    fillRounded(42, 142, 510, 44, 9, softYolk);
    drawText("JUMLAH PEMBAYARAN", 56, 168, 7, { bold: true, color: muted });
    drawRightText(formatRupiah(payment.amount), 536, 158, 18, { bold: true, color: cocoa });
    drawText("Terbilang", 42, 124, 7.5, { bold: true, color: muted });
    drawWrapped(numberToIndonesianWords(payment.amount), 100, 123, 72, 8.5, 2, { bold: true, color: brown });

    drawText("Jenis Pembayaran", 42, 83, 6.8, { bold: true, color: muted });
    drawText(payment.type || "-", 42, 67, 9, { bold: true, color: cocoa });
    drawText("Metode", 185, 83, 6.8, { bold: true, color: muted });
    drawText(payment.method || "-", 185, 67, 9, { bold: true, color: cocoa });
    drawText("Tanggal Pembayaran", 310, 83, 6.8, { bold: true, color: muted });
    drawText(payment.date ? formatDate(payment.date) : "-", 310, 67, 9, { bold: true, color: cocoa });
    if (payment.notes) {
        drawText("Keterangan", 42, 46, 6.8, { bold: true, color: muted });
        drawWrapped(payment.notes, 100, 46, 52, 7.3, 2, { color: brown });
    }
    const receiptSignatureCenter = 499.5;
    drawCenteredText("Penerima,", receiptSignatureCenter, 83, 7, { color: muted });
    if (signatureAsset) {
        const assetRatio = signatureAsset.width / Math.max(1, signatureAsset.height);
        const imageWidth = Math.min(82, assetRatio * 31);
        const imageHeight = imageWidth / assetRatio;
        page.push(`q ${imageWidth} 0 0 ${imageHeight} ${receiptSignatureCenter - (imageWidth / 2)} ${38} cm /Signature Do Q`);
    }
    line(447, 36, 552, 36, border, 0.6);
    drawCenteredText(documentSettings.signerName || "1.7 One Decoration", receiptSignatureCenter, 24, 7.5, { bold: true, color: brown });

    const stream = page.join("\n");
    const signatureObject = signatureAsset ? 8 : null;
    const objects = new Array(signatureObject ? 9 : 8);
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objects[2] = "<< /Type /Pages /Kids [3 0 R] /Count 1 >>";
    objects[3] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 360] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> /XObject << /Logo 7 0 R${signatureObject ? " /Signature 8 0 R" : ""} >> >> /Contents 4 0 R >>`;
    objects[4] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
    objects[5] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objects[6] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
    objects[7] = `<< /Type /XObject /Subtype /Image /Width 1600 /Height 1600 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${logoHex.length + 2} >>\nstream\n${logoHex}>\nendstream`;
    if (signatureObject) {
        const signatureHex = Array.from(signatureAsset.bytes, byte => byte.toString(16).padStart(2, "0")).join("");
        objects[8] = `<< /Type /XObject /Subtype /Image /Width ${signatureAsset.width} /Height ${signatureAsset.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${signatureHex.length + 2} >>\nstream\n${signatureHex}>\nendstream`;
    }

    let pdf = "%PDF-1.4\n%1234\n";
    const offsets = [0];
    for (let index = 1; index < objects.length; index += 1) {
        offsets[index] = pdf.length;
        pdf += `${index} 0 obj\n${objects[index]}\nendobj\n`;
    }
    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let index = 1; index < objects.length; index += 1) pdf += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
    pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    return { blob: new Blob([pdf], { type: "application/pdf" }), receiptNumber, project };
}

async function downloadPaymentReceipt(paymentId, button) {
    const originalText = button?.textContent || "Download Kwitansi";
    if (button) {
        button.disabled = true;
        button.textContent = "Membuat...";
    }
    try {
        const { blob, receiptNumber, project } = await buildPaymentReceiptPdf(paymentId);
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const safeProject = String(project?.name || "Proyek").replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "");
        link.href = url;
        link.download = `${receiptNumber}-${safeProject}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (error) {
        console.error(error);
        alert("Kwitansi gagal dibuat. Silakan coba lagi.");
    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = originalText.trim();
        }
    }
}

function makeSafeDocumentName(value, fallback = "dokumen") {
    return String(value || fallback).replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "") || fallback;
}

function triggerPdfDownload(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1800);
}

function normalizeWhatsAppNumber(value) {
    let number = String(value || "").replace(/\D/g, "");
    if (number.startsWith("0")) number = `62${number.slice(1)}`;
    if (number.startsWith("8")) number = `62${number}`;
    return number;
}

async function sharePdfToClient({ blob, fileName, client, message }) {
    const file = new File([blob], fileName, { type: "application/pdf" });
    let canShareFile = Boolean(navigator.share);
    if (canShareFile && navigator.canShare) {
        try { canShareFile = navigator.canShare({ files: [file] }); }
        catch (error) { canShareFile = false; }
    }
    if (canShareFile) {
        await navigator.share({ title: fileName.replace(/\.pdf$/i, ""), text: message, files: [file] });
        return "shared";
    }
    triggerPdfDownload(blob, fileName);
    const phone = normalizeWhatsAppNumber(client?.phone);
    const text = `${message}\n\nPDF sudah diunduh. Silakan lampirkan file ${fileName} pada chat ini.`;
    const url = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    return "downloaded";
}

async function sharePaymentReceipt(paymentId, button) {
    const payment = appData.payments.find(item => item.id === paymentId);
    const project = appData.projects.find(item => item.id === payment?.projectId);
    const client = appData.clients.find(item => item.id === project?.clientId);
    if (!payment || !project) return showDaysheetMessage("Data tidak ditemukan", "Kwitansi belum dapat dibuat.");
    const original = button?.textContent || "Kirim Kwitansi";
    if (button) { button.disabled = true; button.textContent = "Menyiapkan..."; }
    try {
        const { blob, receiptNumber } = await buildPaymentReceiptPdf(paymentId);
        const fileName = `${makeSafeDocumentName(receiptNumber, "Kwitansi")}-${makeSafeDocumentName(project.name, "Proyek")}.pdf`;
        await sharePdfToClient({ blob, fileName, client, message: `Halo Kak${client?.name ? ` ${client.name}` : ""}, berikut lampiran kwitansinya.` });
    } catch (error) {
        if (error?.name !== "AbortError") {
            console.error(error);
            showDaysheetMessage("Kwitansi gagal dikirim", "Silakan coba kembali beberapa saat lagi.");
        }
    } finally {
        if (button) { button.disabled = false; button.textContent = original.trim(); }
    }
}


/* =========================================================
   SUMMARY
========================================================= */

function updatePaymentSummary(payments = getFilteredPayments()) {

    const total =
        payments.reduce(
            (sum, item) =>
                sum +
                (Number(item.amount) || 0),
            0
        );


    const dp =
        payments
            .filter(
                item => item.type === "DP"
            )
            .reduce(
                (sum, item) =>
                    sum +
                    (Number(item.amount) || 0),
                0
            );


    const installment =
        payments
            .filter(
                item => item.type === "Cicilan"
            )
            .reduce(
                (sum, item) =>
                    sum +
                    (Number(item.amount) || 0),
                0
            );


    const settlement =
        payments
            .filter(
                item => item.type === "Pelunasan"
            )
            .reduce(
                (sum, item) =>
                    sum +
                    (Number(item.amount) || 0),
                0
            );


    const totalElement =
        document.getElementById(
            "paymentTotal"
        );

    const dpElement =
        document.getElementById(
            "paymentDP"
        );

    const installmentElement =
        document.getElementById(
            "paymentInstallment"
        );

    const settlementElement =
        document.getElementById(
            "paymentSettlement"
        );


    if (totalElement)
        totalElement.textContent =
            formatRupiah(total);


    if (dpElement)
        dpElement.textContent =
            formatRupiah(dp);


    if (installmentElement)
        installmentElement.textContent =
            formatRupiah(installment);


    if (settlementElement)
        settlementElement.textContent =
            formatRupiah(settlement);

}


/* =========================================================
   DELETE
========================================================= */

function deletePayment(paymentId) {

    const payment =
        appData.payments.find(
            item => item.id === paymentId
        );


    if (!payment) return;


    if (
        !confirm(
            "Hapus transaksi pembayaran ini?"
        )
    ) {

        return;

    }


    appData.payments =
        appData.payments.filter(
            item => item.id !== paymentId
        );


    window.savePayments(appData.payments);


    renderPayments();

    renderProjects();
    renderRecentPayments();

    updatePaymentSummary();

    updateDashboard();

    if (currentProjectHistoryId) renderProjectPaymentHistory(currentProjectHistoryId);

}


/* =========================================================
   ID
========================================================= */

function generatePaymentId() {

    return (
        "PAY-" +
        Date.now().toString(36) +
        "-" +
        Math.random()
            .toString(36)
            .substring(2, 7)
    ).toUpperCase();

}


/* =========================================================
   OUTSIDE CLICK
========================================================= */

document.addEventListener(
    "click",
    function(event) {

        const clientModal = document.getElementById("clientModal");
        const modal = document.getElementById("paymentModal");
        const packageModal = document.getElementById("packageModal");

        if (clientModal && event.target === clientModal) {
            closeClientModal();
        }


        if (
            modal &&
            event.target === modal
        ) {

            closePaymentModal();

        }

        if (packageModal && event.target === packageModal) {
            closePackageModal();
        }

        const vendorModal = document.getElementById("vendorModal");
        if (vendorModal && event.target === vendorModal) {
            closeVendorModal();
        }

        const vendorPaymentModal = document.getElementById("vendorPaymentModal");
        if (vendorPaymentModal && event.target === vendorPaymentModal) {
            closeVendorPaymentModal();
        }

        const vendorHistoryModal = document.getElementById("vendorHistoryModal");
        if (vendorHistoryModal && event.target === vendorHistoryModal) {
            closeVendorHistoryModal();
        }

        const projectPaymentHistoryModal = document.getElementById("projectPaymentHistoryModal");
        if (projectPaymentHistoryModal && event.target === projectPaymentHistoryModal) {
            closeProjectPaymentHistory();
        }

    }
);


/* =========================================================
   INITIALIZE
========================================================= */

function initializeFinanceControls() {
    const yearSelect = document.getElementById("financeYear");
    if (!yearSelect) return;
    const years = new Set(getFinanceTransactions().map(item => item.date?.slice(0, 4)).filter(Boolean));
    years.add(String(new Date().getFullYear()));
    yearSelect.innerHTML = [...years].sort().reverse().map(year => `<option value="${year}">${year}</option>`).join("");
}

/* =========================================================
   CONNECTED WORKFLOW OVERRIDES
   Project packages -> vendors -> invoices -> schedules/checklist
========================================================= */

let clientStatusFilter = "aktif";
let clientCurrentPage = 1;
let clientRowsPerPage = 10;
let clientPageWindowStart = 1;
let clientSortDirection = "desc";
let projectStatusFilter = "aktif";
let projectCurrentPage = 1;
let projectRowsPerPage = 10;
let projectPageWindowStart = 1;
let projectSortField = "created";
let projectSortDirection = "desc";
let vendorStatusFilter = "all";
let vendorSortDirection = "desc";
let vendorCurrentPage = 1;
let vendorRowsPerPage = 10;
let vendorPageWindowStart = 1;
let invoiceStatusFilter = "all";
let invoiceSortDirection = "asc";
let invoiceCurrentPage = 1;
let invoiceRowsPerPage = 10;
let invoicePageWindowStart = 1;
let expenseCurrentPage = 1;
let expenseRowsPerPage = 10;
let expensePageWindowStart = 1;
let expenseSortField = "expense";
let expenseSortDirection = "desc";
let checklistStatusFilter = "all";
let checklistCurrentPage = 1;
let checklistRowsPerPage = 16;
let checklistPageWindowStart = 1;
let checklistSortDirection = "asc";
let calendarCursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let currentScheduleView = "calendar";

function normalizeConnectedData() {
    appData.vendorCatalog = Array.isArray(appData.vendorCatalog) ? appData.vendorCatalog : [];
    appData.expenseCategories = Array.isArray(appData.expenseCategories) ? appData.expenseCategories : [];
    appData.expenses = Array.isArray(appData.expenses) ? appData.expenses : [];

    appData.clients.forEach(client => {
        if (!client.status) {
            const linkedProject = appData.projects.find(project => project.clientId === client.id && project.eventStatus);
            client.status = linkedProject?.eventStatus || "aktif";
        }
    });

    appData.vendors.forEach(vendor => {
        if (!vendor.vendorMasterId && vendor.name) {
            let master = appData.vendorCatalog.find(item => item.name.toLowerCase() === vendor.name.toLowerCase());
            if (!master) {
                master = { id: `VM-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`.toUpperCase(), name: vendor.name, category: "", contact: "" };
                appData.vendorCatalog.push(master);
            }
            vendor.vendorMasterId = master.id;
        }
        vendor.type = vendor.type || "utama";
    });

    appData.projects.forEach(project => {
        if (!Array.isArray(project.packages)) {
            project.packages = project.package
                ? [{ packageId: "", name: project.package, price: Number(project.packagePrice) || Number(project.total) || 0 }]
                : [];
        }
        project.additionals = Array.isArray(project.additionals) ? project.additionals : [];
        project.decorations = Array.isArray(project.decorations) ? project.decorations : [];
        project.discount = Number(project.discount) || 0;
        const client = appData.clients.find(item => item.id === project.clientId);
        project.eventDate = project.eventDate || client?.eventDate || "";
        project.eventStatus = client?.status || project.eventStatus || "aktif";
        if (project.eventStatus !== "cancel") {
            project.cancellation = null;
        } else if (project.cancellation && typeof project.cancellation === "object") {
            project.cancellation = {
                mode: ["full", "custom", "none"].includes(project.cancellation.mode) ? project.cancellation.mode : "",
                refundAmount: Number(project.cancellation.refundAmount) || 0,
                refundDate: project.cancellation.refundDate || ""
            };
        }
    });

    appData.schedules.forEach(schedule => {
        if (typeof schedule.completed !== "boolean") {
            const tasks = Array.isArray(schedule.tasks) ? schedule.tasks : [];
            schedule.completed = tasks.length > 0 && tasks.every(task => task.completed);
        }
    });

}

function getProjectPackages(project) {
    if (Array.isArray(project?.packages) && project.packages.length) return project.packages;
    return project?.package ? [{ name: project.package, price: Number(project.packagePrice) || Number(project.total) || 0 }] : [];
}

function getProjectAdditionals(project) {
    return Array.isArray(project?.additionals) ? project.additionals : [];
}

function getProjectDecorations(project) {
    return Array.isArray(project?.decorations) ? project.decorations : [];
}

function getProjectPackageOptionConfig(packageItem) {
    if (!packageItem) return null;
    if (packageItem.type === "all_inclusive") {
        const venues = getLegacyPackageVenues(packageItem).filter(item => item.name);
        return venues.length ? { type: "venue", label: "Venue", items: venues } : null;
    }
    const categories = Array.isArray(packageItem.packageCategories)
        ? packageItem.packageCategories.filter(item => item.name)
        : [];
    return categories.length ? { type: "category", label: "Kategori Paket", items: categories } : null;
}

function getProjectPackageOptionPrice(packageItem, config, optionIndex) {
    if (!packageItem) return 0;
    if (!config) return Number(packageItem.price) || 0;
    if (optionIndex < 0 || !config.items[optionIndex]) return 0;
    const option = config.items[optionIndex];
    if (config.type === "venue" && packageItem.venueMode !== "multiple_priced") {
        return Number(packageItem.venueSharedPrice) || Number(packageItem.price) || 0;
    }
    return Number(option?.price) || Number(packageItem.price) || 0;
}

function closeProjectSelects(except = null) {
    document.querySelectorAll(".project-custom-select.show").forEach(wrapper => {
        if (wrapper !== except) {
            wrapper.classList.remove("show");
            wrapper.querySelector(".project-select-trigger")?.setAttribute("aria-expanded", "false");
        }
    });
}

function syncProjectSelect(select) {
    const wrapper = select?.closest(".project-custom-select");
    if (!wrapper) return;
    const trigger = wrapper.querySelector(".project-select-trigger");
    const valueLabel = wrapper.querySelector(".project-select-value");
    const menu = wrapper.querySelector(".project-select-menu");
    const selectedOption = select.options[select.selectedIndex] || select.options[0];
    if (valueLabel) valueLabel.textContent = selectedOption?.textContent || "Pilih opsi";
    if (trigger) trigger.disabled = select.disabled;
    if (!menu) return;
    menu.innerHTML = "";
    const searchable = select.dataset.searchable === "true";
    let searchInput = null;
    if (searchable) {
        const searchBox = document.createElement("label");
        searchBox.className = "project-select-search";
        searchBox.innerHTML = '<span class="project-search-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="11" cy="11" r="6.5"></circle><path d="m16 16 4 4"></path></svg></span>';
        searchInput = document.createElement("input");
        searchInput.type = "search";
        searchInput.placeholder = select.dataset.searchPlaceholder || "Cari pilihan...";
        searchInput.autocomplete = "off";
        searchInput.setAttribute("aria-label", searchInput.placeholder);
        searchBox.appendChild(searchInput);
        menu.appendChild(searchBox);
    }
    const optionList = document.createElement("div");
    optionList.className = "project-select-options";
    menu.appendChild(optionList);
    Array.from(select.options).forEach(option => {
        if (option.hidden) return;
        const button = document.createElement("button");
        button.type = "button";
        button.className = option.value === select.value ? "active" : "";
        button.disabled = option.disabled;
        button.textContent = option.textContent;
        button.dataset.searchText = option.textContent.toLocaleLowerCase("id-ID");
        button.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            select.value = option.value;
            select.dispatchEvent(new Event("change", { bubbles: true }));
            syncProjectSelect(select);
            closeProjectSelects();
        });
        optionList.appendChild(button);
    });
    if (searchInput) {
        const emptyMessage = document.createElement("span");
        emptyMessage.className = "project-select-empty";
        emptyMessage.textContent = "Pilihan tidak ditemukan";
        emptyMessage.hidden = true;
        optionList.appendChild(emptyMessage);
        searchInput.addEventListener("input", () => {
            const query = searchInput.value.trim().toLocaleLowerCase("id-ID");
            let visibleCount = 0;
            optionList.querySelectorAll("button").forEach(button => {
                const visible = !query || button.dataset.searchText.includes(query);
                button.hidden = !visible;
                if (visible) visibleCount += 1;
            });
            emptyMessage.hidden = visibleCount > 0;
        });
    }
}

function enhanceProjectSelect(select) {
    if (!select) return;
    if (select.required) {
        select.dataset.wasRequired = "true";
        select.required = false;
    }
    if (select.dataset.projectSelectEnhanced === "true") {
        syncProjectSelect(select);
        return;
    }
    const wrapper = document.createElement("div");
    wrapper.className = "project-custom-select";
    select.parentNode.insertBefore(wrapper, select);
    wrapper.appendChild(select);
    select.classList.add("project-native-select");
    select.tabIndex = -1;
    select.dataset.projectSelectEnhanced = "true";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "project-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.innerHTML = '<span class="project-select-value">Pilih opsi</span><i aria-hidden="true"></i>';
    trigger.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        const willOpen = !wrapper.classList.contains("show");
        closeProjectSelects(wrapper);
        wrapper.classList.toggle("show", willOpen);
        trigger.setAttribute("aria-expanded", String(willOpen));
        if (willOpen) window.setTimeout(() => {
            const searchInput = wrapper.querySelector(".project-select-search input");
            if (!searchInput) return;
            searchInput.value = "";
            searchInput.dispatchEvent(new Event("input", { bubbles: true }));
            searchInput.focus();
        }, 0);
    });

    const menu = document.createElement("div");
    menu.className = "project-select-menu";
    menu.setAttribute("role", "listbox");
    menu.addEventListener("click", event => event.stopPropagation());
    wrapper.append(trigger, menu);
    syncProjectSelect(select);

    if (!document.body.dataset.projectSelectOutsideBound) {
        document.addEventListener("click", () => closeProjectSelects());
        document.body.dataset.projectSelectOutsideBound = "true";
    }
}

function addProjectPackageRow(packageData = {}) {
    const container = document.getElementById("projectPackagesContainer");
    if (!container) return;
    const row = document.createElement("div");
    row.className = "additional-row project-package-row";
    row._includeSnapshotLines = Array.isArray(packageData.includeSnapshotLines)
        ? [...packageData.includeSnapshotLines]
        : null;
    const selectedId = packageData.packageId || "";
    const selectedName = packageData.name || "";
    const options = appData.packages
        .filter(item => item.active !== false || item.id === selectedId || (!selectedId && item.name === selectedName))
        .map(item => `<option value="${escapeHTML(item.id)}" ${item.id === selectedId || (!selectedId && item.name === selectedName) ? "selected" : ""}>${escapeHTML(item.name)}</option>`)
        .join("");
    const hasLegacy = selectedName && !appData.packages.some(item => item.id === selectedId || item.name === selectedName);
    row.innerHTML = `
        <label class="project-row-field project-package-name-field"><span>Nama Paket</span><select class="project-package-select" data-searchable="true" data-search-placeholder="Cari paket..." onchange="onProjectPackageRowChange(this)" required>
            <option value="">Pilih Paket</option>${options}
            ${hasLegacy ? `<option value="legacy:${escapeHTML(selectedName)}" selected>${escapeHTML(selectedName)} (data lama)</option>` : ""}
        </select></label>
        <label class="project-row-field project-package-option-field" hidden><span class="project-package-option-label">Pilihan</span><select class="project-package-option-select" data-searchable="true" data-search-placeholder="Cari pilihan..." onchange="onProjectPackageOptionChange(this)"></select></label>
        <label class="project-row-field project-package-portions-field" hidden><span>Jumlah Porsi</span><input class="project-package-portions" type="number" min="1" step="1" value="${Number(packageData.cateringPortions) || ""}" placeholder="Porsi" oninput="updateProjectIncludes()"></label>
        <label class="project-row-field"><span>Harga Paket</span><div class="currency-input"><span>Rp</span><input class="project-package-price" type="text" inputmode="numeric" value="${Number(packageData.price) ? Number(packageData.price).toLocaleString("id-ID") : ""}" placeholder="Harga paket" oninput="formatCurrencyInput(event); calculateProjectModalTotal()" required></div></label>
        <button type="button" class="action-button delete project-row-delete" onclick="removeProjectPackageRow(this)">Hapus</button>`;
    container.appendChild(row);
    enhanceProjectSelect(row.querySelector(".project-package-select"));
    updateProjectPackageRow(row, !Number(packageData.price), packageData);
}

function onProjectPackageRowChange(select) {
    const row = select.closest(".project-package-row");
    if (row) row._includeSnapshotLines = null;
    updateProjectPackageRow(row, true);
}

function updateProjectPackageRow(row, resetValues = true, packageData = {}) {
    if (!row) return;
    const select = row.querySelector(".project-package-select");
    const packageItem = appData.packages.find(item => item.id === select?.value);
    const optionField = row.querySelector(".project-package-option-field");
    const optionLabel = row.querySelector(".project-package-option-label");
    const optionSelect = row.querySelector(".project-package-option-select");
    const portionsField = row.querySelector(".project-package-portions-field");
    const portionsInput = row.querySelector(".project-package-portions");
    const priceInput = row.querySelector(".project-package-price");
    const config = getProjectPackageOptionConfig(packageItem);

    row.dataset.optionType = config?.type || "";
    optionField.hidden = !config;
    optionSelect.required = Boolean(config);
    optionSelect.disabled = !config;
    if (config) {
        optionLabel.textContent = config.label;
        optionSelect.dataset.searchPlaceholder = config.type === "venue" ? "Cari venue..." : "Cari kategori paket...";
        const storedOptionName = packageData.optionName || packageData.venueName || packageData.categoryName || "";
        optionSelect.innerHTML = `<option value="">Pilih ${config.label}</option>${config.items.map((item, index) => `<option value="${index}" ${item.name === storedOptionName ? "selected" : ""}>${escapeHTML(item.name)}</option>`).join("")}`;
        if (!storedOptionName && config.items.length === 1) optionSelect.value = "0";
    } else {
        optionSelect.innerHTML = "";
    }
    enhanceProjectSelect(optionSelect);

    const hasCatering = packageItem && packageItem.type !== "without_venue_catering";
    portionsField.hidden = !hasCatering;
    portionsInput.disabled = !hasCatering;
    portionsInput.required = Boolean(hasCatering);
    if (resetValues || (hasCatering && !Number(portionsInput.value))) {
        portionsInput.value = hasCatering ? Number(packageItem.cateringPortions) || "" : "";
    }

    if (resetValues && priceInput) {
        const optionIndex = optionSelect.value === "" ? -1 : Number(optionSelect.value);
        const price = getProjectPackageOptionPrice(packageItem, config, optionIndex);
        priceInput.value = price ? price.toLocaleString("id-ID") : "";
    }
    calculateProjectModalTotal();
}

function onProjectPackageOptionChange(select) {
    const row = select.closest(".project-package-row");
    const packageItem = appData.packages.find(item => item.id === row?.querySelector(".project-package-select")?.value);
    const config = getProjectPackageOptionConfig(packageItem);
    const priceInput = row?.querySelector(".project-package-price");
    const optionIndex = select.value === "" ? -1 : Number(select.value);
    const price = getProjectPackageOptionPrice(packageItem, config, optionIndex);
    if (priceInput) priceInput.value = price ? price.toLocaleString("id-ID") : "";
    calculateProjectModalTotal();
}

function removeProjectPackageRow(button) {
    const container = document.getElementById("projectPackagesContainer");
    button.closest(".project-package-row")?.remove();
    calculateProjectModalTotal();
}

function addProjectDecorationRow(decorationData = {}) {
    const container = document.getElementById("projectDecorationsContainer");
    if (!container) return;
    const selectedId = decorationData.decorationId || "";
    const selectedName = decorationData.name || "";
    const options = appData.decorations
        .filter(item => item.active !== false || item.id === selectedId || (!selectedId && item.name === selectedName))
        .map(item => `<option value="${escapeHTML(item.id)}" ${item.id === selectedId || (!selectedId && item.name === selectedName) ? "selected" : ""}>${escapeHTML(item.name)}</option>`)
        .join("");
    const hasLegacy = selectedName && !appData.decorations.some(item => item.id === selectedId || item.name === selectedName);
    const row = document.createElement("div");
    row.className = "additional-row project-decoration-row";
    row.innerHTML = `
        <label class="project-row-field"><span>Nama Dekorasi</span><select class="project-decoration-select" onchange="onProjectDecorationChange(this)" required><option value="">Pilih Dekorasi</option>${options}${hasLegacy ? `<option value="legacy:${escapeHTML(selectedName)}" selected>${escapeHTML(selectedName)} (data lama)</option>` : ""}</select></label>
        <label class="project-row-field"><span>Harga Dekorasi</span><div class="currency-input"><span>Rp</span><input class="project-decoration-price" type="text" inputmode="numeric" value="${Number(decorationData.price) ? Number(decorationData.price).toLocaleString("id-ID") : ""}" placeholder="Harga dekorasi" oninput="formatCurrencyInput(event); calculateProjectModalTotal()" required></div></label>
        <button type="button" class="action-button delete project-row-delete" onclick="removeProjectDecorationRow(this)">Hapus</button>`;
    container.appendChild(row);
    enhanceProjectSelect(row.querySelector(".project-decoration-select"));
    if (!Number(decorationData.price)) onProjectDecorationChange(row.querySelector(".project-decoration-select"));
    else calculateProjectModalTotal();
}

function onProjectDecorationChange(select) {
    const row = select.closest(".project-decoration-row");
    const decoration = appData.decorations.find(item => item.id === select.value);
    const priceInput = row?.querySelector(".project-decoration-price");
    if (priceInput) priceInput.value = decoration?.price ? Number(decoration.price).toLocaleString("id-ID") : "";
    calculateProjectModalTotal();
}

function removeProjectDecorationRow(button) {
    button.closest(".project-decoration-row")?.remove();
    calculateProjectModalTotal();
}

function addProjectAdditionalRow(item = {}) {
    const container = document.getElementById("projectAdditionalContainer");
    if (!container) return;
    const row = document.createElement("div");
    row.className = "additional-row project-additional-row";
    row.innerHTML = `
        <input class="additional-name" type="text" value="${escapeHTML(item.name || "")}" placeholder="Nama additional, contoh: Photobooth" oninput="updateProjectIncludes()" required>
        <div class="currency-input"><span>Rp</span><input class="additional-price" type="text" inputmode="numeric" value="${Number(item.amount) ? Number(item.amount).toLocaleString("id-ID") : ""}" placeholder="Nominal" oninput="formatCurrencyInput(event); calculateProjectModalTotal()" required></div>
        <button type="button" class="action-button delete" onclick="this.closest('.project-additional-row').remove(); calculateProjectModalTotal()">Hapus</button>`;
    container.appendChild(row);
    calculateProjectModalTotal();
}

function collectProjectPackages() {
    return [...document.querySelectorAll(".project-package-row")].map(row => {
        const select = row.querySelector(".project-package-select");
        const packageItem = appData.packages.find(item => item.id === select.value);
        const legacyName = select.value.startsWith("legacy:") ? select.value.slice(7) : "";
        const optionSelect = row.querySelector(".project-package-option-select");
        const config = getProjectPackageOptionConfig(packageItem);
        const optionIndex = optionSelect?.value === "" ? -1 : Number(optionSelect?.value);
        const option = config?.items?.[optionIndex];
        return {
            packageId: packageItem?.id || "",
            name: packageItem?.name || legacyName,
            type: packageItem?.type || "legacy",
            price: parseRupiah(row.querySelector(".project-package-price")?.value),
            optionType: config?.type || "",
            optionName: option?.name || "",
            venueName: config?.type === "venue" ? option?.name || "" : "",
            categoryName: config?.type === "category" ? option?.name || "" : "",
            cateringPortions: packageItem?.type !== "without_venue_catering" ? Number(row.querySelector(".project-package-portions")?.value) || 0 : 0
        };
    }).filter(item => item.name);
}

function collectProjectDecorations() {
    return [...document.querySelectorAll(".project-decoration-row")].map(row => {
        const select = row.querySelector(".project-decoration-select");
        const decoration = appData.decorations.find(item => item.id === select?.value);
        const legacyName = select?.value.startsWith("legacy:") ? select.value.slice(7) : "";
        return {
            decorationId: decoration?.id || "",
            name: decoration?.name || legacyName,
            price: parseRupiah(row.querySelector(".project-decoration-price")?.value),
            width: decoration?.width || "",
            items: Array.isArray(decoration?.items) ? [...decoration.items] : []
        };
    }).filter(item => item.name);
}

function collectProjectAdditionals() {
    return [...document.querySelectorAll(".project-additional-row")].map(row => ({
        name: row.querySelector(".additional-name")?.value.trim() || "",
        amount: parseRupiah(row.querySelector(".additional-price")?.value)
    })).filter(item => item.name);
}

function isPackageCateringService(service) {
    return String(service || "").toLocaleLowerCase("id-ID").includes("catering");
}

function updateProjectIncludes() {
    const packageSections = [...document.querySelectorAll(".project-package-row")].map(row => {
        const select = row.querySelector(".project-package-select");
        const packageItem = appData.packages.find(item => item.id === select?.value);
        if (!packageItem) return "";
        const services = Array.isArray(packageItem.services)
            ? packageItem.services.filter(Boolean)
            : [];
        return [`Paket ${packageItem.name}`, ...services.map(service => `- ${service}`)].join("\n");
    }).filter(Boolean);

    const additionalLines = [...document.querySelectorAll(".project-additional-row")]
        .map(row => row.querySelector(".additional-name")?.value.trim())
        .filter(Boolean)
        .map(name => `- ${name}`);

    const packageField = document.getElementById("projectPackageIncludes");
    const additionalField = document.getElementById("projectAdditionalIncludes");
    if (packageField) packageField.value = packageSections.join("\n\n");
    if (additionalField) additionalField.value = additionalLines.join("\n");
}

function calculateProjectModalTotal() {
    const packageTotal = [...document.querySelectorAll(".project-package-price")].reduce((sum, input) => sum + parseRupiah(input.value), 0);
    const decorationTotal = [...document.querySelectorAll(".project-decoration-price")].reduce((sum, input) => sum + parseRupiah(input.value), 0);
    const additionalTotal = [...document.querySelectorAll(".additional-price")].reduce((sum, input) => sum + parseRupiah(input.value), 0);
    const discount = getCurrencyInputValue("projectDiscount");
    const total = Math.max(packageTotal + decorationTotal + additionalTotal - discount, 0);
    const projectId = document.getElementById("projectId")?.value;
    const project = appData.projects.find(item => item.id === projectId);
    const paid = project ? getProjectPaid(project) : 0;
    const remaining = document.getElementById("projectEventStatus")?.value === "cancel" ? 0 : Math.max(total - paid, 0);
    const hidden = document.getElementById("projectTotal");
    if (hidden) hidden.value = total;
    if (document.getElementById("projectSummaryPackage")) document.getElementById("projectSummaryPackage").textContent = formatRupiah(packageTotal);
    if (document.getElementById("projectSummaryDecoration")) document.getElementById("projectSummaryDecoration").textContent = `+ ${formatRupiah(decorationTotal)}`;
    if (document.getElementById("projectSummaryAdditional")) document.getElementById("projectSummaryAdditional").textContent = `+ ${formatRupiah(additionalTotal)}`;
    if (document.getElementById("projectSummaryDiscount")) document.getElementById("projectSummaryDiscount").textContent = `- ${formatRupiah(discount)}`;
    if (document.getElementById("projectSummaryTotal")) document.getElementById("projectSummaryTotal").textContent = formatRupiah(total);
    if (document.getElementById("projectSummaryPaid")) document.getElementById("projectSummaryPaid").textContent = formatRupiah(paid);
    if (document.getElementById("projectSummaryRemaining")) document.getElementById("projectSummaryRemaining").textContent = formatRupiah(remaining);
    updateProjectIncludes();
    return total;
}

function updateProjectPackageDetails() { calculateProjectModalTotal(); }

function getProjectCancellationLabel(mode) {
    return ({
        full: "Refund penuh",
        custom: "Refund custom",
        none: "Tanpa refund"
    })[mode] || "";
}

function updateProjectCancellationFields() {
    const status = document.getElementById("projectEventStatus")?.value || "aktif";
    const section = document.getElementById("projectCancellationSection");
    const modeSelect = document.getElementById("projectCancellationMode");
    if (!section || !modeSelect) return;

    const isCancelled = status === "cancel";
    section.hidden = !isCancelled;
    modeSelect.disabled = !isCancelled;
    enhanceProjectSelect(modeSelect);
    syncProjectSelect(modeSelect);

    const mode = isCancelled ? modeSelect.value : "";
    const projectId = document.getElementById("projectId")?.value;
    const project = appData.projects.find(item => item.id === projectId);
    const paid = project ? getProjectPaid(project) : 0;
    const fullGroup = document.getElementById("projectRefundFullGroup");
    const customAmountGroup = document.getElementById("projectRefundCustomAmountGroup");
    const dateGroup = document.getElementById("projectRefundDateGroup");
    const customAmount = document.getElementById("projectRefundCustomAmount");
    const refundDate = document.getElementById("projectRefundDate");
    const fullAmount = document.getElementById("projectRefundFullAmount");

    if (fullAmount) fullAmount.textContent = formatRupiah(paid);
    if (fullGroup) fullGroup.hidden = mode !== "full";
    if (customAmountGroup) customAmountGroup.hidden = mode !== "custom";
    if (dateGroup) dateGroup.hidden = mode !== "custom" && mode !== "full";
    if (customAmount) {
        customAmount.disabled = mode !== "custom";
        customAmount.required = mode === "custom";
    }
    if (refundDate) {
        const needsRefundDate = mode === "custom" || mode === "full";
        refundDate.disabled = !needsRefundDate;
        refundDate.required = needsRefundDate;
    }
    calculateProjectModalTotal();
}

function onProjectClientChange() {
    const client = appData.clients.find(item => item.id === document.getElementById("projectClient")?.value);
    if (!client) return;
    const status = document.getElementById("projectEventStatus");
    const event = document.getElementById("projectEvent");
    const eventDate = document.getElementById("projectEventDate");
    if (status) status.value = client.status || "aktif";
    if (event && !event.value.trim()) event.value = client.event || "";
    if (eventDate && !eventDate.value) eventDate.value = client.eventDate || "";
    syncProjectSelect(status);
    updateProjectCancellationFields();
}

/* =========================================================
   FREE OPENSTREETMAP LOCATION PICKER
   MapLibre + OpenFreeMap tiles + Nominatim explicit search
========================================================= */

let projectMapInstance = null;
let projectMapMarker = null;
let pendingProjectMapLocation = null;
let projectMapSearchPromise = null;
let projectMapLastSearchAt = 0;
const projectMapSearchCache = new Map();
let mapLibreLoaderPromise = null;
let locationMapTarget = "project";

function ensureMapLibreStylesheet() {
    if (document.querySelector('link[data-maplibre-styles]')) return;
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.dataset.maplibreStyles = "true";
    stylesheet.href = "https://cdn.jsdelivr.net/npm/maplibre-gl@5.7.1/dist/maplibre-gl.css";
    stylesheet.addEventListener("error", () => {
        stylesheet.href = "https://unpkg.com/maplibre-gl@5.7.1/dist/maplibre-gl.css";
    }, { once: true });
    document.head.appendChild(stylesheet);
}

function loadMapLibreScript(source) {
    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = source;
        script.async = true;
        script.dataset.maplibreLoader = "true";
        script.addEventListener("load", () => {
            if (window.maplibregl?.Map) resolve(window.maplibregl);
            else {
                script.remove();
                reject(new Error("File library peta tidak valid."));
            }
        }, { once: true });
        script.addEventListener("error", () => {
            script.remove();
            reject(new Error("CDN library peta tidak dapat diakses."));
        }, { once: true });
        document.head.appendChild(script);
    });
}

function loadMapLibreLibrary() {
    if (window.maplibregl?.Map) return Promise.resolve(window.maplibregl);
    if (mapLibreLoaderPromise) return mapLibreLoaderPromise;
    ensureMapLibreStylesheet();
    const sources = [
        "https://cdn.jsdelivr.net/npm/maplibre-gl@5.7.1/dist/maplibre-gl.js",
        "https://unpkg.com/maplibre-gl@5.7.1/dist/maplibre-gl.js",
        "https://cdn.jsdelivr.net/npm/maplibre-gl/dist/maplibre-gl.js"
    ];
    mapLibreLoaderPromise = sources.reduce(
        (attempt, source) => attempt.catch(() => loadMapLibreScript(source)),
        Promise.reject()
    ).catch(() => {
        mapLibreLoaderPromise = null;
        throw new Error("Library peta gagal dimuat. Periksa koneksi internet lalu coba lagi.");
    });
    return mapLibreLoaderPromise;
}

function buildGoogleMapsPointUrl(latitude, longitude) {
    const coordinates = `${Number(latitude)},${Number(longitude)}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coordinates)}`;
}

function getProjectMapFieldSelection() {
    const latitudeValue = document.getElementById("projectLocationLatitude")?.value;
    const longitudeValue = document.getElementById("projectLocationLongitude")?.value;
    const latitude = latitudeValue === "" ? null : Number(latitudeValue);
    const longitude = longitudeValue === "" ? null : Number(longitudeValue);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    return {
        address: document.getElementById("projectLocation")?.value.trim() || "Titik lokasi acara",
        latitude,
        longitude,
        placeId: document.getElementById("projectLocationPlaceId")?.value || "",
        mapsUrl: buildGoogleMapsPointUrl(latitude, longitude)
    };
}

function getScheduleMapFieldSelection() {
    const latitudeValue = document.getElementById("scheduleLocationLatitude")?.value;
    const longitudeValue = document.getElementById("scheduleLocationLongitude")?.value;
    const latitude = latitudeValue === "" ? null : Number(latitudeValue);
    const longitude = longitudeValue === "" ? null : Number(longitudeValue);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    return {
        address: document.getElementById("scheduleLocation")?.value.trim() || "Titik lokasi agenda",
        latitude,
        longitude,
        placeId: document.getElementById("scheduleLocationPlaceId")?.value || "",
        mapsUrl: buildGoogleMapsPointUrl(latitude, longitude)
    };
}

function readGoogleMapPosition(position) {
    if (!position) return null;
    const latitude = Number(position.lat ?? position.latitude);
    const longitude = Number(position.lng ?? position.longitude);
    return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null;
}

function renderPendingProjectMapLocation(centerMap = true) {
    const selected = pendingProjectMapLocation;
    const panel = document.getElementById("projectMapSelected");
    const useButton = document.getElementById("projectMapUseButton");
    if (panel) panel.hidden = !selected;
    if (useButton) useButton.disabled = !selected;
    if (!selected) {
        projectMapMarker?.remove();
        projectMapMarker = null;
        return;
    }
    document.getElementById("projectMapSelectedName").textContent = selected.address || "Titik lokasi acara";
    document.getElementById("projectMapSelectedCoordinates").textContent = `${selected.latitude.toFixed(6)}, ${selected.longitude.toFixed(6)}`;
    if (projectMapInstance && !projectMapMarker) {
        projectMapMarker = new maplibregl.Marker({ color: "#f4a51f", draggable: true })
            .setLngLat([selected.longitude, selected.latitude])
            .addTo(projectMapInstance);
        projectMapMarker.on("dragend", () => {
            const point = projectMapMarker.getLngLat();
            setPendingProjectMapPoint({ lat: point.lat, lng: point.lng });
        });
    } else if (projectMapMarker) {
        projectMapMarker.setLngLat([selected.longitude, selected.latitude]);
    }
    if (centerMap && projectMapInstance) {
        projectMapInstance.flyTo({ center: [selected.longitude, selected.latitude], zoom: 17, essential: true });
    }
}

function setPendingProjectMapPoint(position) {
    const point = readGoogleMapPosition(position);
    if (!point) return;
    pendingProjectMapLocation = {
        address: `Titik peta ${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}`,
        latitude: point.latitude,
        longitude: point.longitude,
        placeId: "",
        mapsUrl: buildGoogleMapsPointUrl(point.latitude, point.longitude)
    };
    renderPendingProjectMapLocation(false);
}

async function initializeProjectMapPicker() {
    await loadMapLibreLibrary();
    if (!projectMapInstance) {
        const initial = pendingProjectMapLocation || { latitude: -6.4025, longitude: 106.7942 };
        projectMapInstance = new maplibregl.Map({
            container: "projectMapCanvas",
            style: "https://tiles.openfreemap.org/styles/liberty",
            center: [initial.longitude, initial.latitude],
            zoom: pendingProjectMapLocation ? 17 : 11,
            attributionControl: true
        });
        projectMapInstance.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
        projectMapInstance.on("click", event => setPendingProjectMapPoint({ lat: event.lngLat.lat, lng: event.lngLat.lng }));
        projectMapInstance.once("load", () => document.getElementById("projectMapLoading")?.classList.add("is-hidden"));
    }
    if (projectMapInstance.loaded()) document.getElementById("projectMapLoading")?.classList.add("is-hidden");
    renderPendingProjectMapLocation(true);
}

function renderProjectMapSearchResults(results) {
    const container = document.getElementById("projectMapSearchResults");
    if (!container) return;
    if (!results.length) {
        container.innerHTML = '<span class="project-map-search-empty">Lokasi tidak ditemukan. Coba kata pencarian yang lebih lengkap.</span>';
        container.hidden = false;
        return;
    }
    container.innerHTML = results.map((item, index) => `<button type="button" data-index="${index}"><strong>${escapeHTML(item.name || item.display_name || "Lokasi")}</strong><span>${escapeHTML(item.display_name || "-")}</span></button>`).join("");
    container.hidden = false;
    container.querySelectorAll("button").forEach(button => button.addEventListener("click", () => selectProjectMapSearchResult(results[Number(button.dataset.index)])));
}

function selectProjectMapSearchResult(result) {
    const latitude = Number(result?.lat);
    const longitude = Number(result?.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    pendingProjectMapLocation = {
        address: result.display_name || result.name || "Titik lokasi acara",
        latitude,
        longitude,
        placeId: result.osm_type && result.osm_id ? `osm:${result.osm_type}:${result.osm_id}` : String(result.place_id || ""),
        mapsUrl: buildGoogleMapsPointUrl(latitude, longitude)
    };
    document.getElementById("projectMapSearchResults").hidden = true;
    renderPendingProjectMapLocation(true);
}

async function searchProjectMapLocation(event) {
    event?.preventDefault();
    if (projectMapSearchPromise) return projectMapSearchPromise;
    const input = document.getElementById("projectMapSearchInput");
    const button = document.getElementById("projectMapSearchButton");
    const query = input?.value.trim() || "";
    if (query.length < 3) return showDaysheetMessage("Pencarian terlalu pendek", "Masukkan minimal 3 karakter nama tempat, jalan, atau daerah.", input);
    const cacheKey = query.toLocaleLowerCase("id-ID");
    if (projectMapSearchCache.has(cacheKey)) {
        renderProjectMapSearchResults(projectMapSearchCache.get(cacheKey));
        return;
    }
    button.disabled = true;
    button.textContent = "Mencari...";
    projectMapSearchPromise = (async () => {
        try {
            const elapsed = Date.now() - projectMapLastSearchAt;
            if (elapsed < 1100) await new Promise(resolve => window.setTimeout(resolve, 1100 - elapsed));
            const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=id&limit=6&accept-language=id&q=${encodeURIComponent(query)}`, {
                headers: { Accept: "application/json" }, referrerPolicy: "strict-origin-when-cross-origin"
            });
            projectMapLastSearchAt = Date.now();
            if (!response.ok) throw new Error(`Pencarian lokasi gagal (${response.status}).`);
            const results = await response.json();
            const list = Array.isArray(results) ? results : [];
            projectMapSearchCache.set(cacheKey, list);
            renderProjectMapSearchResults(list);
        } catch (error) {
            showDaysheetMessage("Pencarian lokasi gagal", error?.message || "Coba kembali beberapa saat lagi.", input);
        } finally {
            projectMapSearchPromise = null;
            button.disabled = false;
            button.textContent = "Cari";
        }
    })();
    return projectMapSearchPromise;
}

async function openProjectMapPicker() {
    locationMapTarget = "project";
    const modal = document.getElementById("projectMapPickerModal");
    if (!modal) return;
    pendingProjectMapLocation = getProjectMapFieldSelection();
    const title = document.getElementById("projectMapPickerTitle");
    if (title) title.textContent = "Pilih Lokasi Acara";
    const searchInput = document.getElementById("projectMapSearchInput");
    if (searchInput) searchInput.value = document.getElementById("projectLocation")?.value || "";
    const searchResults = document.getElementById("projectMapSearchResults");
    if (searchResults) searchResults.hidden = true;
    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");
    const loading = document.getElementById("projectMapLoading");
    if (loading) {
        loading.classList.remove("is-hidden", "is-error");
        loading.querySelector("b").textContent = "Memuat peta...";
    }
    try {
        await initializeProjectMapPicker();
        window.setTimeout(() => {
            projectMapInstance?.resize();
            renderPendingProjectMapLocation(true);
        }, 60);
    } catch (error) {
        if (loading) {
            loading.classList.add("is-error");
            loading.querySelector("b").textContent = error?.message || "Peta gagal dimuat.";
        }
        showDaysheetMessage("Peta belum siap", error?.message || "Periksa koneksi internet.", document.querySelector(".project-map-picker-button"));
    }
}

async function openScheduleMapPicker() {
    locationMapTarget = "schedule";
    const modal = document.getElementById("projectMapPickerModal");
    if (!modal) return;
    pendingProjectMapLocation = getScheduleMapFieldSelection();
    const title = document.getElementById("projectMapPickerTitle");
    if (title) title.textContent = "Pilih Lokasi Jadwal";
    const searchInput = document.getElementById("projectMapSearchInput");
    if (searchInput) searchInput.value = document.getElementById("scheduleLocation")?.value || "";
    const searchResults = document.getElementById("projectMapSearchResults");
    if (searchResults) searchResults.hidden = true;
    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");
    const loading = document.getElementById("projectMapLoading");
    if (loading) {
        loading.classList.remove("is-hidden", "is-error");
        loading.querySelector("b").textContent = "Memuat peta...";
    }
    try {
        await initializeProjectMapPicker();
        window.setTimeout(() => {
            projectMapInstance?.resize();
            renderPendingProjectMapLocation(true);
        }, 60);
    } catch (error) {
        if (loading) {
            loading.classList.add("is-error");
            loading.querySelector("b").textContent = error?.message || "Peta gagal dimuat.";
        }
        showDaysheetMessage("Peta belum siap", error?.message || "Periksa koneksi internet.", document.querySelector("#scheduleModal .project-map-picker-button"));
    }
}

function closeProjectMapPicker() {
    const modal = document.getElementById("projectMapPickerModal");
    modal?.classList.remove("show");
    modal?.setAttribute("aria-hidden", "true");
}

function updateProjectLocationResult() {
    const selected = getProjectMapFieldSelection();
    const result = document.getElementById("projectLocationResult");
    const link = document.getElementById("projectLocationMapsLink");
    if (result) result.hidden = !selected;
    if (link && selected) link.href = selected.mapsUrl;
}

function applyProjectMapLocation() {
    if (!pendingProjectMapLocation) return showDaysheetMessage("Pilih titik lokasi", "Cari lokasi atau klik titik pada peta terlebih dahulu.");
    const prefix = locationMapTarget === "schedule" ? "schedule" : "project";
    document.getElementById(`${prefix}Location`).value = pendingProjectMapLocation.address;
    document.getElementById(`${prefix}LocationLatitude`).value = pendingProjectMapLocation.latitude;
    document.getElementById(`${prefix}LocationLongitude`).value = pendingProjectMapLocation.longitude;
    document.getElementById(`${prefix}LocationPlaceId`).value = pendingProjectMapLocation.placeId || "";
    document.getElementById(`${prefix}LocationMapsUrl`).value = buildGoogleMapsPointUrl(pendingProjectMapLocation.latitude, pendingProjectMapLocation.longitude);
    if (prefix === "schedule") updateScheduleLocationResult(); else updateProjectLocationResult();
    closeProjectMapPicker();
    showAppToast("Lokasi dipilih", locationMapTarget === "schedule" ? "Alamat dan titik peta sudah dimasukkan ke jadwal." : "Alamat dan titik peta sudah dimasukkan ke proyek.", "success");
}

function updateScheduleLocationResult() {
    const selected = getScheduleMapFieldSelection();
    const result = document.getElementById("scheduleLocationResult");
    const link = document.getElementById("scheduleLocationMapsLink");
    if (result) result.hidden = !selected;
    if (link && selected) link.href = selected.mapsUrl;
}

function clearScheduleMapLocation(clearAddress = false) {
    ["scheduleLocationLatitude", "scheduleLocationLongitude", "scheduleLocationPlaceId", "scheduleLocationMapsUrl"].forEach(id => {
        const input = document.getElementById(id);
        if (input) input.value = "";
    });
    if (clearAddress && document.getElementById("scheduleLocation")) document.getElementById("scheduleLocation").value = "";
    pendingProjectMapLocation = null;
    updateScheduleLocationResult();
}

function handleScheduleLocationManualInput() {
    if (getScheduleMapFieldSelection()) clearScheduleMapLocation(false);
}

function clearProjectMapLocation(clearAddress = false) {
    ["projectLocationLatitude", "projectLocationLongitude", "projectLocationPlaceId", "projectLocationMapsUrl"].forEach(id => {
        const input = document.getElementById(id);
        if (input) input.value = "";
    });
    if (clearAddress && document.getElementById("projectLocation")) document.getElementById("projectLocation").value = "";
    pendingProjectMapLocation = null;
    updateProjectLocationResult();
}

function handleProjectLocationManualInput() {
    if (getProjectMapFieldSelection()) clearProjectMapLocation(false);
}

function openProjectModal(projectId = null) {
    const modal = document.getElementById("projectModal");
    const form = document.getElementById("projectForm");
    if (!modal || !form) return;
    form.reset();
    clearProjectNameError();
    document.getElementById("projectId").value = "";
    document.getElementById("projectPackagesContainer").innerHTML = "";
    document.getElementById("projectDecorationsContainer").innerHTML = "";
    document.getElementById("projectAdditionalContainer").innerHTML = "";
    updateProjectClientDropdown();

    const project = projectId ? appData.projects.find(item => item.id === projectId) : null;
    document.getElementById("projectModalTitle").textContent = project ? "Edit Proyek" : "Tambah Proyek";
    if (project) {
        document.getElementById("projectId").value = project.id;
        document.getElementById("projectClient").value = project.clientId || "";
        document.getElementById("projectName").value = project.name || "";
        document.getElementById("projectEvent").value = project.event || "";
        document.getElementById("projectEventDate").value = project.eventDate || "";
        document.getElementById("projectLocation").value = project.location || "";
        document.getElementById("projectLocationLatitude").value = project.locationLatitude ?? "";
        document.getElementById("projectLocationLongitude").value = project.locationLongitude ?? "";
        document.getElementById("projectLocationPlaceId").value = project.locationPlaceId || "";
        document.getElementById("projectLocationMapsUrl").value = project.locationLatitude != null && project.locationLongitude != null && Number.isFinite(Number(project.locationLatitude)) && Number.isFinite(Number(project.locationLongitude))
            ? buildGoogleMapsPointUrl(project.locationLatitude, project.locationLongitude)
            : "";
        const client = appData.clients.find(item => item.id === project.clientId);
        document.getElementById("projectEventStatus").value = client?.status || project.eventStatus || "aktif";
        const cancellation = project.cancellation || {};
        document.getElementById("projectCancellationMode").value = cancellation.mode || "";
        setCurrencyInputValue("projectRefundCustomAmount", cancellation.mode === "custom" ? cancellation.refundAmount : 0);
        document.getElementById("projectRefundDate").value = cancellation.refundDate || "";
        setCurrencyInputValue("projectDiscount", project.discount);
        document.getElementById("projectNotes").value = project.notes || "";
        const savedPackageSections = getSavedProjectPackageIncludeSections(project);
        getProjectPackages(project).forEach((packageData, index) => {
            const normalizedName = String(packageData.name || "").trim().toLocaleLowerCase("id-ID");
            const savedSection = savedPackageSections.find(section => section.name.toLocaleLowerCase("id-ID") === normalizedName)
                || savedPackageSections[index];
            addProjectPackageRow({
                ...packageData,
                includeSnapshotLines: savedSection?.detailLines || null
            });
        });
        getProjectDecorations(project).forEach(addProjectDecorationRow);
        getProjectAdditionals(project).forEach(addProjectAdditionalRow);
    }
    calculateProjectModalTotal();
    enhanceProjectSelect(document.getElementById("projectClient"));
    enhanceProjectSelect(document.getElementById("projectEventStatus"));
    syncProjectSelect(document.getElementById("projectClient"));
    syncProjectSelect(document.getElementById("projectEventStatus"));
    updateProjectCancellationFields();
    updateProjectLocationResult();
    if (project) {
        const packageField = document.getElementById("projectPackageIncludes");
        const decorationField = document.getElementById("projectDecorationIncludes");
        const additionalField = document.getElementById("projectAdditionalIncludes");
        if (packageField && !packageField.value) packageField.value = project.packageIncludes || project.includes || "";
        if (decorationField && !decorationField.value) decorationField.value = project.decorationIncludes || "";
        if (additionalField && !additionalField.value) additionalField.value = project.additionalIncludes || "";
    }
    modal.classList.add("show");
}

function normalizeProjectName(value) {
    return String(value || "")
        .normalize("NFKC")
        .trim()
        .replace(/\s+/g, " ")
        .toLocaleLowerCase("id-ID");
}

function clearProjectNameError() {
    const group = document.getElementById("projectNameGroup");
    const input = document.getElementById("projectName");
    const error = document.getElementById("projectNameError");
    group?.classList.remove("has-validation-error");
    input?.removeAttribute("aria-invalid");
    if (error) {
        error.hidden = true;
        error.textContent = "";
    }
}

function showProjectNameError(message) {
    const group = document.getElementById("projectNameGroup");
    const input = document.getElementById("projectName");
    const error = document.getElementById("projectNameError");
    group?.classList.add("has-validation-error");
    input?.setAttribute("aria-invalid", "true");
    if (error) {
        error.textContent = message;
        error.hidden = false;
    }
    input?.focus();
}

function isProjectNameDuplicateError(error) {
    const message = String(error?.message || "");
    return error?.code === "23505"
        || /projects_name_normalized_unique_idx/i.test(message)
        || /duplicate key value.*projects/i.test(message);
}

async function saveProject(event) {
    event.preventDefault();
    const id = document.getElementById("projectId").value;
    const projectName = document.getElementById("projectName").value.trim().replace(/\s+/g, " ");
    const normalizedProjectName = normalizeProjectName(projectName);
    clearProjectNameError();
    if (!normalizedProjectName) {
        showProjectNameError("Nama proyek wajib diisi.");
        return false;
    }
    const duplicateProject = appData.projects.some(item => item.id !== id && normalizeProjectName(item.name) === normalizedProjectName);
    if (duplicateProject) {
        showProjectNameError("Nama proyek sudah digunakan. Gunakan nama proyek yang berbeda.");
        return false;
    }
    if (!document.getElementById("projectClient").value) return alert("Pilih klien terlebih dahulu.");
    const invalidPackageRow = [...document.querySelectorAll(".project-package-row")].find(row => {
        const packageValue = row.querySelector(".project-package-select")?.value || "";
        const packageItem = appData.packages.find(item => item.id === packageValue);
        const legacyPackage = packageValue.startsWith("legacy:");
        const config = getProjectPackageOptionConfig(packageItem);
        const optionMissing = config && row.querySelector(".project-package-option-select")?.value === "";
        const portionsMissing = packageItem && packageItem.type !== "without_venue_catering" && !Number(row.querySelector(".project-package-portions")?.value);
        return (!packageItem && !legacyPackage) || optionMissing || portionsMissing || !parseRupiah(row.querySelector(".project-package-price")?.value);
    });
    if (invalidPackageRow) return alert("Lengkapi paket, pilihan venue/kategori, jumlah porsi, dan harganya.");
    const invalidDecorationRow = [...document.querySelectorAll(".project-decoration-row")].find(row => {
        return !row.querySelector(".project-decoration-select")?.value || !parseRupiah(row.querySelector(".project-decoration-price")?.value);
    });
    if (invalidDecorationRow) return alert("Lengkapi pilihan dekorasi dan harganya.");
    const invalidAdditionalRow = [...document.querySelectorAll(".project-additional-row")].find(row => {
        const quantity = row.dataset.pricing === "fixed" ? 1 : Number(row.querySelector(".additional-quantity")?.value);
        const unit = row.querySelector(".additional-unit-input")?.value.trim() || row.dataset.unit;
        return !getAdditionalRowName(row) || !unit || !quantity || !parseRupiah(row.querySelector(".additional-unit-price")?.value);
    });
    if (invalidAdditionalRow) return alert("Lengkapi nama additional, satuan, qty, dan harga satuannya.");
    const packages = collectProjectPackages();
    const decorations = collectProjectDecorations();
    const additionals = collectProjectAdditionals();
    const eventStatus = document.getElementById("projectEventStatus").value;
    const existingProject = id ? appData.projects.find(item => item.id === id) : null;
    const paid = existingProject ? getProjectPaid(existingProject) : 0;
    let cancellation = null;
    if (eventStatus === "cancel") {
        const mode = document.getElementById("projectCancellationMode").value;
        if (!mode) return alert("Pilih kategori cancel terlebih dahulu.");
        if (mode === "full") {
            const refundDate = document.getElementById("projectRefundDate").value;
            if (!refundDate) return alert("Masukkan tanggal pengembalian.");
            cancellation = { mode, refundAmount: paid, refundDate };
        } else if (mode === "custom") {
            const refundAmount = getCurrencyInputValue("projectRefundCustomAmount");
            const refundDate = document.getElementById("projectRefundDate").value;
            if (!refundAmount) return alert("Masukkan nominal pengembalian.");
            if (!refundDate) return alert("Masukkan tanggal pengembalian.");
            if (refundAmount > paid) return alert("Nominal pengembalian tidak boleh melebihi pembayaran yang sudah masuk.");
            cancellation = { mode, refundAmount, refundDate };
        } else {
            cancellation = { mode: "none", refundAmount: 0, refundDate: "" };
        }
    }
    const packageIncludes = document.getElementById("projectPackageIncludes").value.trim();
    const decorationIncludes = document.getElementById("projectDecorationIncludes").value.trim();
    const additionalIncludes = document.getElementById("projectAdditionalIncludes").value.trim();
    const projectData = {
        clientId: document.getElementById("projectClient").value,
        name: projectName,
        event: document.getElementById("projectEvent").value.trim(),
        eventDate: document.getElementById("projectEventDate").value,
        location: document.getElementById("projectLocation").value.trim(),
        locationLatitude: document.getElementById("projectLocationLatitude").value === "" ? null : Number(document.getElementById("projectLocationLatitude").value),
        locationLongitude: document.getElementById("projectLocationLongitude").value === "" ? null : Number(document.getElementById("projectLocationLongitude").value),
        locationPlaceId: document.getElementById("projectLocationPlaceId").value,
        locationMapsUrl: document.getElementById("projectLocationLatitude").value !== "" && document.getElementById("projectLocationLongitude").value !== ""
            ? buildGoogleMapsPointUrl(document.getElementById("projectLocationLatitude").value, document.getElementById("projectLocationLongitude").value)
            : "",
        eventStatus,
        cancellation,
        packages,
        package: packages.map(item => item.name).join(", "),
        packagePrice: packages.reduce((sum, item) => sum + Number(item.price || 0), 0),
        decorations,
        decorationPrice: decorations.reduce((sum, item) => sum + Number(item.price || 0), 0),
        additionals,
        discount: getCurrencyInputValue("projectDiscount"),
        total: calculateProjectModalTotal(),
        packageIncludes,
        decorationIncludes,
        additionalIncludes,
        includes: [packageIncludes, decorationIncludes && `Dekorasi:\n${decorationIncludes}`, additionalIncludes && `Additional:\n${additionalIncludes}`].filter(Boolean).join("\n\n"),
        notes: document.getElementById("projectNotes").value.trim(),
        updatedAt: new Date().toISOString()
    };
    const previousProjects = appData.projects.map(item => ({ ...item }));
    const previousClients = appData.clients.map(item => ({ ...item }));
    if (id) {
        const index = appData.projects.findIndex(item => item.id === id);
        if (index >= 0) appData.projects[index] = { ...appData.projects[index], ...projectData };
    } else {
        appData.projects.push({ id: generateProjectId(), ...projectData, createdAt: new Date().toISOString() });
    }

    const client = appData.clients.find(item => item.id === projectData.clientId);
    if (client) {
        client.status = eventStatus;
        client.updatedAt = new Date().toISOString();
    }

    try {
        await window.saveProjects(appData.projects);
    } catch (error) {
        appData.projects = previousProjects;
        appData.clients = previousClients;
        if (isProjectNameDuplicateError(error)) {
            showProjectNameError(`Nama proyek "${projectName}" sudah ada. Gunakan nama proyek yang berbeda.`);
            return false;
        }
        throw error;
    }

    closeProjectModal();
    renderClients(); renderProjects(); renderVendors(); renderInvoices(); renderScheduleViews(); updateDashboard();
    return true;
}

function setProjectStatusFilter(status) {
    projectStatusFilter = status;
    projectCurrentPage = 1;
    projectPageWindowStart = 1;
    document.querySelectorAll("#projectStatusTabs .filter-tab").forEach(button => button.classList.toggle("active", button.getAttribute("onclick")?.includes(`'${status}'`)));
    renderProjects();
}

function getFilteredProjects() {
    const search = (document.getElementById("projectSearch")?.value || "").toLowerCase().trim();
    const dateField = document.getElementById("projectDateFilterField")?.value || "event";
    const dateFrom = document.getElementById("projectDateFrom")?.value || "";
    const dateTo = document.getElementById("projectDateTo")?.value || "";
    const projects = appData.projects.filter(project => {
        const client = appData.clients.find(item => item.id === project.clientId);
        const vendors = appData.vendors.filter(item => item.projectId === project.id).map(item => item.name).join(" ");
        const statusMatch = projectStatusFilter === "all" || (project.eventStatus || "aktif") === projectStatusFilter;
        const selectedDate = dateField === "created" ? String(project.createdAt || "").slice(0, 10) : String(project.eventDate || "").slice(0, 10);
        const dateMatch = isDateWithinRange(selectedDate, dateFrom, dateTo);
        return statusMatch && dateMatch && `${project.name} ${project.event} ${project.location || ""} ${getProjectPackages(project).map(item => item.name).join(" ")} ${client?.name || ""} ${vendors}`.toLowerCase().includes(search);
    });
    const createdNewestFirst = (a, b) => {
        const aTime = Date.parse(a.createdAt || "") || 0;
        const bTime = Date.parse(b.createdAt || "") || 0;
        return (bTime - aTime) || String(b.id || "").localeCompare(String(a.id || ""));
    };
    return projects.sort((a, b) => {
        const aValue = projectSortField === "event" ? String(a.eventDate || "") : String(a.createdAt || "");
        const bValue = projectSortField === "event" ? String(b.eventDate || "") : String(b.createdAt || "");
        if (!aValue && !bValue) return createdNewestFirst(a, b);
        if (!aValue) return 1;
        if (!bValue) return -1;
        const order = aValue.localeCompare(bValue);
        return (projectSortDirection === "asc" ? order : -order) || createdNewestFirst(a, b);
    });
}

function syncProjectSortUI() {
    [["event", "projectEventDateHeader"], ["created", "projectCreatedDateHeader"]].forEach(([field, headerId]) => {
        const header = document.getElementById(headerId);
        const button = header?.querySelector(".project-date-sort");
        const active = projectSortField === field;
        if (header) header.setAttribute("aria-sort", active ? (projectSortDirection === "asc" ? "ascending" : "descending") : "none");
        if (button) button.dataset.direction = active ? projectSortDirection : "";
    });
    document.querySelectorAll(".project-mobile-sort [data-project-sort]").forEach(button => {
        const active = button.dataset.projectSort === projectSortField;
        button.classList.toggle("active", active);
        button.dataset.direction = active ? projectSortDirection : "";
        button.setAttribute("aria-pressed", String(active));
    });
}

function toggleProjectSort(field) {
    if (!['created', 'event'].includes(field)) return;
    if (projectSortField === field) projectSortDirection = projectSortDirection === "asc" ? "desc" : "asc";
    else {
        projectSortField = field;
        projectSortDirection = field === "created" ? "desc" : "asc";
    }
    projectCurrentPage = 1;
    projectPageWindowStart = 1;
    renderProjects();
}

function handleProjectSearch() {
    projectCurrentPage = 1;
    projectPageWindowStart = 1;
    scheduleListRender("projects", renderProjects);
}

function resetProjectFilters() {
    const search = document.getElementById("projectSearch");
    const dateField = document.getElementById("projectDateFilterField");
    const dateFrom = document.getElementById("projectDateFrom");
    const dateTo = document.getElementById("projectDateTo");
    if (search) search.value = "";
    if (dateField) {
        dateField.value = "event";
        syncProjectSelect(dateField);
    }
    if (dateFrom) dateFrom.value = "";
    if (dateTo) dateTo.value = "";
    projectSortField = "created";
    projectSortDirection = "desc";
    setProjectStatusFilter("aktif");
}

function renderProjects() {
    const tbody = document.getElementById("projectsTableBody");
    const empty = document.getElementById("projectsEmpty");
    const pagination = document.getElementById("projectPagination");
    if (!tbody) return;
    syncProjectSortUI();
    const projects = getFilteredProjects();
    tbody.innerHTML = "";
    if (!projects.length) {
        if (empty) empty.style.display = "flex";
        if (pagination) pagination.hidden = true;
        return;
    }

    if (empty) empty.style.display = "none";
    const totalPages = Math.max(1, Math.ceil(projects.length / projectRowsPerPage));
    projectCurrentPage = Math.min(Math.max(projectCurrentPage, 1), totalPages);
    const firstIndex = (projectCurrentPage - 1) * projectRowsPerPage;
    const visibleProjects = projects.slice(firstIndex, firstIndex + projectRowsPerPage);

    tbody.innerHTML = visibleProjects.map(project => {
        const client = appData.clients.find(item => item.id === project.clientId);
        const eventStatus = project.eventStatus || "aktif";
        const paid = getProjectPaid(project);
        const remaining = getProjectRemaining(project);
        const payStatus = eventStatus === "cancel" ? "lunas" : getProjectStatus(project);
        const statusText = eventStatus === "cancel" ? "Ditutup" : payStatus === "lunas" ? "Lunas" : payStatus === "proses" ? "Sebagian" : "Belum Bayar";
        const eventText = eventStatus === "selesai" ? "Selesai" : eventStatus === "cancel" ? "Cancel" : eventStatus === "belum" ? "Belum Berjalan" : "Aktif";
        const cancellationLabel = eventStatus === "cancel" ? getProjectCancellationLabel(project.cancellation?.mode) : "";
        const cancellationAmount = Number(project.cancellation?.refundAmount) || 0;
        const cancellationDate = project.cancellation?.refundDate ? formatDate(project.cancellation.refundDate) : "";
        const mapUrl = project.locationLatitude != null && project.locationLongitude != null
            ? buildGoogleMapsPointUrl(project.locationLatitude, project.locationLongitude)
            : (project.locationMapsUrl || "");
        return `<tr>
            <td><div class="project-name">${escapeHTML(project.name)}</div><span class="project-sub">${escapeHTML(project.event || "-")}</span>${mapUrl ? `<a class="project-location-table-link" href="${escapeHTML(mapUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">Buka Peta</a>` : ""}</td>
            <td>${escapeHTML(client?.name || "-")}</td>
            <td>${project.eventDate ? escapeHTML(formatDate(project.eventDate)) : "Belum diatur"}</td>
            <td>${project.createdAt ? escapeHTML(formatDate(project.createdAt)) : "-"}</td>
            <td>${getProjectPackages(project).map(item => `<span class="item-pill">${escapeHTML(item.name)} &middot; ${formatRupiah(item.price)}</span>`).join("") || "-"}</td>
            <td>${formatRupiah(project.total)}</td><td class="payment-value">${formatRupiah(paid)}</td><td class="payment-remaining">${formatRupiah(remaining)}</td>
            <td><span class="status-badge ${payStatus}">${statusText}</span></td><td><span class="status-badge ${eventStatus === "selesai" ? "lunas" : eventStatus === "cancel" || eventStatus === "belum" ? "belum" : "proses"}">${eventText}</span>${cancellationLabel ? `<span class="project-cancel-label">${escapeHTML(cancellationLabel)}${cancellationAmount ? ` &middot; ${formatRupiah(cancellationAmount)}` : ""}${cancellationDate ? ` &middot; ${escapeHTML(cancellationDate)}` : ""}</span>` : ""}</td>
            <td><div class="table-actions"><button class="action-button" onclick="openProjectModal('${project.id}')">Edit</button><button class="action-button" onclick="openProjectVendorList('${project.id}')">Vendor</button><button class="action-button expense-action-button" onclick="openProjectExpenseModal('${project.id}')">Input Pengeluaran</button><button class="action-button" onclick="openProjectPaymentHistory('${project.id}')">Riwayat</button><button class="action-button" onclick="openProjectPaymentModal('${project.id}')">Input Klien Bayar</button><button class="action-button delete" onclick="deleteProject('${project.id}')">Hapus</button></div></td>
        </tr>`;
    }).join("");
    renderProjectPagination(projects.length);
}

function setProjectRowsPerPage(value) {
    projectRowsPerPage = Number(value) === 5 ? 5 : 10;
    projectCurrentPage = 1;
    projectPageWindowStart = 1;
    const valueElement = document.getElementById("projectRowsPerPageValue");
    if (valueElement) valueElement.textContent = projectRowsPerPage;
    document.querySelectorAll("#projectPageSizeOptions [role='option']").forEach(option => {
        const isActive = Number(option.dataset.value) === projectRowsPerPage;
        option.classList.toggle("active", isActive);
        option.setAttribute("aria-selected", String(isActive));
    });
    closeProjectRowsMenu();
    renderProjects();
}

function toggleProjectRowsMenu(event) {
    event?.stopPropagation();
    const dropdown = document.getElementById("projectPageSizeDropdown");
    const trigger = document.getElementById("projectPageSizeTrigger");
    if (!dropdown || !trigger) return;
    const isOpen = dropdown.classList.toggle("show");
    trigger.setAttribute("aria-expanded", String(isOpen));
}

function closeProjectRowsMenu() {
    document.getElementById("projectPageSizeDropdown")?.classList.remove("show");
    document.getElementById("projectPageSizeTrigger")?.setAttribute("aria-expanded", "false");
}

function chooseProjectRowsPerPage(value) {
    setProjectRowsPerPage(value);
}

function changeProjectPage(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredProjects().length / projectRowsPerPage));
    projectCurrentPage = Math.min(totalPages, Math.max(1, projectCurrentPage + Number(direction)));
    updateProjectPageWindow(projectCurrentPage, totalPages);
    renderProjects();
}

function goToProjectPage(page) {
    const totalPages = Math.max(1, Math.ceil(getFilteredProjects().length / projectRowsPerPage));
    projectCurrentPage = Math.min(totalPages, Math.max(1, Number(page) || 1));
    updateProjectPageWindow(projectCurrentPage, totalPages);
    renderProjects();
}

function updateProjectPageWindow(page, totalPages) {
    const windowSize = 3;
    if (totalPages <= 5 || page <= windowSize) {
        projectPageWindowStart = 1;
        return;
    }
    if (page >= totalPages - windowSize + 1) {
        projectPageWindowStart = Math.max(1, totalPages - windowSize + 1);
        return;
    }
    projectPageWindowStart = Math.floor((page - 1) / windowSize) * windowSize + 1;
}

function shiftProjectPageWindow(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredProjects().length / projectRowsPerPage));
    const windowSize = 3;
    const lastWindowStart = Math.max(1, totalPages - windowSize + 1);
    projectPageWindowStart = Math.min(lastWindowStart, Math.max(1, projectPageWindowStart + (Number(direction) * windowSize)));
    projectCurrentPage = projectPageWindowStart;
    renderProjects();
}

function renderProjectPagination(totalItems) {
    const pagination = document.getElementById("projectPagination");
    const pageButtons = document.getElementById("projectPageButtons");
    const summary = document.getElementById("projectPageSummary");
    const previous = document.getElementById("projectPrevPage");
    const next = document.getElementById("projectNextPage");
    if (!pagination || !pageButtons || !summary || !previous || !next) return;

    const totalPages = Math.max(1, Math.ceil(totalItems / projectRowsPerPage));
    updateProjectPageWindow(projectCurrentPage, totalPages);
    const firstItem = ((projectCurrentPage - 1) * projectRowsPerPage) + 1;
    const lastItem = Math.min(projectCurrentPage * projectRowsPerPage, totalItems);
    const controls = [];
    const addPageButton = page => controls.push(`<button type="button" class="${page === projectCurrentPage ? "active" : ""}" onclick="goToProjectPage(${page})" ${page === projectCurrentPage ? 'aria-current="page"' : ""}>${page}</button>`);

    if (totalPages <= 5) {
        for (let page = 1; page <= totalPages; page += 1) addPageButton(page);
    } else {
        const windowEnd = Math.min(totalPages, projectPageWindowStart + 2);
        addPageButton(1);
        if (projectPageWindowStart > 2) controls.push('<button type="button" class="client-page-jump" onclick="shiftProjectPageWindow(-1)" aria-label="Tampilkan tiga halaman sebelumnya">&hellip;</button>');
        for (let page = Math.max(2, projectPageWindowStart); page <= Math.min(totalPages - 1, windowEnd); page += 1) addPageButton(page);
        if (windowEnd < totalPages - 1) controls.push('<button type="button" class="client-page-jump" onclick="shiftProjectPageWindow(1)" aria-label="Tampilkan tiga halaman berikutnya">&hellip;</button>');
        addPageButton(totalPages);
    }

    pageButtons.innerHTML = controls.join("");
    summary.textContent = `${firstItem}\u2013${lastItem} dari ${totalItems} proyek`;
    previous.disabled = projectCurrentPage === 1;
    next.disabled = projectCurrentPage === totalPages;
    pagination.hidden = false;
}

/* Vendor master and project vendor assignment */
function openVendorMasterModal(id = null) {
    const form = document.getElementById("vendorMasterForm");
    form?.reset();
    const item = id ? appData.vendorCatalog.find(vendor => vendor.id === id) : null;
    document.getElementById("vendorMasterId").value = item?.id || "";
    document.getElementById("vendorMasterName").value = item?.name || "";
    document.getElementById("vendorMasterContact").value = item?.contact || "";
    document.getElementById("vendorMasterModalTitle").textContent = item ? "Edit Nama Vendor" : "Tambah Nama Vendor";
    document.getElementById("vendorMasterModal")?.classList.add("show");
}
function closeVendorMasterModal() { document.getElementById("vendorMasterModal")?.classList.remove("show"); }
function saveVendorMaster(event) {
    event.preventDefault();
    const id = document.getElementById("vendorMasterId").value;
    const index = appData.vendorCatalog.findIndex(item => item.id === id);
    const existing = index >= 0 ? appData.vendorCatalog[index] : null;
    const data = { ...existing, id: id || `VM-${Date.now().toString(36)}`.toUpperCase(), name: document.getElementById("vendorMasterName").value.trim(), contact: document.getElementById("vendorMasterContact").value.trim() };
    if (index >= 0) appData.vendorCatalog[index] = data; else appData.vendorCatalog.push(data);
    const savePromise = window.saveVendorCatalog(appData.vendorCatalog); closeVendorMasterModal(); renderVendorMasters();
    return savePromise;
}
function deleteVendorMaster(id) {
    const item = appData.vendorCatalog.find(vendor => vendor.id === id);
    if (!item || !confirm(`Hapus nama vendor "${item.name}" dari daftar?`)) return;
    if (appData.vendors.some(vendor => vendor.vendorMasterId === id)) return alert("Vendor ini masih dipakai pada proyek dan belum bisa dihapus.");
    appData.vendorCatalog = appData.vendorCatalog.filter(vendor => vendor.id !== id);
    window.saveVendorCatalog(appData.vendorCatalog); renderVendorMasters();
}
function renderVendorMasters() {
    const list = document.getElementById("vendorMasterList");
    const empty = document.getElementById("vendorMasterEmpty");
    if (!list) return;
    list.innerHTML = appData.vendorCatalog.map(item => `<div class="vendor-master-item"><div><strong>${escapeHTML(item.name)}</strong><span>${escapeHTML(item.contact || "Kontak belum diisi")}</span></div><div class="table-actions"><button class="action-button" onclick="openVendorMasterModal('${item.id}')">Edit</button><button class="action-button delete" onclick="deleteVendorMaster('${item.id}')">Hapus</button></div></div>`).join("");
    if (empty) empty.style.display = appData.vendorCatalog.length ? "none" : "flex";
}
function getVendorItems(vendor) {
    if (Array.isArray(vendor?.items) && vendor.items.length) return vendor.items;
    if (Number(vendor?.cost) > 0) return [{ name: "Biaya Vendor", unit: "paket", qty: 1, unitPrice: Number(vendor.cost) || 0 }];
    return [];
}
function getVendorItemsGross(vendor) {
    return getVendorItems(vendor).reduce((sum, item) => sum + ((Number(item.qty) || 0) * (Number(item.unitPrice) || 0)), 0);
}
function getVendorCalculatedCost(vendor) {
    if (!Array.isArray(vendor?.items) || !vendor.items.length) return Number(vendor?.cost) || 0;
    return Math.max(getVendorItemsGross(vendor) - (Number(vendor.discount) || 0), 0);
}

function openProjectVendorList(projectId) {
    const project = appData.projects.find(item => item.id === projectId);
    const modal = document.getElementById("projectVendorListModal");
    if (!project || !modal) return;
    currentProjectVendorListId = projectId;
    const client = appData.clients.find(item => item.id === project.clientId);
    const title = document.getElementById("projectVendorListTitle");
    const subtitle = document.getElementById("projectVendorListSubtitle");
    if (title) title.textContent = `Vendor - ${project.name || "Proyek"}`;
    if (subtitle) subtitle.textContent = [client?.name, project.eventDate ? formatDate(project.eventDate) : ""].filter(Boolean).join(" · ") || "Daftar vendor proyek";
    renderProjectVendorList();
    modal.classList.add("show");
}

function closeProjectVendorList() {
    document.getElementById("projectVendorListModal")?.classList.remove("show");
    currentProjectVendorListId = "";
}

function toggleProjectVendorDetails(vendorId, trigger) {
    const details = document.getElementById(`projectVendorDetails-${vendorId}`);
    if (!details) return;
    const willOpen = details.hidden;
    details.hidden = !willOpen;
    trigger?.setAttribute("aria-expanded", String(willOpen));
    const label = trigger?.querySelector("span");
    if (label) label.textContent = willOpen ? "Sembunyikan rincian barang / unit" : "Tampilkan rincian barang / unit";
}

function renderProjectVendorList() {
    const body = document.getElementById("projectVendorListBody");
    const empty = document.getElementById("projectVendorListEmpty");
    if (!body || !empty || !currentProjectVendorListId) return;
    const vendors = appData.vendors.filter(item => item.projectId === currentProjectVendorListId);
    body.innerHTML = vendors.map(vendor => {
        const items = getVendorItems(vendor);
        const total = getVendorCalculatedCost(vendor);
        const discount = Number(vendor.discount) || 0;
        const paid = getVendorPaid(vendor.id);
        const remaining = getVendorRemaining(vendor);
        const detailRows = items.map(item => {
            const qty = Number(item.qty) || 0;
            const unitPrice = Number(item.unitPrice) || 0;
            return `<tr><td>${escapeHTML(item.name || "-")}</td><td>${escapeHTML(item.unit || "-")}</td><td>${ID_NUMBER_FORMATTER.format(qty)}</td><td>${formatRupiah(unitPrice)}</td><td>${formatRupiah(qty * unitPrice)}</td></tr>`;
        }).join("");
        return `<article class="project-vendor-card">
            <div class="project-vendor-card-main">
                <div class="project-vendor-identity"><span>Nama Vendor</span><strong>${escapeHTML(vendor.name || "Vendor tanpa nama")}</strong></div>
                <div class="project-vendor-amount"><span>Total Harga</span><strong>${formatRupiah(total)}</strong></div>
                <div class="project-vendor-amount discount"><span>Total Diskon</span><strong>${formatRupiah(discount)}</strong></div>
                <div class="project-vendor-amount paid"><span>Terbayar</span><strong>${formatRupiah(paid)}</strong></div>
                <div class="project-vendor-amount remaining"><span>Sisa</span><strong>${formatRupiah(remaining)}</strong></div>
                <div class="table-actions project-vendor-actions"><button class="action-button" type="button" onclick="openVendorModal('${vendor.id}')">Edit</button><button class="action-button" type="button" onclick="openVendorPaymentModal('${vendor.id}')">Bayar</button><button class="action-button" type="button" onclick="openVendorHistoryModal('${vendor.id}')">Riwayat</button><button class="action-button delete" type="button" onclick="deleteVendor('${vendor.id}')">Hapus</button></div>
            </div>
            <button class="project-vendor-detail-toggle" type="button" aria-expanded="false" aria-controls="projectVendorDetails-${escapeHTML(vendor.id)}" onclick="toggleProjectVendorDetails('${vendor.id}', this)"><span>Tampilkan rincian barang / unit</span><i aria-hidden="true">⌄</i></button>
            <div class="project-vendor-details" id="projectVendorDetails-${escapeHTML(vendor.id)}" hidden>
                ${items.length ? `<div class="table-wrapper"><table class="data-table"><thead><tr><th>Nama</th><th>Satuan</th><th>Qty</th><th>Harga Satuan</th><th>Subtotal</th></tr></thead><tbody>${detailRows}</tbody></table></div>` : `<div class="project-vendor-no-items">Belum ada rincian barang atau unit.</div>`}
            </div>
        </article>`;
    }).join("");
    empty.style.display = vendors.length ? "none" : "flex";
}
function getVendorPaid(vendorId) {
    const ledgerPaid = appData.vendorPayments
        .filter(item => item.vendorId === vendorId)
        .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const vendor = appData.vendors.find(item => item.id === vendorId);
    return ledgerPaid + (Number(vendor?.dp) || 0) + (Number(vendor?.settlement) || 0);
}
function getVendorProject(vendor) {
    return appData.projects.find(item => item.id === vendor?.projectId);
}
function isVendorProjectCancelled(vendor) {
    return (getVendorProject(vendor)?.eventStatus || "aktif") === "cancel";
}
function getVendorRemaining(vendor) {
    if (isVendorProjectCancelled(vendor)) return 0;
    return Math.max(getVendorCalculatedCost(vendor) - getVendorPaid(vendor.id), 0);
}
function getVendorPaymentStatus(vendor) {
    const project = getVendorProject(vendor);
    const paid = getVendorPaid(vendor.id);
    const total = getVendorCalculatedCost(vendor);
    if ((project?.eventStatus || "aktif") === "cancel") {
        const mode = vendor.cancellation?.mode;
        const amount = Number(vendor.cancellation?.amount) || 0;
        const settlementDate = vendor.cancellation?.date ? formatDate(vendor.cancellation.date) : "Tanggal belum diatur";
        if (mode === "vendor_refund") return { key: "refund", label: "Vendor mengembalikan", detail: `${formatRupiah(amount)} · ${settlementDate}` };
        if (mode === "wo_payment") return { key: "settled", label: "WO bayar denda", detail: `${formatRupiah(amount)} · ${settlementDate}` };
        if (mode === "none") return { key: "settled", label: "Selesai", detail: "Tanpa pengembalian" };
        return { key: "pending", label: "Belum diatur", detail: "Atur penyelesaian cancel" };
    }
    if (total > 0 && paid >= total) return { key: "paid", label: "Lunas", detail: "" };
    if (paid > 0) return { key: "partial", label: "Sebagian", detail: "" };
    return { key: "unpaid", label: "Belum Bayar", detail: "" };
}
function addVendorItemRow(item = {}) {
    const container = document.getElementById("vendorItemsContainer");
    if (!container) return;
    const row = document.createElement("div");
    row.className = "vendor-cost-item-row";
    const qty = Number(item.qty) > 0 ? Number(item.qty) : 1;
    const unitPrice = Number(item.unitPrice) || 0;
    row.innerHTML = `
        <label><span>Nama Barang / Unit</span><input class="vendor-item-name" type="text" value="${escapeHTML(item.name || "")}" placeholder="Contoh: Kursi Futura" required></label>
        <label><span>Satuan</span><div class="editable-unit-select vendor-unit-combobox"><input class="vendor-item-unit" type="text" value="${escapeHTML(item.unit || "")}" placeholder="Pilih atau ketik satuan" required autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" onfocus="openVendorUnitMenu(this)" oninput="filterVendorUnitOptions(this)" onkeydown="handleVendorUnitKeydown(event, this)"><button class="editable-unit-toggle" type="button" aria-label="Buka pilihan satuan" onclick="toggleVendorUnitMenu(event, this)"><i aria-hidden="true"></i></button><div class="editable-unit-menu vendor-unit-menu" role="listbox"></div></div></label>
        <label><span>Qty</span><input class="vendor-item-qty" type="number" min="0.01" step="0.01" value="${qty}" oninput="calculateVendorCostTotal()" required></label>
        <label><span>Harga Satuan</span><div class="currency-input"><span>Rp</span><input class="vendor-item-price" type="text" inputmode="numeric" value="${unitPrice ? unitPrice.toLocaleString("id-ID") : ""}" placeholder="0" oninput="formatCurrencyInput(event); calculateVendorCostTotal()" required></div></label>
        <div class="vendor-item-subtotal"><span>Subtotal</span><strong>${formatRupiah(qty * unitPrice)}</strong></div>
        <button type="button" class="action-button delete vendor-item-remove" onclick="removeVendorItemRow(this)" aria-label="Hapus rincian"><span aria-hidden="true">&times;</span></button>`;
    container.appendChild(row);
    renderVendorUnitOptions(row.querySelector(".vendor-item-unit"));
    calculateVendorCostTotal();
}

function closeVendorUnitMenus(except = null) {
    document.querySelectorAll(".vendor-unit-combobox.show, .project-additional-unit-combobox.show").forEach(combobox => {
        if (combobox === except) return;
        combobox.classList.remove("show");
        combobox.querySelector(".vendor-item-unit, .project-additional-unit-input")?.setAttribute("aria-expanded", "false");
    });
}

function renderVendorUnitOptions(input) {
    const combobox = input?.closest(".vendor-unit-combobox, .project-additional-unit-combobox");
    const menu = combobox?.querySelector(".vendor-unit-menu, .project-additional-unit-menu");
    if (!input || !menu) return;
    const query = input.value.trim().toLocaleLowerCase("id-ID");
    const options = ADDITIONAL_UNIT_OPTIONS.filter(unit => !query || unit.label.toLocaleLowerCase("id-ID").includes(query));
    menu.innerHTML = options.length
        ? options.map(unit => `<button type="button" role="option" data-value="${escapeHTML(unit.value)}" class="${unit.value.toLocaleLowerCase("id-ID") === query ? "active" : ""}">${escapeHTML(unit.label)}</button>`).join("")
        : '<span class="editable-unit-empty">Satuan custom akan dipakai sesuai yang diketik.</span>';
    menu.querySelectorAll("button").forEach(button => button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        input.value = button.dataset.value || "";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        closeVendorUnitMenus();
    }));
}

function openVendorUnitMenu(input) {
    const combobox = input?.closest(".vendor-unit-combobox, .project-additional-unit-combobox");
    if (!combobox) return;
    closeVendorUnitMenus(combobox);
    renderVendorUnitOptions(input);
    combobox.classList.add("show");
    input.setAttribute("aria-expanded", "true");
}

function filterVendorUnitOptions(input) { openVendorUnitMenu(input); }

function toggleVendorUnitMenu(event, button) {
    event.preventDefault();
    event.stopPropagation();
    const combobox = button.closest(".vendor-unit-combobox, .project-additional-unit-combobox");
    const input = combobox?.querySelector(".vendor-item-unit, .project-additional-unit-input");
    if (!input) return;
    if (combobox.classList.contains("show")) closeVendorUnitMenus();
    else { openVendorUnitMenu(input); input.focus(); }
}

function handleVendorUnitKeydown(event, input) {
    if (event.key === "Escape") {
        event.preventDefault();
        closeVendorUnitMenus();
    } else if (event.key === "Enter" && input.closest(".vendor-unit-combobox, .project-additional-unit-combobox")?.classList.contains("show")) {
        const option = input.closest(".vendor-unit-combobox, .project-additional-unit-combobox").querySelector(".editable-unit-menu button");
        if (option) { event.preventDefault(); option.click(); }
    }
}

if (!document.body.dataset.vendorUnitOutsideBound) {
    document.addEventListener("click", event => {
        if (!event.target.closest(".vendor-unit-combobox, .project-additional-unit-combobox")) closeVendorUnitMenus();
    });
    document.body.dataset.vendorUnitOutsideBound = "true";
}
function removeVendorItemRow(button) {
    const container = document.getElementById("vendorItemsContainer");
    button.closest(".vendor-cost-item-row")?.remove();
    if (container && !container.children.length) addVendorItemRow();
    calculateVendorCostTotal();
}
function collectVendorItems() {
    return [...document.querySelectorAll("#vendorItemsContainer .vendor-cost-item-row")].map(row => ({
        name: row.querySelector(".vendor-item-name")?.value.trim() || "",
        unit: row.querySelector(".vendor-item-unit")?.value.trim() || "",
        qty: Number(row.querySelector(".vendor-item-qty")?.value) || 0,
        unitPrice: parseRupiah(row.querySelector(".vendor-item-price")?.value || "")
    })).filter(item => item.name);
}
function calculateVendorCostTotal() {
    let gross = 0;
    document.querySelectorAll("#vendorItemsContainer .vendor-cost-item-row").forEach(row => {
        const qty = Number(row.querySelector(".vendor-item-qty")?.value) || 0;
        const price = parseRupiah(row.querySelector(".vendor-item-price")?.value || "");
        const subtotal = qty * price;
        gross += subtotal;
        const subtotalElement = row.querySelector(".vendor-item-subtotal strong");
        if (subtotalElement) subtotalElement.textContent = formatRupiah(subtotal);
    });
    const discount = getCurrencyInputValue("vendorDiscount");
    const total = Math.max(gross - discount, 0);
    const costInput = document.getElementById("vendorCost");
    if (costInput) costInput.value = total;
    if (document.getElementById("vendorItemsGross")) document.getElementById("vendorItemsGross").textContent = formatRupiah(gross);
    if (document.getElementById("vendorItemsDiscountSummary")) document.getElementById("vendorItemsDiscountSummary").textContent = `- ${formatRupiah(discount)}`;
    if (document.getElementById("vendorItemsTotal")) document.getElementById("vendorItemsTotal").textContent = formatRupiah(total);
    return { gross, discount, total };
}
function updateVendorNameDropdown(selectedId = "") {
    const select = document.getElementById("vendorName");
    if (!select) return;
    select.innerHTML = `<option value="">Pilih Nama Vendor</option>${appData.vendorCatalog.map(item => `<option value="${escapeHTML(item.id)}" ${item.id === selectedId ? "selected" : ""}>${escapeHTML(item.name)}</option>`).join("")}`;
    enhanceProjectSelect(select);
    syncProjectSelect(select);
}
function updateVendorCancellationSection(cancellationData) {
    const section = document.getElementById("vendorCancellationSection");
    const projectId = document.getElementById("vendorProject")?.value || "";
    const project = appData.projects.find(item => item.id === projectId);
    const isCancelled = (project?.eventStatus || "aktif") === "cancel";
    if (!section) return;
    section.hidden = !isCancelled;
    const modeSelect = document.getElementById("vendorCancellationMode");
    const amountInput = document.getElementById("vendorCancellationAmount");
    const dateInput = document.getElementById("vendorCancellationDate");
    if (!isCancelled) {
        if (modeSelect) modeSelect.value = "";
        if (amountInput) amountInput.value = "";
        if (dateInput) dateInput.value = "";
        section.dataset.projectId = projectId;
        return;
    }
    const projectChanged = section.dataset.projectId !== projectId;
    const shouldLoadData = arguments.length > 0;
    if (shouldLoadData || projectChanged) {
        if (modeSelect) modeSelect.value = cancellationData?.mode || "";
        setCurrencyInputValue("vendorCancellationAmount", cancellationData?.amount || 0);
        if (dateInput) dateInput.value = cancellationData?.date || "";
    }
    section.dataset.projectId = projectId;
    enhanceProjectSelect(modeSelect);
    syncProjectSelect(modeSelect);
    updateVendorCancellationAmountState();
}
function updateVendorCancellationAmountState() {
    const mode = document.getElementById("vendorCancellationMode")?.value || "";
    const group = document.getElementById("vendorCancellationAmountGroup");
    const label = document.getElementById("vendorCancellationAmountLabel");
    const dateGroup = document.getElementById("vendorCancellationDateGroup");
    const dateLabel = document.getElementById("vendorCancellationDateLabel");
    const dateInput = document.getElementById("vendorCancellationDate");
    const needsAmount = mode === "vendor_refund" || mode === "wo_payment";
    if (group) group.hidden = !needsAmount;
    if (dateGroup) dateGroup.hidden = !needsAmount;
    if (label) label.textContent = mode === "vendor_refund" ? "Nominal Dikembalikan Vendor *" : "Nominal Dibayar WO *";
    if (dateLabel) dateLabel.textContent = mode === "vendor_refund" ? "Tanggal Vendor Mengembalikan *" : "Tanggal Pembayaran ke Vendor *";
    if (!needsAmount) {
        setCurrencyInputValue("vendorCancellationAmount", 0);
        if (dateInput) dateInput.value = "";
    }
}
function openVendorModal(vendorId = null, presetProjectId = "") {
    const form = document.getElementById("vendorForm");
    if (!form) return;
    form.reset();
    const itemsContainer = document.getElementById("vendorItemsContainer");
    if (itemsContainer) itemsContainer.innerHTML = "";
    const vendor = vendorId ? appData.vendors.find(item => item.id === vendorId) : null;
    document.getElementById("vendorId").value = vendor?.id || "";
    updateVendorProjectDropdown(vendor?.projectId || presetProjectId || "");
    updateVendorNameDropdown(vendor?.vendorMasterId || "");
    if (vendor) {
        getVendorItems(vendor).forEach(addVendorItemRow);
        setCurrencyInputValue("vendorDiscount", vendor.discount || 0);
        document.getElementById("vendorNotes").value = vendor.notes || "";
    } else {
        addVendorItemRow();
    }
    updateVendorCancellationSection(vendor?.cancellation || null);
    calculateVendorCostTotal();
    document.getElementById("vendorModalTitle").textContent = vendor ? "Edit Vendor Proyek" : "Tambah Vendor Proyek";
    if (!appData.vendorCatalog.length) alert("Tambahkan nama vendor di menu Setting terlebih dahulu.");
    document.getElementById("vendorModal")?.classList.add("show");
}

function openVendorModalForCurrentProject() {
    if (!currentProjectVendorListId) return;
    openVendorModal(null, currentProjectVendorListId);
}
function saveVendor(event) {
    event.preventDefault();
    const id = document.getElementById("vendorId").value;
    const masterId = document.getElementById("vendorName").value;
    const master = appData.vendorCatalog.find(item => item.id === masterId);
    if (!master) return alert("Pilih nama vendor dari daftar Setting.");
    const projectId = document.getElementById("vendorProject").value;
    if (!projectId) return alert("Pilih proyek terlebih dahulu.");
    const items = collectVendorItems();
    if (!items.length || items.some(item => !item.unit || item.qty <= 0 || item.unitPrice <= 0)) return alert("Lengkapi nama barang, satuan, qty, dan harga satuan pada setiap rincian vendor.");
    const totals = calculateVendorCostTotal();
    if (totals.discount > totals.gross) return alert("Diskon tidak boleh lebih besar dari total rincian vendor.");
    const project = appData.projects.find(item => item.id === projectId);
    let cancellation = null;
    if ((project?.eventStatus || "aktif") === "cancel") {
        const mode = document.getElementById("vendorCancellationMode")?.value || "";
        const amount = getCurrencyInputValue("vendorCancellationAmount");
        const date = document.getElementById("vendorCancellationDate")?.value || "";
        if (!mode) return alert("Pilih penyelesaian pembayaran vendor untuk proyek cancel.");
        if ((mode === "vendor_refund" || mode === "wo_payment") && !amount) return alert("Masukkan nominal penyelesaian vendor.");
        if ((mode === "vendor_refund" || mode === "wo_payment") && !date) return alert("Masukkan tanggal penyelesaian vendor.");
        const paid = getVendorPaid(id);
        if (mode === "vendor_refund" && amount > paid) return alert("Nominal yang dikembalikan vendor tidak boleh melebihi jumlah yang sudah dibayar.");
        cancellation = { mode, amount, date };
    }
    const existing = appData.vendors.find(item => item.id === id);
    const data = { id: id || `vendor_${Date.now()}`, vendorMasterId: masterId, name: master.name, projectId, items, discount: totals.discount, cost: totals.total, cancellation, notes: document.getElementById("vendorNotes").value.trim(), createdAt: existing?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
    const index = appData.vendors.findIndex(item => item.id === id);
    if (index >= 0) {
        const updated = { ...existing, ...data };
        delete updated.type;
        appData.vendors[index] = updated;
    } else {
        appData.vendors.push(data);
    }
    const savePromise = window.saveVendors(appData.vendors); closeVendorModal(); renderVendors(); renderProjects();
    if (currentProjectVendorListId) renderProjectVendorList();
    return savePromise;
}
function updateVendorNameFilter() {
    const select = document.getElementById("vendorNameFilter");
    if (!select) return;
    const selected = select.value;
    const names = [...new Set(appData.vendors.map(item => item.name).filter(Boolean))].sort((a, b) => a.localeCompare(b, "id-ID"));
    const signature = names.join("|");
    if (select.dataset.optionsSignature !== signature) {
        select.innerHTML = `<option value="">Semua Vendor</option>${names.map(name => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join("")}`;
        select.dataset.optionsSignature = signature;
        select.value = names.includes(selected) ? selected : "";
    }
    enhanceProjectSelect(select);
    syncProjectSelect(select);
}
function updateVendorProjectFilter() {
    const select = document.getElementById("vendorProjectFilter");
    if (!select) return;
    const selected = select.value;
    const projectIds = [...new Set(appData.vendors.map(item => item.projectId).filter(Boolean))];
    const projects = projectIds
        .map(id => appData.projects.find(project => project.id === id))
        .filter(Boolean)
        .sort((a, b) => getVendorProjectOptionLabel(a).localeCompare(getVendorProjectOptionLabel(b), "id-ID"));
    const signature = projects.map(project => `${project.id}:${project.updatedAt || project.eventDate || ""}`).join("|");
    if (select.dataset.optionsSignature !== signature) {
        select.innerHTML = `<option value="">Semua Proyek</option>${projects.map(project => `<option value="${escapeHTML(project.id)}">${escapeHTML(getVendorProjectOptionLabel(project))}</option>`).join("")}`;
        select.dataset.optionsSignature = signature;
        select.value = projects.some(project => project.id === selected) ? selected : "";
    }
    enhanceProjectSelect(select);
    syncProjectSelect(select);
}
function setVendorStatusFilter(status) {
    vendorStatusFilter = status;
    vendorCurrentPage = 1;
    vendorPageWindowStart = 1;
    document.querySelectorAll("#vendorStatusTabs .filter-tab").forEach(button => button.classList.toggle("active", button.getAttribute("onclick")?.includes(`'${status}'`)));
    renderVendors();
}
function handleVendorFilters() {
    vendorCurrentPage = 1;
    vendorPageWindowStart = 1;
    renderVendors();
}
function resetVendorFilters() {
    const project = document.getElementById("vendorProjectFilter");
    const vendor = document.getElementById("vendorNameFilter");
    if (project) project.value = "";
    if (vendor) vendor.value = "";
    syncProjectSelect(project);
    syncProjectSelect(vendor);
    setVendorStatusFilter("all");
}
function getFilteredVendors() {
    const projectId = document.getElementById("vendorProjectFilter")?.value || "";
    const vendorName = document.getElementById("vendorNameFilter")?.value || "";
    return appData.vendors.filter(vendor => {
        const project = getVendorProject(vendor);
        const status = project?.eventStatus || "aktif";
        const statusMatch = vendorStatusFilter === "all" || status === vendorStatusFilter;
        const vendorMatch = !vendorName || vendor.name === vendorName;
        const projectMatch = !projectId || vendor.projectId === projectId;
        return statusMatch && vendorMatch && projectMatch;
    }).sort((a, b) => compareRecordsByDate(a, b, item => item.createdAt, vendorSortDirection));
}
function renderVendors() {
    const body = document.getElementById("vendorsTableBody"), empty = document.getElementById("vendorsEmpty");
    if (!body) return;
    updateVendorNameFilter();
    updateVendorProjectFilter();
    const vendors = getFilteredVendors();
    const pagination = document.getElementById("vendorPagination");
    syncDateSortControls("vendor", "created", vendorSortDirection);
    const totalPages = Math.max(1, Math.ceil(vendors.length / vendorRowsPerPage));
    vendorCurrentPage = Math.min(Math.max(vendorCurrentPage, 1), totalPages);
    const firstIndex = (vendorCurrentPage - 1) * vendorRowsPerPage;
    const visibleVendors = vendors.slice(firstIndex, firstIndex + vendorRowsPerPage);
    let totalCost = 0, totalPaid = 0, totalRemaining = 0;
    vendors.forEach(vendor => {
        totalCost += getVendorCalculatedCost(vendor);
        totalPaid += getVendorPaid(vendor.id);
        totalRemaining += getVendorRemaining(vendor);
    });
    body.innerHTML = visibleVendors.map(vendor => {
        const paid = getVendorPaid(vendor.id);
        const vendorCost = getVendorCalculatedCost(vendor);
        const remaining = getVendorRemaining(vendor);
        const project = getVendorProject(vendor);
        const projectStatus = project?.eventStatus || "aktif";
        const projectStatusText = projectStatus === "selesai" ? "Selesai" : projectStatus === "cancel" ? "Cancel" : projectStatus === "belum" ? "Belum Berjalan" : "Aktif / Berjalan";
        const paymentStatus = getVendorPaymentStatus(vendor);
        const itemNames = getVendorItems(vendor).map(item => item.name).filter(Boolean);
        const itemSummary = itemNames.length ? `${itemNames.slice(0, 2).join(", ")}${itemNames.length > 2 ? ` +${itemNames.length - 2} lainnya` : ""}` : vendor.notes || "-";
        const editLabel = projectStatus === "cancel" && paymentStatus.key === "pending" ? "Atur Cancel" : "Edit";
        return `<tr><td><strong>${escapeHTML(vendor.name)}</strong><span class="client-sub">${escapeHTML(itemSummary)}${Number(vendor.discount) ? ` · Diskon ${formatRupiah(vendor.discount)}` : ""}</span></td><td>${escapeHTML(getVendorProjectOptionLabel(project))}</td><td>${vendor.createdAt ? formatDate(vendor.createdAt) : "-"}</td><td><span class="status-badge ${projectStatus === "selesai" ? "lunas" : projectStatus === "cancel" ? "belum" : "proses"}">${projectStatusText}</span></td><td>${formatRupiah(vendorCost)}</td><td class="payment-value">${formatRupiah(paid)}</td><td class="payment-remaining">${formatRupiah(remaining)}</td><td><span class="status-badge vendor-payment-status ${paymentStatus.key}">${escapeHTML(paymentStatus.label)}</span>${paymentStatus.detail ? `<span class="vendor-payment-detail">${escapeHTML(paymentStatus.detail)}</span>` : ""}</td><td><div class="table-actions"><button class="action-button" onclick="openVendorModal('${vendor.id}')">${editLabel}</button><button class="action-button" onclick="openVendorPaymentModal('${vendor.id}')" ${projectStatus === "cancel" ? "disabled title=\"Proyek sudah cancel\"" : ""}>Bayar</button><button class="action-button" onclick="openVendorHistoryModal('${vendor.id}')">Riwayat</button><button class="action-button delete" onclick="deleteVendor('${vendor.id}')">Hapus</button></div></td></tr>`;
    }).join("");
    if (document.getElementById("totalVendors")) document.getElementById("totalVendors").textContent = vendors.length;
    if (document.getElementById("totalVendorCost")) document.getElementById("totalVendorCost").textContent = formatRupiah(totalCost);
    if (document.getElementById("totalVendorPaid")) document.getElementById("totalVendorPaid").textContent = formatRupiah(totalPaid);
    if (document.getElementById("totalVendorRemaining")) document.getElementById("totalVendorRemaining").textContent = formatRupiah(totalRemaining);
    if (empty) empty.style.display = vendors.length ? "none" : "flex";
    if (!vendors.length) {
        if (pagination) pagination.hidden = true;
    } else {
        renderVendorPagination(vendors.length);
    }
}

function toggleVendorDateSort() {
    vendorSortDirection = vendorSortDirection === "asc" ? "desc" : "asc";
    vendorCurrentPage = 1;
    vendorPageWindowStart = 1;
    renderVendors();
}

function setVendorRowsPerPage(value) {
    vendorRowsPerPage = Number(value) === 5 ? 5 : 10;
    vendorCurrentPage = 1;
    vendorPageWindowStart = 1;
    const output = document.getElementById("vendorRowsPerPageValue");
    if (output) output.textContent = vendorRowsPerPage;
    document.querySelectorAll("#vendorPageSizeOptions [role='option']").forEach(option => {
        const active = Number(option.dataset.value) === vendorRowsPerPage;
        option.classList.toggle("active", active);
        option.setAttribute("aria-selected", String(active));
    });
    closeVendorRowsMenu();
    renderVendors();
}

function chooseVendorRowsPerPage(value) {
    setVendorRowsPerPage(value);
}

function toggleVendorRowsMenu(event) {
    event?.stopPropagation();
    const dropdown = document.getElementById("vendorPageSizeDropdown");
    const trigger = document.getElementById("vendorPageSizeTrigger");
    if (!dropdown || !trigger) return;
    const open = dropdown.classList.toggle("show");
    trigger.setAttribute("aria-expanded", String(open));
}

function closeVendorRowsMenu() {
    document.getElementById("vendorPageSizeDropdown")?.classList.remove("show");
    document.getElementById("vendorPageSizeTrigger")?.setAttribute("aria-expanded", "false");
}

function updateVendorPageWindow(page, totalPages) {
    const windowSize = 3;
    if (totalPages <= 5 || page <= windowSize) vendorPageWindowStart = 1;
    else if (page >= totalPages - windowSize + 1) vendorPageWindowStart = Math.max(1, totalPages - windowSize + 1);
    else vendorPageWindowStart = Math.floor((page - 1) / windowSize) * windowSize + 1;
}

function changeVendorPage(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredVendors().length / vendorRowsPerPage));
    vendorCurrentPage = Math.min(totalPages, Math.max(1, vendorCurrentPage + Number(direction)));
    updateVendorPageWindow(vendorCurrentPage, totalPages);
    renderVendors();
}

function goToVendorPage(page) {
    const totalPages = Math.max(1, Math.ceil(getFilteredVendors().length / vendorRowsPerPage));
    vendorCurrentPage = Math.min(totalPages, Math.max(1, Number(page) || 1));
    updateVendorPageWindow(vendorCurrentPage, totalPages);
    renderVendors();
}

function shiftVendorPageWindow(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredVendors().length / vendorRowsPerPage));
    const windowSize = 3;
    const lastWindowStart = Math.max(1, totalPages - windowSize + 1);
    vendorPageWindowStart = Math.min(lastWindowStart, Math.max(1, vendorPageWindowStart + (Number(direction) * windowSize)));
    vendorCurrentPage = vendorPageWindowStart;
    renderVendors();
}

function renderVendorPagination(totalItems) {
    const pagination = document.getElementById("vendorPagination");
    const buttons = document.getElementById("vendorPageButtons");
    const summary = document.getElementById("vendorPageSummary");
    const previous = document.getElementById("vendorPrevPage");
    const next = document.getElementById("vendorNextPage");
    if (!pagination || !buttons || !summary || !previous || !next) return;
    const totalPages = Math.max(1, Math.ceil(totalItems / vendorRowsPerPage));
    updateVendorPageWindow(vendorCurrentPage, totalPages);
    const controls = [];
    const addPage = page => controls.push(`<button type="button" class="${page === vendorCurrentPage ? "active" : ""}" onclick="goToVendorPage(${page})" ${page === vendorCurrentPage ? 'aria-current="page"' : ""}>${page}</button>`);
    if (totalPages <= 5) {
        for (let page = 1; page <= totalPages; page += 1) addPage(page);
    } else {
        const windowEnd = Math.min(totalPages, vendorPageWindowStart + 2);
        addPage(1);
        if (vendorPageWindowStart > 2) controls.push('<button type="button" class="client-page-jump" onclick="shiftVendorPageWindow(-1)" aria-label="Tampilkan tiga halaman sebelumnya">&hellip;</button>');
        for (let page = Math.max(2, vendorPageWindowStart); page <= Math.min(totalPages - 1, windowEnd); page += 1) addPage(page);
        if (windowEnd < totalPages - 1) controls.push('<button type="button" class="client-page-jump" onclick="shiftVendorPageWindow(1)" aria-label="Tampilkan tiga halaman berikutnya">&hellip;</button>');
        addPage(totalPages);
    }
    buttons.innerHTML = controls.join("");
    const first = ((vendorCurrentPage - 1) * vendorRowsPerPage) + 1;
    const last = Math.min(vendorCurrentPage * vendorRowsPerPage, totalItems);
    summary.textContent = `${first}\u2013${last} dari ${totalItems} vendor`;
    previous.disabled = vendorCurrentPage === 1;
    next.disabled = vendorCurrentPage === totalPages;
    pagination.hidden = false;
}

/* Payments: settlement always equals the exact remaining balance. */
function updatePaymentAmountState() {
    const projectId = document.getElementById("paymentProject")?.value;
    const type = document.getElementById("paymentType")?.value;
    const input = document.getElementById("paymentAmount");
    if (!input) return;
    if (type !== "Pelunasan" || !projectId) { input.readOnly = false; input.classList.remove("input-locked"); return; }
    const project = appData.projects.find(item => item.id === projectId);
    const editingId = document.getElementById("paymentId")?.value;
    const ledgerOther = appData.payments.filter(item => item.projectId === projectId && item.id !== editingId).reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const hasLedger = appData.payments.some(item => item.projectId === projectId);
    const legacyPaid = hasLedger ? 0 : (Number(project?.dp) || 0) + (Number(project?.installment) || 0) + (Number(project?.settlement) || 0);
    const remaining = (project?.eventStatus || "aktif") === "cancel" ? 0 : Math.max(Number(project?.total || 0) - ledgerOther - legacyPaid, 0);
    input.value = remaining.toLocaleString("id-ID"); input.readOnly = true; input.classList.add("input-locked");
}
function openProjectPaymentModal(projectId) {
    openPaymentModal();
    const select = document.getElementById("paymentProject");
    if (select) {
        select.value = projectId;
        select.disabled = true;
        select.closest(".project-custom-select")?.classList.add("is-locked");
    }
    const lockedHint = document.getElementById("paymentProjectLockedHint");
    if (lockedHint) lockedHint.hidden = false;
    syncProjectSelect(select);
    updatePaymentAmountState();
}

/* Automatic invoice register: one invoice per project, due date editable. */
function getInvoiceMeta(project) {
    return appData.invoices.find(item => item.projectId === project.id) || { id: `INV-${project.id}`, projectId: project.id, number: `INV-${String(project.createdAt || "").slice(0, 10).replace(/-/g, "") || new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${project.id.slice(-4)}`, date: String(project.createdAt || new Date().toISOString()).slice(0, 10), dueDate: "", bankInfo: "", notes: "" };
}
function getInvoiceProjectStatus(project) {
    const status = project?.eventStatus || "aktif";
    return status === "selesai" ? "Selesai" : status === "cancel" ? "Cancel" : status === "belum" ? "Belum Berjalan" : "Aktif / Berjalan";
}
function isInvoiceProjectCancelled(project) {
    return (project?.eventStatus || "aktif") === "cancel";
}
function getInvoiceRemaining(project) {
    return getProjectRemaining(project);
}
function getInvoiceDueDistance(project, dueDate) {
    if (!dueDate || isInvoiceProjectCancelled(project) || getInvoiceRemaining(project) <= 0) return "";
    const target = new Date(`${dueDate}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (Number.isNaN(target.getTime())) return "";
    const days = Math.round((target.getTime() - today.getTime()) / 86400000);
    if (days === 0) return "Jatuh tempo hari ini";
    return days > 0 ? `${days} hari lagi` : `Terlambat ${Math.abs(days)} hari`;
}
function getInvoiceStatus(project) {
    if (isInvoiceProjectCancelled(project)) return "cancel";
    const paid = getProjectPaid(project), total = Number(project.total || 0);
    return total > 0 && paid >= total ? "lunas" : paid > 0 ? "sebagian" : "belum";
}
function setInvoiceStatusFilter(status) {
    invoiceStatusFilter = status;
    invoiceCurrentPage = 1;
    invoicePageWindowStart = 1;
    document.querySelectorAll("#invoiceStatusTabs .filter-tab").forEach(button => button.classList.toggle("active", button.getAttribute("onclick")?.includes(`'${status}'`)));
    renderInvoices();
}
function handleInvoiceFilterChange() {
    invoiceCurrentPage = 1;
    invoicePageWindowStart = 1;
    renderInvoices();
}
function resetInvoiceFilters() {
    const search = document.getElementById("invoiceSearch");
    const dueDateFrom = document.getElementById("invoiceDueDateFrom");
    const dueDateTo = document.getElementById("invoiceDueDateTo");
    if (search) search.value = "";
    if (dueDateFrom) dueDateFrom.value = "";
    if (dueDateTo) dueDateTo.value = "";
    setInvoiceStatusFilter("all");
}
function getFilteredInvoices() {
    const search = (document.getElementById("invoiceSearch")?.value || "").toLowerCase().trim();
    const dueDateFrom = document.getElementById("invoiceDueDateFrom")?.value || "";
    const dueDateTo = document.getElementById("invoiceDueDateTo")?.value || "";
    return appData.projects.filter(project => {
        const client = appData.clients.find(item => item.id === project.clientId), meta = getInvoiceMeta(project), status = getInvoiceStatus(project);
        const matchesStatus = invoiceStatusFilter === "all" || status === invoiceStatusFilter;
        const matchesSearch = `${meta.number} ${project.name} ${client?.name || ""}`.toLowerCase().includes(search);
        const matchesDueDate = isDateWithinRange(meta.dueDate, dueDateFrom, dueDateTo);
        return matchesStatus && matchesSearch && matchesDueDate;
    }).sort((a, b) => compareRecordsByDate(a, b, item => getInvoiceMeta(item).dueDate, invoiceSortDirection));
}
function renderInvoices() {
    const body = document.getElementById("invoicesTableBody"), empty = document.getElementById("invoicesEmpty"); if (!body) return;
    const pagination = document.getElementById("invoicePagination");
    const rows = getFilteredInvoices();
    syncDateSortControls("invoice", "due", invoiceSortDirection);
    const totalPages = Math.max(1, Math.ceil(rows.length / invoiceRowsPerPage));
    invoiceCurrentPage = Math.min(Math.max(invoiceCurrentPage, 1), totalPages);
    const startIndex = (invoiceCurrentPage - 1) * invoiceRowsPerPage;
    const pageRows = rows.slice(startIndex, startIndex + invoiceRowsPerPage);
    body.innerHTML = pageRows.map(project => {
        const client = appData.clients.find(item => item.id === project.clientId), meta = getInvoiceMeta(project), paid = getProjectPaid(project), remaining = getInvoiceRemaining(project), status = getInvoiceStatus(project);
        const label = status === "lunas" ? "Lunas" : status === "sebagian" ? "Sebagian" : status === "cancel" ? "Dibatalkan" : "Belum Bayar";
        const projectStatus = project.eventStatus || "aktif";
        const dueDistance = getInvoiceDueDistance(project, meta.dueDate);
        const eventDate = project.eventDate || client?.eventDate || "";
        return `<tr><td><strong>${escapeHTML(meta.number)}</strong></td><td>${escapeHTML(project.name)}</td><td>${escapeHTML(client?.name || "-")}</td><td>${eventDate ? formatDate(eventDate) : "Belum diatur"}</td><td>${meta.dueDate ? formatDate(meta.dueDate) : "Belum diatur"}</td><td>${dueDistance ? escapeHTML(dueDistance) : "-"}</td><td><span class="status-badge ${projectStatus === "selesai" ? "lunas" : projectStatus === "cancel" ? "belum" : "proses"}">${escapeHTML(getInvoiceProjectStatus(project))}</span></td><td>${formatRupiah(project.total)}</td><td class="payment-value">${formatRupiah(paid)}</td><td class="payment-remaining">${formatRupiah(remaining)}</td><td><span class="status-badge ${status === "lunas" ? "lunas" : status === "sebagian" ? "proses" : "belum"}">${label}</span></td><td><div class="table-actions"><button class="action-button" onclick="openInvoiceModal('${project.id}')">Edit Jatuh Tempo</button><button class="action-button" onclick="viewInvoice('${project.id}')">Lihat</button><button class="action-button" onclick="downloadInvoicePDF('${project.id}')">Download PDF</button><button class="action-button" onclick="shareInvoicePDF('${project.id}', this)">Kirim</button></div></td></tr>`;
    }).join("");
    const statuses = rows.map(getInvoiceStatus);
    const totalAmount = rows.reduce((sum, item) => sum + Number(item.total || 0), 0);
    const totalPaid = rows.reduce((sum, item) => sum + getProjectPaid(item), 0);
    const totalRemaining = rows.reduce((sum, item) => sum + getInvoiceRemaining(item), 0);
    if (document.getElementById("totalInvoicesCount")) document.getElementById("totalInvoicesCount").textContent = rows.length;
    if (document.getElementById("totalInvoicesPaidCount")) document.getElementById("totalInvoicesPaidCount").textContent = statuses.filter(item => item === "lunas").length;
    if (document.getElementById("totalInvoicesUnpaidCount")) document.getElementById("totalInvoicesUnpaidCount").textContent = statuses.filter(item => item === "sebagian" || item === "belum").length;
    if (document.getElementById("totalInvoicesAmount")) document.getElementById("totalInvoicesAmount").textContent = formatRupiah(totalAmount);
    if (document.getElementById("totalInvoicesPaidAmount")) document.getElementById("totalInvoicesPaidAmount").textContent = formatRupiah(totalPaid);
    if (document.getElementById("totalInvoicesRemainingAmount")) document.getElementById("totalInvoicesRemainingAmount").textContent = formatRupiah(totalRemaining);
    if (empty) empty.style.display = rows.length ? "none" : "flex";
    if (!rows.length) {
        if (pagination) pagination.hidden = true;
    } else {
        renderInvoicePagination(rows.length);
    }
}
function toggleInvoiceDueDateSort() {
    invoiceSortDirection = invoiceSortDirection === "asc" ? "desc" : "asc";
    invoiceCurrentPage = 1;
    invoicePageWindowStart = 1;
    renderInvoices();
}
function setInvoiceRowsPerPage(value) {
    invoiceRowsPerPage = Number(value) === 5 ? 5 : 10;
    invoiceCurrentPage = 1;
    invoicePageWindowStart = 1;
    const valueElement = document.getElementById("invoiceRowsPerPageValue");
    if (valueElement) valueElement.textContent = invoiceRowsPerPage;
    document.querySelectorAll("#invoicePageSizeOptions [role='option']").forEach(option => {
        const isActive = Number(option.dataset.value) === invoiceRowsPerPage;
        option.classList.toggle("active", isActive);
        option.setAttribute("aria-selected", String(isActive));
    });
    closeInvoiceRowsMenu();
    renderInvoices();
}
function chooseInvoiceRowsPerPage(value) {
    setInvoiceRowsPerPage(value);
}
function toggleInvoiceRowsMenu(event) {
    event?.stopPropagation();
    const dropdown = document.getElementById("invoicePageSizeDropdown");
    const trigger = document.getElementById("invoicePageSizeTrigger");
    if (!dropdown || !trigger) return;
    const isOpen = dropdown.classList.toggle("show");
    trigger.setAttribute("aria-expanded", String(isOpen));
}
function closeInvoiceRowsMenu() {
    document.getElementById("invoicePageSizeDropdown")?.classList.remove("show");
    document.getElementById("invoicePageSizeTrigger")?.setAttribute("aria-expanded", "false");
}
function changeInvoicePage(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredInvoices().length / invoiceRowsPerPage));
    invoiceCurrentPage = Math.min(totalPages, Math.max(1, invoiceCurrentPage + Number(direction)));
    updateInvoicePageWindow(invoiceCurrentPage, totalPages);
    renderInvoices();
}
function goToInvoicePage(page) {
    const totalPages = Math.max(1, Math.ceil(getFilteredInvoices().length / invoiceRowsPerPage));
    invoiceCurrentPage = Math.min(totalPages, Math.max(1, Number(page) || 1));
    updateInvoicePageWindow(invoiceCurrentPage, totalPages);
    renderInvoices();
}
function updateInvoicePageWindow(page, totalPages) {
    const windowSize = 3;
    if (totalPages <= 5 || page <= windowSize) {
        invoicePageWindowStart = 1;
        return;
    }
    if (page >= totalPages - windowSize + 1) {
        invoicePageWindowStart = Math.max(1, totalPages - windowSize + 1);
        return;
    }
    invoicePageWindowStart = Math.floor((page - 1) / windowSize) * windowSize + 1;
}
function shiftInvoicePageWindow(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredInvoices().length / invoiceRowsPerPage));
    const windowSize = 3;
    const lastWindowStart = Math.max(1, totalPages - windowSize + 1);
    invoicePageWindowStart = Math.min(lastWindowStart, Math.max(1, invoicePageWindowStart + (Number(direction) * windowSize)));
    invoiceCurrentPage = invoicePageWindowStart;
    renderInvoices();
}
function renderInvoicePagination(totalItems) {
    const pagination = document.getElementById("invoicePagination");
    const pageButtons = document.getElementById("invoicePageButtons");
    const summary = document.getElementById("invoicePageSummary");
    const previous = document.getElementById("invoicePrevPage");
    const next = document.getElementById("invoiceNextPage");
    if (!pagination || !pageButtons || !summary || !previous || !next) return;

    const totalPages = Math.max(1, Math.ceil(totalItems / invoiceRowsPerPage));
    updateInvoicePageWindow(invoiceCurrentPage, totalPages);
    const firstItem = ((invoiceCurrentPage - 1) * invoiceRowsPerPage) + 1;
    const lastItem = Math.min(invoiceCurrentPage * invoiceRowsPerPage, totalItems);
    const controls = [];
    const addPageButton = page => controls.push(`<button type="button" class="${page === invoiceCurrentPage ? "active" : ""}" onclick="goToInvoicePage(${page})" ${page === invoiceCurrentPage ? 'aria-current="page"' : ""}>${page}</button>`);

    if (totalPages <= 5) {
        for (let page = 1; page <= totalPages; page += 1) addPageButton(page);
    } else {
        const windowEnd = Math.min(totalPages, invoicePageWindowStart + 2);
        addPageButton(1);
        if (invoicePageWindowStart > 2) controls.push('<button type="button" class="client-page-jump" onclick="shiftInvoicePageWindow(-1)" aria-label="Tampilkan tiga halaman sebelumnya">\u2026</button>');
        for (let page = Math.max(2, invoicePageWindowStart); page <= Math.min(totalPages - 1, windowEnd); page += 1) addPageButton(page);
        if (windowEnd < totalPages - 1) controls.push('<button type="button" class="client-page-jump" onclick="shiftInvoicePageWindow(1)" aria-label="Tampilkan tiga halaman berikutnya">\u2026</button>');
        addPageButton(totalPages);
    }

    pageButtons.innerHTML = controls.join("");
    summary.textContent = `${firstItem}\u2013${lastItem} dari ${totalItems} invoice`;
    previous.disabled = invoiceCurrentPage === 1;
    next.disabled = invoiceCurrentPage === totalPages;
    pagination.hidden = false;
}
function populateInvoiceProjects(selected = "") {
    const select = document.getElementById("invoiceProject"); if (!select) return;
    select.innerHTML = `<option value="">Pilih Proyek</option>${appData.projects.map(project => { const client = appData.clients.find(item => item.id === project.clientId); return `<option value="${project.id}" ${project.id === selected ? "selected" : ""}>${escapeHTML(project.name)} - ${escapeHTML(client?.name || "Tanpa klien")}</option>`; }).join("")}`;
}
function openInvoiceModal(projectId = "") {
    const project = appData.projects.find(item => item.id === projectId); if (!project) return;
    const meta = getInvoiceMeta(project); document.getElementById("invoiceForm")?.reset(); populateInvoiceProjects(projectId);
    document.getElementById("invoiceProject").disabled = true; document.getElementById("invoiceId").value = meta.id;
    document.getElementById("invoiceNumber").value = meta.number; document.getElementById("invoiceNumber").readOnly = true;
    const client = appData.clients.find(item => item.id === project.clientId);
    document.getElementById("invoiceEventDate").value = project.eventDate || client?.eventDate || "";
    document.getElementById("invoiceDueDate").value = meta.dueDate || ""; document.getElementById("invoiceNotes").value = meta.notes || "";
    renderInvoiceBankAccountsPreview();
    document.getElementById("invoiceModalTitle").textContent = "Edit Invoice & Jatuh Tempo"; onInvoiceProjectChange(); document.getElementById("invoiceModal")?.classList.add("show");
}
function closeInvoiceModal() { const select = document.getElementById("invoiceProject"); if (select) select.disabled = false; document.getElementById("invoiceModal")?.classList.remove("show"); }
function onInvoiceProjectChange() {
    const project = appData.projects.find(item => item.id === document.getElementById("invoiceProject")?.value); if (!project) return;
    const client = appData.clients.find(item => item.id === project.clientId), paid = getProjectPaid(project), remaining = getInvoiceRemaining(project);
    const eventDateInput = document.getElementById("invoiceEventDate");
    const statusInput = document.getElementById("invoiceProjectStatus");
    if (eventDateInput) eventDateInput.value = project.eventDate || client?.eventDate || "";
    if (statusInput) statusInput.value = getInvoiceProjectStatus(project);
    const packageNames = getProjectPackages(project).map(item => item.name).filter(Boolean).join(", ");
    document.getElementById("invoiceClientPreview").innerHTML = `<strong>Klien: ${escapeHTML(client?.name || "-")}</strong><span>Proyek: ${escapeHTML(project.name || "-")}</span><span>Paket: ${escapeHTML(packageNames || "Tanpa paket")}</span>`;
    const packageTotal = getProjectPackages(project).reduce((sum, item) => sum + Number(item.price || 0), 0);
    const decorationTotal = getProjectDecorations(project).reduce((sum, item) => sum + Number(item.price || 0), 0);
    const additionalTotal = getProjectAdditionals(project).reduce((sum, item) => sum + Number(item.amount || 0), 0);
    document.getElementById("invSummaryPackage").textContent = formatRupiah(packageTotal);
    document.getElementById("invSummaryDecoration").textContent = `+ ${formatRupiah(decorationTotal)}`;
    document.getElementById("invSummaryAdditional").textContent = `+ ${formatRupiah(additionalTotal)}`;
    document.getElementById("invSummaryDiscount").textContent = `- ${formatRupiah(project.discount)}`;
    document.getElementById("invSummaryTotal").textContent = formatRupiah(project.total);
    document.getElementById("invSummaryPaid").textContent = formatRupiah(paid);
    document.getElementById("invSummaryRemaining").textContent = formatRupiah(remaining);
    updateInvoiceDueStatus();
}
function updateInvoiceDueStatus() {
    const project = appData.projects.find(item => item.id === document.getElementById("invoiceProject")?.value);
    const group = document.getElementById("invoiceDueDistanceGroup");
    const input = document.getElementById("invoiceDueDistance");
    if (!group || !input) return;
    const distance = project ? getInvoiceDueDistance(project, document.getElementById("invoiceDueDate")?.value || "") : "";
    group.hidden = !distance;
    input.value = distance;
}
function saveInvoice(event) {
    event.preventDefault(); const projectId = document.getElementById("invoiceProject").value, project = appData.projects.find(item => item.id === projectId); if (!project) return;
    const old = getInvoiceMeta(project), data = { ...old, id: old.id, projectId, number: old.number, date: old.date, dueDate: document.getElementById("invoiceDueDate").value, notes: document.getElementById("invoiceNotes").value.trim(), updatedAt: new Date().toISOString() };
    const index = appData.invoices.findIndex(item => item.projectId === projectId); if (index >= 0) appData.invoices[index] = data; else appData.invoices.push(data);
    const savePromise = window.saveInvoices(appData.invoices); closeInvoiceModal(); renderInvoices();
    return savePromise;
}

function cleanProjectPackageIncludeLine(value) {
    return String(value || "")
        .trim()
        .replace(/^[-\u2022]\s*/, "")
        .replace(/^\d+[.)]\s*/, "")
        .trim();
}

function getSavedProjectPackageIncludeSections(project) {
    const source = String(project?.packageIncludes || "").trim();
    if (!source) return [];
    return source.split(/\n\s*\n/).map(block => {
        const lines = block.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
        const heading = lines.shift() || "";
        const match = heading.match(/^Paket\s+(.+)$/i);
        return {
            name: match ? match[1].trim() : "",
            detailLines: lines.map(cleanProjectPackageIncludeLine).filter(Boolean)
        };
    }).filter(section => section.name || section.detailLines.length);
}

function getInvoicePackageDetailLines(project, packageItem, packageIndex, savedSections) {
    const master = appData.packages.find(entry => entry.id === packageItem.packageId);
    const normalizedName = String(packageItem.name || "").trim().toLocaleLowerCase("id-ID");
    const saved = savedSections.find(section => section.name.toLocaleLowerCase("id-ID") === normalizedName)
        || savedSections[packageIndex];
    const fallbackLines = [
        packageItem.optionName
            ? `${packageItem.optionType === "venue" ? "Venue" : "Kategori Paket"}: ${packageItem.optionName}`
            : "",
        ...(master?.services || [])
    ].map(cleanProjectPackageIncludeLine).filter(Boolean);
    const hasCatering = packageItem.type === "all_inclusive" || packageItem.type === "without_venue";
    const portions = hasCatering
        ? Number(packageItem.cateringPortions) || Number(master?.cateringPortions) || 0
        : 0;
    const detailLines = [...(saved?.detailLines?.length ? saved.detailLines : fallbackLines)]
        .filter(line => !isPackageCateringService(line));

    if (portions) {
        const cateringLine = `Catering: ${portions.toLocaleString("id-ID")} porsi`;
        const optionIndex = detailLines.findIndex(line => /^(venue|kategori paket)\s*:/i.test(line));
        detailLines.splice(optionIndex >= 0 ? optionIndex + 1 : 0, 0, cateringLine);
    }
    return detailLines;
}

function getInvoiceLineItems(project) {
    const savedPackageSections = getSavedProjectPackageIncludeSections(project);
    const items = [
        ...getProjectPackages(project).map((item, index) => {
            const detailLines = getInvoicePackageDetailLines(project, item, index, savedPackageSections);
            return { name: item.name, type: "Paket", detailLines, quantity: 1, unit: "paket", unitPrice: Number(item.price) || 0, amount: Number(item.price) || 0 };
        }),
        ...getProjectDecorations(project).map(item => ({
            name: item.name, type: "Dekorasi", detailLines: (item.items || []).map(value => String(value || "").trim()).filter(Boolean),
            quantity: 1, unit: "paket", unitPrice: Number(item.price) || 0, amount: Number(item.price) || 0
        })),
        ...getProjectAdditionals(project).map(item => {
            const quantity = Number(item.quantity ?? item.qty) || 1;
            const amount = Number(item.amount) || 0;
            const descriptionLines = String(item.description || "")
                .split(/\r?\n/)
                .map(value => value.trim())
                .filter(Boolean);
            return {
                name: item.name, type: "Additional",
                detailLines: descriptionLines.length ? descriptionLines : [item.category].filter(Boolean), quantity,
                unit: item.unit || "unit", unitPrice: Number(item.unitPrice) || (quantity ? amount / quantity : amount), amount
            };
        })
    ];
    if (project.discount) items.push({ name: "Potongan harga keseluruhan", type: "Diskon", detailLines: [], quantity: null, unit: "", unitPrice: null, amount: -Number(project.discount || 0) });
    if (!items.length) items.push({ name: "Biaya proyek", type: "Proyek", detailLines: [], quantity: 1, unit: "proyek", unitPrice: Number(project.total || 0), amount: Number(project.total || 0) });
    return items;
}

function getInvoiceItemDetailMarkup(item) {
    const lines = Array.isArray(item.detailLines) ? item.detailLines : [];
    if (!lines.length) return `<span class="invoice-item-type">${escapeHTML(item.type || "-")}</span>`;
    return `<span class="invoice-item-type">${escapeHTML(item.type || "-")}</span><ol>${lines.map(line => `<li>${escapeHTML(line)}</li>`).join("")}</ol>`;
}

function getProjectInvoiceVenues(project) {
    const packageVenues = getProjectPackages(project).map(item =>
        item.venueName || (item.optionType === "venue" ? item.optionName : "")
    );
    const legacyVenues = [project?.venueName, project?.venue];
    const names = [...packageVenues, ...legacyVenues].map(item =>
        typeof item === "string" ? item.trim() : String(item?.name || "").trim()
    );
    return [...new Set(names.filter(Boolean))];
}

function renderInvoiceBankAccountsPreview() {
    const container = document.getElementById("invoiceBankAccountsPreview");
    if (!container) return;
    const accounts = getActiveBankAccounts();
    container.innerHTML = accounts.length
        ? accounts.map(account => `<div class="invoice-account-row"><strong>${escapeHTML(account.bankName)}</strong><span>${escapeHTML(account.accountNumber)}</span><small>a.n. ${escapeHTML(account.accountHolder)}</small></div>`).join("")
        : '<span class="invoice-account-empty">Belum ada rekening aktif. Aktifkan rekening melalui menu Setting.</span>';
}

function viewInvoice(projectId) {
    const project = appData.projects.find(item => item.id === projectId);
    if (!project) return;
    const client = appData.clients.find(item => item.id === project.clientId);
    const meta = getInvoiceMeta(project);
    const paid = getProjectPaid(project);
    const remaining = getInvoiceRemaining(project);
    const accounts = getActiveBankAccounts();
    const items = getInvoiceLineItems(project);
    const venues = getProjectInvoiceVenues(project);
    const invoiceStatus = getInvoiceStatus(project);
    const status = invoiceStatus === "cancel" ? "Dibatalkan" : remaining <= 0 ? "Lunas" : paid > 0 ? "Terbayar Sebagian" : "Belum Bayar";
    const statusClass = invoiceStatus === "cancel" ? "cancelled" : remaining <= 0 ? "paid" : paid > 0 ? "partial" : "unpaid";
    const eventDate = project.eventDate || client?.eventDate || "";
    const dueDistance = getInvoiceDueDistance(project, meta.dueDate);
    const settings = getDocumentSettings();
    const printedDate = formatDate(getLocalDateKey());
    const contactText = [settings.phone, settings.email].filter(Boolean).join(" \u00b7 ");
    const metaRows = [
        `<div><span>Tanggal Acara</span><strong>${eventDate ? formatDate(eventDate) : "Belum diatur"}</strong></div>`,
        `<div><span>Tanggal Cetak</span><strong>${escapeHTML(printedDate)}</strong></div>`,
        `<div><span>Jatuh Tempo</span><strong>${meta.dueDate ? formatDate(meta.dueDate) : "Belum diatur"}</strong></div>`,
        `<div><span>Status Proyek</span><strong>${escapeHTML(getInvoiceProjectStatus(project))}</strong></div>`,
        dueDistance ? `<div><span>Sisa Waktu</span><strong>${escapeHTML(dueDistance)}</strong></div>` : ""
    ].filter(Boolean).join("");
    const itemRows = items.map(item => `<tr><td><strong>${escapeHTML(item.name || "-")}</strong></td><td class="invoice-item-detail">${getInvoiceItemDetailMarkup(item)}</td><td>${item.quantity == null ? "-" : `${escapeHTML(String(item.quantity))} ${escapeHTML(item.unit || "")}`}</td><td class="invoice-item-price">${item.unitPrice == null ? "-" : formatRupiah(item.unitPrice)}</td><td class="invoice-item-amount ${item.amount < 0 ? "discount" : ""}">${item.amount < 0 ? `- ${formatRupiah(Math.abs(item.amount))}` : formatRupiah(item.amount)}</td></tr>`).join("");
    const accountRows = accounts.length
        ? accounts.map(account => `<div class="invoice-payment-account"><span>${escapeHTML(account.bankName)}</span><strong>${escapeHTML(account.accountNumber)}</strong><small>Atas nama ${escapeHTML(account.accountHolder)}</small></div>`).join("")
        : '<p class="invoice-payment-empty">Rekening pembayaran belum diatur.</p>';

    document.getElementById("invoicePrintArea").innerHTML = `<article class="invoice-document gudetama-invoice">
        <header class="invoice-brand-header">
            <div class="invoice-brand"><img class="invoice-brand-logo" src="wedding1.jpeg" alt="Logo Satu Tujuan"><div><strong>Satu Tujuan</strong><small>Wedding Decoration &amp; Event Planner</small>${settings.address ? `<em>${escapeHTML(settings.address)}</em>` : ""}${contactText ? `<em>${escapeHTML(contactText)}</em>` : ""}</div></div>
            <div class="invoice-title"><span>INVOICE</span><strong>${escapeHTML(meta.number)}</strong></div>
        </header>
        <section class="invoice-meta-strip">
            ${metaRows}
        </section>
        <section class="invoice-party-card">
            <div><span>DITAGIHKAN KEPADA</span><h3>${escapeHTML(client?.name || "-")}</h3><p>${escapeHTML(client?.phone || "Nomor telepon belum tersedia")}</p></div>
            <div><span>UNTUK PROYEK</span><h3>${escapeHTML(project.name || "-")}</h3><p>${escapeHTML(project.event || client?.event || "Acara")}${project.eventDate ? ` \u00b7 ${escapeHTML(formatDate(project.eventDate))}` : ""}</p>${venues.length ? `<p class="invoice-project-venue"><strong>Venue:</strong> ${escapeHTML(venues.join(", "))}</p>` : ""}</div>
        </section>
        <div class="invoice-detail-wrap"><table class="invoice-detail-table"><thead><tr><th>Rincian</th><th>Deskripsi / Include</th><th>Qty</th><th>Harga Satuan</th><th>Total</th></tr></thead><tbody>${itemRows}</tbody></table></div>
        <section class="invoice-bottom-grid">
            <div class="invoice-payment-box"><span class="invoice-section-label">PEMBAYARAN KE</span><div class="invoice-payment-list">${accountRows}</div>${meta.notes ? `<div class="invoice-note"><strong>Catatan</strong><p>${escapeHTML(meta.notes)}</p></div>` : ""}</div>
            <div class="invoice-total-box"><div><span>Total Tagihan</span><strong>${formatRupiah(project.total)}</strong></div><div><span>Telah Dibayar</span><strong class="paid">${formatRupiah(paid)}</strong></div><div class="invoice-total-remaining"><span>Sisa Tagihan</span><strong>${formatRupiah(remaining)}</strong></div><div class="invoice-total-status"><span>Status Pembayaran</span><strong class="invoice-status ${statusClass}">${status}</strong></div></div>
        </section>
        <section class="invoice-closing-grid">
            <div class="invoice-document-note">${settings.footerNote ? `<span>KETERANGAN</span><p>${escapeHTML(settings.footerNote)}</p>` : ""}</div>
            <section class="invoice-signature"><span>${escapeHTML(printedDate)}</span>${settings.signature?.data ? `<img src="${escapeHTML(settings.signature.data)}" alt="Tanda tangan">` : '<span class="invoice-signature-space"></span>'}<strong>${escapeHTML(settings.signerName || "1.7 One Decoration")}</strong></section>
        </section>
        <footer class="invoice-footer"><span>Terima kasih sudah mempercayakan hari spesial Anda kepada kami.</span><strong>1.7onedecoration</strong></footer>
    </article>`;
    const modal = document.getElementById("invoiceViewModal");
    if (modal) {
        modal.dataset.invoiceNumber = meta.number;
        modal.dataset.projectId = project.id;
        modal.classList.add("show");
    }
}
function closeInvoiceViewModal() { document.getElementById("invoiceViewModal")?.classList.remove("show"); }

function toPdfAscii(value) {
    return String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\x20-\x7E]/g, "-")
        .replace(/\\/g, "\\\\")
        .replace(/\(/g, "\\(")
        .replace(/\)/g, "\\)");
}

function wrapPdfText(value, maxLength = 72) {
    const result = [];
    String(value ?? "").split(/\r?\n/).forEach(paragraph => {
        const words = paragraph.trim().split(/\s+/).filter(Boolean);
        if (!words.length) { result.push(""); return; }
        let line = "";
        words.forEach(word => {
            const candidate = line ? `${line} ${word}` : word;
            if (candidate.length > maxLength && line) {
                result.push(line);
                line = word;
            } else {
                line = candidate;
            }
        });
        if (line) result.push(line);
    });
    return result;
}

let invoiceLogoBytesPromise;
function loadInvoiceLogoBytes() {
    if (!invoiceLogoBytesPromise) {
        invoiceLogoBytesPromise = fetch("wedding1.jpeg", { cache: "force-cache" })
            .then(response => {
                if (!response.ok) throw new Error("Logo invoice tidak dapat dimuat.");
                return response.arrayBuffer();
            })
            .then(buffer => new Uint8Array(buffer))
            .catch(() => new Promise((resolve, reject) => {
                const image = new Image();
                image.onload = () => {
                    try {
                        const canvas = document.createElement("canvas");
                        canvas.width = image.naturalWidth;
                        canvas.height = image.naturalHeight;
                        canvas.getContext("2d").drawImage(image, 0, 0);
                        const binary = atob(canvas.toDataURL("image/jpeg", .94).split(",")[1]);
                        resolve(Uint8Array.from(binary, character => character.charCodeAt(0)));
                    } catch (error) {
                        reject(error);
                    }
                };
                image.onerror = () => reject(new Error("Logo invoice tidak dapat dimuat."));
                image.src = "wedding1.jpeg";
            }));
    }
    return invoiceLogoBytesPromise;
}

async function loadPdfJpegAsset(source) {
    if (!source) return null;
    const blob = await fetch(source).then(response => {
        if (!response.ok) throw new Error("Gambar dokumen tidak dapat dimuat.");
        return response.blob();
    });
    const objectUrl = URL.createObjectURL(blob);
    try {
        const image = await new Promise((resolve, reject) => {
            const element = new Image();
            element.onload = () => resolve(element);
            element.onerror = () => reject(new Error("Gambar dokumen tidak dapat dibaca."));
            element.src = objectUrl;
        });
        const maxWidth = 700;
        const scale = Math.min(1, maxWidth / Math.max(1, image.naturalWidth));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const jpegBlob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .9));
        if (!jpegBlob) return null;
        return { bytes: new Uint8Array(await jpegBlob.arrayBuffer()), width: canvas.width, height: canvas.height };
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

async function buildInvoicePdf(projectId) {
    const project = appData.projects.find(item => item.id === projectId);
    if (!project) throw new Error("Proyek invoice tidak ditemukan.");
    const client = appData.clients.find(item => item.id === project.clientId);
    const meta = getInvoiceMeta(project);
    const paid = getProjectPaid(project);
    const remaining = getInvoiceRemaining(project);
    const accounts = getActiveBankAccounts();
    const items = getInvoiceLineItems(project);
    const venues = getProjectInvoiceVenues(project);
    const eventDate = project.eventDate || client?.eventDate || "";
    const dueDistance = getInvoiceDueDistance(project, meta.dueDate);
    const projectStatus = getInvoiceProjectStatus(project);
    const documentSettings = getDocumentSettings();
    const signatureAsset = documentSettings.signature?.data
        ? await loadPdfJpegAsset(documentSettings.signature.data).catch(error => { console.warn(error); return null; })
        : null;
    const logoBytes = await loadInvoiceLogoBytes();
    const logoHex = Array.from(logoBytes, byte => byte.toString(16).padStart(2, "0")).join("");
    const wrapInvoiceDetailText = (value, maxLength = 55) => {
        const wrapped = [];
        let remainingText = String(value || "").replace(/\s+/g, " ").trim();
        while (remainingText.length > maxLength) {
            let breakAt = remainingText.lastIndexOf(" ", maxLength);
            if (breakAt < Math.floor(maxLength * 0.45)) breakAt = maxLength;
            wrapped.push(remainingText.slice(0, breakAt).trim());
            remainingText = remainingText.slice(breakAt).trimStart();
        }
        if (remainingText) wrapped.push(remainingText);
        return wrapped.length ? wrapped : [""];
    };
    const getItemPdfDetailLines = item => {
        const sourceLines = (item.detailLines || []).length ? item.detailLines : [item.type || "-"];
        return sourceLines.flatMap((detail, detailIndex) => {
            const pieces = wrapInvoiceDetailText(detail);
            return pieces.map((piece, pieceIndex) => `${pieceIndex ? "   " : `${detailIndex + 1}. `}${piece}`);
        });
    };
    const getItemRowHeight = item => Math.max(49, 22 + (Math.min(18, getItemPdfDetailLines(item).length || 1) * 8));
    const itemPages = [];
    let currentItemPage = [];
    let currentRowsHeight = 0;
    items.forEach(item => {
        const rowHeight = getItemRowHeight(item);
        if (currentItemPage.length && (currentItemPage.length >= 4 || currentRowsHeight + rowHeight > 250)) {
            itemPages.push(currentItemPage);
            currentItemPage = [];
            currentRowsHeight = 0;
        }
        currentItemPage.push(item);
        currentRowsHeight += rowHeight;
    });
    if (currentItemPage.length) {
        itemPages.push(currentItemPage);
    }

    const pages = itemPages.map(() => []);
    const navy = [0.24, 0.17, 0.12];
    const slate = [0.35, 0.26, 0.2];
    const muted = [0.52, 0.43, 0.35];
    const light = [1, 0.975, 0.91];
    const border = [0.87, 0.77, 0.62];
    const accent = [0.98, 0.68, 0.12];
    const white = [1, 1, 1];
    const status = isInvoiceProjectCancelled(project)
        ? { label: "Dibatalkan", color: [0.63, 0.31, 0.23], background: [0.98, 0.89, 0.86] }
        : remaining <= 0
        ? { label: "Lunas", color: [0.29, 0.44, 0.24], background: [0.91, 0.95, 0.87] }
        : paid > 0
            ? { label: "Terbayar Sebagian", color: [0.29, 0.19, 0.11], background: [0.97, 0.75, 0.27] }
            : { label: "Belum Bayar", color: [0.63, 0.31, 0.23], background: [0.98, 0.89, 0.86] };

    const color = values => values.join(" ");
    const textWidth = (text, size, bold = false) => toPdfAscii(text).replace(/\\[()\\]/g, "x").length * size * (bold ? 0.56 : 0.51);
    const drawText = (page, text, x, y, size = 10, options = {}) => {
        const font = options.bold ? "F2" : "F1";
        const textColor = options.color || navy;
        page.push(`${color(textColor)} rg BT /${font} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${toPdfAscii(text)}) Tj ET`);
    };
    const drawRightText = (page, text, rightX, y, size = 10, options = {}) => {
        drawText(page, text, Math.max(42, rightX - textWidth(text, size, options.bold)), y, size, options);
    };
    const drawCenteredText = (page, text, centerX, y, size = 10, options = {}) => {
        drawText(page, text, centerX - (textWidth(text, size, options.bold) / 2), y, size, options);
    };
    const fillRect = (page, x, y, width, height, fillColor) => {
        page.push(`${color(fillColor)} rg ${x} ${y} ${width} ${height} re f`);
    };
    const strokeRect = (page, x, y, width, height, strokeColor = border) => {
        page.push(`${color(strokeColor)} RG 0.7 w ${x} ${y} ${width} ${height} re S`);
    };
    const line = (page, x1, y1, x2, y2, lineColor = border, width = 0.7) => {
        page.push(`${color(lineColor)} RG ${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
    };
    const roundedRectPath = (x, y, width, height, radius) => {
        const r = Math.min(radius, width / 2, height / 2);
        const k = r * 0.5522847498;
        return `${x + r} ${y} m ${x + width - r} ${y} l ${x + width - r + k} ${y} ${x + width} ${y + r - k} ${x + width} ${y + r} c ${x + width} ${y + height - r} l ${x + width} ${y + height - r + k} ${x + width - r + k} ${y + height} ${x + width - r} ${y + height} c ${x + r} ${y + height} l ${x + r - k} ${y + height} ${x} ${y + height - r + k} ${x} ${y + height - r} c ${x} ${y + r} l ${x} ${y + r - k} ${x + r - k} ${y} ${x + r} ${y} c h`;
    };
    const fillRoundedRect = (page, x, y, width, height, radius, fillColor) => {
        page.push(`${color(fillColor)} rg ${roundedRectPath(x, y, width, height, radius)} f`);
    };
    const strokeRoundedRect = (page, x, y, width, height, radius, strokeColor = border) => {
        page.push(`${color(strokeColor)} RG 0.7 w ${roundedRectPath(x, y, width, height, radius)} S`);
    };
    const drawCircle = (page, centerX, centerY, radius, fillColor) => {
        fillRoundedRect(page, centerX - radius, centerY - radius, radius * 2, radius * 2, radius, fillColor);
    };
    const drawWrapped = (page, text, x, startY, maxLength, size = 9, maxLines = 4, options = {}) => {
        const lines = wrapPdfText(text, maxLength).slice(0, maxLines);
        lines.forEach((entry, index) => drawText(page, entry, x, startY - (index * (size + 4)), size, options));
    };

    pages.forEach((page, pageIndex) => {
        const lastPage = pageIndex === pages.length - 1;
        const pageLeft = 18;
        const pageRight = 577;
        const contentLeft = 39;
        const contentRight = 556;
        const headerTop = 830;
        const headerBottom = 758;
        const metaBottom = 714;

        fillRoundedRect(page, pageLeft, headerBottom, pageRight - pageLeft, headerTop - headerBottom, 12, navy);
        fillRect(page, pageLeft, headerBottom, pageRight - pageLeft, 36, navy);
        fillRect(page, pageLeft, headerBottom, pageRight - pageLeft, 4, accent);
        page.push("q 32 0 0 32 38 778 cm /Logo Do Q");
        drawText(page, "Satu Tujuan", 77, 799, 13, { bold: true, color: white });
        drawText(page, "WEDDING DECORATION & EVENT PLANNER", 77, 784, 6.2, { bold: true, color: [0.85, 0.79, 0.72] });
        const documentContact = [documentSettings.phone, documentSettings.email].filter(Boolean).join(" | ");
        if (documentContact) drawText(page, documentContact.slice(0, 62), 77, 776, 5.5, { color: [0.85, 0.79, 0.72] });
        if (documentSettings.address) drawText(page, String(documentSettings.address).replace(/\s+/g, " ").slice(0, 75), 77, 766, 5.2, { color: [0.85, 0.79, 0.72] });
        drawRightText(page, "INVOICE", 554, 798, 17, { bold: true, color: [1, 0.77, 0.26] });
        drawRightText(page, pageIndex ? `${meta.number} - lanjutan` : meta.number, 554, 781, 7.5, { bold: true, color: white });

        const invoiceMetaRows = [
            ["Tanggal Acara", eventDate ? formatDate(eventDate) : "Belum diatur"],
            ["Tanggal Cetak", formatDate(getLocalDateKey())],
            ["Jatuh Tempo", meta.dueDate ? formatDate(meta.dueDate) : "Belum diatur"],
            ["Status Proyek", projectStatus],
            ...(dueDistance ? [["Sisa Waktu", dueDistance]] : [])
        ];
        const metaColumnWidth = (pageRight - pageLeft) / invoiceMetaRows.length;
        fillRect(page, pageLeft, metaBottom, pageRight - pageLeft, headerBottom - metaBottom, [1, 0.965, 0.87]);
        invoiceMetaRows.forEach((entry, index) => {
            const columnX = pageLeft + (metaColumnWidth * index);
            if (index) line(page, columnX, metaBottom, columnX, headerBottom, border, 0.55);
            drawText(page, entry[0], columnX + 12, 742, 6.2, { bold: true, color: muted });
            drawText(page, String(entry[1]).slice(0, 22), columnX + 12, 727, 8.2, { bold: true, color: navy });
        });
        line(page, pageLeft, metaBottom, pageRight, metaBottom, border, 0.55);

        const partyBottom = venues.length ? 614 : 625;
        const partyHeight = venues.length ? 83 : 72;
        fillRoundedRect(page, contentLeft, partyBottom, contentRight - contentLeft, partyHeight, 10, [1, 0.985, 0.95]);
        strokeRoundedRect(page, contentLeft, partyBottom, contentRight - contentLeft, partyHeight, 10);
        drawText(page, "DITAGIHKAN KEPADA", 53, 677, 6.5, { bold: true, color: muted });
        drawText(page, String(client?.name || "-").slice(0, 34), 53, 655, 12, { bold: true, color: navy });
        drawText(page, String(client?.phone || "Nomor telepon belum tersedia").slice(0, 42), 53, 639, 7.4, { color: muted });
        drawText(page, "UNTUK PROYEK", 306, 677, 6.5, { bold: true, color: muted });
        drawText(page, String(project.name || "-").slice(0, 32), 306, 655, 12, { bold: true, color: navy });
        const projectInfo = `${project.event || client?.event || "Acara"}${project.eventDate ? ` | ${formatDate(project.eventDate)}` : ""}`;
        drawText(page, projectInfo.slice(0, 42), 306, 639, 7.4, { color: muted });
        if (venues.length) {
            drawText(page, "Venue:", 306, 625, 7, { bold: true, color: muted });
            drawText(page, venues.join(", ").slice(0, 35), 335, 625, 7, { color: muted });
        }

        const tableTop = partyBottom - 14;
        const tableWidth = contentRight - contentLeft;
        fillRoundedRect(page, contentLeft, tableTop - 27, tableWidth, 27, 9, navy);
        fillRect(page, contentLeft, tableTop - 27, tableWidth, 13.5, navy);
        drawText(page, "Rincian", 49, tableTop - 18, 6.6, { bold: true, color: white });
        drawText(page, "Deskripsi / Include", 151, tableTop - 18, 6.6, { bold: true, color: white });
        drawText(page, "Qty", 350, tableTop - 18, 6.6, { bold: true, color: white });
        drawRightText(page, "Harga Satuan", 457, tableTop - 18, 6.6, { bold: true, color: white });
        drawRightText(page, "Total", 546, tableTop - 18, 6.6, { bold: true, color: white });

        let rowTop = tableTop - 27;
        itemPages[pageIndex].forEach((item, rowIndex) => {
            const rowHeight = getItemRowHeight(item);
            const rowBottom = rowTop - rowHeight;
            if (rowIndex % 2 === 1) fillRect(page, contentLeft, rowBottom, tableWidth, rowHeight, [1, 0.976, 0.92]);
            line(page, contentLeft, rowBottom, contentRight, rowBottom, [0.93, 0.87, 0.78], 0.5);
            drawWrapped(page, item.name || "-", 49, rowTop - 19, 20, 7.2, 2, { bold: true, color: slate });
            const detailLines = getItemPdfDetailLines(item);
            detailLines.slice(0, 18).forEach((detail, detailIndex) => {
                drawText(page, detail, 151, rowTop - 17 - (detailIndex * 8), 5.8, { color: muted });
            });
            const quantityLabel = item.quantity == null ? "-" : `${item.quantity} ${item.unit || ""}`;
            drawText(page, quantityLabel.slice(0, 12), 350, rowTop - 25, 6.7, { color: slate });
            drawRightText(page, item.unitPrice == null ? "-" : formatRupiah(item.unitPrice), 457, rowTop - 25, 6.7, { color: slate });
            const nominal = item.amount < 0 ? `- ${formatRupiah(Math.abs(item.amount))}` : formatRupiah(item.amount);
            drawRightText(page, nominal, 546, rowTop - 25, 7.1, { bold: true, color: item.amount < 0 ? [0.63, 0.31, 0.23] : navy });
            rowTop = rowBottom;
        });
        strokeRoundedRect(page, contentLeft, rowTop, tableWidth, tableTop - rowTop, 9);

        let footerTop = 110;
        if (lastPage) {
            const cardTop = rowTop - 15;
            const paymentRowsHeight = accounts.length ? accounts.length * 35 : 32;
            const noteHeight = meta.notes ? 36 : 0;
            const cardHeight = Math.max(120, 36 + paymentRowsHeight + noteHeight);
            const cardBottom = cardTop - cardHeight;
            footerTop = cardBottom - 18;
            const leftCardWidth = 291;
            const cardGap = 13;
            const rightCardX = contentLeft + leftCardWidth + cardGap;
            const rightCardWidth = contentRight - rightCardX;

            fillRoundedRect(page, contentLeft, cardBottom, leftCardWidth, cardHeight, 10, [1, 0.973, 0.91]);
            strokeRoundedRect(page, contentLeft, cardBottom, leftCardWidth, cardHeight, 10);
            drawText(page, "PEMBAYARAN KE", 51, cardTop - 22, 6.5, { bold: true, color: muted });
            let paymentTop = cardTop - 39;
            if (accounts.length) {
                accounts.forEach(account => {
                    fillRoundedRect(page, 51, paymentTop - 29, leftCardWidth - 24, 30, 7, [1, 0.994, 0.975]);
                    drawText(page, String(account.bankName || "BANK").toUpperCase(), 59, paymentTop - 13, 7, { bold: true, color: [0.61, 0.39, 0.08] });
                    drawText(page, String(account.accountNumber || "-").slice(0, 28), 110, paymentTop - 11, 8.5, { bold: true, color: navy });
                    drawText(page, `Atas nama ${String(account.accountHolder || "-").slice(0, 26)}`, 110, paymentTop - 23, 6.3, { color: muted });
                    paymentTop -= 35;
                });
            } else {
                drawText(page, "Rekening pembayaran belum diatur.", 51, paymentTop - 14, 7.5, { color: slate });
                paymentTop -= 32;
            }
            if (meta.notes) {
                line(page, 51, paymentTop - 1, contentLeft + leftCardWidth - 12, paymentTop - 1, border, 0.5);
                drawText(page, "Catatan", 51, paymentTop - 15, 6.5, { bold: true, color: muted });
                drawWrapped(page, meta.notes, 94, paymentTop - 15, 34, 6.5, 2, { color: slate });
            }

            fillRoundedRect(page, rightCardX, cardBottom, rightCardWidth, cardHeight, 10, navy);
            drawText(page, "Total Tagihan", rightCardX + 12, cardTop - 23, 7, { color: [0.85, 0.78, 0.71] });
            drawRightText(page, formatRupiah(project.total), contentRight - 12, cardTop - 23, 9, { bold: true, color: white });
            drawText(page, "Telah Dibayar", rightCardX + 12, cardTop - 43, 7, { color: [0.85, 0.78, 0.71] });
            drawRightText(page, formatRupiah(paid), contentRight - 12, cardTop - 43, 9, { bold: true, color: [0.84, 0.93, 0.73] });
            line(page, rightCardX + 12, cardTop - 57, contentRight - 12, cardTop - 57, [0.45, 0.36, 0.29], 0.6);
            drawText(page, "Sisa Tagihan", rightCardX + 12, cardTop - 78, 7, { color: [0.85, 0.78, 0.71] });
            drawRightText(page, formatRupiah(remaining), contentRight - 12, cardTop - 80, 13, { bold: true, color: [1, 0.77, 0.26] });
            drawText(page, "Status Pembayaran", rightCardX + 12, cardTop - 103, 6.5, { color: [0.85, 0.78, 0.71] });
            const pillTextWidth = textWidth(status.label, 7, true);
            const pillWidth = Math.max(82, pillTextWidth + 18);
            const pillX = contentRight - 12 - pillWidth;
            const pillY = cardTop - 112;
            fillRoundedRect(page, pillX, pillY, pillWidth, 19, 9, status.background);
            drawText(page, status.label, pillX + ((pillWidth - pillTextWidth) / 2), pillY + 6.2, 7, { bold: true, color: status.color });

            const signatureRight = contentRight - 10;
            const signatureWidth = 118;
            const signatureLeft = signatureRight - signatureWidth;
            const signatureCenter = signatureLeft + (signatureWidth / 2);
            const signatureTop = cardBottom - 15;
            if (documentSettings.footerNote) {
                const footerNoteLines = wrapPdfText(documentSettings.footerNote, 70);
                const noteHeight = Math.max(76, 34 + (footerNoteLines.length * 8.5));
                const noteBottom = signatureTop - noteHeight + 3;
                fillRoundedRect(page, contentLeft, noteBottom, 330, noteHeight, 8, [1, 0.973, 0.91]);
                strokeRoundedRect(page, contentLeft, noteBottom, 330, noteHeight, 8, border);
                drawText(page, "KETERANGAN", contentLeft + 12, signatureTop - 15, 6.2, { bold: true, color: muted });
                footerNoteLines.forEach((noteLine, noteIndex) => {
                    drawText(page, noteLine, contentLeft + 12, signatureTop - 31 - (noteIndex * 8.5), 6.4, { color: slate });
                });
            }
            drawCenteredText(page, formatDate(getLocalDateKey()), signatureCenter, signatureTop, 6.5, { color: muted });
            if (signatureAsset) {
                const assetRatio = signatureAsset.width / Math.max(1, signatureAsset.height);
                const imageWidth = Math.min(92, assetRatio * 34);
                const imageHeight = imageWidth / assetRatio;
                const signatureLineY = signatureTop - 58;
                page.push(`q ${imageWidth} 0 0 ${imageHeight} ${signatureCenter - (imageWidth / 2)} ${signatureLineY + 4} cm /Signature Do Q`);
            }
            line(page, signatureLeft, signatureTop - 58, signatureRight, signatureTop - 58, border, 0.6);
            drawCenteredText(page, documentSettings.signerName || "1.7 One Decoration", signatureCenter, signatureTop - 70, 7.2, { bold: true, color: slate });
            footerTop = 50;
        }

        const footerBottom = Math.max(18, footerTop - 32);
        fillRect(page, pageLeft, footerBottom, pageRight - pageLeft, 32, [0.965, 0.92, 0.85]);
        drawText(page, "Terima kasih sudah mempercayakan hari spesial Anda kepada kami.", 39, footerBottom + 12, 6.2, { color: muted });
        drawRightText(page, "1.7onedecoration", 556, footerBottom + 11, 8, { bold: true, color: slate });
        if (pages.length > 1) drawRightText(page, `Halaman ${pageIndex + 1} dari ${pages.length}`, 556, footerBottom - 10, 6.5, { color: muted });
    });

    const pageCount = pages.length;
    const regularFontObject = 3 + (pageCount * 2);
    const boldFontObject = regularFontObject + 1;
    const logoObject = boldFontObject + 1;
    const signatureObject = signatureAsset ? logoObject + 1 : null;
    const objects = new Array((signatureObject || logoObject) + 1);
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    const pageRefs = pages.map((_, index) => `${3 + (index * 2)} 0 R`).join(" ");
    objects[2] = `<< /Type /Pages /Kids [${pageRefs}] /Count ${pageCount} >>`;
    pages.forEach((page, index) => {
        const pageObject = 3 + (index * 2);
        const contentObject = pageObject + 1;
        const stream = page.join("\n");
        const signatureResource = signatureObject ? ` /Signature ${signatureObject} 0 R` : "";
        objects[pageObject] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${regularFontObject} 0 R /F2 ${boldFontObject} 0 R >> /XObject << /Logo ${logoObject} 0 R${signatureResource} >> >> /Contents ${contentObject} 0 R >>`;
        objects[contentObject] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
    });
    objects[regularFontObject] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objects[boldFontObject] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
    objects[logoObject] = `<< /Type /XObject /Subtype /Image /Width 1600 /Height 1600 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${logoHex.length + 2} >>\nstream\n${logoHex}>\nendstream`;
    if (signatureObject) {
        const signatureHex = Array.from(signatureAsset.bytes, byte => byte.toString(16).padStart(2, "0")).join("");
        objects[signatureObject] = `<< /Type /XObject /Subtype /Image /Width ${signatureAsset.width} /Height ${signatureAsset.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${signatureHex.length + 2} >>\nstream\n${signatureHex}>\nendstream`;
    }

    let pdf = "%PDF-1.4\n%1234\n";
    const offsets = [0];
    for (let index = 1; index < objects.length; index += 1) {
        offsets[index] = pdf.length;
        pdf += `${index} 0 obj\n${objects[index]}\nendobj\n`;
    }
    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let index = 1; index < objects.length; index += 1) {
        pdf += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    return new Blob([pdf], { type: "application/pdf" });
}

async function downloadInvoicePDF(projectId = "") {
    const selectedProjectId = projectId || document.getElementById("invoiceViewModal")?.dataset.projectId || "";
    const project = appData.projects.find(item => item.id === selectedProjectId);
    if (!project) {
        alert("Data proyek invoice tidak ditemukan.");
        return;
    }
    try {
        const meta = getInvoiceMeta(project);
        const blob = await buildInvoicePdf(project.id);
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const safeNumber = String(meta.number || "Invoice").replace(/[^a-z0-9_-]+/gi, "-");
        const safeProject = String(project.name || "Proyek").replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "");
        link.href = url;
        link.download = `${safeNumber}-${safeProject}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (error) {
        console.error("Gagal membuat PDF invoice:", error);
        alert("PDF invoice gagal dibuat. Silakan coba lagi.");
    }
}

async function shareInvoicePDF(projectId = "", button = null) {
    const selectedProjectId = projectId || document.getElementById("invoiceViewModal")?.dataset.projectId || "";
    const project = appData.projects.find(item => item.id === selectedProjectId);
    const client = appData.clients.find(item => item.id === project?.clientId);
    if (!project) return showDaysheetMessage("Data tidak ditemukan", "Invoice belum dapat dibuat.");
    const original = button?.textContent || "Kirim";
    if (button) { button.disabled = true; button.textContent = "Menyiapkan..."; }
    try {
        const meta = getInvoiceMeta(project);
        const blob = await buildInvoicePdf(project.id);
        const fileName = `${makeSafeDocumentName(meta.number, "Invoice")}-${makeSafeDocumentName(project.name, "Proyek")}.pdf`;
        await sharePdfToClient({ blob, fileName, client, message: `Halo Kak${client?.name ? ` ${client.name}` : ""}, berikut lampiran invoicenya.` });
    } catch (error) {
        if (error?.name !== "AbortError") {
            console.error(error);
            showDaysheetMessage("Invoice gagal dikirim", "Silakan coba kembali beberapa saat lagi.");
        }
    } finally {
        if (button) { button.disabled = false; button.textContent = original.trim(); }
    }
}

function printInvoice() { downloadInvoicePDF(); }

/* Schedule + calendar + checklist */
function getProjectScheduleVenue(project) {
    const venues = getProjectInvoiceVenues(project);
    if (venues.length) return venues.join(", ");
    const packages = getProjectPackages(project);
    const isWithoutVenue = packages.length > 0 && packages.every(item => item.type === "without_venue" || item.type === "without_venue_catering");
    return isWithoutVenue ? "Tanpa venue" : "Belum dipilih";
}

function getProjectEventSchedules() {
    return appData.projects.map(project => {
        const client = appData.clients.find(item => item.id === project.clientId);
        return {
            id: `event_${project.id}`,
            projectId: project.id,
            title: project.name,
            date: project.eventDate || client?.eventDate || "",
            time: "",
            category: "Acara Proyek",
            venue: getProjectScheduleVenue(project),
            location: project.location || "",
            locationMapsUrl: project.locationLatitude != null && project.locationLongitude != null
                ? buildGoogleMapsPointUrl(project.locationLatitude, project.locationLongitude)
                : (project.locationMapsUrl || ""),
            source: "project",
            completed: project.eventStatus === "selesai"
        };
    }).filter(item => item.date);
}
function getAllSchedules() { return [...getProjectEventSchedules(), ...appData.schedules.map(item => ({ ...item, source: "manual" }))]; }
function getLocalDateKey(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function updateScheduleProjectDropdown(selected = "") {
    const select = document.getElementById("scheduleProject"); if (!select) return;
    select.innerHTML = `<option value="">Tanpa proyek / agenda umum</option>${appData.projects.map(project => {
        const client = appData.clients.find(item => item.id === project.clientId);
        return `<option value="${project.id}" ${project.id === selected ? "selected" : ""}>${escapeHTML(client?.name ? `${client.name} - ${project.name}` : project.name)}</option>`;
    }).join("")}`;
    enhanceProjectSelect(select);
    syncProjectSelect(select);
}
function updateScheduleFilters() {
    ["calendarProjectFilter", "checklistProjectFilter"].forEach(id => {
        const select = document.getElementById(id);
        if (!select) return;
        const selected = select.value;
        select.innerHTML = `<option value="">Semua proyek</option>${appData.projects.map(project => {
            const client = appData.clients.find(item => item.id === project.clientId);
            return `<option value="${project.id}">${escapeHTML(project.name)}${client?.name ? ` - ${escapeHTML(client.name)}` : ""}</option>`;
        }).join("")}`;
        select.value = selected;
    });
}
function openScheduleModal(scheduleId = null) {
    const form = document.getElementById("scheduleForm"); form?.reset(); const schedule = scheduleId ? appData.schedules.find(item => item.id === scheduleId) : null;
    document.getElementById("scheduleId").value = schedule?.id || ""; updateScheduleProjectDropdown(schedule?.projectId || ""); document.getElementById("scheduleTitle").value = schedule?.title || ""; document.getElementById("scheduleDate").value = schedule?.date || getLocalDateKey(); document.getElementById("scheduleCategory").value = schedule?.category || "Lainnya"; document.getElementById("scheduleLocation").value = schedule?.location || ""; document.getElementById("scheduleNotes").value = schedule?.notes || ""; document.getElementById("scheduleModalTitle").textContent = schedule ? "Edit Jadwal" : "Tambah Jadwal"; document.getElementById("scheduleModal")?.classList.add("show");
}
function closeScheduleModal() { document.getElementById("scheduleModal")?.classList.remove("show"); }
function saveSchedule(event) {
    event.preventDefault(); const id = document.getElementById("scheduleId").value, old = appData.schedules.find(item => item.id === id);
    const data = { id: id || `SCH-${Date.now().toString(36)}`.toUpperCase(), title: document.getElementById("scheduleTitle").value.trim(), projectId: document.getElementById("scheduleProject").value, date: document.getElementById("scheduleDate").value, time: "", category: document.getElementById("scheduleCategory").value, location: document.getElementById("scheduleLocation").value.trim(), notes: document.getElementById("scheduleNotes").value.trim(), completed: old?.completed || false, createdAt: old?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
    const index = appData.schedules.findIndex(item => item.id === id); if (index >= 0) appData.schedules[index] = data; else appData.schedules.push(data);
    window.saveSchedules(appData.schedules); closeScheduleModal(); renderScheduleViews(); renderChecklists(); renderUpcomingSchedules();
}
function deleteSchedule(id) { const item = appData.schedules.find(schedule => schedule.id === id); if (!item || !confirm(`Hapus jadwal "${item.title}"?`)) return; appData.schedules = appData.schedules.filter(schedule => schedule.id !== id); window.saveSchedules(appData.schedules); renderScheduleViews(); renderChecklists(); }
function getFilteredSchedules() {
    const source = document.getElementById("scheduleTypeFilter")?.value || "all", projectId = document.getElementById("calendarProjectFilter")?.value || "";
    const monthKey = `${calendarCursor.getFullYear()}-${String(calendarCursor.getMonth() + 1).padStart(2, "0")}`;
    return getAllSchedules().filter(item =>
        (source === "all" || item.source === source) &&
        (!projectId || item.projectId === projectId) &&
        String(item.date || "").startsWith(monthKey)
    );
}
function renderScheduleViews() {
    updateScheduleFilters();
    renderCalendar();
    renderSchedulesList();
    const calendar = document.getElementById("calendarView");
    const list = document.getElementById("scheduleListView");
    if (calendar) calendar.style.display = currentScheduleView === "calendar" ? "block" : "none";
    if (list) list.style.display = currentScheduleView === "list" ? "block" : "none";
    document.getElementById("btnViewCalendar")?.classList.toggle("active", currentScheduleView === "calendar");
    document.getElementById("btnViewList")?.classList.toggle("active", currentScheduleView === "list");
}
function switchScheduleView(view) {
    currentScheduleView = view === "list" ? "list" : "calendar";
    renderScheduleViews();
}
function prevCalendarMonth() {
    calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() - 1, 1);
    renderScheduleViews();
}
function nextCalendarMonth() {
    calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() + 1, 1);
    renderScheduleViews();
}
function todayCalendarMonth() {
    const today = new Date();
    calendarCursor = new Date(today.getFullYear(), today.getMonth(), 1);
    renderScheduleViews();
}
function renderCalendar() {
    const grid = document.getElementById("calendarDays"), title = document.getElementById("calendarMonthTitle"); if (!grid) return;
    const year = calendarCursor.getFullYear(), month = calendarCursor.getMonth(), first = new Date(year, month, 1), offset = (first.getDay() + 6) % 7, start = new Date(year, month, 1 - offset), schedules = getFilteredSchedules();
    if (title) title.textContent = calendarCursor.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    const now = new Date();
    document.getElementById("btnCalendarToday")?.classList.toggle("active-period", year === now.getFullYear() && month === now.getMonth());
    grid.innerHTML = Array.from({ length: 42 }, (_, index) => { const date = new Date(start); date.setDate(start.getDate() + index); const key = getLocalDateKey(date), today = getLocalDateKey(), events = schedules.filter(item => item.date === key); return `<div class="calendar-day ${date.getMonth() !== month ? "other-month" : ""} ${key === today ? "today" : ""}"><div class="calendar-day-header"><span class="calendar-day-number">${date.getDate()}</span></div>${events.slice(0, 3).map(item => `<button class="calendar-event ${item.source}" onclick="${item.source === "manual" ? `openScheduleModal('${item.id}')` : `openProjectModal('${item.projectId}')`}">${escapeHTML(item.title)}</button>`).join("")}${events.length > 3 ? `<span class="calendar-more">+${events.length - 3} lainnya</span>` : ""}</div>`; }).join("");
}
function renderSchedulesList() {
    const body = document.getElementById("schedulesTableBody"), empty = document.getElementById("schedulesEmpty"); if (!body) return; const schedules = getFilteredSchedules().sort((a, b) => `${a.date}${a.title}`.localeCompare(`${b.date}${b.title}`));
    body.innerHTML = schedules.map(item => { const project = appData.projects.find(p => p.id === item.projectId); return `<tr><td>${formatDate(item.date)}</td><td><strong>${escapeHTML(item.title)}</strong></td><td>${escapeHTML(project?.name || "Agenda umum")}</td><td><span class="status-badge ${item.source === "project" ? "lunas" : "proses"}">${item.source === "project" ? "Acara Proyek" : escapeHTML(item.category || "Agenda")}</span></td><td>${escapeHTML(item.location || "-")}</td><td>${item.source === "manual" ? "1 agenda" : "Agenda proyek"}</td><td><span class="status-badge ${item.completed ? "lunas" : "belum"}">${item.completed ? "Selesai" : "Belum"}</span></td><td><div class="table-actions">${item.source === "manual" ? `<button class="action-button" onclick="openScheduleModal('${item.id}')">Edit</button><button class="action-button delete" onclick="deleteSchedule('${item.id}')">Hapus</button>` : `<button class="action-button" onclick="openProjectModal('${item.projectId}')">Buka Proyek</button>`}</div></td></tr>`; }).join("");
    const periodLabel = calendarCursor.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    if (document.getElementById("scheduleListPeriod")) document.getElementById("scheduleListPeriod").textContent = periodLabel;
    if (document.getElementById("scheduleListCount")) document.getElementById("scheduleListCount").textContent = `${schedules.length} agenda`;
    if (empty) {
        empty.style.display = schedules.length ? "none" : "flex";
        const emptyText = empty.querySelector("span");
        if (emptyText) emptyText.textContent = `Tidak ada agenda pada ${periodLabel}.`;
    }
}
function setChecklistStatusFilter(status) {
    checklistStatusFilter = status;
    checklistCurrentPage = 1;
    checklistPageWindowStart = 1;
    document.querySelectorAll("#checklistStatusTabs .filter-tab").forEach(button => button.classList.toggle("active", button.getAttribute("onclick")?.includes(`'${status}'`)));
    renderChecklists();
}
function toggleScheduleChecklist(id, checked) { const schedule = appData.schedules.find(item => item.id === id); if (!schedule) return; schedule.completed = checked; schedule.completedAt = checked ? new Date().toISOString() : ""; window.saveSchedules(appData.schedules); renderChecklists(); renderScheduleViews(); }
function renderChecklists() {
    updateScheduleFilters(); const container = document.getElementById("checklistCardsContainer"), empty = document.getElementById("checklistsEmpty"); if (!container) return; const projectId = document.getElementById("checklistProjectFilter")?.value || "";
    const items = appData.schedules.filter(item => (!projectId || item.projectId === projectId) && (checklistStatusFilter === "all" || (checklistStatusFilter === "completed") === Boolean(item.completed))).sort((a, b) => `${a.date}${a.title}`.localeCompare(`${b.date}${b.title}`));
    container.innerHTML = items.map(item => { const project = appData.projects.find(p => p.id === item.projectId); return `<article class="checklist-card"><div class="checklist-card-header"><div class="checklist-card-title"><h4>${escapeHTML(item.title)}</h4><span>${formatDate(item.date)} \u00b7 ${escapeHTML(project?.name || "Agenda umum")}</span></div><div class="checklist-card-actions"><span class="status-badge ${item.completed ? "lunas" : "belum"}">${item.completed ? "Selesai" : "Belum"}</span><button type="button" class="checklist-delete-button" onclick="deleteSchedule('${item.id}')">Hapus</button></div></div><label class="checklist-task-item ${item.completed ? "completed" : ""}"><input type="checkbox" ${item.completed ? "checked" : ""} onchange="toggleScheduleChecklist('${item.id}', this.checked)"><span class="checklist-task-title">${escapeHTML(item.title)}</span></label></article>`; }).join("");
    const total = appData.schedules.length, done = appData.schedules.filter(item => item.completed).length, percent = total ? Math.round(done / total * 100) : 0; document.getElementById("checklistOverviewSubtitle").textContent = `${done} dari ${total} agenda selesai`; document.getElementById("checklistOverviewPercent").textContent = `${percent}%`; document.getElementById("checklistProgressBar").style.width = `${percent}%`; if (empty) empty.style.display = items.length ? "none" : "flex";
}

/* Client directory: compact fields, search, and paginated table. */
function getFilteredClients() {
    const search = (document.getElementById("clientSearch")?.value || "")
        .trim()
        .toLowerCase();

    return appData.clients
        .filter(client =>
            [client.name, client.phone, client.email, client.address]
                .join(" ")
                .toLowerCase()
                .includes(search)
        )
        .sort((a, b) => compareRecordsByDate(a, b, item => item.createdAt, clientSortDirection));
}

function renderClients() {
    const tbody = document.getElementById("clientsTableBody");
    const empty = document.getElementById("clientsEmpty");
    const pagination = document.getElementById("clientPagination");
    const resultCount = document.getElementById("clientResultCount");
    const clearSearchButton = document.getElementById("clearClientSearch");
    const search = (document.getElementById("clientSearch")?.value || "").trim();
    if (!tbody || !empty) return;

    const clients = getFilteredClients();
    syncDateSortControls("client", "created", clientSortDirection);
    if (resultCount) resultCount.textContent = clients.length;
    if (clearSearchButton) clearSearchButton.hidden = !search;
    tbody.innerHTML = "";

    if (!clients.length) {
        empty.style.display = "flex";
        if (pagination) pagination.hidden = true;
        const emptyTitle = empty.querySelector("strong");
        const emptyText = empty.querySelector("span:last-child");
        if (emptyTitle) emptyTitle.textContent = search ? "Klien tidak ditemukan" : "Belum ada data klien";
        if (emptyText) emptyText.textContent = search ? "Coba gunakan kata kunci yang berbeda." : "Tambahkan klien pertama kamu.";
        return;
    }

    empty.style.display = "none";
    const totalPages = Math.max(1, Math.ceil(clients.length / clientRowsPerPage));
    clientCurrentPage = Math.min(Math.max(clientCurrentPage, 1), totalPages);
    const firstIndex = (clientCurrentPage - 1) * clientRowsPerPage;
    const visibleClients = clients.slice(firstIndex, firstIndex + clientRowsPerPage);

    tbody.innerHTML = visibleClients.map(client => `
        <tr>
            <td><div class="client-name">${escapeHTML(client.name || "-")}</div></td>
            <td>${escapeHTML(client.phone || "-")}</td>
            <td>${escapeHTML(client.email || "-")}</td>
            <td class="client-address-cell">${escapeHTML(client.address || "-")}</td>
            <td>${client.createdAt ? formatDate(client.createdAt) : "-"}</td>
            <td>
                <div class="table-actions">
                    <button class="action-button" type="button" onclick="openClientModal('${client.id}')">Edit</button>
                    <button class="action-button delete" type="button" onclick="deleteClient('${client.id}')">Hapus</button>
                </div>
            </td>
        </tr>
    `).join("");

    renderClientPagination(clients.length);
}

function handleClientSearch() {
    clientCurrentPage = 1;
    clientPageWindowStart = 1;
    scheduleListRender("clients", renderClients);
}

function toggleClientDateSort() {
    clientSortDirection = clientSortDirection === "asc" ? "desc" : "asc";
    clientCurrentPage = 1;
    clientPageWindowStart = 1;
    renderClients();
}

function clearClientSearch() {
    const input = document.getElementById("clientSearch");
    if (!input) return;
    input.value = "";
    clientCurrentPage = 1;
    clientPageWindowStart = 1;
    renderClients();
    input.focus();
}

function setClientRowsPerPage(value) {
    clientRowsPerPage = Number(value) === 5 ? 5 : 10;
    clientCurrentPage = 1;
    clientPageWindowStart = 1;
    document.getElementById("clientRowsPerPageValue").textContent = clientRowsPerPage;
    document.querySelectorAll("#clientPageSizeOptions [role='option']").forEach(option => {
        const isActive = Number(option.dataset.value) === clientRowsPerPage;
        option.classList.toggle("active", isActive);
        option.setAttribute("aria-selected", String(isActive));
    });
    closeClientRowsMenu();
    renderClients();
}

function toggleClientRowsMenu(event) {
    event?.stopPropagation();
    const dropdown = document.getElementById("clientPageSizeDropdown");
    const trigger = document.getElementById("clientPageSizeTrigger");
    if (!dropdown || !trigger) return;
    const isOpen = dropdown.classList.toggle("show");
    trigger.setAttribute("aria-expanded", String(isOpen));
}

function closeClientRowsMenu() {
    document.getElementById("clientPageSizeDropdown")?.classList.remove("show");
    document.getElementById("clientPageSizeTrigger")?.setAttribute("aria-expanded", "false");
}

function chooseClientRowsPerPage(value) {
    setClientRowsPerPage(value);
}

function changeClientPage(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredClients().length / clientRowsPerPage));
    clientCurrentPage = Math.min(totalPages, Math.max(1, clientCurrentPage + Number(direction)));
    updateClientPageWindow(clientCurrentPage, totalPages);
    renderClients();
}

function goToClientPage(page) {
    const totalPages = Math.max(1, Math.ceil(getFilteredClients().length / clientRowsPerPage));
    clientCurrentPage = Math.min(totalPages, Math.max(1, Number(page) || 1));
    updateClientPageWindow(clientCurrentPage, totalPages);
    renderClients();
}

function updateClientPageWindow(page, totalPages) {
    const windowSize = 3;
    if (totalPages <= 5 || page <= windowSize) {
        clientPageWindowStart = 1;
        return;
    }

    if (page >= totalPages - windowSize + 1) {
        clientPageWindowStart = Math.max(1, totalPages - windowSize + 1);
        return;
    }

    clientPageWindowStart = Math.floor((page - 1) / windowSize) * windowSize + 1;
}

function shiftClientPageWindow(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredClients().length / clientRowsPerPage));
    const windowSize = 3;
    const lastWindowStart = Math.max(1, totalPages - windowSize + 1);
    clientPageWindowStart = Math.min(
        lastWindowStart,
        Math.max(1, clientPageWindowStart + (Number(direction) * windowSize))
    );
    clientCurrentPage = clientPageWindowStart;
    renderClients();
}

function renderClientPagination(totalItems) {
    const pagination = document.getElementById("clientPagination");
    const pageButtons = document.getElementById("clientPageButtons");
    const summary = document.getElementById("clientPageSummary");
    const previous = document.getElementById("clientPrevPage");
    const next = document.getElementById("clientNextPage");
    if (!pagination || !pageButtons || !summary || !previous || !next) return;

    const totalPages = Math.max(1, Math.ceil(totalItems / clientRowsPerPage));
    updateClientPageWindow(clientCurrentPage, totalPages);
    const firstItem = ((clientCurrentPage - 1) * clientRowsPerPage) + 1;
    const lastItem = Math.min(clientCurrentPage * clientRowsPerPage, totalItems);

    const controls = [];
    const addPageButton = page => {
        controls.push(`<button type="button" class="${page === clientCurrentPage ? "active" : ""}" onclick="goToClientPage(${page})" ${page === clientCurrentPage ? 'aria-current="page"' : ""}>${page}</button>`);
    };

    if (totalPages <= 5) {
        for (let page = 1; page <= totalPages; page += 1) addPageButton(page);
    } else {
        const windowEnd = Math.min(totalPages, clientPageWindowStart + 2);
        addPageButton(1);

        if (clientPageWindowStart > 2) {
            controls.push('<button type="button" class="client-page-jump" onclick="shiftClientPageWindow(-1)" aria-label="Tampilkan tiga halaman sebelumnya">\u2026</button>');
        }

        for (let page = Math.max(2, clientPageWindowStart); page <= Math.min(totalPages - 1, windowEnd); page += 1) {
            addPageButton(page);
        }

        if (windowEnd < totalPages - 1) {
            controls.push('<button type="button" class="client-page-jump" onclick="shiftClientPageWindow(1)" aria-label="Tampilkan tiga halaman berikutnya">\u2026</button>');
        }

        addPageButton(totalPages);
    }

    pageButtons.innerHTML = controls.join("");
    summary.textContent = `${firstItem}\u2013${lastItem} dari ${totalItems} klien`;
    previous.disabled = clientCurrentPage === 1;
    next.disabled = clientCurrentPage === totalPages;
    pagination.hidden = false;
}

function setClientStatusFilter(status) {
    clientStatusFilter = status;
    document.querySelectorAll("#clientStatusTabs .filter-tab").forEach(button => button.classList.toggle("active", button.getAttribute("onclick")?.includes(`'${status}'`)));
    renderClients();
}

function getVendorProjectOptionLabel(project) {
    if (!project) return "Proyek tidak ditemukan";
    const client = appData.clients.find(item => item.id === project.clientId);
    const eventDate = project.eventDate || client?.eventDate || "";
    return `${client?.name || "Tanpa klien"} - ${project.name || "Proyek tanpa nama"}${eventDate ? ` - ${formatDate(eventDate)}` : ""}`;
}

function updateVendorProjectDropdown(selectedProject = "") {
    const select = document.getElementById("vendorProject");
    if (!select) return;
    select.innerHTML = `<option value="">Pilih Proyek</option>${appData.projects.map(project => `<option value="${escapeHTML(project.id)}" ${project.id === selectedProject ? "selected" : ""}>${escapeHTML(getVendorProjectOptionLabel(project))}</option>`).join("")}`;
    enhanceProjectSelect(select);
    syncProjectSelect(select);
}

let pendingPageRender = 0;
function showPage(pageId) {
    document.querySelectorAll(".page").forEach(page => page.classList.remove("active")); document.querySelectorAll(".menu-item").forEach(item => item.classList.remove("active"));
    const page = document.getElementById(pageId); if (!page) return; page.classList.add("active"); document.querySelector(`.sidebar-menu .menu-item[onclick="showPage('${pageId}')"]`)?.classList.add("active"); updatePageHeader(pageId);
    if (window.location.hash !== `#${pageId}`) history.replaceState(null, "", `#${pageId}`);
    window.cancelAnimationFrame(pendingPageRender);
    pendingPageRender = window.requestAnimationFrame(() => {
        if (!page.classList.contains("active")) return;
        if (pageId === "dashboard") refreshApp();
        else if (pageId === "clients") renderClients();
        else if (pageId === "projects") renderProjects();
        else if (pageId === "payments") switchPaymentLedger(currentPaymentLedger);
        else if (pageId === "vendors") renderVendors();
        else if (pageId === "expenses") renderExpenses();
        else if (pageId === "invoices") renderInvoices();
        else if (pageId === "schedules") renderScheduleViews();
        else if (pageId === "checklist") renderChecklists();
        else if (pageId === "settings") renderSettingsCatalogs();
        window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    });
}

function initializeConnectedWorkflow() {
    normalizeConnectedData();
    ["projectDateFilterField", "paymentDateFilterField", "vendorPaymentDateFilterField", "expenseDateFilterField"].forEach(id => {
        enhanceProjectSelect(document.getElementById(id));
    });
    document.querySelectorAll(".currency-input input").forEach(input => { if (!input.dataset.currencyBound) { input.addEventListener("input", formatCurrencyInput); input.dataset.currencyBound = "true"; } });
    ["invoiceModal", "invoiceViewModal", "scheduleModal", "vendorMasterModal", "decorationModal", "additionalCatalogModal", "bankAccountModal", "expenseCategoryModal", "projectVendorListModal"].forEach(id => document.getElementById(id)?.addEventListener("click", event => {
        if (event.target.id !== id) return;
        if (id === "projectVendorListModal") closeProjectVendorList();
        else event.target.classList.remove("show");
    }));
}


/* =========================================================
   GUDETAMA EDITION - INTERACTION & FEEDBACK LAYER
========================================================= */

function toggleSidebar() {
    const isOpen = document.body.classList.toggle("sidebar-open");
    const toggle = document.querySelector(".menu-toggle");
    toggle?.setAttribute("aria-expanded", String(isOpen));
    document.querySelector(".sidebar-backdrop")?.setAttribute("aria-hidden", String(!isOpen));
}

function closeSidebar() {
    document.body.classList.remove("sidebar-open");
    document.querySelector(".menu-toggle")?.setAttribute("aria-expanded", "false");
    document.querySelector(".sidebar-backdrop")?.setAttribute("aria-hidden", "true");
}

function waitForUi(milliseconds) {
    return new Promise(resolve => window.setTimeout(resolve, milliseconds));
}

function setOperationState(button, isLoading) {
    if (!button) return;
    button.classList.toggle("is-loading", isLoading);
    button.toggleAttribute("disabled", isLoading);
    button.setAttribute("aria-busy", String(isLoading));
}

let operationIndicatorDepth = 1;
let initialAppLoading = true;

function showOperationIndicator(message) {
    const indicator = document.getElementById("operationIndicator");
    const copy = document.getElementById("operationText");
    if (!indicator || !copy) return;
    operationIndicatorDepth += 1;
    copy.textContent = message;
    indicator.classList.add("show");
    indicator.setAttribute("aria-hidden", "false");
}

function hideOperationIndicator() {
    const indicator = document.getElementById("operationIndicator");
    operationIndicatorDepth = Math.max(0, operationIndicatorDepth - 1);
    if (!indicator || operationIndicatorDepth > 0) return;
    indicator.classList.remove("show");
    indicator.setAttribute("aria-hidden", "true");
}

document.addEventListener("databaseWriteStart", () => {
    showOperationIndicator(initialAppLoading ? "Memuat data dari Supabase..." : "Menyimpan data ke Supabase...");
});

document.addEventListener("databaseWriteEnd", hideOperationIndicator);

window.addEventListener("load", async () => {
    try {
        await Promise.resolve(window.databaseReadyPromise);
        if (typeof window.flushDatabaseWrites === "function") {
            await window.flushDatabaseWrites();
        }
    } catch (error) {
        console.error("Gagal menyelesaikan proses awal aplikasi:", error);
    } finally {
        initialAppLoading = false;
        hideOperationIndicator();
    }
});

function showAppToast(title, message, type = "success") {
    if (type === "error" && document.getElementById("daysheetMessageOverlay")) {
        showDaysheetMessage(title || "Terjadi kendala", message || "Silakan coba kembali.", document.activeElement);
        return;
    }
    const region = document.getElementById("toastRegion");
    if (!region) return;

    const toast = document.createElement("div");
    toast.className = `app-toast ${type}`;
    toast.setAttribute("role", type === "error" ? "alert" : "status");

    const icon = document.createElement("span");
    icon.className = "toast-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = type === "error" ? "!" : "✓";

    const copy = document.createElement("div");
    copy.className = "toast-copy";
    const heading = document.createElement("strong");
    const detail = document.createElement("span");
    heading.textContent = title;
    detail.textContent = message;
    copy.append(heading, detail);

    const dismiss = document.createElement("button");
    dismiss.className = "toast-dismiss";
    dismiss.type = "button";
    dismiss.setAttribute("aria-label", "Tutup notifikasi");
    dismiss.textContent = "×";

    const removeToast = () => {
        if (!toast.isConnected || toast.classList.contains("is-leaving")) return;
        toast.classList.add("is-leaving");
        window.setTimeout(() => toast.remove(), 230);
    };

    dismiss.addEventListener("click", removeToast);
    toast.append(icon, copy, dismiss);
    region.appendChild(toast);
    window.setTimeout(removeToast, 3300);
}

function getStorageFingerprint() {
    try {
        return JSON.stringify(appData);
    } catch (error) {
        return String(Date.now());
    }
}

function restoreAppDataSnapshot(snapshot) {
    try {
        const restored = JSON.parse(snapshot);
        Object.keys(appData).forEach(key => delete appData[key]);
        Object.assign(appData, restored);
        window.appData = appData;
        return true;
    } catch (error) {
        console.error("Gagal mengembalikan data antarmuka:", error);
        return false;
    }
}

function refreshCrudViews(context = "") {
    const renderersByContext = {
        clientForm: ["renderClients", "renderProjects", "renderInvoices", "updateDashboard"],
        projectForm: ["renderClients", "renderProjects", "renderVendors", "renderInvoices", "renderScheduleViews", "renderChecklists", "updateDashboard"],
        paymentForm: ["renderPayments", "renderProjects", "renderInvoices", "updatePaymentSummary", "updateDashboard"],
        vendorForm: ["renderVendors", "renderProjects", "updateDashboard"],
        vendorPaymentForm: ["renderVendorPaymentsPage", "renderVendors", "updateDashboard"],
        packageForm: ["renderPackages"],
        decorationForm: ["renderDecorations"],
        additionalCatalogForm: ["renderAdditionalCatalog"],
        vendorMasterForm: ["renderVendorMasters", "renderVendors"],
        bankAccountForm: ["renderBankAccounts", "renderInvoiceBankAccountsPreview"],
        documentSettingsForm: ["populateDocumentSettingsForm"],
        expenseForm: ["renderExpenses", "updateDashboard"],
        expenseCategoryForm: ["renderExpenseCategories", "populateExpenseCategoryFilter", "renderExpenses"],
        invoiceForm: ["renderInvoices", "updateDashboard"],
        scheduleForm: ["renderScheduleViews", "renderChecklists", "renderUpcomingSchedules", "updateDashboard"],
        deleteClient: ["renderClients", "updateDashboard"],
        deleteProject: ["renderClients", "renderProjects", "renderPayments", "renderVendors", "renderInvoices", "renderExpenses", "renderScheduleViews", "renderChecklists", "updateDashboard"],
        deletePayment: ["renderPayments", "renderProjects", "renderInvoices", "updatePaymentSummary", "updateDashboard"],
        deleteVendor: ["renderVendors", "renderProjects", "updateDashboard"],
        deleteVendorPayment: ["renderVendorPaymentsPage", "renderVendors", "updateDashboard"],
        deletePackage: ["renderPackages"],
        deleteDecoration: ["renderDecorations"],
        deleteAdditionalCatalog: ["renderAdditionalCatalog"],
        deleteVendorMaster: ["renderVendorMasters", "renderVendors"],
        deleteBankAccount: ["renderBankAccounts", "renderInvoiceBankAccountsPreview"],
        deleteExpense: ["renderExpenses", "updateDashboard"],
        deleteExpenseCategory: ["renderExpenseCategories", "populateExpenseCategoryFilter", "renderExpenses"],
        deleteSchedule: ["renderScheduleViews", "renderChecklists", "renderUpcomingSchedules", "updateDashboard"]
    };
    [...new Set(renderersByContext[context] || [])].forEach(name => {
        try {
            if (typeof window[name] === "function") window[name]();
        } catch (error) {
            console.warn(`Gagal memperbarui tampilan ${name}:`, error);
        }
    });
}

function getFormMode(form) {
    const recordId = form.querySelector('input[type="hidden"][id$="Id"]');
    return recordId?.value ? "update" : "save";
}

function setupEnhancedFormOperations() {
    const definitions = {
        clientForm: { handler: window.saveClient, modal: "clientModal", subject: "Klien" },
        projectForm: { handler: window.saveProject, modal: "projectModal", subject: "Proyek" },
        paymentForm: { handler: window.savePayment, modal: "paymentModal", subject: "Pembayaran" },
        vendorForm: { handler: window.saveVendor, modal: "vendorModal", subject: "Vendor" },
        vendorPaymentForm: { handler: window.saveVendorPayment, modal: "vendorPaymentModal", subject: "Pembayaran vendor" },
        packageForm: { handler: window.savePackage, modal: "packageModal", subject: "Paket" },
        decorationForm: { handler: window.saveDecoration, modal: "decorationModal", subject: "Dekorasi" },
        additionalCatalogForm: { handler: window.saveAdditionalCatalog, modal: "additionalCatalogModal", subject: "Additional" },
        vendorMasterForm: { handler: window.saveVendorMaster, modal: "vendorMasterModal", subject: "Master vendor" },
        bankAccountForm: { handler: window.saveBankAccount, modal: "bankAccountModal", subject: "Rekening" },
        documentSettingsForm: { handler: window.saveDocumentSettings, modal: null, subject: "Pengaturan dokumen" },
        expenseForm: { handler: window.saveExpense, modal: "expenseModal", subject: "Pengeluaran" },
        expenseCategoryForm: { handler: window.saveExpenseCategory, modal: "expenseCategoryModal", subject: "Kategori pengeluaran" },
        invoiceForm: { handler: window.saveInvoice, modal: "invoiceModal", subject: "Invoice" },
        scheduleForm: { handler: window.saveSchedule, modal: "scheduleModal", subject: "Jadwal" }
    };

    document.addEventListener("submit", async event => {
        const form = event.target;
        const operation = definitions[form?.id];
        if (!operation || typeof operation.handler !== "function") return;

        event.preventDefault();
        event.stopImmediatePropagation();
        if (form.dataset.processing === "true") return;

        const mode = getFormMode(form);
        const button = form.querySelector('button[type="submit"]');
        const loadingCopy = mode === "update" ? `Memperbarui ${operation.subject.toLowerCase()}...` : `Menyimpan ${operation.subject.toLowerCase()}...`;
        const before = getStorageFingerprint();

        form.dataset.processing = "true";
        form.setAttribute("aria-busy", "true");
        setOperationState(button, true);
        showOperationIndicator(loadingCopy);

        try {
            await waitForUi(30);
            const operationResult = await Promise.resolve(operation.handler({
                preventDefault() {},
                target: form,
                currentTarget: form
            }));
            if (operationResult === false) return;
            if (typeof window.flushDatabaseWrites === "function") {
                await window.flushDatabaseWrites();
            }
            const modal = document.getElementById(operation.modal);
            const dataChanged = before !== getStorageFingerprint();
            const modalClosed = !modal || !modal.classList.contains("show");

            if (dataChanged || modalClosed) {
                const action = mode === "update" ? "diperbarui" : "disimpan";
                showAppToast(`${operation.subject} berhasil ${action}`, "Perubahan sudah aman tersimpan.");
            } else {
                showAppToast("Data belum tersimpan", "Periksa lagi pilihan dan kolom yang wajib diisi.", "error");
            }
        } catch (error) {
            console.error(`Gagal memproses ${operation.subject}:`, error);
            restoreAppDataSnapshot(before);
            refreshCrudViews(form.id);
            if (operation.modal) document.getElementById(operation.modal)?.classList.add("show");
            const databaseMessage = String(error?.message || "").replace(/^Error:\s*/i, "").trim();
            showAppToast(
                "Terjadi kendala",
                databaseMessage || `${operation.subject} belum berhasil disimpan.`,
                "error"
            );
        } finally {
            delete form.dataset.processing;
            form.removeAttribute("aria-busy");
            setOperationState(button, false);
            hideOperationIndicator();
        }
    }, true);
}

let daysheetMessageFocusTarget = null;

function showDaysheetMessage(title, message, focusTarget = null) {
    const overlay = document.getElementById("daysheetMessageOverlay");
    const titleElement = document.getElementById("daysheetMessageTitle");
    const messageElement = document.getElementById("daysheetMessageText");
    if (!overlay || !titleElement || !messageElement) return;
    titleElement.textContent = String(title || "Periksa kembali");
    messageElement.textContent = String(message || "Lengkapi data yang masih kosong.");
    daysheetMessageFocusTarget = focusTarget instanceof HTMLElement ? focusTarget : null;
    overlay.classList.add("show");
    overlay.setAttribute("aria-hidden", "false");
    window.setTimeout(() => document.getElementById("daysheetMessageClose")?.focus(), 30);
}

function closeDaysheetMessage() {
    const overlay = document.getElementById("daysheetMessageOverlay");
    overlay?.classList.remove("show");
    overlay?.setAttribute("aria-hidden", "true");
    const focusTarget = daysheetMessageFocusTarget;
    daysheetMessageFocusTarget = null;
    window.setTimeout(() => focusTarget?.focus(), 30);
}

function getDaysheetMessageTitle(message) {
    const text = String(message || "").toLocaleLowerCase("id-ID");
    if (text.includes("gagal") || text.includes("kendala")) return "Terjadi kendala";
    if (text.includes("tidak ditemukan")) return "Data tidak ditemukan";
    if (text.includes("belum ada")) return "Data belum tersedia";
    if (text.includes("tidak boleh")) return "Data tidak dapat diproses";
    if (text.startsWith("pilih") || text.startsWith("masukkan") || text.startsWith("lengkapi") || text.startsWith("tambahkan")) return "Rincian belum lengkap";
    return "Periksa kembali";
}

const nativeBrowserAlert = window.alert.bind(window);
window.alert = message => {
    const overlay = document.getElementById("daysheetMessageOverlay");
    if (!overlay) {
        nativeBrowserAlert(String(message || ""));
        return false;
    }
    showDaysheetMessage(getDaysheetMessageTitle(message), String(message || ""), document.activeElement);
    return false;
};

document.addEventListener("invalid", event => {
    event.preventDefault();
    const overlay = document.getElementById("daysheetMessageOverlay");
    if (overlay?.classList.contains("show")) return;
    const field = event.target;
    const fieldLabel = field?.labels?.[0]?.textContent?.replace(/\s*\*\s*$/, "").trim();
    const message = fieldLabel ? `Lengkapi kolom ${fieldLabel} terlebih dahulu.` : "Lengkapi kolom yang masih wajib diisi.";
    showDaysheetMessage("Rincian belum lengkap", message, field);
}, true);

let deleteConfirmationResolver = null;

function showDeleteConfirmation(message) {
    const overlay = document.getElementById("daysheetConfirmOverlay");
    const messageElement = document.getElementById("daysheetConfirmMessage");
    if (!overlay || !messageElement || deleteConfirmationResolver) return Promise.resolve(false);
    messageElement.textContent = String(message || "Data yang dihapus tidak dapat dikembalikan.");
    overlay.classList.add("show");
    overlay.setAttribute("aria-hidden", "false");
    window.setTimeout(() => document.getElementById("daysheetConfirmCancel")?.focus(), 30);
    return new Promise(resolve => { deleteConfirmationResolver = resolve; });
}

function resolveDeleteConfirmation(confirmed) {
    const overlay = document.getElementById("daysheetConfirmOverlay");
    overlay?.classList.remove("show");
    overlay?.setAttribute("aria-hidden", "true");
    const resolve = deleteConfirmationResolver;
    deleteConfirmationResolver = null;
    resolve?.(Boolean(confirmed));
}

function setupEnhancedDeleteOperations() {
    const deleteFunctions = [
        "deleteClient",
        "deleteProject",
        "deletePayment",
        "deleteVendor",
        "deleteVendorPayment",
        "deletePackage",
        "deleteDecoration",
        "deleteAdditionalCatalog",
        "deleteVendorMaster",
        "deleteBankAccount",
        "deleteExpense",
        "deleteExpenseCategory",
        "deleteSchedule"
    ];

    deleteFunctions.forEach(functionName => {
        const original = window[functionName];
        if (typeof original !== "function" || original.__gudetamaWrapped) return;

        const enhanced = async function(...args) {
            const trigger = document.activeElement?.closest?.("button");
            if (trigger?.dataset.deletePending === "true") return;
            const before = getStorageFingerprint();
            let confirmationMessage = "";
            let loaderShown = false;
            const nativeConfirm = window.confirm;

            if (trigger) {
                trigger.dataset.deletePending = "true";
                trigger.disabled = true;
            }

            try {
                try {
                    window.confirm = message => {
                        confirmationMessage = String(message || "Hapus data ini?");
                        return false;
                    };
                    await Promise.resolve(original.apply(this, args));
                } finally {
                    window.confirm = nativeConfirm;
                }

                if (!confirmationMessage) return;
                const confirmed = await showDeleteConfirmation(confirmationMessage);
                if (!confirmed) return;

                setOperationState(trigger, true);
                showOperationIndicator("Menghapus data...");
                loaderShown = true;
                await waitForUi(30);

                try {
                    window.confirm = () => true;
                    await Promise.resolve(original.apply(this, args));
                } finally {
                    window.confirm = nativeConfirm;
                }
                if (typeof window.flushDatabaseWrites === "function") {
                    await window.flushDatabaseWrites();
                }
                if (before !== getStorageFingerprint()) {
                    showAppToast("Data berhasil dihapus", "Daftar sudah diperbarui.");
                }
            } catch (error) {
                console.error(`Gagal menjalankan ${functionName}:`, error);
                restoreAppDataSnapshot(before);
                refreshCrudViews(functionName);
                const databaseMessage = String(error?.message || "").replace(/^Error:\s*/i, "").trim();
                showAppToast("Gagal menghapus data", databaseMessage || "Coba ulangi beberapa saat lagi.", "error");
            } finally {
                if (trigger) delete trigger.dataset.deletePending;
                setOperationState(trigger, false);
                if (loaderShown) hideOperationIndicator();
            }
        };

        enhanced.__gudetamaWrapped = true;
        window[functionName] = enhanced;
    });
}

function setupButtonRipples() {
    document.addEventListener("pointerdown", event => {
        const button = event.target.closest("button");
        if (!button || button.disabled || button.matches(".menu-toggle, .sidebar-close")) return;

        const bounds = button.getBoundingClientRect();
        const ripple = document.createElement("span");
        ripple.className = "button-ripple";
        ripple.style.left = `${event.clientX - bounds.left}px`;
        ripple.style.top = `${event.clientY - bounds.top}px`;
        button.appendChild(ripple);
        window.setTimeout(() => ripple.remove(), 600);
    }, { passive: true });
}

function initializeGudetamaExperience() {
    setupEnhancedFormOperations();
    setupEnhancedDeleteOperations();
    setupButtonRipples();

    document.querySelectorAll(".menu-item").forEach(item => {
        item.addEventListener("click", () => {
            if (window.innerWidth <= 800) closeSidebar();
        });
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            if (document.getElementById("daysheetMessageOverlay")?.classList.contains("show")) {
                closeDaysheetMessage();
                return;
            }
            if (document.getElementById("daysheetConfirmOverlay")?.classList.contains("show")) {
                resolveDeleteConfirmation(false);
                return;
            }
            closeSidebar();
            closeClientRowsMenu();
            closePaymentRowsMenu();
            closeVendorPaymentRowsMenu();
            closeVendorRowsMenu();
            closeProjectRowsMenu();
            closeInvoiceRowsMenu();
            closeExpenseRowsMenu();
            closeChecklistRowsMenu();
            closePackageSelects();
            closeScheduleDay();
        }
    });

    document.addEventListener("click", event => {
        if (!event.target.closest("#clientPageSizeDropdown")) closeClientRowsMenu();
        if (!event.target.closest("#paymentPageSizeDropdown")) closePaymentRowsMenu();
        if (!event.target.closest("#vendorPaymentPageSizeDropdown")) closeVendorPaymentRowsMenu();
        if (!event.target.closest("#vendorPageSizeDropdown")) closeVendorRowsMenu();
        if (!event.target.closest("#projectPageSizeDropdown")) closeProjectRowsMenu();
        if (!event.target.closest("#invoicePageSizeDropdown")) closeInvoiceRowsMenu();
        if (!event.target.closest("#expensePageSizeDropdown")) closeExpenseRowsMenu();
        if (!event.target.closest("#checklistPageSizeDropdown")) closeChecklistRowsMenu();
        if (!event.target.closest(".package-custom-select")) closePackageSelects();
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 800) closeSidebar();
    });
}

/* Initialized by the single startup handler at the end of this file. */


/* =========================================================
   SETTINGS CATALOG 2026
   Package, decoration, and additional master data
========================================================= */

const DEFAULT_DECORATIONS_2026 = [
    {
        id: "DEC-PEONY-2026", name: "Peony", price: 9000000, width: "6 m", year: 2026,
        description: "Dekorasi wedding dasar untuk acara indoor atau outdoor.", active: true,
        items: ["Pelaminan 6 m", "Sofa pelaminan", "Melamin pelaminan", "Set akad", "Standing bunga 4 pcs", "Dekorasi pintu masuk", "Mirror welcome sign", "Area jalan dengan pikok fresh", "Area jalan dengan melamin", "Lighting menuju pelaminan", "Kotak amplop 1"]
    },
    {
        id: "DEC-JASMINE-2026", name: "Jasmine", price: 13500000, width: "8 m", year: 2026,
        description: "Dekorasi menengah dengan mini garden, pergola, dan area foto.", active: true,
        items: ["Pelaminan 8 m", "Sofa pelaminan", "Melamin pelaminan", "Mini garden", "Set akad", "Standing bunga 6 pcs", "Dekorasi pintu masuk", "Mirror welcome sign", "Area jalan dengan pikok fresh", "Pergola jalan", "Lampu akrilik 8 kotak", "Area jalan dengan melamin", "Standing lamp candle 2", "Standing fireworks / lighting", "Dekorasi photobooth", "Dekorasi entertainment", "Kotak amplop 2"]
    },
    {
        id: "DEC-TULIP-2026", name: "Tulip", price: 18000000, width: "10\u201312 m", year: 2026,
        description: "Dekorasi lengkap dengan gazebo, pohon maple, dan area penerima tamu.", active: true,
        items: ["Pelaminan 10\u201312 m", "Sofa pelaminan", "Melamin pelaminan", "Set akad", "Standing bunga 8 pcs", "Dekorasi pintu masuk", "Mirror welcome sign", "Area jalan dengan pikok fresh", "Pergola jalan", "Lampu akrilik 16 kotak", "Gazebo maple", "Pohon maple 2", "Area jalan dengan melamin", "Standing lamp candle 4", "Standing fireworks / lighting", "Dekorasi photobooth", "Dekorasi entertainment", "Dekorasi penerima tamu", "Standing foto 4", "Kotak amplop 2", "Meja penerima tamu"]
    }
];

const DEFAULT_PACKAGES_2026 = [
    {
        id: "PKG-INT-HARMONY-2026", group: "Intimate", name: "Intimate Harmony", type: "all_inclusive", price: 28000000, capacity: 100, decorationId: "", effectiveYear: 2026, active: true,
        description: "Paket intimate all inclusive dengan venue dan catering 100 porsi.", exclusions: "Paket intimate berdurasi maksimal 4 jam.",
        services: ["Venue & fasilitas", "Catering 100 porsi", "Dekorasi", "Makeup & busana", "Dokumentasi", "Entertainment", "Dessert", "Gubukan 70%"]
    },
    {
        id: "PKG-INT-SWEETS-2026", group: "Intimate", name: "Intimate Sweets", type: "without_venue", price: 21000000, capacity: 100, decorationId: "", effectiveYear: 2026, active: true,
        description: "Paket intimate tanpa venue, catering tetap termasuk.", exclusions: "Belum termasuk venue.",
        services: ["Catering buffet 100 porsi", "Dekorasi", "Makeup & busana", "Dokumentasi", "Entertainment", "Dessert", "Gubukan 70%"]
    },
    {
        id: "PKG-INT-ROMANCE-2026", group: "Intimate", name: "Intimate Romance", type: "without_venue_catering", price: 18000000, capacity: 0, decorationId: "", effectiveYear: 2026, active: true,
        description: "Paket intimate tanpa venue dan catering.", exclusions: "Belum termasuk venue dan catering.",
        services: ["Dekorasi", "Makeup & busana", "Dokumentasi", "Entertainment"]
    },
    {
        id: "PKG-ONE-PEONY-2026", group: "One Love", name: "One Love Peony", type: "without_venue_catering", price: 30000000, capacity: 0, decorationId: "DEC-PEONY-2026", effectiveYear: 2026, active: true,
        description: "Paket One Love dengan dekorasi Peony.", exclusions: "Belum termasuk venue dan catering.",
        services: ["Dekorasi Peony", "MUA & busana", "Dokumentasi", "Entertainment", "MC akad & resepsi", "Crew WO on the day"]
    },
    {
        id: "PKG-ONE-JASMINE-2026", group: "One Love", name: "One Love Jasmine", type: "without_venue_catering", price: 33500000, capacity: 0, decorationId: "DEC-JASMINE-2026", effectiveYear: 2026, active: true,
        description: "Paket One Love dengan dekorasi Jasmine.", exclusions: "Belum termasuk venue dan catering.",
        services: ["Dekorasi Jasmine", "MUA & busana", "Dokumentasi", "Entertainment", "MC akad & resepsi", "Crew WO on the day"]
    },
    {
        id: "PKG-ONE-TULIP-2026", group: "One Love", name: "One Love Tulip", type: "without_venue_catering", price: 35000000, capacity: 0, decorationId: "DEC-TULIP-2026", effectiveYear: 2026, active: true,
        description: "Paket One Love dengan dekorasi Tulip.", exclusions: "Belum termasuk venue dan catering.",
        services: ["Dekorasi Tulip", "MUA & busana", "Dokumentasi", "Entertainment", "MC akad & resepsi", "Crew WO on the day"]
    },
    {
        id: "PKG-ONE-ALL-2026", group: "One Love", name: "One Love All Inclusive", type: "all_inclusive", price: 64000000, capacity: 400, decorationId: "DEC-TULIP-2026", effectiveYear: 2026, active: true,
        description: "Harga mulai Rp64 juta. Harga final menyesuaikan venue yang dipilih.", exclusions: "Harga pada proyek harus disesuaikan dengan venue pada tabel pricelist.",
        services: ["Dekorasi One Love", "Makeup & busana", "Dokumentasi", "Catering buffet utama 400 porsi", "Gubukan 500 pax", "Entertainment", "5 crew OTD", "MC akad & resepsi", "Rundown", "Teks izin menikah", "1x technical meeting"]
    }
];

const DEFAULT_ADDITIONALS_2026 = [
    ["ADD-TENDA", "Tenda", "Alat Pesta", 65000, "meter", "per_unit", ""],
    ["ADD-KURSI-FUTURA", "Kursi Futura", "Alat Pesta", 15000, "pcs", "per_unit", ""],
    ["ADD-BLOWER", "Blower", "Alat Pesta", 350000, "unit", "per_unit", ""],
    ["ADD-KARPET", "Karpet", "Alat Pesta", 15000, "meter", "per_unit", ""],
    ["ADD-MEJA-BULAT", "Meja Bulat", "Alat Pesta", 100000, "pcs", "per_unit", ""],
    ["ADD-MEJA-KOTAK", "Meja Kotak", "Alat Pesta", 100000, "pcs", "per_unit", ""],
    ["ADD-KURSI-TIFANI", "Kursi Tifani", "Alat Pesta", 150000, "pcs", "per_unit", ""],
    ["ADD-MEJA-GUBUKAN", "Meja Gubukan", "Alat Pesta", 150000, "pcs", "per_unit", ""],
    ["ADD-SOUND", "Sound System", "Alat Pesta", 1200000, "paket", "fixed", ""],
    ["ADD-PEL-TINGGI", "Tambahan tinggi pelaminan di atas 3 m", "Dekorasi", 2500000, "meter", "per_unit", ""],
    ["ADD-PEL-LEBAR", "Tambahan lebar pelaminan", "Dekorasi", 3000000, "meter", "per_unit", ""],
    ["ADD-POHON-MAPLE", "Pohon Maple tinggi 3 m", "Dekorasi", 3500000, "pasang", "per_unit", ""],
    ["ADD-GAZEBO-MAPLE", "Gazebo Maple", "Dekorasi", 3500000, "unit", "fixed", ""],
    ["ADD-LIGHTING-BIM", "Lighting Sorot BIM", "Dekorasi", 3500000, "set", "per_unit", ""],
    ["ADD-BACKDROP", "Backdrop 3 m", "Dekorasi", 2000000, "set", "per_unit", "Harga per bentang 3 meter."],
    ["ADD-LIGHTING-BULB", "Lighting Bulb Outdoor", "Dekorasi", 1500000, "set", "fixed", ""],
    ["ADD-WELCOME-BORDIR", "Welcome Sign Bordir", "Dekorasi", 1500000, "unit", "fixed", ""],
    ["ADD-RAK-SOUVENIR", "Rak Souvenir", "Dekorasi", 500000, "unit", "per_unit", ""],
    ["ADD-GAUN-RETOUCH", "Gaun Pengantin + Retouch", "MUA & Busana", 1500000, "paket", "fixed", ""],
    ["ADD-BUSANA-ORTU", "Busana Orang Tua", "MUA & Busana", 400000, "pasang", "per_unit", ""],
    ["ADD-MAKEUP-IBU", "Makeup Ibu", "MUA & Busana", 300000, "orang", "per_unit", ""],
    ["ADD-KEBAYA-SIBLING", "Busana Kebaya Siblings", "MUA & Busana", 200000, "orang", "per_unit", ""],
    ["ADD-BESKAP-SIBLING", "Busana Beskap Siblings", "MUA & Busana", 200000, "orang", "per_unit", ""],
    ["ADD-MAKEUP-SIBLING", "Makeup Siblings", "MUA & Busana", 250000, "orang", "per_unit", ""],
    ["ADD-REQUEST-BUSANA", "Request / Pengadaan Busana Pengantin", "MUA & Busana", 0, "paket", "quote", "Harga konfirmasi admin."],
    ["ADD-SIGER-SUNDA", "Siger Sunda", "MUA & Busana", 750000, "paket", "fixed", ""],
    ["ADD-ADAT-JAWA-NONPAES", "Aksesori Adat Jawa Tanpa Paes", "MUA & Busana", 750000, "paket", "fixed", ""],
    ["ADD-ADAT-JAWA-PAES", "Aksesori Adat Jawa Termasuk Paes", "MUA & Busana", 1500000, "paket", "fixed", ""],
    ["ADD-ADAT-BETAWI-REG", "Aksesori Adat Betawi Reguler", "MUA & Busana", 1000000, "paket", "fixed", ""],
    ["ADD-ADAT-BETAWI-PRO", "Aksesori Adat Betawi Premium", "MUA & Busana", 2000000, "paket", "fixed", ""],
    ["ADD-SUNTING", "Aksesori Sunting Minang / Aceh / Palembang", "MUA & Busana", 1800000, "paket", "fixed", ""],
    ["ADD-HAIRDO-NONBRIDE", "Hairdo Simple Non Bride", "MUA & Busana", 200000, "orang", "per_unit", ""],
    ["ADD-HAIRDO-BRIDE", "Hairdo Simple Bride", "MUA & Busana", 450000, "orang", "per_unit", ""],
    ["ADD-HAIRDO-ADAT", "Hairdo Adat Bride", "MUA & Busana", 850000, "orang", "per_unit", ""],
    ["ADD-MC-AKAD", "MC Akad", "Entertainment", 850000, "paket", "fixed", ""],
    ["ADD-MC-RESEPSI", "MC Resepsi", "Entertainment", 850000, "paket", "fixed", ""],
    ["ADD-SAXOPHONE", "Saxophone", "Entertainment", 1500000, "paket", "fixed", ""],
    ["ADD-MUSIC-A", "Music Set A", "Entertainment", 3500000, "set", "fixed", "Keyboard, singer, dan sound."],
    ["ADD-WO-3", "3 Crew WO On The Day", "Entertainment", 2000000, "paket", "fixed", ""],
    ["ADD-WO-4", "4 Crew WO On The Day", "Entertainment", 3200000, "paket", "fixed", ""],
    ["ADD-WO-5", "5 Crew WO On The Day", "Entertainment", 4000000, "paket", "fixed", ""]
].map(([id, name, category, price, unit, _pricing, notes]) => ({ id, name, category, price, unit, pricing: "per_unit", notes, active: true, year: 2026 }));

let currentSettingsTab = "packages";

function seedSettingsCatalogs() {
    appData.decorations = Array.isArray(appData.decorations) ? appData.decorations : [];
    appData.additionalCatalog = Array.isArray(appData.additionalCatalog) ? appData.additionalCatalog : [];
    appData.packages = Array.isArray(appData.packages) ? appData.packages : [];
    appData.bankAccounts = Array.isArray(appData.bankAccounts) ? appData.bankAccounts : [];
    appData.documentSettings = appData.documentSettings || {
        id: "default",
        address: "",
        phone: "",
        email: "",
        signerName: "",
        footerNote: "",
        signature: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    appData.expenseCategories = Array.isArray(appData.expenseCategories) ? appData.expenseCategories : [];

    const shouldSeed = typeof window.shouldSeedSettingsCatalogs === "function"
        ? window.shouldSeedSettingsCatalogs()
        : false;
    if (shouldSeed) {
        if (!appData.decorations.length) appData.decorations = DEFAULT_DECORATIONS_2026.map(item => ({ ...item, items: [...item.items] }));
        if (!appData.additionalCatalog.length) appData.additionalCatalog = DEFAULT_ADDITIONALS_2026.map(item => ({ ...item }));
        if (!appData.packages.length) appData.packages = DEFAULT_PACKAGES_2026.map(item => ({ ...item, services: [...item.services] }));
        window.markSettingsCatalogsSeeded?.();
    }

    appData.decorations = appData.decorations.map(item => ({ ...item, active: item.active !== false, items: Array.isArray(item.items) ? item.items : [] }));
    appData.additionalCatalog = appData.additionalCatalog.map(item => ({ ...item, active: item.active !== false, pricing: "per_unit", unit: item.unit || "pcs" }));
    appData.packages = appData.packages.map(item => ({
        ...item,
        type: ["all_inclusive", "without_venue", "without_venue_catering"].includes(item.type) ? item.type : "all_inclusive",
        active: item.active !== false,
        services: Array.isArray(item.services) ? item.services : []
    }));
    appData.bankAccounts = appData.bankAccounts.map(item => ({
        ...item,
        bankName: String(item.bankName || item.bank || "").trim(),
        accountNumber: String(item.accountNumber || item.number || "").replace(/\s+/g, "").trim(),
        accountHolder: String(item.accountHolder || item.holder || "").trim(),
        active: item.active !== false
    }));
    appData.expenseCategories = appData.expenseCategories.map(item => ({
        ...item,
        name: String(item.name || "").trim(),
        active: item.active !== false
    })).filter(item => item.name);

    if (shouldSeed) {
        window.saveDecorations(appData.decorations);
        window.persistAdditionalCatalog(appData.additionalCatalog);
        window.savePackages(appData.packages);
    }
}

function getPackageTypeLabel(type) {
    return ({ all_inclusive: "All Inclusive", without_venue: "Tanpa Venue", without_venue_catering: "Tanpa Venue & Catering" })[type] || "All Inclusive";
}

function getPricingLabel(item) {
    return `per ${item?.unit || "unit"}`;
}

function switchSettingsTab(tab) {
    const validTabs = ["packages", "decorations", "additionals", "vendors", "bankAccounts", "documentSettings", "expenseCategories"];
    currentSettingsTab = validTabs.includes(tab) ? tab : "packages";
    document.querySelectorAll("[data-settings-tab]").forEach(button => {
        const active = button.dataset.settingsTab === currentSettingsTab;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll("[data-settings-panel]").forEach(panel => {
        const active = panel.dataset.settingsPanel === currentSettingsTab;
        panel.hidden = !active;
        panel.classList.toggle("active", active);
    });

    const config = {
        packages: ["Atur paket yang ditawarkan kepada klien.", "+ Tambah Paket"],
        decorations: ["Atur master dekorasi dan seluruh item di dalamnya.", "+ Tambah Dekorasi"],
        additionals: ["Atur katalog item tambahan beserta harga satuannya.", "+ Tambah Additional"],
        vendors: ["Atur daftar vendor langganan untuk setiap proyek.", "+ Tambah Vendor"],
        bankAccounts: ["Atur rekening pembayaran yang tampil di invoice.", "+ Tambah Rekening"],
        documentSettings: ["Atur identitas, kontak, dan tanda tangan untuk invoice serta kwitansi.", "Simpan Pengaturan"],
        expenseCategories: ["Atur kategori yang tersedia saat mencatat pengeluaran.", "+ Tambah Kategori"]
    }[currentSettingsTab];
    const description = document.getElementById("settingsPageDescription");
    const action = document.getElementById("settingsPrimaryAction");
    if (description) description.textContent = config[0];
    if (action) {
        action.textContent = config[1];
        action.hidden = currentSettingsTab === "documentSettings";
    }
    if (currentSettingsTab === "additionals") initializeSettingsAdditionalDropdowns();
    if (currentSettingsTab === "documentSettings") populateDocumentSettingsForm();
}

function handleSettingsPrimaryAction() {
    if (currentSettingsTab === "decorations") openDecorationModal();
    else if (currentSettingsTab === "additionals") openAdditionalCatalogModal();
    else if (currentSettingsTab === "vendors") openVendorMasterModal();
    else if (currentSettingsTab === "bankAccounts") openBankAccountModal();
    else if (currentSettingsTab === "documentSettings") document.getElementById("documentSettingsForm")?.requestSubmit();
    else if (currentSettingsTab === "expenseCategories") openExpenseCategoryModal();
    else openPackageModal();
}

function renderSettingsCatalogs() {
    renderPackages();
    renderDecorations();
    renderAdditionalCatalog();
    renderVendorMasters();
    renderBankAccounts();
    populateDocumentSettingsForm();
    renderExpenseCategories();
    switchSettingsTab(currentSettingsTab);
}

function getPackageVenueModeLabel(mode) {
    return mode === "multiple_priced" ? "Harga venue berbeda" : "Satu harga untuk pilihan venue";
}

function getPackageDecorationModeLabel(mode) {
    return mode === "different_prices" ? "Harga dekorasi berbeda" : "Satu harga dekorasi";
}

function getLegacyPackageDecorations(item) {
    if (Array.isArray(item?.decorations)) return item.decorations;
    if (Array.isArray(item?.decorationOptions)) return item.decorationOptions;
    const legacyDecoration = appData.decorations.find(entry => entry.id === item?.decorationId);
    return legacyDecoration ? [{ name: legacyDecoration.name, price: 0 }] : [];
}

function getLegacyPackageVenues(item) {
    if (Array.isArray(item?.venues)) return item.venues;
    if (!item || item.type !== "all_inclusive") return [];
    return [{ name: item.venueName || "", price: item.price || 0 }];
}

function makePackageOptionRow(kind, item = {}, withPrice = false) {
    const noun = kind === "venue" ? "Venue" : kind === "category" ? "Paket" : "Dekorasi";
    const placeholder = kind === "venue" ? "Gedung Serbaguna" : kind === "category" ? "Paket Peony" : "Dekorasi Peony";
    const row = document.createElement("div");
    row.className = `package-option-row ${withPrice ? "has-price" : ""}`;
    row.dataset.optionPrice = Number(item.price) || 0;
    row.innerHTML = `<div class="package-option-name"><label>Nama ${noun}</label><input class="package-option-name-input" type="text" value="${escapeHTML(item.name || "")}" placeholder="Contoh: ${placeholder}" oninput="updatePackagePricingUI()"></div>${withPrice ? `<div class="package-option-price"><label>Harga</label><div class="currency-input"><span>Rp</span><input class="package-option-price-input" type="text" inputmode="numeric" value="${Number(item.price) ? Number(item.price).toLocaleString("id-ID") : ""}" placeholder="0" oninput="formatCurrencyInput(event); updatePackagePricingUI()"></div></div>` : ""}<button class="package-remove-option" type="button" aria-label="Hapus ${noun}" onclick="removePackageOptionRow(this)">&times;</button>`;
    return row;
}

function addPackageVenueRow(item = {}) {
    const list = document.getElementById("packageVenuesList");
    if (!list) return;
    const mode = document.getElementById("packageVenueMode")?.value || "multiple_same_price";
    list.appendChild(makePackageOptionRow("venue", item, mode !== "multiple_same_price"));
    updatePackageOptionRemoveButtons("packageVenuesList");
}

function addPackageDecorationRow(item = {}) {
    const list = document.getElementById("packageDecorationsList");
    if (!list) return;
    const mode = document.getElementById("packageDecorationMode")?.value || "same_price";
    list.appendChild(makePackageOptionRow("decoration", item, mode === "different_prices"));
    updatePackageOptionRemoveButtons("packageDecorationsList");
}

function addPackageCategoryRow(item = {}) {
    const list = document.getElementById("packageCategoriesList");
    if (!list) return;
    list.appendChild(makePackageOptionRow("category", item, true));
    updatePackageOptionRemoveButtons("packageCategoriesList");
}

function removePackageOptionRow(button) {
    const list = button?.closest(".package-option-list");
    button?.closest(".package-option-row")?.remove();
    if (!list) return;
    updatePackageOptionRemoveButtons(list.id);
    updatePackagePricingUI();
}

function updatePackageOptionRemoveButtons(listId, hideAll = false) {
    const list = document.getElementById(listId);
    if (!list) return;
    list.querySelectorAll(".package-remove-option").forEach(button => {
        button.hidden = hideAll;
    });
}

function readPackageOptionRows(listId, includePrice) {
    return Array.from(document.querySelectorAll(`#${listId} .package-option-row`)).map(row => ({
        name: row.querySelector(".package-option-name-input")?.value.trim() || "",
        price: includePrice ? parseRupiah(row.querySelector(".package-option-price-input")?.value || row.dataset.optionPrice) : Number(row.dataset.optionPrice) || 0
    }));
}

function rebuildPackageOptionRows(kind, items) {
    const listId = kind === "venue" ? "packageVenuesList" : kind === "category" ? "packageCategoriesList" : "packageDecorationsList";
    const list = document.getElementById(listId);
    if (!list) return;
    list.innerHTML = "";
    const rows = items.length ? items : [{}];
    rows.forEach(item => {
        if (kind === "venue") addPackageVenueRow(item);
        else if (kind === "category") addPackageCategoryRow(item);
        else addPackageDecorationRow(item);
    });
}

function syncPackageSelectUI(selectId) {
    const select = document.getElementById(selectId);
    const label = document.getElementById(`${selectId}Label`);
    const menu = document.getElementById(`${selectId}Menu`);
    if (!select || !label || !menu) return;
    const selectedOption = select.options[select.selectedIndex];
    label.textContent = selectedOption?.textContent || "Pilih opsi";
    menu.querySelectorAll("[data-value]").forEach(option => {
        const active = option.dataset.value === select.value;
        option.classList.toggle("active", active);
        option.setAttribute("aria-selected", String(active));
    });
}

function closePackageSelects(exceptId = "") {
    document.querySelectorAll(".package-custom-select.show").forEach(dropdown => {
        if (dropdown.id === `${exceptId}Dropdown`) return;
        dropdown.classList.remove("show");
        dropdown.querySelector(".package-select-trigger")?.setAttribute("aria-expanded", "false");
    });
}

function togglePackageSelect(selectId, event) {
    event?.stopPropagation();
    const dropdown = document.getElementById(`${selectId}Dropdown`);
    if (!dropdown) return;
    const shouldOpen = !dropdown.classList.contains("show");
    closePackageSelects();
    dropdown.classList.toggle("show", shouldOpen);
    dropdown.querySelector(".package-select-trigger")?.setAttribute("aria-expanded", String(shouldOpen));
}

function choosePackageSelect(selectId, value) {
    const select = document.getElementById(selectId);
    if (!select) return;
    select.value = value;
    syncPackageSelectUI(selectId);
    closePackageSelects();
    if (selectId === "packageType") updatePackageFormVisibility();
    else if (selectId === "packageVenueMode") updatePackageVenueMode();
    else if (selectId === "packageCategoryMode") updatePackageCategoryMode();
}

function updatePackageVenueMode() {
    const mode = document.getElementById("packageVenueMode")?.value || "multiple_same_price";
    const oldRows = readPackageOptionRows("packageVenuesList", true);
    rebuildPackageOptionRows("venue", oldRows);
    const hint = document.getElementById("packageVenueModeHint");
    if (hint) hint.textContent = ({
        multiple_priced: "Setiap venue memiliki harga paket masing-masing.",
        multiple_same_price: "Klien memilih salah satu venue dengan harga paket yang sama."
    })[mode];
    syncPackageSelectUI("packageVenueMode");
    updatePackagePricingUI();
}

function updatePackageCategoryMode() {
    const mode = document.getElementById("packageCategoryMode")?.value || "none";
    const list = document.getElementById("packageCategoriesList");
    if (mode === "categorized" && list && !list.children.length) addPackageCategoryRow();
    syncPackageSelectUI("packageCategoryMode");
    updatePackagePricingUI();
}

function setPackagePriceFieldState(groupId, inputId, visible) {
    const group = document.getElementById(groupId);
    const input = document.getElementById(inputId);
    if (group) group.hidden = !visible;
    if (input) {
        input.disabled = !visible;
        input.required = visible;
    }
}

function updatePackagePricingUI() {
    const type = document.getElementById("packageType")?.value || "all_inclusive";
    const venueMode = document.getElementById("packageVenueMode")?.value || "multiple_same_price";
    const categoryMode = document.getElementById("packageCategoryMode")?.value || "none";
    const usesCategoryPricing = type === "without_venue" || type === "without_venue_catering";
    const categorized = usesCategoryPricing && categoryMode === "categorized";
    setPackagePriceFieldState("packageVenueSharedPriceGroup", "packageVenueSharedPrice", type === "all_inclusive" && venueMode === "multiple_same_price");
    setPackagePriceFieldState("packageCategorySinglePriceGroup", "packageCategorySinglePrice", usesCategoryPricing && !categorized);
    const categoryList = document.getElementById("packageCategoriesList");
    const addCategoryButton = document.getElementById("addPackageCategoryButton");
    if (categoryList) {
        categoryList.hidden = !categorized;
        categoryList.querySelectorAll("input, button").forEach(control => { control.disabled = !categorized; });
    }
    if (addCategoryButton) {
        addCategoryButton.hidden = !categorized;
        addCategoryButton.disabled = !categorized;
    }
}

function updatePackageFormVisibility() {
    const type = document.getElementById("packageType")?.value || "all_inclusive";
    const venueSection = document.getElementById("packageVenueSection");
    const cateringGroup = document.getElementById("packageCateringGroup");
    const cateringInput = document.getElementById("packageCateringPortions");
    const categorySection = document.getElementById("packageCategorySection");
    const hasVenue = type === "all_inclusive";
    const hasCatering = type !== "without_venue_catering";
    const hasCategoryChoice = type === "without_venue" || type === "without_venue_catering";
    if (venueSection) venueSection.hidden = !hasVenue;
    venueSection?.querySelectorAll("input, select, button").forEach(control => { control.disabled = !hasVenue; });
    if (cateringGroup) cateringGroup.hidden = !hasCatering;
    if (cateringInput) {
        cateringInput.required = hasCatering;
        cateringInput.disabled = !hasCatering;
    }
    if (categorySection) categorySection.hidden = !hasCategoryChoice;
    categorySection?.querySelectorAll("input, select, button").forEach(control => { control.disabled = !hasCategoryChoice; });
    syncPackageSelectUI("packageType");
    syncPackageSelectUI("packageCategoryMode");
    updatePackagePricingUI();
}

function normalizePackageName(value) {
    return String(value || "")
        .normalize("NFKC")
        .trim()
        .replace(/\s+/g, " ")
        .toLocaleLowerCase("id-ID");
}

function clearPackageNameError() {
    const group = document.getElementById("packageNameGroup");
    const input = document.getElementById("packageName");
    const error = document.getElementById("packageNameError");
    group?.classList.remove("has-validation-error");
    input?.removeAttribute("aria-invalid");
    if (error) {
        error.hidden = true;
        error.textContent = "";
    }
}

function showPackageNameError(message) {
    const group = document.getElementById("packageNameGroup");
    const input = document.getElementById("packageName");
    const error = document.getElementById("packageNameError");
    group?.classList.add("has-validation-error");
    input?.setAttribute("aria-invalid", "true");
    if (error) {
        error.textContent = message;
        error.hidden = false;
    }
    input?.focus();
}

function openPackageModal(packageId = null) {
    const modal = document.getElementById("packageModal");
    const form = document.getElementById("packageForm");
    if (!modal || !form) return;
    closePackageSelects();
    form.reset();
    clearPackageNameError();
    document.getElementById("packageId").value = "";
    document.getElementById("packageType").value = "all_inclusive";
    document.getElementById("packageVenueMode").value = "multiple_same_price";
    document.getElementById("packageCategoryMode").value = "none";
    document.getElementById("packageActive").checked = true;

    const item = packageId ? appData.packages.find(entry => entry.id === packageId) : null;
    document.getElementById("packageModalTitle").textContent = item ? "Edit Paket" : "Tambah Paket";
    if (item) {
        const type = ["all_inclusive", "without_venue", "without_venue_catering"].includes(item.type) ? item.type : "all_inclusive";
        const venues = getLegacyPackageVenues(item);
        const categories = Array.isArray(item.packageCategories) ? item.packageCategories : [];
        const venuePrices = venues.map(option => Number(option.price) || 0).filter(Boolean);
        const inferredVenueMode = venues.length > 1 && new Set(venuePrices).size > 1 ? "multiple_priced" : "multiple_same_price";
        document.getElementById("packageId").value = item.id;
        document.getElementById("packageName").value = item.name || "";
        document.getElementById("packageType").value = type;
        document.getElementById("packageVenueMode").value = ["multiple_priced", "multiple_same_price"].includes(item.venueMode) ? item.venueMode : inferredVenueMode;
        document.getElementById("packageCategoryMode").value = item.categoryMode === "categorized" || categories.length ? "categorized" : "none";
        setCurrencyInputValue("packageVenueSharedPrice", item.venueSharedPrice || (type === "all_inclusive" ? item.price : 0));
        setCurrencyInputValue("packageCategorySinglePrice", type !== "all_inclusive" && !categories.length ? item.price : 0);
        document.getElementById("packageCateringPortions").value = item.cateringPortions || (type !== "without_venue_catering" ? item.capacity || "" : "");
        document.getElementById("packageDescription").value = item.description || "";
        document.getElementById("packageServices").value = (item.services || []).join("\n");
        document.getElementById("packageExclusions").value = item.exclusions || "";
        document.getElementById("packageActive").checked = item.active !== false;
        rebuildPackageOptionRows("venue", venues);
        rebuildPackageOptionRows("category", categories);
    } else {
        rebuildPackageOptionRows("venue", []);
        rebuildPackageOptionRows("category", []);
    }
    updatePackageVenueMode();
    updatePackageCategoryMode();
    updatePackageFormVisibility();
    modal.classList.add("show");
}

function closePackageModal() {
    document.getElementById("packageModal")?.classList.remove("show");
    closePackageSelects();
}

function savePackage(event) {
    event.preventDefault();
    const id = document.getElementById("packageId").value;
    const existing = appData.packages.find(item => item.id === id);
    const packageName = document.getElementById("packageName").value.trim().replace(/\s+/g, " ");
    const normalizedName = normalizePackageName(packageName);
    clearPackageNameError();
    if (!normalizedName) {
        showPackageNameError("Nama paket wajib diisi.");
        return;
    }
    const duplicatePackage = appData.packages.some(item => item.id !== id && normalizePackageName(item.name) === normalizedName);
    if (duplicatePackage) {
        showPackageNameError("Nama paket sudah digunakan. Gunakan nama paket yang berbeda.");
        return;
    }
    const type = document.getElementById("packageType").value;
    const venueMode = document.getElementById("packageVenueMode").value;
    const categoryMode = document.getElementById("packageCategoryMode").value;
    let price = 0;
    let variablePricing = false;
    const cateringPortions = type === "without_venue_catering" ? 0 : Number(document.getElementById("packageCateringPortions").value) || 0;
    const venueRows = type === "all_inclusive" ? readPackageOptionRows("packageVenuesList", venueMode !== "multiple_same_price") : [];
    const categoryRows = type !== "all_inclusive" && categoryMode === "categorized" ? readPackageOptionRows("packageCategoriesList", true) : [];
    if (venueRows.some(item => !item.name && item.price)) return alert("Masukkan nama venue untuk harga yang telah diisi.");
    if (categoryRows.some(item => !item.name && item.price)) return alert("Masukkan nama paket untuk harga yang telah diisi.");
    const venues = venueRows
        .filter(item => item.name)
        .map(item => ({ ...item, price: venueMode === "multiple_same_price" ? 0 : item.price }));
    const packageCategories = categoryRows.filter(item => item.name);
    if (type === "all_inclusive") {
        if (venueMode === "multiple_priced") {
            if (!venues.length) return alert("Tambahkan minimal satu venue beserta harganya.");
            if (venues.some(item => !item.price)) return alert("Masukkan harga pada setiap venue.");
            price = Math.min(...venues.map(item => item.price));
            variablePricing = true;
        } else {
            price = getCurrencyInputValue("packageVenueSharedPrice");
        }
    } else if (categoryMode === "categorized") {
        if (!packageCategories.length) return alert("Tambahkan minimal satu kategori paket.");
        if (packageCategories.some(item => !item.price)) return alert("Masukkan harga pada setiap kategori paket.");
        price = Math.min(...packageCategories.map(item => item.price));
        variablePricing = true;
    } else {
        price = getCurrencyInputValue("packageCategorySinglePrice");
    }
    if (!price) return alert("Masukkan harga paket terlebih dahulu.");
    if (type !== "without_venue_catering" && !cateringPortions) return alert("Masukkan jumlah porsi catering terlebih dahulu.");
    const data = {
        id: id || `PKG-${Date.now().toString(36)}`.toUpperCase(),
        name: packageName,
        type,
        price,
        priceMode: variablePricing ? "variable" : "fixed",
        cateringPortions,
        venueMode: type === "all_inclusive" ? venueMode : "none",
        venueSharedPrice: type === "all_inclusive" && !variablePricing ? price : 0,
        venues,
        categoryMode: type !== "all_inclusive" ? categoryMode : "none",
        packageCategories,
        description: document.getElementById("packageDescription").value.trim(),
        services: document.getElementById("packageServices").value.split("\n").map(value => value.trim()).filter(Boolean),
        exclusions: document.getElementById("packageExclusions").value.trim(),
        active: document.getElementById("packageActive").checked,
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    const index = appData.packages.findIndex(item => item.id === id);
    if (index >= 0) appData.packages[index] = data; else appData.packages.push(data);
    const savePromise = window.savePackages(appData.packages);
    renderPackages();
    closePackageModal();
    return savePromise;
}

function deletePackage(packageId) {
    const item = appData.packages.find(entry => entry.id === packageId);
    if (!item || !confirm(`Hapus paket "${item.name}"? Proyek lama tetap menyimpan salinan paketnya.`)) return;
    appData.packages = appData.packages.filter(entry => entry.id !== packageId);
    window.savePackages(appData.packages);
    renderPackages();
}

function renderPackageOptionSummary(title, items, showPrices) {
    if (!items.length) return "";
    return `<div class="package-card-options"><strong>${escapeHTML(title)}</strong>${items.map((item, index) => `<span><i>${index + 1}.</i>${escapeHTML(item.name)}${showPrices && item.price ? `<b>${formatRupiah(item.price)}</b>` : ""}</span>`).join("")}</div>`;
}

function renderPackages() {
    const grid = document.getElementById("packagesGrid");
    const empty = document.getElementById("packagesEmpty");
    const count = document.getElementById("packageCount");
    if (!grid || !empty || !count) return;
    const search = (document.getElementById("packageSearch")?.value || "").trim().toLowerCase();
    const items = appData.packages.filter(item => {
        const venues = getLegacyPackageVenues(item);
        const categories = Array.isArray(item.packageCategories) ? item.packageCategories : [];
        return `${item.name} ${getPackageTypeLabel(item.type)} ${(item.services || []).join(" ")} ${venues.map(option => option.name).join(" ")} ${categories.map(option => option.name).join(" ")}`.toLowerCase().includes(search);
    });
    count.textContent = `${items.length} paket`;
    grid.innerHTML = items.map(item => {
        const venues = getLegacyPackageVenues(item).filter(option => option.name);
        const categories = Array.isArray(item.packageCategories) ? item.packageCategories.filter(option => option.name) : [];
        const venueMode = item.venueMode === "multiple_priced" ? "multiple_priced" : "multiple_same_price";
        const variablePricing = (item.type === "all_inclusive" && venueMode === "multiple_priced" && venues.length > 0) || categories.length > 0;
        const cateringPortions = item.cateringPortions || (item.type !== "without_venue_catering" ? item.capacity || 0 : 0);
        return `<article class="package-card ${item.active === false ? "is-inactive" : ""}">
            <div class="package-card-top"><div><span class="package-label">${escapeHTML(getPackageTypeLabel(item.type).toUpperCase())}</span><h3>${escapeHTML(item.name)}</h3></div><div class="table-actions"><button class="action-button" type="button" onclick="openPackageModal('${escapeHTML(item.id)}')">Edit</button><button class="action-button delete" type="button" onclick="deletePackage('${escapeHTML(item.id)}')">Hapus</button></div></div>
            <strong class="package-price">${variablePricing ? "Mulai " : ""}${formatRupiah(item.price)}</strong><small class="package-base-price-label">${variablePricing ? "Harga mengikuti opsi yang dipilih" : "Harga paket"}</small>
            <div class="package-card-badges"><span class="catalog-badge">${escapeHTML(getPackageTypeLabel(item.type))}</span>${cateringPortions ? `<span class="catalog-badge">${cateringPortions} porsi catering</span>` : ""}${venues.length ? `<span class="catalog-badge success">${escapeHTML(getPackageVenueModeLabel(venueMode))}</span>` : ""}${categories.length ? `<span class="catalog-badge success">${categories.length} kategori paket</span>` : ""}<span class="catalog-badge ${item.active === false ? "muted" : "success"}">${item.active === false ? "Nonaktif" : "Aktif"}</span></div>
            <p class="package-description">${escapeHTML(item.description || "Paket layanan untuk kebutuhan acara klien.")}</p>
            <div class="package-card-option-grid">${renderPackageOptionSummary("Venue", venues, venueMode !== "multiple_same_price")}${renderPackageOptionSummary("Kategori Paket", categories, true)}</div>
            <ol class="package-services">${(item.services || []).map(service => `<li>${escapeHTML(service)}</li>`).join("")}</ol>
            ${item.exclusions ? `<p class="package-exclusion"><strong>Catatan:</strong> ${escapeHTML(item.exclusions)}</p>` : ""}
        </article>`;
    }).join("");
    empty.style.display = items.length ? "none" : "flex";
}

function openDecorationModal(decorationId = null) {
    const modal = document.getElementById("decorationModal");
    const form = document.getElementById("decorationForm");
    if (!modal || !form) return;
    form.reset();
    document.getElementById("decorationId").value = "";
    document.getElementById("decorationActive").checked = true;
    const item = decorationId ? appData.decorations.find(entry => entry.id === decorationId) : null;
    document.getElementById("decorationModalTitle").textContent = item ? "Edit Dekorasi" : "Tambah Dekorasi";
    if (item) {
        document.getElementById("decorationId").value = item.id;
        document.getElementById("decorationName").value = item.name || "";
        setCurrencyInputValue("decorationPrice", item.price);
        document.getElementById("decorationWidth").value = item.width || "";
        document.getElementById("decorationDescription").value = item.description || "";
        document.getElementById("decorationItems").value = (item.items || []).join("\n");
        document.getElementById("decorationActive").checked = item.active !== false;
    }
    modal.classList.add("show");
}

function closeDecorationModal() { document.getElementById("decorationModal")?.classList.remove("show"); }

function saveDecoration(event) {
    event.preventDefault();
    const id = document.getElementById("decorationId").value;
    const existing = appData.decorations.find(item => item.id === id);
    const data = {
        id: id || `DEC-${Date.now().toString(36)}`.toUpperCase(),
        name: document.getElementById("decorationName").value.trim(),
        price: getCurrencyInputValue("decorationPrice"),
        width: document.getElementById("decorationWidth").value.trim(),
        description: document.getElementById("decorationDescription").value.trim(),
        items: document.getElementById("decorationItems").value.split("\n").map(value => value.trim()).filter(Boolean),
        active: document.getElementById("decorationActive").checked,
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    const index = appData.decorations.findIndex(item => item.id === id);
    if (index >= 0) appData.decorations[index] = data; else appData.decorations.push(data);
    const savePromise = window.saveDecorations(appData.decorations);
    renderDecorations();
    closeDecorationModal();
    return savePromise;
}

function deleteDecoration(decorationId) {
    const item = appData.decorations.find(entry => entry.id === decorationId);
    if (!item) return;
    const usedBy = appData.packages.filter(entry => entry.decorationId === decorationId);
    if (usedBy.length) return alert(`Dekorasi ini masih dipakai oleh ${usedBy.length} paket. Ubah master dekorasi pada paket tersebut terlebih dahulu.`);
    if (!confirm(`Hapus dekorasi "${item.name}"?`)) return;
    appData.decorations = appData.decorations.filter(entry => entry.id !== decorationId);
    window.saveDecorations(appData.decorations);
    renderDecorations();
}

function renderDecorations() {
    const grid = document.getElementById("decorationsGrid");
    const empty = document.getElementById("decorationsEmpty");
    const count = document.getElementById("decorationCount");
    if (!grid || !empty || !count) return;
    const search = (document.getElementById("decorationSearch")?.value || "").trim().toLowerCase();
    const items = appData.decorations.filter(item => `${item.name} ${item.width} ${item.description} ${(item.items || []).join(" ")}`.toLowerCase().includes(search));
    count.textContent = `${items.length} dekorasi`;
    grid.innerHTML = items.map(item => `<article class="package-card decoration-card ${item.active === false ? "is-inactive" : ""}">
        <div class="package-card-top"><div><span class="package-label">MASTER DEKORASI</span><h3>${escapeHTML(item.name)}</h3></div><div class="table-actions"><button class="action-button" type="button" onclick="openDecorationModal('${item.id}')">Edit</button><button class="action-button delete" type="button" onclick="deleteDecoration('${item.id}')">Hapus</button></div></div>
        <strong class="package-price">${formatRupiah(item.price)}</strong>
        <div class="package-card-badges">${item.width ? `<span class="catalog-badge success">Pelaminan ${escapeHTML(item.width)}</span>` : ""}<span class="catalog-badge ${item.active === false ? "muted" : "success"}">${item.active === false ? "Nonaktif" : "Aktif"}</span></div>
        <p class="package-description">${escapeHTML(item.description || "Master dekorasi wedding.")}</p>
        <ol class="package-services">${(item.items || []).map(entry => `<li>${escapeHTML(entry)}</li>`).join("")}</ol>
    </article>`).join("");
    empty.style.display = items.length ? "none" : "flex";
}

function openAdditionalCatalogModal(additionalId = null) {
    const modal = document.getElementById("additionalCatalogModal");
    const form = document.getElementById("additionalCatalogForm");
    if (!modal || !form) return;
    initializeSettingsAdditionalDropdowns();
    form.reset();
    document.getElementById("additionalCatalogId").value = "";
    document.getElementById("additionalCatalogActive").checked = true;
    const item = additionalId ? appData.additionalCatalog.find(entry => entry.id === additionalId) : null;
    document.getElementById("additionalCatalogModalTitle").textContent = item ? "Edit Additional" : "Tambah Additional";
    const modalDescription = document.querySelector("#additionalCatalogModal .modal-header span");
    if (modalDescription) modalDescription.textContent = "Atur harga dan deskripsi item tambahan.";
    if (item) {
        document.getElementById("additionalCatalogId").value = item.id;
        document.getElementById("additionalCatalogName").value = item.name || "";
        document.getElementById("additionalCatalogCategory").value = item.category || "Lainnya";
        setCurrencyInputValue("additionalCatalogPrice", item.price);
        document.getElementById("additionalCatalogUnit").value = item.unit || "pcs";
        document.getElementById("additionalCatalogNotes").value = item.notes || "";
        document.getElementById("additionalCatalogActive").checked = item.active !== false;
    }
    syncProjectSelect(document.getElementById("additionalCatalogCategory"));
    modal.classList.add("show");
}

function closeAdditionalCatalogModal() {
    document.getElementById("additionalCatalogModal")?.classList.remove("show");
    closeProjectSelects();
    closeAdditionalUnitMenu();
}

const ADDITIONAL_UNIT_OPTIONS = [
    { value: "pcs", label: "pcs" },
    { value: "meter", label: "meter" },
    { value: "unit", label: "unit" },
    { value: "orang", label: "orang" },
    { value: "pasang", label: "pasang" },
    { value: "set", label: "set" },
    { value: "paket", label: "paket" }
];

function renderAdditionalUnitOptions() {
    const input = document.getElementById("additionalCatalogUnit");
    const menu = document.getElementById("additionalCatalogUnitMenu");
    if (!input || !menu) return;
    const query = input.value.trim().toLocaleLowerCase("id-ID");
    const options = ADDITIONAL_UNIT_OPTIONS.filter(unit => !query || `${unit.value} ${unit.label}`.toLocaleLowerCase("id-ID").includes(query));
    menu.innerHTML = options.length
        ? options.map(unit => `<button type="button" role="option" data-value="${unit.value}" class="${unit.value.toLocaleLowerCase("id-ID") === query ? "active" : ""}" onclick="chooseAdditionalUnit('${unit.value}')">${unit.label}</button>`).join("")
        : '<span class="editable-unit-empty">Satuan baru akan disimpan sesuai yang diketik.</span>';
}

function openAdditionalUnitMenu() {
    const combobox = document.getElementById("additionalCatalogUnitCombobox");
    if (!combobox) return;
    renderAdditionalUnitOptions();
    combobox.classList.add("show");
    document.getElementById("additionalCatalogUnit")?.setAttribute("aria-expanded", "true");
}

function closeAdditionalUnitMenu() {
    document.getElementById("additionalCatalogUnitCombobox")?.classList.remove("show");
    document.getElementById("additionalCatalogUnit")?.setAttribute("aria-expanded", "false");
}

function toggleAdditionalUnitMenu(event) {
    event?.preventDefault();
    event?.stopPropagation();
    const combobox = document.getElementById("additionalCatalogUnitCombobox");
    if (combobox?.classList.contains("show")) closeAdditionalUnitMenu();
    else {
        openAdditionalUnitMenu();
        document.getElementById("additionalCatalogUnit")?.focus();
    }
}

function filterAdditionalUnitOptions() {
    openAdditionalUnitMenu();
}

function chooseAdditionalUnit(unit) {
    const input = document.getElementById("additionalCatalogUnit");
    if (!input) return;
    input.value = unit;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    closeAdditionalUnitMenu();
}

const PROJECT_EVENT_OPTIONS = ["Wedding", "Birthday", "Event", "Lainnya"];

function renderProjectEventOptions() {
    const input = document.getElementById("projectEvent");
    const menu = document.getElementById("projectEventMenu");
    if (!input || !menu) return;
    const query = input.value.trim().toLocaleLowerCase("id-ID");
    const options = PROJECT_EVENT_OPTIONS.filter(item => !query || item.toLocaleLowerCase("id-ID").includes(query));
    menu.innerHTML = options.length
        ? options.map(item => `<button type="button" role="option" data-value="${escapeHTML(item)}" class="${item.toLocaleLowerCase("id-ID") === query ? "active" : ""}">${escapeHTML(item)}</button>`).join("")
        : '<span class="editable-unit-empty">Jenis acara custom akan dipakai sesuai yang diketik.</span>';
    menu.querySelectorAll("button").forEach(button => button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        input.value = button.dataset.value || "";
        closeProjectEventMenu();
    }));
}

function openProjectEventMenu() {
    const combobox = document.getElementById("projectEventCombobox");
    if (!combobox) return;
    renderProjectEventOptions();
    combobox.classList.add("show");
    document.getElementById("projectEvent")?.setAttribute("aria-expanded", "true");
}

function closeProjectEventMenu() {
    document.getElementById("projectEventCombobox")?.classList.remove("show");
    document.getElementById("projectEvent")?.setAttribute("aria-expanded", "false");
}

function toggleProjectEventMenu(event) {
    event?.preventDefault();
    event?.stopPropagation();
    const combobox = document.getElementById("projectEventCombobox");
    if (combobox?.classList.contains("show")) closeProjectEventMenu();
    else {
        openProjectEventMenu();
        document.getElementById("projectEvent")?.focus({ preventScroll: true });
    }
}

function filterProjectEventOptions() { openProjectEventMenu(); }

function handleProjectEventKeydown(event) {
    if (event.key === "Escape") {
        event.preventDefault();
        closeProjectEventMenu();
    } else if (event.key === "Enter" && document.getElementById("projectEventCombobox")?.classList.contains("show")) {
        const firstOption = document.querySelector("#projectEventMenu button");
        if (firstOption) {
            event.preventDefault();
            firstOption.click();
        }
    }
}

if (!document.body.dataset.projectEventOutsideBound) {
    document.addEventListener("click", event => {
        if (!event.target.closest("#projectEventCombobox")) closeProjectEventMenu();
    });
    document.body.dataset.projectEventOutsideBound = "true";
}

function handleAdditionalUnitKeydown(event) {
    if (event.key === "Escape") {
        event.preventDefault();
        closeAdditionalUnitMenu();
    } else if (event.key === "Enter" && document.getElementById("additionalCatalogUnitCombobox")?.classList.contains("show")) {
        const firstOption = document.querySelector("#additionalCatalogUnitMenu button");
        if (firstOption) {
            event.preventDefault();
            firstOption.click();
        }
    }
}

function saveAdditionalCatalog(event) {
    event.preventDefault();
    const id = document.getElementById("additionalCatalogId").value;
    const price = getCurrencyInputValue("additionalCatalogPrice");
    if (!price) return alert("Masukkan harga satuan additional terlebih dahulu.");
    const existing = appData.additionalCatalog.find(item => item.id === id);
    const data = {
        id: id || `ADD-${Date.now().toString(36)}`.toUpperCase(),
        name: document.getElementById("additionalCatalogName").value.trim(),
        category: document.getElementById("additionalCatalogCategory").value,
        pricing: "per_unit",
        price,
        unit: document.getElementById("additionalCatalogUnit").value.trim(),
        notes: document.getElementById("additionalCatalogNotes").value.trim(),
        active: document.getElementById("additionalCatalogActive").checked,
        year: existing?.year || 2026,
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    const index = appData.additionalCatalog.findIndex(item => item.id === id);
    if (index >= 0) appData.additionalCatalog[index] = data; else appData.additionalCatalog.push(data);
    const savePromise = window.persistAdditionalCatalog(appData.additionalCatalog);
    renderAdditionalCatalog();
    closeAdditionalCatalogModal();
    return savePromise;
}

function deleteAdditionalCatalog(additionalId) {
    const item = appData.additionalCatalog.find(entry => entry.id === additionalId);
    if (!item || !confirm(`Hapus additional "${item.name}"? Proyek lama tetap menyimpan salinan itemnya.`)) return;
    appData.additionalCatalog = appData.additionalCatalog.filter(entry => entry.id !== additionalId);
    window.persistAdditionalCatalog(appData.additionalCatalog);
    renderAdditionalCatalog();
}

function renderAdditionalCatalog() {
    const body = document.getElementById("additionalCatalogBody");
    const empty = document.getElementById("additionalCatalogEmpty");
    const count = document.getElementById("additionalCatalogCount");
    if (!body || !empty || !count) return;
    const search = (document.getElementById("additionalCatalogSearch")?.value || "").trim().toLowerCase();
    const category = document.getElementById("additionalCategoryFilter")?.value || "all";
    const items = appData.additionalCatalog.filter(item => (category === "all" || item.category === category) && `${item.name} ${item.category} ${item.notes || ""}`.toLowerCase().includes(search));
    count.textContent = `${items.length} item`;
    body.innerHTML = items.map(item => `<tr>
        <td><strong>${escapeHTML(item.name)}</strong>${item.notes ? `<span>${escapeHTML(item.notes)}</span>` : ""}</td>
        <td><span class="catalog-badge">${escapeHTML(item.category)}</span></td>
        <td><strong>${formatRupiah(item.price)}</strong></td>
        <td>${escapeHTML(getPricingLabel(item))}</td>
        <td><span class="catalog-badge ${item.active === false ? "muted" : "success"}">${item.active === false ? "Nonaktif" : "Aktif"}</span></td>
        <td><div class="table-actions"><button class="action-button" type="button" onclick="openAdditionalCatalogModal('${item.id}')">Edit</button><button class="action-button delete" type="button" onclick="deleteAdditionalCatalog('${item.id}')">Hapus</button></div></td>
    </tr>`).join("");
    empty.style.display = items.length ? "none" : "flex";
}

function getActiveBankAccounts() {
    return (Array.isArray(appData.bankAccounts) ? appData.bankAccounts : [])
        .filter(account => account.active !== false && account.bankName && account.accountNumber && account.accountHolder);
}

function getBankAccountText(account) {
    return `${account.bankName} \u00b7 ${account.accountNumber} \u00b7 a.n. ${account.accountHolder}`;
}

function getInvoiceBankAccountsText() {
    const accounts = getActiveBankAccounts();
    return accounts.length
        ? accounts.map(getBankAccountText).join("\n")
        : "Rekening pembayaran belum diatur.";
}

function openBankAccountModal(accountId = "") {
    const form = document.getElementById("bankAccountForm");
    form?.reset();
    const account = accountId ? appData.bankAccounts.find(item => item.id === accountId) : null;
    document.getElementById("bankAccountId").value = account?.id || "";
    document.getElementById("bankAccountBankName").value = account?.bankName || "";
    document.getElementById("bankAccountNumber").value = account?.accountNumber || "";
    document.getElementById("bankAccountHolder").value = account?.accountHolder || "";
    document.getElementById("bankAccountActive").checked = account ? account.active !== false : true;
    document.getElementById("bankAccountModalTitle").textContent = account ? "Edit Rekening" : "Tambah Rekening";
    document.getElementById("bankAccountModal")?.classList.add("show");
}

function closeBankAccountModal() {
    document.getElementById("bankAccountModal")?.classList.remove("show");
}

function saveBankAccount(event) {
    event.preventDefault();
    const id = document.getElementById("bankAccountId").value;
    const bankName = document.getElementById("bankAccountBankName").value.trim();
    const accountNumber = document.getElementById("bankAccountNumber").value.replace(/\s+/g, "").trim();
    const accountHolder = document.getElementById("bankAccountHolder").value.trim();
    if (!bankName || !accountNumber || !accountHolder) return alert("Lengkapi nama bank, nomor rekening, dan atas nama.");
    const duplicate = appData.bankAccounts.find(item => item.accountNumber === accountNumber && item.id !== id);
    if (duplicate) return alert("Nomor rekening tersebut sudah tersimpan.");

    const data = {
        id: id || `BANK-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`.toUpperCase(),
        bankName,
        accountNumber,
        accountHolder,
        active: document.getElementById("bankAccountActive").checked,
        updatedAt: new Date().toISOString()
    };
    const index = appData.bankAccounts.findIndex(item => item.id === id);
    if (index >= 0) appData.bankAccounts[index] = { ...appData.bankAccounts[index], ...data };
    else appData.bankAccounts.push({ ...data, createdAt: new Date().toISOString() });
    const savePromise = window.saveBankAccounts(appData.bankAccounts);
    closeBankAccountModal();
    renderBankAccounts();
    renderInvoiceBankAccountsPreview();
    return savePromise;
}

function toggleBankAccountActive(accountId, active) {
    const account = appData.bankAccounts.find(item => item.id === accountId);
    if (!account) return;
    account.active = Boolean(active);
    account.updatedAt = new Date().toISOString();
    window.saveBankAccounts(appData.bankAccounts);
    renderBankAccounts();
    renderInvoiceBankAccountsPreview();
}

function deleteBankAccount(accountId) {
    const account = appData.bankAccounts.find(item => item.id === accountId);
    if (!account || !confirm(`Hapus rekening ${account.bankName} ${account.accountNumber}?`)) return;
    appData.bankAccounts = appData.bankAccounts.filter(item => item.id !== accountId);
    window.saveBankAccounts(appData.bankAccounts);
    renderBankAccounts();
    renderInvoiceBankAccountsPreview();
}

function renderBankAccounts() {
    const list = document.getElementById("bankAccountList");
    const empty = document.getElementById("bankAccountEmpty");
    if (!list || !empty) return;
    const accounts = Array.isArray(appData.bankAccounts) ? appData.bankAccounts : [];
    list.innerHTML = accounts.map(account => `<article class="bank-account-card ${account.active === false ? "is-inactive" : ""}">
        <div class="bank-account-mark">${escapeHTML(String(account.bankName || "B").slice(0, 2).toUpperCase())}</div>
        <div class="bank-account-copy"><span>${escapeHTML(account.bankName || "Bank")}</span><strong>${escapeHTML(account.accountNumber || "-")}</strong><small>a.n. ${escapeHTML(account.accountHolder || "-")}</small></div>
        <label class="bank-account-status"><input type="checkbox" ${account.active === false ? "" : "checked"} onchange="toggleBankAccountActive('${account.id}', this.checked)"><span>${account.active === false ? "Nonaktif" : "Aktif"}</span></label>
        <div class="table-actions"><button class="action-button" type="button" onclick="openBankAccountModal('${account.id}')">Edit</button><button class="action-button delete" type="button" onclick="deleteBankAccount('${account.id}')">Hapus</button></div>
    </article>`).join("");
    empty.style.display = accounts.length ? "none" : "flex";
}

let pendingDocumentSignature;

function getDocumentSettings() {
    return appData.documentSettings || {
        id: "default", address: "", phone: "", email: "", signerName: "", footerNote: "", signature: null
    };
}

function renderDocumentSignaturePreview(signature = null) {
    const preview = document.getElementById("documentSignaturePreview");
    const image = document.getElementById("documentSignaturePreviewImage");
    const label = document.getElementById("documentSignatureFileName");
    if (!preview || !image || !label) return;
    const hasImage = Boolean(signature?.data);
    preview.hidden = !hasImage;
    image.src = hasImage ? signature.data : "";
    label.textContent = signature?.name || "Belum ada gambar dipilih";
    label.classList.toggle("has-file", hasImage);
}

function populateDocumentSettingsForm() {
    const form = document.getElementById("documentSettingsForm");
    if (!form) return;
    const settings = getDocumentSettings();
    document.getElementById("documentCompanyAddress").value = settings.address || "";
    document.getElementById("documentCompanyPhone").value = settings.phone || "";
    document.getElementById("documentCompanyEmail").value = settings.email || "";
    document.getElementById("documentSignerName").value = settings.signerName || "";
    document.getElementById("documentFooterNote").value = settings.footerNote || "";
    const file = document.getElementById("documentSignatureFile");
    if (file) file.value = "";
    pendingDocumentSignature = undefined;
    renderDocumentSignaturePreview(settings.signature);
}

async function updateDocumentSignatureSelection(input) {
    const file = input?.files?.[0];
    if (!file) return;
    if (!String(file.type || "").startsWith("image/")) {
        input.value = "";
        showDaysheetMessage("Gambar tidak sesuai", "Gunakan file PNG, JPG, atau WebP.", input);
        return;
    }
    pendingDocumentSignature = await readFileAsData(file);
    if (!pendingDocumentSignature) {
        input.value = "";
        showDaysheetMessage("Gambar gagal dibaca", "Pilih kembali gambar tanda tangan.", input);
        return;
    }
    renderDocumentSignaturePreview(pendingDocumentSignature);
}

function removeDocumentSignature() {
    pendingDocumentSignature = null;
    const file = document.getElementById("documentSignatureFile");
    if (file) file.value = "";
    renderDocumentSignaturePreview(null);
}

function saveDocumentSettings(event) {
    event.preventDefault();
    const existing = getDocumentSettings();
    const now = new Date().toISOString();
    const settings = {
        ...existing,
        id: "default",
        address: document.getElementById("documentCompanyAddress")?.value.trim() || "",
        phone: document.getElementById("documentCompanyPhone")?.value.trim() || "",
        email: document.getElementById("documentCompanyEmail")?.value.trim() || "",
        signerName: document.getElementById("documentSignerName")?.value.trim() || "",
        footerNote: document.getElementById("documentFooterNote")?.value.trim() || "",
        signature: pendingDocumentSignature === undefined ? existing.signature : pendingDocumentSignature,
        createdAt: existing.createdAt || now,
        updatedAt: now
    };
    appData.documentSettings = settings;
    pendingDocumentSignature = undefined;
    return Promise.resolve(window.persistDocumentSettings(settings)).then(() => {
        populateDocumentSettingsForm();
        return true;
    });
}

function initializeSettingsAdditionalDropdowns() {
    [
        ["additionalCategoryFilter", "Pilih kategori additional"],
        ["additionalCatalogCategory", "Pilih kategori"]
    ].forEach(([id, placeholder]) => {
        const select = document.getElementById(id);
        if (!select) return;
        select.dataset.searchPlaceholder = placeholder;
        enhanceProjectSelect(select);
        select.closest(".project-custom-select")?.classList.add("settings-custom-select");
    });
    if (!document.body.dataset.additionalUnitOutsideBound) {
        document.addEventListener("click", event => {
            if (!event.target.closest("#additionalCatalogUnitCombobox")) closeAdditionalUnitMenu();
        });
        document.body.dataset.additionalUnitOutsideBound = "true";
    }
}

function initializeSettingsCatalog() {
    seedSettingsCatalogs();
    initializeSettingsAdditionalDropdowns();
}


/* Project additional picker backed by the Settings catalog. */
function getAdditionalRowName(row) {
    const select = row?.querySelector(".additional-catalog-select");
    const catalog = appData.additionalCatalog.find(item => item.id === select?.value);
    if (catalog) return catalog.name;
    return row?.querySelector(".additional-name")?.value.trim() || "";
}

function addProjectAdditionalRow(item = {}) {
    const container = document.getElementById("projectAdditionalContainer");
    if (!container) return;
    const matchedCatalog = item.source === "custom" ? null : (
        appData.additionalCatalog.find(entry => entry.id === item.catalogId)
        || appData.additionalCatalog.find(entry => item.name && entry.name.toLowerCase() === String(item.name).toLowerCase())
    );
    if (!matchedCatalog && item.name) {
        addProjectCustomAdditionalRow(item);
        return;
    }
    const selectedId = matchedCatalog?.id || "";
    const quantity = Number(item.quantity) || 1;
    const pricing = "per_unit";
    const unit = item.unit || matchedCatalog?.unit || "unit";
    const description = item.description != null ? String(item.description) : String(matchedCatalog?.notes || "");
    const unitPrice = Number(item.unitPrice) || Math.round((Number(item.amount) || 0) / quantity) || Number(matchedCatalog?.price) || 0;
    const hasStoredSubtotal = item.amount !== undefined && item.amount !== null;
    const storedSubtotal = Number(item.amount) || 0;
    const hasManualSubtotal = hasStoredSubtotal && storedSubtotal !== unitPrice * quantity;
    const options = appData.additionalCatalog
        .filter(entry => entry.active !== false || entry.id === selectedId)
        .map(entry => `<option value="${escapeHTML(entry.id)}" ${entry.id === selectedId ? "selected" : ""}>${escapeHTML(entry.name)}</option>`)
        .join("");

    const row = document.createElement("div");
    row.className = "additional-row project-additional-row catalog-row";
    row.dataset.pricing = pricing;
    row.dataset.unit = unit;
    if (hasManualSubtotal) {
        row.dataset.subtotalOverride = "true";
        row.classList.add("has-manual-subtotal");
    }
    row.innerHTML = `
        <div class="additional-picker project-row-field"><span>Nama Additional</span>
            <select class="additional-catalog-select" data-searchable="true" data-search-placeholder="Cari additional..." onchange="onProjectAdditionalCatalogChange(this)" required>
                <option value="">Pilih additional dari katalog</option>${options}
            </select>
        </div>
        <div class="project-row-field"><span>Qty</span><label class="additional-quantity-field"><input class="additional-quantity" type="number" min="0.01" step="0.01" value="${quantity}" oninput="recalculateProjectAdditionalRow(this.closest('.project-additional-row'), true)"><small class="additional-unit-label">${escapeHTML(unit)}</small></label></div>
        <div class="project-row-field"><span>Harga Satuan</span><div class="currency-input"><span>Rp</span><input class="additional-unit-price" type="text" inputmode="numeric" value="${unitPrice ? unitPrice.toLocaleString("id-ID") : ""}" placeholder="Harga satuan" oninput="formatCurrencyInput(event); recalculateProjectAdditionalRow(this.closest('.project-additional-row'), true)"></div></div>
        <div class="project-row-field"><span>Subtotal</span><div class="currency-input additional-subtotal"><span>Rp</span><input class="additional-price" type="text" inputmode="numeric" value="${hasStoredSubtotal ? storedSubtotal.toLocaleString("id-ID") : "0"}" placeholder="Subtotal" oninput="onProjectAdditionalSubtotalInput(this)" aria-label="Subtotal additional" required></div></div>
        <button type="button" class="action-button delete project-row-delete" onclick="removeProjectAdditionalRow(this)">Hapus</button>
        <label class="project-row-field project-additional-description"><span>Deskripsi Additional</span><textarea class="additional-description" rows="2" placeholder="Tuliskan rincian additional untuk invoice">${escapeHTML(description)}</textarea></label>`;
    container.appendChild(row);
    enhanceProjectSelect(row.querySelector(".additional-catalog-select"));
    updateProjectAdditionalRow(row, false);
}

function addProjectCustomAdditionalRow(item = {}) {
    const container = document.getElementById("projectAdditionalContainer");
    if (!container) return;
    const pricing = "per_unit";
    const quantity = Number(item.quantity) || 1;
    const unit = item.unit || "unit";
    const description = item.description == null ? "" : String(item.description);
    const unitPrice = Number(item.unitPrice) || Math.round((Number(item.amount) || 0) / quantity) || 0;
    const hasStoredSubtotal = item.amount !== undefined && item.amount !== null;
    const storedSubtotal = Number(item.amount) || 0;
    const hasManualSubtotal = hasStoredSubtotal && storedSubtotal !== unitPrice * quantity;
    const row = document.createElement("div");
    row.className = "additional-row project-additional-row custom-row";
    row.dataset.pricing = pricing;
    row.dataset.unit = unit;
    if (hasManualSubtotal) {
        row.dataset.subtotalOverride = "true";
        row.classList.add("has-manual-subtotal");
    }
    row.innerHTML = `
        <label class="project-row-field"><span>Nama Additional Manual</span><input class="additional-name" type="text" value="${escapeHTML(item.name || "")}" placeholder="Tulis nama additional" oninput="updateProjectIncludes()" required></label>
        <label class="project-row-field"><span>Satuan</span><div class="editable-unit-select project-additional-unit-combobox"><input class="additional-unit-input project-additional-unit-input" type="text" value="${escapeHTML(unit)}" placeholder="Pilih atau ketik satuan" required autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" onfocus="openVendorUnitMenu(this)" oninput="updateProjectCustomAdditionalUnit(this); filterVendorUnitOptions(this)" onkeydown="handleVendorUnitKeydown(event, this)"><button class="editable-unit-toggle" type="button" aria-label="Buka pilihan satuan" onclick="toggleVendorUnitMenu(event, this)"><i aria-hidden="true"></i></button><div class="editable-unit-menu project-additional-unit-menu" role="listbox"></div></div></label>
        <div class="project-row-field"><span>Qty</span><input class="additional-quantity" type="number" min="0.01" step="0.01" value="${quantity}" oninput="recalculateProjectAdditionalRow(this.closest('.project-additional-row'), true)"></div>
        <div class="project-row-field"><span>Harga Satuan</span><div class="currency-input"><span>Rp</span><input class="additional-unit-price" type="text" inputmode="numeric" value="${unitPrice ? unitPrice.toLocaleString("id-ID") : ""}" placeholder="Harga satuan" oninput="formatCurrencyInput(event); recalculateProjectAdditionalRow(this.closest('.project-additional-row'), true)" required></div></div>
        <div class="project-row-field"><span>Subtotal</span><div class="currency-input additional-subtotal"><span>Rp</span><input class="additional-price" type="text" inputmode="numeric" value="${hasStoredSubtotal ? storedSubtotal.toLocaleString("id-ID") : "0"}" placeholder="Subtotal" oninput="onProjectAdditionalSubtotalInput(this)" aria-label="Subtotal additional manual" required></div></div>
        <button type="button" class="action-button delete project-row-delete" onclick="removeProjectAdditionalRow(this)">Hapus</button>
        <label class="project-row-field project-additional-description"><span>Deskripsi Additional</span><textarea class="additional-description" rows="2" placeholder="Tuliskan rincian additional untuk invoice">${escapeHTML(description)}</textarea></label>`;
    container.appendChild(row);
    renderVendorUnitOptions(row.querySelector(".project-additional-unit-input"));
    recalculateProjectAdditionalRow(row);
}

function updateProjectCustomAdditionalUnit(input) {
    const row = input.closest(".project-additional-row");
    if (!row) return;
    row.dataset.unit = input.value.trim() || "unit";
    updateProjectIncludes();
}

function onProjectAdditionalCatalogChange(select) {
    const row = select.closest(".project-additional-row");
    if (!row) return;
    updateProjectAdditionalRow(row, true);
}

function updateProjectAdditionalRow(row, resetPrice) {
    const select = row.querySelector(".additional-catalog-select");
    const quantityInput = row.querySelector(".additional-quantity");
    const unitLabel = row.querySelector(".additional-unit-label");
    const unitPriceInput = row.querySelector(".additional-unit-price");
    const descriptionInput = row.querySelector(".additional-description");
    const catalog = appData.additionalCatalog.find(item => item.id === select?.value);
    row.dataset.pricing = "per_unit";
    row.dataset.unit = catalog?.unit || "unit";
    quantityInput.disabled = false;
    if (!Number(quantityInput.value)) quantityInput.value = 1;
    unitLabel.textContent = row.dataset.unit;
    if (resetPrice) {
        unitPriceInput.value = catalog?.price ? Number(catalog.price).toLocaleString("id-ID") : "";
        if (descriptionInput) descriptionInput.value = catalog?.notes || "";
    }
    unitPriceInput.placeholder = "Harga satuan";
    recalculateProjectAdditionalRow(row, resetPrice);
}

function recalculateProjectAdditionalRow(row, resetOverride = false) {
    if (!row) return;
    if (resetOverride) {
        delete row.dataset.subtotalOverride;
        row.classList.remove("has-manual-subtotal");
    }
    if (row.dataset.subtotalOverride === "true") {
        calculateProjectModalTotal();
        return;
    }
    const quantity = Math.max(Number(row.querySelector(".additional-quantity")?.value) || 0, 0);
    const unitPrice = parseRupiah(row.querySelector(".additional-unit-price")?.value);
    const subtotal = unitPrice * quantity;
    const subtotalInput = row.querySelector(".additional-price");
    if (subtotalInput) subtotalInput.value = Number(subtotal || 0).toLocaleString("id-ID");
    calculateProjectModalTotal();
}

function onProjectAdditionalSubtotalInput(input) {
    const row = input?.closest(".project-additional-row");
    if (!row) return;
    formatCurrencyInput({ target: input });
    row.dataset.subtotalOverride = "true";
    row.classList.add("has-manual-subtotal");
    calculateProjectModalTotal();
}

function removeProjectAdditionalRow(button) {
    button.closest(".project-additional-row")?.remove();
    calculateProjectModalTotal();
}

function collectProjectAdditionals() {
    return [...document.querySelectorAll(".project-additional-row")].map(row => {
        const select = row.querySelector(".additional-catalog-select");
        const catalog = appData.additionalCatalog.find(item => item.id === select?.value);
        return {
            catalogId: catalog?.id || "",
            source: catalog ? "catalog" : "custom",
            name: getAdditionalRowName(row),
            category: catalog?.category || "Custom",
            quantity: Number(row.querySelector(".additional-quantity")?.value) || 1,
            unit: catalog?.unit || row.querySelector(".additional-unit-input")?.value.trim() || row.dataset.unit || "unit",
            pricing: "per_unit",
            unitPrice: parseRupiah(row.querySelector(".additional-unit-price")?.value),
            amount: parseRupiah(row.querySelector(".additional-price")?.value),
            description: row.querySelector(".additional-description")?.value.trim() || ""
        };
    }).filter(item => item.name);
}

function updateProjectIncludes() {
    const packageSections = [...document.querySelectorAll(".project-package-row")].map(row => {
        const select = row.querySelector(".project-package-select");
        const item = appData.packages.find(packageItem => packageItem.id === select?.value);
        if (!item) return "";
        const hasCatering = item.type === "all_inclusive" || item.type === "without_venue";
        const portions = hasCatering ? Number(row.querySelector(".project-package-portions")?.value) || 0 : 0;
        const sourceServices = Array.isArray(row._includeSnapshotLines)
            ? row._includeSnapshotLines
            : (Array.isArray(item.services) ? item.services : []);
        const services = sourceServices
            .map(cleanProjectPackageIncludeLine)
            .filter(service => service
                && !isPackageCateringService(service)
                && !/^(venue|kategori paket)\s*:/i.test(service));
        const optionSelect = row.querySelector(".project-package-option-select");
        const config = getProjectPackageOptionConfig(item);
        const option = config?.items?.[optionSelect?.value === "" ? -1 : Number(optionSelect?.value)];
        const details = [
            option ? `${config.label}: ${option.name}` : "",
            portions ? `Catering: ${portions.toLocaleString("id-ID")} porsi` : "",
            ...services
        ].filter(Boolean);
        return [`Paket ${item.name}`, ...details.map((detail, index) => `${index + 1}. ${detail}`)].join("\n");
    }).filter(Boolean);

    const decorationSections = [...document.querySelectorAll(".project-decoration-row")].map(row => {
        const select = row.querySelector(".project-decoration-select");
        const decoration = appData.decorations.find(item => item.id === select?.value);
        if (!decoration) return "";
        const items = Array.isArray(decoration.items) ? decoration.items.filter(Boolean) : [];
        const details = [decoration.width ? `Ukuran pelaminan: ${decoration.width}` : "", ...items].filter(Boolean);
        return [decoration.name, ...details.map((detail, index) => `${index + 1}. ${detail}`)].join("\n");
    }).filter(Boolean);

    const additionalLines = [...document.querySelectorAll(".project-additional-row")].map(row => {
        const name = getAdditionalRowName(row);
        if (!name) return "";
        const quantity = row.dataset.pricing === "fixed" ? 1 : Number(row.querySelector(".additional-quantity")?.value) || 1;
        const suffix = row.dataset.pricing === "fixed" ? "" : ` - ${quantity} ${row.dataset.unit || "unit"}`;
        return `${name}${suffix}`;
    }).filter(Boolean).map((line, index) => `${index + 1}. ${line}`);

    const packageField = document.getElementById("projectPackageIncludes");
    const decorationField = document.getElementById("projectDecorationIncludes");
    const additionalField = document.getElementById("projectAdditionalIncludes");
    if (packageField) packageField.value = packageSections.join("\n\n");
    if (decorationField) decorationField.value = decorationSections.join("\n\n");
    if (additionalField) additionalField.value = additionalLines.join("\n");
}


/* =========================================================
   SCHEDULE DAY DETAILS + TWO-WAY CHECKLIST STATUS
========================================================= */

let selectedScheduleDay = "";
let selectedScheduleId = "";
let scheduleStatusFilter = "all";

function getScheduleDateLabel(dateKey) {
    const [year, month, day] = String(dateKey || "").split("-").map(Number);
    if (!year || !month || !day) return "Tanggal belum dipilih";
    return new Date(year, month - 1, day).toLocaleDateString("id-ID", {
        weekday: "long", day: "numeric", month: "long", year: "numeric"
    });
}

function getScheduleCategoryClass(category) {
    const normalized = String(category || "lainnya").toLowerCase();
    if (normalized.includes("acara")) return "acara";
    if (normalized.includes("meeting")) return "meeting";
    return ["survey", "fitting", "vendor", "dekorasi"].includes(normalized) ? normalized : "lainnya";
}

function getSchedulesForSelectedDay() {
    return getAllSchedules()
        .filter(item => item.date === selectedScheduleDay && (selectedScheduleId ? item.id === selectedScheduleId : scheduleMatchesActiveFilters(item, false)))
        .sort((a, b) => `${a.title || ""}`.localeCompare(`${b.title || ""}`));
}

function openScheduleDay(dateKey) {
    selectedScheduleDay = dateKey || getLocalDateKey();
    selectedScheduleId = "";
    renderScheduleDay();
    document.getElementById("scheduleDayModal")?.classList.add("show");
}

function openScheduleDetail(scheduleId, dateKey = "") {
    const item = getAllSchedules().find(entry => entry.id === scheduleId);
    if (!item) return;
    selectedScheduleDay = dateKey || item.date;
    selectedScheduleId = item.id;
    renderScheduleDay();
    document.getElementById("scheduleDayModal")?.classList.add("show");
}

function closeScheduleDay() {
    document.getElementById("scheduleDayModal")?.classList.remove("show");
}

function openScheduleForSelectedDay() {
    const dateKey = selectedScheduleDay || getLocalDateKey();
    closeScheduleDay();
    openScheduleModal(null, dateKey);
}

function openScheduleFromDay(scheduleId) {
    closeScheduleDay();
    openScheduleModal(scheduleId);
}

function renderScheduleDay() {
    const title = document.getElementById("scheduleDayTitle");
    const subtitle = document.getElementById("scheduleDaySubtitle");
    const content = document.getElementById("scheduleDayContent");
    const empty = document.getElementById("scheduleDayEmpty");
    const eyebrow = document.getElementById("scheduleDayEyebrow");
    const addButton = document.getElementById("scheduleDayAddButton");
    if (!content || !empty) return;
    const items = getSchedulesForSelectedDay();
    const completed = items.filter(item => item.completed).length;
    if (selectedScheduleId && items[0]) {
        if (eyebrow) eyebrow.textContent = "DETAIL KEGIATAN";
        if (title) title.textContent = items[0].title || "Detail Kegiatan";
        if (subtitle) subtitle.textContent = getScheduleDateLabel(selectedScheduleDay);
        if (addButton) addButton.hidden = true;
    } else {
        if (eyebrow) eyebrow.textContent = "AGENDA HARIAN";
        if (title) title.textContent = getScheduleDateLabel(selectedScheduleDay);
        if (subtitle) subtitle.textContent = `${items.length} agenda \u00b7 ${completed} selesai`;
        if (addButton) addButton.hidden = false;
    }

    content.innerHTML = items.map(item => {
        const project = appData.projects.find(entry => entry.id === item.projectId);
        const client = project ? appData.clients.find(entry => entry.id === project.clientId) : null;
        const statusClass = item.completed ? "is-completed" : "is-pending";
        const statusText = item.completed ? "Sudah selesai" : "Belum selesai";
        const category = item.source === "project" ? "Acara Proyek" : (item.category || "Lainnya");
        const venueValue = item.source === "project" ? (item.venue || getProjectScheduleVenue(project)) : "";
        const locationValue = item.location || project?.location || "Belum ditentukan";
        const locationLink = item.locationMapsUrl ? `<a class="project-location-table-link" href="${escapeHTML(item.locationMapsUrl)}" target="_blank" rel="noopener noreferrer">Buka di Google Maps</a>` : "";
        const placeDetails = item.source === "project"
            ? `<div><span>Venue</span><strong>${escapeHTML(venueValue)}</strong></div><div><span>Lokasi</span><strong>${escapeHTML(locationValue)}</strong>${locationLink}</div>`
            : `<div><span>Lokasi</span><strong>${escapeHTML(locationValue)}</strong>${locationLink}</div>`;
        return `<article class="schedule-day-card ${statusClass}">
            <div class="schedule-day-card-head">
                <div class="schedule-day-title"><span class="schedule-category-pill ${getScheduleCategoryClass(item.category)}">${escapeHTML(category)}</span><h4>${escapeHTML(item.title || "Tanpa judul")}</h4></div>
                ${item.source === "manual" ? `<label class="schedule-complete-control"><input type="checkbox" ${item.completed ? "checked" : ""} onchange="toggleScheduleChecklist('${item.id}', this.checked)"><span>${statusText}</span></label>` : `<span class="status-badge ${item.completed ? "lunas" : "belum"}">${statusText}</span>`}
            </div>
            <div class="schedule-detail-grid">
                <div class="schedule-detail-project"><span>Proyek terkait</span><strong>${escapeHTML(project?.name || "Agenda umum")}</strong>${client?.name ? `<small>${escapeHTML(client.name)}</small>` : ""}</div>
                <div><span>Kategori</span><strong>${escapeHTML(category)}</strong></div>
                ${placeDetails}
                <div class="schedule-detail-notes"><span>Catatan tambahan</span><p>${escapeHTML(item.notes || "Tidak ada catatan tambahan.")}</p></div>
            </div>
            <div class="schedule-day-card-actions">
                ${project ? `<button class="secondary-button btn-small" type="button" onclick="closeScheduleDay(); openProjectModal('${project.id}')">Buka Proyek</button>` : ""}
                ${item.source === "manual" ? `<button class="secondary-button btn-small" type="button" onclick="openScheduleFromDay('${item.id}')">Edit Agenda</button><button class="action-button delete" type="button" onclick="deleteSchedule('${item.id}')">Hapus</button>` : `<small>Status agenda Hari H mengikuti status proyek.</small>`}
            </div>
        </article>`;
    }).join("");
    empty.style.display = items.length ? "none" : "flex";
}

function openScheduleModal(scheduleId = null, presetDate = "") {
    const form = document.getElementById("scheduleForm");
    if (!form) return;
    form.reset();
    const schedule = scheduleId ? appData.schedules.find(item => item.id === scheduleId) : null;
    document.getElementById("scheduleId").value = schedule?.id || "";
    updateScheduleProjectDropdown(schedule?.projectId || "");
    document.getElementById("scheduleTitle").value = schedule?.title || "";
    document.getElementById("scheduleDate").value = schedule?.date || presetDate || getLocalDateKey();
    document.getElementById("scheduleCategory").value = schedule?.category || "Lainnya";
    enhanceProjectSelect(document.getElementById("scheduleCategory"));
    syncProjectSelect(document.getElementById("scheduleCategory"));
    document.getElementById("scheduleLocation").value = schedule?.location || "";
    document.getElementById("scheduleLocationLatitude").value = schedule?.locationLatitude ?? "";
    document.getElementById("scheduleLocationLongitude").value = schedule?.locationLongitude ?? "";
    document.getElementById("scheduleLocationPlaceId").value = schedule?.locationPlaceId || "";
    document.getElementById("scheduleLocationMapsUrl").value = schedule?.locationLatitude != null && schedule?.locationLongitude != null && Number.isFinite(Number(schedule.locationLatitude)) && Number.isFinite(Number(schedule.locationLongitude))
        ? buildGoogleMapsPointUrl(schedule.locationLatitude, schedule.locationLongitude)
        : "";
    updateScheduleLocationResult();
    document.getElementById("scheduleNotes").value = schedule?.notes || "";
    document.getElementById("scheduleModalTitle").textContent = schedule ? "Edit Jadwal" : "Tambah Jadwal";
    document.getElementById("scheduleModal")?.classList.add("show");
}

function saveSchedule(event) {
    event.preventDefault();
    const id = document.getElementById("scheduleId").value;
    const old = appData.schedules.find(item => item.id === id);
    const data = {
        id: id || `SCH-${Date.now().toString(36)}`.toUpperCase(),
        title: document.getElementById("scheduleTitle").value.trim(),
        projectId: document.getElementById("scheduleProject").value,
        date: document.getElementById("scheduleDate").value,
        time: "",
        category: document.getElementById("scheduleCategory").value,
        location: document.getElementById("scheduleLocation").value.trim(),
        locationLatitude: document.getElementById("scheduleLocationLatitude").value === "" ? null : Number(document.getElementById("scheduleLocationLatitude").value),
        locationLongitude: document.getElementById("scheduleLocationLongitude").value === "" ? null : Number(document.getElementById("scheduleLocationLongitude").value),
        locationPlaceId: document.getElementById("scheduleLocationPlaceId").value,
        locationMapsUrl: document.getElementById("scheduleLocationLatitude").value !== "" && document.getElementById("scheduleLocationLongitude").value !== ""
            ? buildGoogleMapsPointUrl(document.getElementById("scheduleLocationLatitude").value, document.getElementById("scheduleLocationLongitude").value)
            : "",
        notes: document.getElementById("scheduleNotes").value.trim(),
        completed: Boolean(old?.completed),
        completedAt: old?.completedAt || "",
        createdAt: old?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    const index = appData.schedules.findIndex(item => item.id === id);
    if (index >= 0) appData.schedules[index] = data; else appData.schedules.push(data);
    const savePromise = window.saveSchedules(appData.schedules);
    closeScheduleModal();
    renderScheduleViews();
    renderChecklists();
    renderUpcomingSchedules();
    if (selectedScheduleDay === data.date && document.getElementById("scheduleDayModal")?.classList.contains("show")) renderScheduleDay();
    return savePromise;
}

function deleteSchedule(id) {
    const item = appData.schedules.find(schedule => schedule.id === id);
    if (!item || !confirm(`Hapus jadwal "${item.title}"?`)) return;
    appData.schedules = appData.schedules.filter(schedule => schedule.id !== id);
    window.saveSchedules(appData.schedules);
    renderScheduleViews();
    renderChecklists();
    renderUpcomingSchedules();
    if (selectedScheduleId === id) {
        closeScheduleDay();
        selectedScheduleId = "";
    } else if (selectedScheduleDay) renderScheduleDay();
}

function toggleScheduleChecklist(id, checked) {
    const schedule = appData.schedules.find(item => item.id === id);
    if (!schedule) return;
    schedule.completed = Boolean(checked);
    schedule.completedAt = checked ? new Date().toISOString() : "";
    schedule.updatedAt = new Date().toISOString();
    window.saveSchedules(appData.schedules);
    renderChecklists();
    renderScheduleViews();
    renderUpcomingSchedules();
    if (selectedScheduleDay && document.getElementById("scheduleDayModal")?.classList.contains("show")) renderScheduleDay();
    showAppToast(checked ? "Agenda selesai" : "Agenda dibuka kembali", `Status \u201c${schedule.title}\u201d sudah sinkron di Jadwal dan Checklist.`, checked ? "success" : "info");
}

function renderCalendar() {
    const grid = document.getElementById("calendarDays");
    const title = document.getElementById("calendarMonthTitle");
    if (!grid) return;
    const year = calendarCursor.getFullYear();
    const month = calendarCursor.getMonth();
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(year, month, 1 - offset);
    const schedules = getFilteredSchedules();
    if (title) title.textContent = calendarCursor.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    const now = new Date();
    document.getElementById("btnCalendarToday")?.classList.toggle("active-period", year === now.getFullYear() && month === now.getMonth());

    grid.innerHTML = Array.from({ length: 42 }, (_, index) => {
        const date = new Date(start);
        date.setDate(start.getDate() + index);
        const key = getLocalDateKey(date);
        const events = schedules.filter(item => item.date === key);
        const completedCount = events.filter(item => item.completed).length;
        return `<div class="calendar-day ${date.getMonth() !== month ? "other-month" : ""} ${key === getLocalDateKey() ? "today" : ""} ${events.length ? "has-events" : ""}" role="button" tabindex="0" aria-label="${escapeHTML(getScheduleDateLabel(key))}, ${events.length} agenda" onclick="openScheduleDay('${key}')" onkeydown="if(event.key === 'Enter' || event.key === ' '){ event.preventDefault(); openScheduleDay('${key}'); }">
            <div class="calendar-day-header"><span class="calendar-day-number">${date.getDate()}</span>${events.length ? `<span class="calendar-day-progress">${completedCount}/${events.length}</span>` : ""}</div>
            <div class="calendar-events">${events.slice(0, 3).map(item => `<button class="calendar-event ${item.source} ${item.completed ? "is-completed" : "is-pending"} category-${getScheduleCategoryClass(item.category)}" type="button" onclick="event.stopPropagation(); openScheduleDetail('${item.id}', '${key}')"><i aria-hidden="true"></i>${escapeHTML(item.title)}</button>`).join("")}</div>
            ${events.length > 3 ? `<span class="calendar-more">+${events.length - 3} agenda lainnya</span>` : ""}
        </div>`;
    }).join("");
}

function renderSchedulesList() {
    const body = document.getElementById("schedulesTableBody");
    const empty = document.getElementById("schedulesEmpty");
    if (!body) return;
    const schedules = getFilteredSchedules().sort((a, b) => `${a.date}${a.title}`.localeCompare(`${b.date}${b.title}`));
    body.innerHTML = schedules.map(item => {
        const project = appData.projects.find(entry => entry.id === item.projectId);
        const category = item.source === "project" ? "Acara Proyek" : (item.category || "Agenda");
        const place = item.source === "project" ? (item.venue || getProjectScheduleVenue(project)) : (item.location || "-");
        const location = item.location || project?.location || "Belum ditentukan";
        const locationUrl = item.locationMapsUrl || (project?.locationLatitude != null && project?.locationLongitude != null
            ? buildGoogleMapsPointUrl(project.locationLatitude, project.locationLongitude)
            : "");
        const locationLink = locationUrl ? `<a class="project-location-table-link" href="${escapeHTML(locationUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">Buka Peta</a>` : "";
        return `<tr class="${item.completed ? "schedule-row-completed" : "schedule-row-pending"}">
            <td>${formatDate(item.date)}</td>
            <td><strong>${escapeHTML(item.title)}</strong>${item.notes ? `<span class="client-sub">${escapeHTML(item.notes)}</span>` : ""}</td>
            <td>${escapeHTML(project?.name || "Agenda umum")}</td>
            <td><span class="schedule-category-pill ${getScheduleCategoryClass(item.category)}">${escapeHTML(category)}</span></td>
            <td>${item.source === "project" ? `<strong>Venue:</strong> ${escapeHTML(place)}<span class="client-sub"><strong>Lokasi:</strong> ${escapeHTML(location)}</span>${locationLink}` : `${escapeHTML(place)}${locationLink}`}</td>
            <td>${item.source === "manual" ? `<label class="schedule-inline-check"><input type="checkbox" ${item.completed ? "checked" : ""} onchange="toggleScheduleChecklist('${item.id}', this.checked)"><span>${item.completed ? "Selesai" : "Tandai selesai"}</span></label>` : '<span class="client-sub">Mengikuti proyek</span>'}</td>
            <td><span class="status-badge ${item.completed ? "lunas" : "belum"}">${item.completed ? "Selesai" : "Belum selesai"}</span></td>
            <td><div class="table-actions"><button class="action-button" type="button" onclick="openScheduleDetail('${item.id}', '${item.date}')">Detail</button>${item.source === "manual" ? `<button class="action-button" type="button" onclick="openScheduleModal('${item.id}')">Edit</button><button class="action-button delete" type="button" onclick="deleteSchedule('${item.id}')">Hapus</button>` : `<button class="action-button" type="button" onclick="openProjectModal('${item.projectId}')">Proyek</button>`}</div></td>
        </tr>`;
    }).join("");
    const periodLabel = calendarCursor.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    document.getElementById("scheduleListPeriod").textContent = periodLabel;
    document.getElementById("scheduleListCount").textContent = `${schedules.length} agenda`;
    const searchResult = document.getElementById("scheduleSearchResult");
    const clearSearch = document.getElementById("clearScheduleSearch");
    const hasSearch = Boolean(document.getElementById("scheduleSearch")?.value.trim());
    if (searchResult) searchResult.textContent = `${schedules.length} agenda bulan ini${hasSearch ? " ditemukan" : ""}`;
    if (clearSearch) clearSearch.hidden = !hasSearch;
    if (empty) {
        empty.style.display = schedules.length ? "none" : "flex";
        const emptyText = empty.querySelector("span");
        if (emptyText) emptyText.textContent = hasSearch ? "Coba gunakan kata kunci yang berbeda." : `Tidak ada agenda pada ${periodLabel}.`;
        const emptyTitle = empty.querySelector("strong");
        if (emptyTitle) emptyTitle.textContent = hasSearch ? "Jadwal tidak ditemukan" : "Belum ada jadwal";
    }
}

function renderChecklists() {
    updateScheduleFilters();
    const container = document.getElementById("checklistCardsContainer");
    const empty = document.getElementById("checklistsEmpty");
    const pagination = document.getElementById("checklistPagination");
    if (!container) return;
    const projectId = document.getElementById("checklistProjectFilter")?.value || "";
    const type = document.getElementById("checklistTypeFilter")?.value || "all";
    const search = (document.getElementById("checklistSearch")?.value || "").trim().toLowerCase();
    const dateFrom = document.getElementById("checklistDateFrom")?.value || "";
    const dateTo = document.getElementById("checklistDateTo")?.value || "";
    const items = appData.schedules
        .filter(item => {
            const isProjectAgenda = Boolean(item.projectId) || item.source === "project";
            const typeMatches = type === "all" || (type === "project" ? isProjectAgenda : !isProjectAgenda);
            const statusMatches = checklistStatusFilter === "all" || (checklistStatusFilter === "completed") === Boolean(item.completed);
            const dateMatches = isDateWithinRange(item.date, dateFrom, dateTo);
            return typeMatches && statusMatches && dateMatches && (!projectId || item.projectId === projectId) && (!search || scheduleMatchesSearch(item, search));
        })
        .sort((a, b) => {
            const dateOrder = compareRecordsByDate(a, b, item => item.date, checklistSortDirection);
            return dateOrder || String(a.title || "").localeCompare(String(b.title || ""), "id-ID");
        });
    const totalPages = Math.max(1, Math.ceil(items.length / checklistRowsPerPage));
    checklistCurrentPage = Math.min(Math.max(checklistCurrentPage, 1), totalPages);
    const firstIndex = (checklistCurrentPage - 1) * checklistRowsPerPage;
    const visibleItems = items.slice(firstIndex, firstIndex + checklistRowsPerPage);
    const sortButton = document.getElementById("checklistDateSortButton");
    if (sortButton) {
        sortButton.dataset.direction = checklistSortDirection;
        sortButton.setAttribute("aria-label", `Urutkan tanggal ${checklistSortDirection === "asc" ? "terlama ke terbaru" : "terbaru ke terlama"}`);
    }
    container.innerHTML = visibleItems.map(item => {
        const project = appData.projects.find(entry => entry.id === item.projectId);
        return `<article class="checklist-card ${item.completed ? "is-completed" : "is-pending"}">
            <div class="checklist-card-header"><div class="checklist-card-title"><span class="schedule-category-pill ${getScheduleCategoryClass(item.category)}">${escapeHTML(item.category || "Lainnya")}</span><h4>${escapeHTML(item.title)}</h4><span>${formatDate(item.date)} \u00b7 ${escapeHTML(project?.name || "Agenda umum")}</span></div><div class="checklist-card-actions"><span class="status-badge ${item.completed ? "lunas" : "belum"}">${item.completed ? "Selesai" : "Belum selesai"}</span><button type="button" class="checklist-delete-button" onclick="deleteSchedule('${item.id}')">Hapus</button></div></div>
            <label class="checklist-task-item ${item.completed ? "completed" : ""}"><input type="checkbox" ${item.completed ? "checked" : ""} onchange="toggleScheduleChecklist('${item.id}', this.checked)"><span class="checklist-task-title">${item.completed ? "Sudah dikerjakan" : "Tandai agenda ini sudah selesai"}</span></label>
            <div class="checklist-card-meta"><span>Lokasi: <strong>${escapeHTML(item.location || "Belum ditentukan")}</strong></span>${item.notes ? `<span>Catatan: <strong>${escapeHTML(item.notes)}</strong></span>` : ""}</div>
            <button class="secondary-button btn-small checklist-calendar-link" type="button" onclick="openScheduleDetail('${item.id}', '${item.date}')">Lihat detail di Jadwal</button>
        </article>`;
    }).join("");
    const total = appData.schedules.length;
    const done = appData.schedules.filter(item => item.completed).length;
    const percent = total ? Math.round(done / total * 100) : 0;
    document.getElementById("checklistOverviewSubtitle").textContent = `${done} dari ${total} agenda selesai`;
    document.getElementById("checklistOverviewPercent").textContent = `${percent}%`;
    document.getElementById("checklistProgressBar").style.width = `${percent}%`;
    const searchResult = document.getElementById("checklistSearchResult");
    const clearSearch = document.getElementById("clearChecklistSearch");
    if (searchResult) searchResult.textContent = `${items.length} agenda${search ? " ditemukan" : ""}`;
    if (clearSearch) clearSearch.hidden = !search;
    if (empty) {
        empty.style.display = items.length ? "none" : "flex";
        const emptyTitle = empty.querySelector("strong");
        const emptyText = empty.querySelector("span");
        const hasActiveFilter = Boolean(search || projectId || type !== "all" || checklistStatusFilter !== "all" || dateFrom || dateTo);
        if (emptyTitle) emptyTitle.textContent = hasActiveFilter ? "Checklist tidak ditemukan" : "Belum ada checklist";
        if (emptyText) emptyText.textContent = hasActiveFilter ? "Coba ubah pencarian atau filter yang dipilih." : "Checklist dibuat otomatis dari setiap agenda yang ditambahkan di menu Jadwal.";
    }
    if (!items.length) {
        if (pagination) pagination.hidden = true;
    } else {
        renderChecklistPagination(items.length);
    }
}

function handleChecklistDateFilterChange() {
    checklistCurrentPage = 1;
    checklistPageWindowStart = 1;
    renderChecklists();
}

function resetChecklistDateFilters() {
    const dateFrom = document.getElementById("checklistDateFrom");
    const dateTo = document.getElementById("checklistDateTo");
    if (dateFrom) dateFrom.value = "";
    if (dateTo) dateTo.value = "";
    handleChecklistDateFilterChange();
}

function toggleChecklistDateSort() {
    checklistSortDirection = checklistSortDirection === "asc" ? "desc" : "asc";
    checklistCurrentPage = 1;
    checklistPageWindowStart = 1;
    renderChecklists();
}

function setChecklistRowsPerPage(value) {
    checklistRowsPerPage = Number(value) === 8 ? 8 : 16;
    checklistCurrentPage = 1;
    checklistPageWindowStart = 1;
    const output = document.getElementById("checklistRowsPerPageValue");
    if (output) output.textContent = checklistRowsPerPage;
    document.querySelectorAll("#checklistPageSizeOptions [role='option']").forEach(option => {
        const active = Number(option.dataset.value) === checklistRowsPerPage;
        option.classList.toggle("active", active);
        option.setAttribute("aria-selected", String(active));
    });
    closeChecklistRowsMenu();
    renderChecklists();
}

function chooseChecklistRowsPerPage(value) {
    setChecklistRowsPerPage(value);
}

function toggleChecklistRowsMenu(event) {
    event?.stopPropagation();
    const dropdown = document.getElementById("checklistPageSizeDropdown");
    const trigger = document.getElementById("checklistPageSizeTrigger");
    if (!dropdown || !trigger) return;
    const open = dropdown.classList.toggle("show");
    trigger.setAttribute("aria-expanded", String(open));
}

function closeChecklistRowsMenu() {
    document.getElementById("checklistPageSizeDropdown")?.classList.remove("show");
    document.getElementById("checklistPageSizeTrigger")?.setAttribute("aria-expanded", "false");
}

function updateChecklistPageWindow(page, totalPages) {
    const windowSize = 3;
    if (totalPages <= 5 || page <= windowSize) checklistPageWindowStart = 1;
    else if (page >= totalPages - windowSize + 1) checklistPageWindowStart = Math.max(1, totalPages - windowSize + 1);
    else checklistPageWindowStart = Math.floor((page - 1) / windowSize) * windowSize + 1;
}

function changeChecklistPage(direction) {
    const totalItems = getFilteredChecklistCount();
    const totalPages = Math.max(1, Math.ceil(totalItems / checklistRowsPerPage));
    checklistCurrentPage = Math.min(totalPages, Math.max(1, checklistCurrentPage + Number(direction)));
    updateChecklistPageWindow(checklistCurrentPage, totalPages);
    renderChecklists();
}

function goToChecklistPage(page) {
    const totalItems = getFilteredChecklistCount();
    const totalPages = Math.max(1, Math.ceil(totalItems / checklistRowsPerPage));
    checklistCurrentPage = Math.min(totalPages, Math.max(1, Number(page) || 1));
    updateChecklistPageWindow(checklistCurrentPage, totalPages);
    renderChecklists();
}

function shiftChecklistPageWindow(direction) {
    const totalItems = getFilteredChecklistCount();
    const totalPages = Math.max(1, Math.ceil(totalItems / checklistRowsPerPage));
    const windowSize = 3;
    const lastWindowStart = Math.max(1, totalPages - windowSize + 1);
    checklistPageWindowStart = Math.min(lastWindowStart, Math.max(1, checklistPageWindowStart + (Number(direction) * windowSize)));
    checklistCurrentPage = checklistPageWindowStart;
    renderChecklists();
}

function getFilteredChecklistCount() {
    const projectId = document.getElementById("checklistProjectFilter")?.value || "";
    const type = document.getElementById("checklistTypeFilter")?.value || "all";
    const search = (document.getElementById("checklistSearch")?.value || "").trim().toLowerCase();
    const dateFrom = document.getElementById("checklistDateFrom")?.value || "";
    const dateTo = document.getElementById("checklistDateTo")?.value || "";
    return appData.schedules.filter(item => {
        const isProjectAgenda = Boolean(item.projectId) || item.source === "project";
        const typeMatches = type === "all" || (type === "project" ? isProjectAgenda : !isProjectAgenda);
        const statusMatches = checklistStatusFilter === "all" || (checklistStatusFilter === "completed") === Boolean(item.completed);
        return typeMatches
            && statusMatches
            && isDateWithinRange(item.date, dateFrom, dateTo)
            && (!projectId || item.projectId === projectId)
            && (!search || scheduleMatchesSearch(item, search));
    }).length;
}

function renderChecklistPagination(totalItems) {
    const pagination = document.getElementById("checklistPagination");
    const buttons = document.getElementById("checklistPageButtons");
    const summary = document.getElementById("checklistPageSummary");
    const previous = document.getElementById("checklistPrevPage");
    const next = document.getElementById("checklistNextPage");
    if (!pagination || !buttons || !summary || !previous || !next) return;
    const totalPages = Math.max(1, Math.ceil(totalItems / checklistRowsPerPage));
    updateChecklistPageWindow(checklistCurrentPage, totalPages);
    const controls = [];
    const addPage = page => controls.push(`<button type="button" class="${page === checklistCurrentPage ? "active" : ""}" onclick="goToChecklistPage(${page})" ${page === checklistCurrentPage ? 'aria-current="page"' : ""}>${page}</button>`);
    if (totalPages <= 5) {
        for (let page = 1; page <= totalPages; page += 1) addPage(page);
    } else {
        const windowEnd = Math.min(totalPages, checklistPageWindowStart + 2);
        addPage(1);
        if (checklistPageWindowStart > 2) controls.push('<button type="button" class="client-page-jump" onclick="shiftChecklistPageWindow(-1)" aria-label="Tampilkan tiga halaman sebelumnya">&hellip;</button>');
        for (let page = Math.max(2, checklistPageWindowStart); page <= Math.min(totalPages - 1, windowEnd); page += 1) addPage(page);
        if (windowEnd < totalPages - 1) controls.push('<button type="button" class="client-page-jump" onclick="shiftChecklistPageWindow(1)" aria-label="Tampilkan tiga halaman berikutnya">&hellip;</button>');
        addPage(totalPages);
    }
    buttons.innerHTML = controls.join("");
    const first = ((checklistCurrentPage - 1) * checklistRowsPerPage) + 1;
    const last = Math.min(checklistCurrentPage * checklistRowsPerPage, totalItems);
    summary.textContent = `${first}\u2013${last} dari ${totalItems} checklist`;
    previous.disabled = checklistCurrentPage === 1;
    next.disabled = checklistCurrentPage === totalPages;
    pagination.hidden = false;
}


/* Polished schedule/checklist filter dropdowns. */
function closeScheduleFilterDropdowns(exceptId = "") {
    document.querySelectorAll(".custom-filter-select.show").forEach(dropdown => {
        if (dropdown.id === exceptId) return;
        dropdown.classList.remove("show");
        dropdown.querySelector(".custom-filter-trigger")?.setAttribute("aria-expanded", "false");
    });
}

function toggleScheduleFilterDropdown(dropdownId, event) {
    event?.preventDefault();
    event?.stopPropagation();
    const dropdown = document.getElementById(dropdownId);
    if (!dropdown) return;
    const willOpen = !dropdown.classList.contains("show");
    closeScheduleFilterDropdowns(dropdownId);
    dropdown.classList.toggle("show", willOpen);
    dropdown.querySelector(".custom-filter-trigger")?.setAttribute("aria-expanded", String(willOpen));
}

function syncScheduleFilterControl(selectId) {
    const select = document.getElementById(selectId);
    const label = document.getElementById(`${selectId}Label`);
    const menu = document.getElementById(`${selectId}Menu`);
    if (!select) return;
    const selectedOption = select.options[select.selectedIndex] || select.options[0];
    if (label) label.textContent = selectedOption?.textContent || "Pilih filter";
    menu?.querySelectorAll("[data-value]").forEach(button => {
        const active = button.dataset.value === select.value;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
    });
}

function chooseScheduleFilter(selectId, value) {
    const select = document.getElementById(selectId);
    if (!select) return;
    select.value = value;
    syncScheduleFilterControl(selectId);
    closeScheduleFilterDropdowns();
    if (selectId.startsWith("checklist")) {
        checklistCurrentPage = 1;
        checklistPageWindowStart = 1;
        renderChecklists();
    } else renderScheduleViews();
}

function chooseScheduleFilterFromButton(selectId, button) {
    chooseScheduleFilter(selectId, button?.dataset.value || "");
}

function buildProjectFilterMenu(selectId) {
    const select = document.getElementById(selectId);
    const menu = document.getElementById(`${selectId}Menu`);
    if (!select || !menu) return;
    const selected = appData.projects.some(project => project.id === select.value) ? select.value : "";
    select.innerHTML = `<option value="">Semua proyek</option>${appData.projects.map(project => `<option value="${escapeHTML(project.id)}">${escapeHTML(project.name)}</option>`).join("")}`;
    select.value = selected;
    menu.innerHTML = `<button type="button" role="option" data-value="" onclick="chooseScheduleFilterFromButton('${selectId}', this)"><span class="filter-option-icon all">&#9679;</span><span><strong>Semua proyek</strong><small>Tampilkan agenda dari seluruh proyek</small></span><i>&#10003;</i></button>${appData.projects.map(project => {
        const client = appData.clients.find(item => item.id === project.clientId);
        return `<button type="button" role="option" data-value="${escapeHTML(project.id)}" onclick="chooseScheduleFilterFromButton('${selectId}', this)"><span class="filter-option-icon project">P</span><span><strong>${escapeHTML(project.name || "Tanpa nama")}</strong><small>${escapeHTML(client?.name || "Proyek tanpa klien")}</small></span><i>&#10003;</i></button>`;
    }).join("")}`;
    syncScheduleFilterControl(selectId);
}

function updateScheduleFilters() {
    buildProjectFilterMenu("calendarProjectFilter");
    buildProjectFilterMenu("checklistProjectFilter");
    syncScheduleFilterControl("scheduleTypeFilter");
    syncScheduleFilterControl("checklistTypeFilter");
}

function getFilteredSchedules() {
    return getAllSchedules().filter(item => scheduleMatchesActiveFilters(item, true));
}

function scheduleMatchesActiveFilters(item, includeMonth = true) {
    const type = document.getElementById("scheduleTypeFilter")?.value || "all";
    const projectId = document.getElementById("calendarProjectFilter")?.value || "";
    const search = (document.getElementById("scheduleSearch")?.value || "").trim().toLowerCase();
    const monthKey = `${calendarCursor.getFullYear()}-${String(calendarCursor.getMonth() + 1).padStart(2, "0")}`;
    const isProjectAgenda = Boolean(item.projectId) || item.source === "project";
    const typeMatches = type === "all" || (type === "project" ? isProjectAgenda : !isProjectAgenda);
    const statusMatches = scheduleStatusFilter === "all" || (scheduleStatusFilter === "completed") === Boolean(item.completed);
    const monthMatches = !includeMonth || String(item.date || "").startsWith(monthKey);
    return typeMatches && statusMatches && monthMatches && (!projectId || item.projectId === projectId) && (!search || scheduleMatchesSearch(item, search));
}

function setScheduleStatusFilter(status) {
    scheduleStatusFilter = ["pending", "completed"].includes(status) ? status : "all";
    document.querySelectorAll("#scheduleStatusTabs .filter-tab").forEach(button => {
        const active = button.getAttribute("onclick")?.includes(`'${scheduleStatusFilter}'`);
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
    });
    renderScheduleViews();
    if (selectedScheduleDay && document.getElementById("scheduleDayModal")?.classList.contains("show")) renderScheduleDay();
}

function scheduleMatchesSearch(item, searchTerm) {
    const project = appData.projects.find(entry => entry.id === item.projectId);
    const client = project ? appData.clients.find(entry => entry.id === project.clientId) : null;
    const searchable = [
        item.title,
        item.date,
        item.category,
        item.location,
        item.venue,
        item.notes,
        project?.name,
        client?.name
    ].filter(Boolean).join(" ").toLowerCase();
    return searchable.includes(String(searchTerm || "").toLowerCase());
}

function handleScheduleSearch() {
    scheduleListRender("schedules", () => {
        renderScheduleViews();
        if (selectedScheduleDay && document.getElementById("scheduleDayModal")?.classList.contains("show")) renderScheduleDay();
    });
}

function clearScheduleSearch() {
    const input = document.getElementById("scheduleSearch");
    if (!input) return;
    input.value = "";
    handleScheduleSearch();
    input.focus();
}

function handleChecklistSearch() {
    checklistCurrentPage = 1;
    checklistPageWindowStart = 1;
    scheduleListRender("checklists", renderChecklists);
}

function clearChecklistSearch() {
    const input = document.getElementById("checklistSearch");
    if (!input) return;
    input.value = "";
    handleChecklistSearch();
    input.focus();
}

function initializeScheduleFilterDropdowns() {
    document.addEventListener("click", event => {
        if (!event.target.closest(".custom-filter-select")) closeScheduleFilterDropdowns();
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeScheduleFilterDropdowns();
    });
}


/* =========================================================
   EXPENSES
   One date can create multiple independent expense records.
========================================================= */

function openExpenseCategoryModal(categoryId = "") {
    const form = document.getElementById("expenseCategoryForm");
    if (!form) return;
    form.reset();
    const category = appData.expenseCategories.find(item => item.id === categoryId);
    document.getElementById("expenseCategoryId").value = category?.id || "";
    document.getElementById("expenseCategoryName").value = category?.name || "";
    document.getElementById("expenseCategoryActive").checked = category ? category.active !== false : true;
    document.getElementById("expenseCategoryModalTitle").textContent = category ? "Edit Kategori Pengeluaran" : "Tambah Kategori Pengeluaran";
    document.getElementById("expenseCategoryModal")?.classList.add("show");
}

function closeExpenseCategoryModal() {
    document.getElementById("expenseCategoryModal")?.classList.remove("show");
}

function saveExpenseCategory(event) {
    event.preventDefault();
    const id = document.getElementById("expenseCategoryId")?.value || "";
    const name = document.getElementById("expenseCategoryName")?.value.trim() || "";
    if (!name) return alert("Masukkan nama kategori pengeluaran.");
    const duplicate = appData.expenseCategories.find(item => item.id !== id && item.name.toLocaleLowerCase("id-ID") === name.toLocaleLowerCase("id-ID"));
    if (duplicate) return alert("Kategori pengeluaran tersebut sudah tersedia.");

    const existing = appData.expenseCategories.find(item => item.id === id);
    const category = {
        id: id || `EXPCAT-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`.toUpperCase(),
        name,
        active: document.getElementById("expenseCategoryActive")?.checked !== false,
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    const index = appData.expenseCategories.findIndex(item => item.id === id);
    if (index >= 0) {
        appData.expenseCategories[index] = category;
        appData.expenses.forEach(expense => {
            if (expense.categoryId === id) expense.categoryName = name;
        });
    } else {
        appData.expenseCategories.push(category);
    }
    const savePromise = window.saveExpenseCategoriesWithExpenses(appData.expenseCategories, appData.expenses);
    closeExpenseCategoryModal();
    renderExpenseCategories();
    populateExpenseCategoryFilter();
    renderExpenses();
    return savePromise;
}

function toggleExpenseCategoryActive(categoryId, active) {
    const category = appData.expenseCategories.find(item => item.id === categoryId);
    if (!category) return;
    category.active = Boolean(active);
    category.updatedAt = new Date().toISOString();
    window.saveExpenseCategories(appData.expenseCategories);
    renderExpenseCategories();
    populateExpenseCategoryFilter();
}

function deleteExpenseCategory(categoryId) {
    const category = appData.expenseCategories.find(item => item.id === categoryId);
    if (!category || !confirm(`Hapus kategori "${category.name}"? Pengeluaran lama tetap menyimpan nama kategorinya.`)) return;
    appData.expenseCategories = appData.expenseCategories.filter(item => item.id !== categoryId);
    appData.expenses.forEach(expense => {
        if (expense.categoryId === categoryId) {
            expense.categoryId = "";
            expense.categorySource = "custom";
        }
    });
    window.saveExpenseCategoriesWithExpenses(appData.expenseCategories, appData.expenses);
    renderExpenseCategories();
    populateExpenseCategoryFilter();
    renderExpenses();
}

function renderExpenseCategories() {
    const list = document.getElementById("expenseCategoryList");
    const empty = document.getElementById("expenseCategoryEmpty");
    const count = document.getElementById("expenseCategoryCount");
    if (!list || !empty || !count) return;
    const search = (document.getElementById("expenseCategorySearch")?.value || "").trim().toLocaleLowerCase("id-ID");
    const categories = appData.expenseCategories
        .filter(item => item.name.toLocaleLowerCase("id-ID").includes(search))
        .sort((a, b) => a.name.localeCompare(b.name, "id-ID"));
    count.textContent = `${categories.length} kategori`;
    list.innerHTML = categories.map(category => `
        <article class="expense-category-card ${category.active === false ? "is-inactive" : ""}">
            <div class="expense-category-mark">${escapeHTML(category.name.slice(0, 2).toUpperCase())}</div>
            <div class="expense-category-copy"><strong>${escapeHTML(category.name)}</strong><span>${category.active === false ? "Tidak tampil di pilihan form" : "Tersedia di form pengeluaran"}</span></div>
            <label class="expense-category-status"><input type="checkbox" ${category.active === false ? "" : "checked"} onchange="toggleExpenseCategoryActive('${category.id}', this.checked)"><span>${category.active === false ? "Nonaktif" : "Aktif"}</span></label>
            <div class="table-actions"><button class="action-button" type="button" onclick="openExpenseCategoryModal('${category.id}')">Edit</button><button class="action-button delete" type="button" onclick="deleteExpenseCategory('${category.id}')">Hapus</button></div>
        </article>`).join("");
    empty.style.display = categories.length ? "none" : "flex";
}

function getExpenseProjectLabel(project) {
    if (!project) return "Pengeluaran umum / tanpa proyek";
    const client = appData.clients.find(item => item.id === project.clientId);
    const eventDate = project.eventDate || client?.eventDate || "";
    return `${client?.name || "Tanpa klien"} - ${project.name || "Proyek tanpa nama"}${eventDate ? ` - ${formatDate(eventDate)}` : ""}`;
}

function getExpenseCategoryOptions(selectedId = "") {
    return appData.expenseCategories
        .filter(item => item.active !== false || item.id === selectedId)
        .sort((a, b) => a.name.localeCompare(b.name, "id-ID"))
        .map(item => `<option value="${escapeHTML(item.id)}" ${item.id === selectedId ? "selected" : ""}>${escapeHTML(item.name)}${item.active === false ? " (nonaktif)" : ""}</option>`)
        .join("");
}

function getExpenseProjectOptions(selectedId = "") {
    return appData.projects
        .map(project => `<option value="${escapeHTML(project.id)}" ${project.id === selectedId ? "selected" : ""}>${escapeHTML(getExpenseProjectLabel(project))}</option>`)
        .join("");
}

const EXPENSE_PROOF_MAX_SIZE = 8 * 1024 * 1024;
const EXPENSE_PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"];

function isExpenseProofValid(proof) {
    return Boolean(
        proof?.data &&
        (/^data:image\/(?:jpeg|png|webp);base64,/i.test(proof.data) || /^https?:\/\//i.test(proof.data))
    );
}

function renderExpenseProof(proof) {
    if (!isExpenseProofValid(proof)) return '<span class="expense-proof-empty">-</span>';
    const fileName = escapeHTML(proof.name || "bukti-pengeluaran.jpg");
    return `<a class="expense-proof-table-link" href="${proof.data}" download="${fileName}" target="_blank" rel="noopener" title="Lihat bukti foto"><img class="proof-thumbnail" src="${proof.data}" alt="Bukti pengeluaran"><span>Lihat</span></a>`;
}

function renderExpenseCategory(expense) {
    if (!expense?.categoryName) return '<span class="catalog-badge muted">Tanpa kategori</span>';
    const isManual = expense.categorySource === "custom" || (!expense.categoryId && expense.categorySource !== "setting");
    return `<span class="catalog-badge ${isManual ? "muted" : "success"}">${escapeHTML(expense.categoryName)}</span><small class="expense-manual-note ${isManual ? "manual" : "setting"}">${isManual ? "Manual / luar Setting" : "Dari Setting"}</small>`;
}

function renderExpenseDescription(expense) {
    const notes = expense?.notes?.trim();
    return `<strong>${escapeHTML(expense?.description || "-")}</strong>${notes ? `<small class="expense-additional-note">${escapeHTML(notes)}</small>` : ""}`;
}

async function readExpenseProofFile(file) {
    return readFileAsData(file);
}

function updateExpenseProofRow(row) {
    if (!row) return;
    const input = row.querySelector(".expense-row-proof-input");
    const name = row.querySelector(".expense-row-proof-name");
    const action = row.querySelector(".expense-row-proof-action-text");
    const remove = row.querySelector(".expense-row-proof-remove");
    const selectedFile = input?.files?.[0];
    const existingProof = isExpenseProofValid(row._existingProof) ? row._existingProof : null;
    const hasProof = Boolean(selectedFile || existingProof);
    if (name) {
        name.textContent = selectedFile?.name || existingProof?.name || "Belum ada foto dipilih";
        name.classList.toggle("has-file", hasProof);
    }
    if (action) action.textContent = hasProof ? "Ganti Foto" : "Pilih Foto";
    if (remove) remove.hidden = !hasProof;
}

function handleExpenseProofChange(input) {
    const row = input?.closest(".expense-entry-row");
    const file = input?.files?.[0];
    if (file && !EXPENSE_PROOF_TYPES.includes(file.type)) {
        input.value = "";
        updateExpenseProofRow(row);
        return alert("Bukti pengeluaran harus berupa foto JPG, PNG, atau WebP.");
    }
    if (file && file.size > EXPENSE_PROOF_MAX_SIZE) {
        input.value = "";
        updateExpenseProofRow(row);
        return alert("Ukuran bukti foto maksimal 8 MB.");
    }
    updateExpenseProofRow(row);
}

function clearExpenseProof(button) {
    const row = button?.closest(".expense-entry-row");
    const input = row?.querySelector(".expense-row-proof-input");
    if (input) input.value = "";
    if (row) row._existingProof = null;
    updateExpenseProofRow(row);
}

function addExpenseRow(data = {}) {
    const container = document.getElementById("expenseRowsContainer");
    if (!container) return;
    const row = document.createElement("article");
    row.className = `expense-entry-row${lockedExpenseProjectId ? " project-locked" : ""}`;
    const selectedProjectId = lockedExpenseProjectId || data.projectId || "";
    const categoryExists = Boolean(data.categoryId && appData.expenseCategories.some(item => item.id === data.categoryId));
    const selectedCategory = categoryExists ? data.categoryId : (data.categoryName ? "__custom__" : "");
    row.innerHTML = `
        <div class="expense-entry-heading"><div><span>RINCIAN <b class="expense-entry-number">${container.children.length + 1}</b></span><small>Satu transaksi pengeluaran</small></div><button class="expense-remove-row" type="button" aria-label="Hapus rincian pengeluaran" onclick="removeExpenseRow(this)"><span aria-hidden="true">&times;</span></button></div>
        <div class="expense-entry-grid">
            <label class="form-group expense-category-field"><span>Kategori Pengeluaran <small>(Opsional)</small></span>
                <select class="expense-row-category" data-searchable="true" data-search-placeholder="Cari kategori..." onchange="toggleExpenseRowCategory(this)">
                    <option value="">Tanpa kategori</option>${getExpenseCategoryOptions(categoryExists ? data.categoryId : "")}<option value="__custom__" ${selectedCategory === "__custom__" ? "selected" : ""}>+ Tulis kategori di luar Setting</option>
                </select>
                <input class="expense-row-custom-category" type="text" value="${selectedCategory === "__custom__" ? escapeHTML(data.categoryName || "") : ""}" placeholder="Tulis nama kategori" ${selectedCategory === "__custom__" ? "" : "hidden"}>
            </label>
            <label class="form-group expense-description-field"><span>Deskripsi *</span><input class="expense-row-description" type="text" value="${escapeHTML(data.description || "")}" placeholder="Contoh: Bensin survey lokasi"></label>
            <label class="form-group expense-project-field"><span>Proyek <small>(Opsional)</small></span>
                <select class="expense-row-project" data-searchable="true" data-search-placeholder="Cari klien atau proyek...">
                    <option value="">Tanpa proyek / pengeluaran umum</option>${getExpenseProjectOptions(selectedProjectId)}
                </select>
            </label>
            <label class="form-group expense-amount-field"><span>Nominal *</span><div class="currency-input"><span>Rp</span><input class="expense-row-amount" type="text" inputmode="numeric" value="${Number(data.amount) ? Number(data.amount).toLocaleString("id-ID") : ""}" placeholder="0" oninput="formatCurrencyInput(event); updateExpenseFormTotal()"></div></label>
            <div class="expense-support-grid">
                <div class="form-group expense-proof-field"><span>Bukti Foto <small>(Opsional)</small></span>
                    <div class="expense-proof-picker">
                        <label class="expense-proof-action"><span class="expense-row-proof-action-text">Pilih Foto</span><input class="expense-row-proof-input" type="file" accept="image/jpeg,image/png,image/webp" onchange="handleExpenseProofChange(this)"></label>
                        <span class="expense-row-proof-name">Belum ada foto dipilih</span>
                        <button class="expense-row-proof-remove" type="button" onclick="clearExpenseProof(this)" hidden>Hapus</button>
                    </div>
                    <small class="field-hint">JPG, PNG, atau WebP. Maksimal 8 MB dan otomatis dikompres sebelum di-upload.</small>
                </div>
                <label class="form-group expense-notes-field"><span>Keterangan Tambahan <small>(Opsional)</small></span><textarea class="expense-row-notes" rows="2" placeholder="Contoh: Dibayar tunai kepada petugas">${escapeHTML(data.notes || "")}</textarea></label>
            </div>
        </div>`;
    container.appendChild(row);
    row._existingProof = isExpenseProofValid(data.proof) ? data.proof : null;
    updateExpenseProofRow(row);
    row.querySelectorAll("select").forEach(select => enhanceProjectSelect(select));
    const projectField = row.querySelector(".expense-project-field");
    if (projectField) projectField.hidden = Boolean(lockedExpenseProjectId);
    refreshExpenseRowNumbers();
    updateExpenseFormTotal();
}

function toggleExpenseRowCategory(select) {
    const row = select.closest(".expense-entry-row");
    const input = row?.querySelector(".expense-row-custom-category");
    if (!input) return;
    input.hidden = select.value !== "__custom__";
    if (!input.hidden) input.focus();
    else input.value = "";
}

function removeExpenseRow(button) {
    const row = button.closest(".expense-entry-row");
    const container = document.getElementById("expenseRowsContainer");
    row?.remove();
    if (container && !container.children.length) addExpenseRow();
    refreshExpenseRowNumbers();
    updateExpenseFormTotal();
}

function refreshExpenseRowNumbers() {
    document.querySelectorAll("#expenseRowsContainer .expense-entry-row").forEach((row, index) => {
        const number = row.querySelector(".expense-entry-number");
        if (number) number.textContent = index + 1;
    });
}

function updateExpenseFormTotal() {
    const total = [...document.querySelectorAll("#expenseRowsContainer .expense-row-amount")]
        .reduce((sum, input) => sum + parseRupiah(input.value), 0);
    const output = document.getElementById("expenseFormTotal");
    if (output) output.textContent = formatRupiah(total);
}

function openExpenseModal(expenseId = "", projectId = "") {
    const form = document.getElementById("expenseForm");
    const container = document.getElementById("expenseRowsContainer");
    if (!form || !container) return;
    form.reset();
    container.innerHTML = "";
    const expense = appData.expenses.find(item => item.id === expenseId);
    const lockedProject = projectId ? appData.projects.find(item => item.id === projectId) : null;
    lockedExpenseProjectId = lockedProject?.id || "";
    document.getElementById("expenseId").value = expense?.id || "";
    document.getElementById("expenseDate").value = expense?.date || getLocalDateKey();
    document.getElementById("expenseModalTitle").textContent = expense ? "Edit Pengeluaran" : lockedProject ? "Tambah Pengeluaran Proyek" : "Tambah Pengeluaran";
    document.getElementById("expenseBatchHeading").textContent = expense ? "Edit rincian pengeluaran" : "Rincian pengeluaran";
    const lockedContext = document.getElementById("expenseLockedProject");
    if (lockedContext) lockedContext.hidden = !lockedProject;
    if (lockedProject) {
        const client = appData.clients.find(item => item.id === lockedProject.clientId);
        document.getElementById("expenseLockedProjectName").textContent = lockedProject.name || "Proyek tanpa nama";
        document.getElementById("expenseLockedProjectMeta").textContent = `${client?.name || "Tanpa klien"}${lockedProject.eventDate ? ` \u00b7 ${formatDate(lockedProject.eventDate)}` : ""}`;
    }
    const addButton = document.getElementById("expenseAddRowButton");
    if (addButton) addButton.hidden = Boolean(expense);
    addExpenseRow(expense || { projectId: lockedExpenseProjectId });
    document.getElementById("expenseModal")?.classList.add("show");
}

function openProjectExpenseModal(projectId) {
    const project = appData.projects.find(item => item.id === projectId);
    if (!project) return alert("Data proyek tidak ditemukan.");
    openExpenseModal("", project.id);
}

function closeExpenseModal() {
    closeProjectSelects();
    document.getElementById("expenseModal")?.classList.remove("show");
    lockedExpenseProjectId = "";
}

async function saveExpense(event) {
    event.preventDefault();
    const expenseId = document.getElementById("expenseId")?.value || "";
    const date = document.getElementById("expenseDate")?.value || "";
    if (!date) return alert("Pilih tanggal pengeluaran.");
    const rows = [...document.querySelectorAll("#expenseRowsContainer .expense-entry-row")];
    const details = rows.map(row => {
        const categorySelect = row.querySelector(".expense-row-category");
        const category = appData.expenseCategories.find(item => item.id === categorySelect?.value);
        const isCustom = categorySelect?.value === "__custom__";
        return {
            categoryId: category?.id || "",
            categoryName: isCustom ? row.querySelector(".expense-row-custom-category")?.value.trim() || "" : category?.name || "",
            categorySource: isCustom && row.querySelector(".expense-row-custom-category")?.value.trim() ? "custom" : category ? "setting" : "",
            description: row.querySelector(".expense-row-description")?.value.trim() || "",
            notes: row.querySelector(".expense-row-notes")?.value.trim() || "",
            projectId: lockedExpenseProjectId || row.querySelector(".expense-row-project")?.value || "",
            amount: parseRupiah(row.querySelector(".expense-row-amount")?.value),
            row
        };
    });
    const invalidIndex = details.findIndex(item => !item.description || !item.amount);
    if (invalidIndex >= 0) {
        const invalidDetail = details[invalidIndex];
        const focusTarget = !invalidDetail.description
            ? invalidDetail.row.querySelector(".expense-row-description")
            : invalidDetail.row.querySelector(".expense-row-amount");
        showDaysheetMessage(
            "Rincian pengeluaran belum lengkap",
            `Isi deskripsi dan nominal pada rincian ${invalidIndex + 1} sebelum menyimpan.`,
            focusTarget
        );
        return false;
    }

    for (const detail of details) {
        const proofFile = detail.row.querySelector(".expense-row-proof-input")?.files?.[0];
        detail.proof = proofFile ? await readExpenseProofFile(proofFile) : (detail.row._existingProof || null);
        delete detail.row;
    }

    const now = new Date().toISOString();
    if (expenseId) {
        const index = appData.expenses.findIndex(item => item.id === expenseId);
        if (index < 0) return alert("Data pengeluaran tidak ditemukan.");
        appData.expenses[index] = { ...appData.expenses[index], ...details[0], date, updatedAt: now };
    } else {
        const batchId = `EXPBATCH-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`.toUpperCase();
        details.forEach((detail, index) => appData.expenses.push({
            id: `EXP-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 6)}`.toUpperCase(),
            batchId,
            date,
            ...detail,
            createdAt: now,
            updatedAt: now
        }));
    }
    const savePromise = window.saveExpenses(appData.expenses);
    closeExpenseModal();
    populateExpenseCategoryFilter();
    renderExpenses();
    return savePromise;
}

function deleteExpense(expenseId) {
    const expense = appData.expenses.find(item => item.id === expenseId);
    if (!expense || !confirm(`Hapus pengeluaran "${expense.description}" senilai ${formatRupiah(expense.amount)}?`)) return;
    appData.expenses = appData.expenses.filter(item => item.id !== expenseId);
    window.saveExpenses(appData.expenses);
    renderExpenses();
    if (currentProjectHistoryId) renderProjectExpenseHistory(currentProjectHistoryId);
}

function populateExpenseCategoryFilter() {
    const settingSelect = document.getElementById("expenseSettingCategoryFilter");
    const manualSelect = document.getElementById("expenseManualCategoryFilter");
    if (!settingSelect || !manualSelect) return;
    const selectedSetting = settingSelect.value || "__all__";
    const selectedManual = manualSelect.value || "__all__";
    const settingNames = [...new Set(appData.expenseCategories.map(item => item.name).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "id-ID"));
    const manualNames = [...new Set(appData.expenses
        .filter(item => item.categorySource === "custom" || (!item.categoryId && item.categorySource !== "setting"))
        .map(item => item.categoryName)
        .filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "id-ID"));
    settingSelect.innerHTML = `<option value="__all__">Semua kategori Setting</option><option value="__none__">Tanpa kategori Setting</option>${settingNames.map(name => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join("")}`;
    manualSelect.innerHTML = `<option value="__all__">Semua kategori manual</option><option value="__none__">Tanpa kategori manual</option>${manualNames.map(name => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join("")}`;
    settingSelect.value = ["__all__", "__none__", ...settingNames].includes(selectedSetting) ? selectedSetting : "__all__";
    manualSelect.value = ["__all__", "__none__", ...manualNames].includes(selectedManual) ? selectedManual : "__all__";
    if (settingSelect.dataset.projectSelectEnhanced === "true") syncProjectSelect(settingSelect);
    if (manualSelect.dataset.projectSelectEnhanced === "true") syncProjectSelect(manualSelect);
}

function getFilteredExpenses() {
    const search = (document.getElementById("expenseSearch")?.value || "").trim().toLocaleLowerCase("id-ID");
    const settingCategory = document.getElementById("expenseSettingCategoryFilter")?.value || "__all__";
    const manualCategory = document.getElementById("expenseManualCategoryFilter")?.value || "__all__";
    const dateFrom = document.getElementById("expenseDateFrom")?.value || "";
    const dateTo = document.getElementById("expenseDateTo")?.value || "";
    const dateField = document.getElementById("expenseDateFilterField")?.value || "expense";
    return appData.expenses.filter(expense => {
        const project = appData.projects.find(item => item.id === expense.projectId);
        const client = appData.clients.find(item => item.id === project?.clientId);
        const hasCategory = Boolean(expense.categoryName);
        const source = expense.categorySource === "custom" || (!expense.categoryId && expense.categorySource !== "setting") ? "custom" : "setting";
        const selectedCategory = source === "setting" ? settingCategory : manualCategory;
        const matchesCategory = hasCategory
            ? selectedCategory === "__all__" || (selectedCategory !== "__none__" && expense.categoryName === selectedCategory)
            : settingCategory === "__all__" && manualCategory === "__all__";
        const searchable = `${expense.categoryName || ""} ${expense.description || ""} ${expense.notes || ""} ${project?.name || ""} ${client?.name || ""}`.toLocaleLowerCase("id-ID");
        const filterDate = dateField === "created" ? expense.createdAt : expense.date;
        return searchable.includes(search)
            && matchesCategory
            && isDateWithinRange(filterDate, dateFrom, dateTo);
    }).sort((a, b) => compareRecordsByDate(
        a,
        b,
        item => expenseSortField === "created" ? item.createdAt : item.date,
        expenseSortDirection
    ));
}

function handleExpenseFilterChange() {
    expenseCurrentPage = 1;
    expensePageWindowStart = 1;
    renderExpenses();
}

function handleExpenseCategoryFilterChange() {
    handleExpenseFilterChange();
}

function toggleExpenseDateSort(field = "expense") {
    const nextField = field === "created" ? "created" : "expense";
    if (expenseSortField === nextField) expenseSortDirection = expenseSortDirection === "asc" ? "desc" : "asc";
    else {
        expenseSortField = nextField;
        expenseSortDirection = "desc";
    }
    expenseCurrentPage = 1;
    expensePageWindowStart = 1;
    renderExpenses();
}

function resetExpenseFilters() {
    const search = document.getElementById("expenseSearch");
    const settingCategory = document.getElementById("expenseSettingCategoryFilter");
    const manualCategory = document.getElementById("expenseManualCategoryFilter");
    const dateFrom = document.getElementById("expenseDateFrom");
    const dateTo = document.getElementById("expenseDateTo");
    const dateField = document.getElementById("expenseDateFilterField");
    if (search) search.value = "";
    if (settingCategory) settingCategory.value = "__all__";
    if (manualCategory) manualCategory.value = "__all__";
    if (dateFrom) dateFrom.value = "";
    if (dateTo) dateTo.value = "";
    if (dateField) dateField.value = "expense";
    syncProjectSelect(dateField);
    handleExpenseFilterChange();
}

function renderExpenses() {
    const body = document.getElementById("expensesTableBody");
    const empty = document.getElementById("expensesEmpty");
    const pagination = document.getElementById("expensePagination");
    if (!body || !empty) return;
    populateExpenseCategoryFilter();
    const expenses = getFilteredExpenses();
    syncDateSortControls("expense", expenseSortField, expenseSortDirection);
    const total = expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const totalOutput = document.getElementById("totalExpensesAmount");
    if (totalOutput) totalOutput.textContent = formatRupiah(total);
    const totalPages = Math.max(1, Math.ceil(expenses.length / expenseRowsPerPage));
    expenseCurrentPage = Math.min(Math.max(expenseCurrentPage, 1), totalPages);
    const start = (expenseCurrentPage - 1) * expenseRowsPerPage;
    const visible = expenses.slice(start, start + expenseRowsPerPage);
    body.innerHTML = visible.map(expense => {
        const project = appData.projects.find(item => item.id === expense.projectId);
        const client = appData.clients.find(item => item.id === project?.clientId);
        return `<tr>
            <td>${formatDate(expense.date)}</td>
            <td>${expense.createdAt ? formatDate(expense.createdAt) : "-"}</td>
            <td>${renderExpenseCategory(expense)}</td>
            <td>${renderExpenseDescription(expense)}</td>
            <td>${project ? `<strong>${escapeHTML(project.name || "-")}</strong><span class="expense-project-client">${escapeHTML(client?.name || "Tanpa klien")}</span>` : '<span class="expense-general-label">Pengeluaran umum</span>'}</td>
            <td class="payment-value">${formatRupiah(expense.amount)}</td>
            <td>${renderExpenseProof(expense.proof)}</td>
            <td><div class="table-actions"><button class="action-button" type="button" onclick="openExpenseModal('${expense.id}')">Edit</button><button class="action-button delete" type="button" onclick="deleteExpense('${expense.id}')">Hapus</button></div></td>
        </tr>`;
    }).join("");
    empty.style.display = expenses.length ? "none" : "flex";
    if (!expenses.length) {
        if (pagination) pagination.hidden = true;
    } else {
        renderExpensePagination(expenses.length);
    }
}

function setExpenseRowsPerPage(value) {
    expenseRowsPerPage = Number(value) === 5 ? 5 : 10;
    expenseCurrentPage = 1;
    expensePageWindowStart = 1;
    const output = document.getElementById("expenseRowsPerPageValue");
    if (output) output.textContent = expenseRowsPerPage;
    document.querySelectorAll("#expensePageSizeOptions [role='option']").forEach(option => {
        const active = Number(option.dataset.value) === expenseRowsPerPage;
        option.classList.toggle("active", active);
        option.setAttribute("aria-selected", String(active));
    });
    closeExpenseRowsMenu();
    renderExpenses();
}

function chooseExpenseRowsPerPage(value) { setExpenseRowsPerPage(value); }

function toggleExpenseRowsMenu(event) {
    event?.stopPropagation();
    const dropdown = document.getElementById("expensePageSizeDropdown");
    const trigger = document.getElementById("expensePageSizeTrigger");
    if (!dropdown || !trigger) return;
    const open = dropdown.classList.toggle("show");
    trigger.setAttribute("aria-expanded", String(open));
}

function closeExpenseRowsMenu() {
    document.getElementById("expensePageSizeDropdown")?.classList.remove("show");
    document.getElementById("expensePageSizeTrigger")?.setAttribute("aria-expanded", "false");
}

function updateExpensePageWindow(page, totalPages) {
    const windowSize = 3;
    if (totalPages <= 5 || page <= windowSize) expensePageWindowStart = 1;
    else if (page >= totalPages - windowSize + 1) expensePageWindowStart = Math.max(1, totalPages - windowSize + 1);
    else expensePageWindowStart = Math.floor((page - 1) / windowSize) * windowSize + 1;
}

function changeExpensePage(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredExpenses().length / expenseRowsPerPage));
    expenseCurrentPage = Math.min(totalPages, Math.max(1, expenseCurrentPage + Number(direction)));
    updateExpensePageWindow(expenseCurrentPage, totalPages);
    renderExpenses();
}

function goToExpensePage(page) {
    const totalPages = Math.max(1, Math.ceil(getFilteredExpenses().length / expenseRowsPerPage));
    expenseCurrentPage = Math.min(totalPages, Math.max(1, Number(page) || 1));
    updateExpensePageWindow(expenseCurrentPage, totalPages);
    renderExpenses();
}

function shiftExpensePageWindow(direction) {
    const totalPages = Math.max(1, Math.ceil(getFilteredExpenses().length / expenseRowsPerPage));
    const windowSize = 3;
    const lastWindowStart = Math.max(1, totalPages - windowSize + 1);
    expensePageWindowStart = Math.min(lastWindowStart, Math.max(1, expensePageWindowStart + (Number(direction) * windowSize)));
    expenseCurrentPage = expensePageWindowStart;
    renderExpenses();
}

function renderExpensePagination(totalItems) {
    const pagination = document.getElementById("expensePagination");
    const buttons = document.getElementById("expensePageButtons");
    const summary = document.getElementById("expensePageSummary");
    const previous = document.getElementById("expensePrevPage");
    const next = document.getElementById("expenseNextPage");
    if (!pagination || !buttons || !summary || !previous || !next) return;
    const totalPages = Math.max(1, Math.ceil(totalItems / expenseRowsPerPage));
    updateExpensePageWindow(expenseCurrentPage, totalPages);
    const controls = [];
    const addPage = page => controls.push(`<button type="button" class="${page === expenseCurrentPage ? "active" : ""}" onclick="goToExpensePage(${page})" ${page === expenseCurrentPage ? 'aria-current="page"' : ""}>${page}</button>`);
    if (totalPages <= 5) {
        for (let page = 1; page <= totalPages; page += 1) addPage(page);
    } else {
        const windowEnd = Math.min(totalPages, expensePageWindowStart + 2);
        addPage(1);
        if (expensePageWindowStart > 2) controls.push('<button type="button" class="client-page-jump" onclick="shiftExpensePageWindow(-1)" aria-label="Tampilkan tiga halaman sebelumnya">&hellip;</button>');
        for (let page = Math.max(2, expensePageWindowStart); page <= Math.min(totalPages - 1, windowEnd); page += 1) addPage(page);
        if (windowEnd < totalPages - 1) controls.push('<button type="button" class="client-page-jump" onclick="shiftExpensePageWindow(1)" aria-label="Tampilkan tiga halaman berikutnya">&hellip;</button>');
        addPage(totalPages);
    }
    buttons.innerHTML = controls.join("");
    const first = ((expenseCurrentPage - 1) * expenseRowsPerPage) + 1;
    const last = Math.min(expenseCurrentPage * expenseRowsPerPage, totalItems);
    summary.textContent = `${first}\u2013${last} dari ${totalItems} pengeluaran`;
    previous.disabled = expenseCurrentPage === 1;
    next.disabled = expenseCurrentPage === totalPages;
    pagination.hidden = false;
}

function initializeExpenses() {
    appData.expenseCategories = Array.isArray(appData.expenseCategories) ? appData.expenseCategories : [];
    appData.expenses = Array.isArray(appData.expenses) ? appData.expenses : [];
    populateExpenseCategoryFilter();
    const settingCategoryFilter = document.getElementById("expenseSettingCategoryFilter");
    const manualCategoryFilter = document.getElementById("expenseManualCategoryFilter");
    if (settingCategoryFilter) {
        settingCategoryFilter.dataset.searchable = "true";
        settingCategoryFilter.dataset.searchPlaceholder = "Cari kategori dari Setting...";
        enhanceProjectSelect(settingCategoryFilter);
    }
    if (manualCategoryFilter) {
        manualCategoryFilter.dataset.searchable = "true";
        manualCategoryFilter.dataset.searchPlaceholder = "Cari kategori manual...";
        enhanceProjectSelect(manualCategoryFilter);
    }
}

/*
 * One startup pipeline keeps Supabase binding and DOM setup deterministic.
 * Page content is rendered lazily by showPage(), so opening one menu no longer
 * builds every table, dashboard feed, chart, and catalog in the background.
 */
document.addEventListener("DOMContentLoaded", () => {
    initializeGudetamaExperience();
    initializeWithDatabase(() => {
        initializeConnectedWorkflow();
        initializeFinanceControls();
        initializeSettingsCatalog();
        initializeScheduleFilterDropdowns();
        initializeExpenses();
        initializeApp();
    });
}, { once: true });
