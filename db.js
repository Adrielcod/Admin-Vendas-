let db;
const request = indexedDB.open("PerfumeLogDB", 1);

request.onupgradeneeded = (e) => {
    db = e.target.result;
    if (!db.objectStoreNames.contains("clientes")) {
        db.createObjectStore("clientes", { keyPath: "id", autoIncrement: true });
    }
    if (!db.objectStoreNames.contains("vendas")) {
        db.createObjectStore("vendas", { keyPath: "id", autoIncrement: true });
    }
};

request.onsuccess = (e) => {
    db = e.target.result;
    carregarClientes();
    atualizarFinanceiro();
};
