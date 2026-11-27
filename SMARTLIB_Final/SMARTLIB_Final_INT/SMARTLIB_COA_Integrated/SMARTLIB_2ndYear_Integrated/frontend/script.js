
"use strict";


const $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const icon = n => `<svg class="ic"><use href="#i-${n}"/></svg>`;
const rupees = n => "₹ " + Number(n).toLocaleString("en-IN");

const DAY = 86400000;
const pad2 = n => String(n).padStart(2, "0");
const startOfDay = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (ms, n) => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };
const toISODate = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const parseISODate = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d).getTime(); };
const fmtDate = ms => new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const today = () => startOfDay(Date.now());

let toastTimer;
function toast(msg, kind = "info") {
  const t = $("toast");
  t.textContent = msg;
  t.className = "show " + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ""; }, kind === "error" ? 4200 : 3000);
}

/* ---------------------------------------------------------------------
   2. DOMAIN ERRORS  (one base class, specific subclasses with codes)
   ------------------------------------------------------------------- */
class LibraryError extends Error {
  constructor(message, code = 1000) { super(message); this.name = new.target.name; this.code = code; }
}
class InvalidInputError extends LibraryError { constructor(m) { super(m, 1000); } }
class BookNotFoundError extends LibraryError { constructor(id) { super(`No book with ID "${id}" in the catalog.`, 1001); } }
class BookAlreadyIssuedError extends LibraryError { constructor(m) { super(m, 1002); } }
class MemberNotFoundError extends LibraryError { constructor(id) { super(`No member with ID "${id}".`, 1004); } }
class WaitlistFullError extends LibraryError { constructor(t) { super(`The waitlist for "${t}" is full.`, 1005); } }
class DuplicateIdError extends LibraryError { constructor(id) { super(`ID "${id}" is already in use.`, 1006); } }
class RemovalBlockedError extends LibraryError { constructor(m) { super(m, 1007); } }

/* ---------------------------------------------------------------------
   3. DOMAIN MODELS  (inheritance + polymorphism)
   ------------------------------------------------------------------- */
class LibraryItem {
  constructor(id, title) { this.id = id; this.title = title; }
  get kind() { return "Item"; }
  loanDays() { throw new Error("loanDays() must be implemented by a subclass"); }
}

class Book extends LibraryItem {
  constructor({ id, title, author = "", loan = null, waitlist = [] }) {
    super(id, title);
    this.author = author;
    this.loan = loan;                       // {memberId, issuedAt, dueAt} or null
    this.waitlist = new Queue(WAIT_CAP);
    waitlist.forEach(m => this.waitlist.enqueue(m));
  }
  get type() { return "print"; }
  get kind() { return "Print"; }
  get issuedTo() { return this.loan ? this.loan.memberId : null; }
  loanDays() { return 14; }
  detail() { return "Print book"; }
  toJSON() {
    return { type: this.type, id: this.id, title: this.title, author: this.author, loan: this.loan, waitlist: this.waitlist.toArray() };
  }
}

class EBook extends Book {
  constructor(o) { super(o); this.sizeMB = Number(o.sizeMB); }
  get type() { return "ebook"; }
  get kind() { return "E-book"; }
  loanDays() { return 7; }
  detail() { return `E-book · ${this.sizeMB} MB`; }
  toJSON() { return { ...super.toJSON(), sizeMB: this.sizeMB }; }
}

const makeBook = o => (o.type === "ebook" ? new EBook(o) : new Book(o));

/* Generic keyed collection that keeps insertion order. */
class Repository {
  constructor() { this.map = new Map(); }
  get size() { return this.map.size; }
  has(id) { return this.map.has(id); }
  get(id) { return this.map.get(id) || null; }
  add(item) { this.map.set(item.id, item); return item; }
  remove(id) { return this.map.delete(id); }
  all() { return [...this.map.values()]; }
  setOrder(items) { this.map = new Map(items.map(i => [i.id, i])); }
}

/* ---------------------------------------------------------------------
   4. DATA STRUCTURES
   ------------------------------------------------------------------- */
const WAIT_CAP = 5;          // members that may wait for one title
const HISTORY_CAP = 20;      // returns that can be undone

class Stack {                // LIFO — return history
  constructor(cap) { this.cap = cap; this.items = []; }
  size() { return this.items.length; }
  isFull() { return this.items.length >= this.cap; }
  push(v) { if (this.isFull()) this.items.shift(); this.items.push(v); return true; }
  pop() { return this.items.length ? this.items.pop() : null; }
  toArray() { return [...this.items]; }
}

class Queue {                // FIFO — waitlists
  constructor(cap) { this.cap = cap; this.items = []; }
  size() { return this.items.length; }
  isFull() { return this.items.length >= this.cap; }
  has(v) { return this.items.includes(v); }
  enqueue(v) { if (this.isFull()) return false; this.items.push(v); return true; }
  dequeue() { return this.items.length ? this.items.shift() : null; }
  remove(v) { this.items = this.items.filter(x => x !== v); }
  toArray() { return [...this.items]; }
}

/* Hash index over book IDs: h(k) = k mod capacity, linear probing,
   grows (rehash) when the load factor passes 0.7.                     */
class HashIndex {
  constructor(capacity = 10) { this.reset(capacity); }
  reset(capacity) { this.cap = capacity; this.table = new Array(capacity).fill(null); this.count = 0; this.collisions = 0; }
  static digits(id) { return String(id).replace(/\D/g, ""); }
  static key(id) {
    const d = HashIndex.digits(id);
    if (d) return parseInt(d, 10);
    let h = 7; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
  }
  hash(id) { return HashIndex.key(id) % this.cap; }
  loadFactor() { return this.count / this.cap; }

  insert(book) {
    if ((this.count + 1) / this.cap > 0.7) this.grow();
    const home = this.hash(book.id);
    let slot = home, probes = 0;
    while (this.table[slot]) { slot = (slot + 1) % this.cap; probes++; }
    if (probes) this.collisions++;
    this.table[slot] = { book, home, probes: probes + 1 };
    this.count++;
  }
  grow() {
    const items = this.table.filter(Boolean).map(e => e.book);
    this.reset(this.cap * 2);
    items.forEach(b => this.insert(b));
  }
  rebuild(books) { this.reset(10); books.forEach(b => this.insert(b)); }

  matches(entryBook, query) {
    if (entryBook.id.toUpperCase() === query.toUpperCase()) return true;
    const qd = HashIndex.digits(query);
    return /^\d+$/.test(query) && qd !== "" && HashIndex.digits(entryBook.id) !== "" && parseInt(qd, 10) === HashIndex.key(entryBook.id);
  }
  search(query) {
    query = String(query).trim();
    const home = this.hash(query);
    let slot = home, probes = 0;
    for (let i = 0; i < this.cap; i++) {
      probes++;
      const e = this.table[slot];
      if (!e) break;
      if (this.matches(e.book, query)) return { found: true, book: e.book, slot, home, probes, entry: e };
      slot = (slot + 1) % this.cap;
    }
    return { found: false, home, probes };
  }
}

/* ---------------------------------------------------------------------
   5. ALGORITHMS — sorting and searching
   ------------------------------------------------------------------- */
let cmpCount = 0, moveCount = 0;
const cmp = (a, b, key) => { cmpCount++; return String(a[key]).localeCompare(String(b[key]), undefined, { numeric: true, sensitivity: "base" }); };
const lt = (a, b, key) => cmp(a, b, key) < 0;

function bubbleSort(v, key) {
  for (let i = 0; i < v.length - 1; i++) {
    let swapped = false;
    for (let j = 0; j < v.length - 1 - i; j++)
      if (lt(v[j + 1], v[j], key)) { [v[j], v[j + 1]] = [v[j + 1], v[j]]; moveCount++; swapped = true; }
    if (!swapped) break;
  }
}
function selectionSort(v, key) {
  for (let i = 0; i < v.length - 1; i++) {
    let m = i;
    for (let j = i + 1; j < v.length; j++) if (lt(v[j], v[m], key)) m = j;
    if (m !== i) { [v[i], v[m]] = [v[m], v[i]]; moveCount++; }
  }
}
function insertionSort(v, key) {
  for (let i = 1; i < v.length; i++) {
    const cur = v[i]; let j = i - 1;
    while (j >= 0 && lt(cur, v[j], key)) { v[j + 1] = v[j]; moveCount++; j--; }
    v[j + 1] = cur;
  }
}
function mergeSort(v, l, r, key) {
  if (l >= r) return;
  const m = (l + r) >> 1;
  mergeSort(v, l, m, key); mergeSort(v, m + 1, r, key);
  const L = v.slice(l, m + 1), R = v.slice(m + 1, r + 1);
  let i = 0, j = 0, k = l;
  while (i < L.length && j < R.length) { v[k++] = !lt(R[j], L[i], key) ? L[i++] : R[j++]; moveCount++; }
  while (i < L.length) { v[k++] = L[i++]; moveCount++; }
  while (j < R.length) { v[k++] = R[j++]; moveCount++; }
}
function quickSort(v, lo, hi, key) {
  if (lo >= hi) return;
  const pivot = v[hi]; let i = lo - 1;
  for (let j = lo; j < hi; j++) if (lt(v[j], pivot, key)) { i++; [v[i], v[j]] = [v[j], v[i]]; moveCount++; }
  [v[i + 1], v[hi]] = [v[hi], v[i + 1]]; moveCount++;
  quickSort(v, lo, i, key); quickSort(v, i + 2, hi, key);
}
const ALGOS = {
  bubble: ["Bubble", (v, k) => bubbleSort(v, k)],
  selection: ["Selection", (v, k) => selectionSort(v, k)],
  insertion: ["Insertion", (v, k) => insertionSort(v, k)],
  merge: ["Merge", (v, k) => mergeSort(v, 0, v.length - 1, k)],
  quick: ["Quick", (v, k) => quickSort(v, 0, v.length - 1, k)]
};
const KEY_LABEL = { id: "Book ID", title: "title", author: "author" };

function linearSearch(list, field, kw) {
  const k = kw.toLowerCase(); let comps = 0; const found = [];
  for (const b of list) { comps++; if (String(b[field]).toLowerCase().includes(k)) found.push(b); }
  return { found, comps };
}
function binarySearchById(list, target) {
  const sorted = [...list];
  insertionSort(sorted, "id");               // binary search needs sorted data (a sorted copy)
  const t = target.trim(); let lo = 0, hi = sorted.length - 1, steps = 0, pos = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1; steps++;
    const c = sorted[mid].id.localeCompare(t, undefined, { numeric: true, sensitivity: "base" });
    if (c === 0) { pos = mid; break; }
    if (c < 0) lo = mid + 1; else hi = mid - 1;
  }
  return { book: pos === -1 ? null : sorted[pos], pos, steps, total: sorted.length };
}
function sequentialCost(list, id) {            // how many checks a plain scan needs
  let n = 0;
  for (const b of list) { n++; if (b.id === id) return n; }
  return n;
}

/* ---------------------------------------------------------------------
   6. STORE + PERSISTENCE
   ------------------------------------------------------------------- */
const KEY = "smartlib-data-v3", OLD_KEY = "smartlib-data-v2";
const store = {
  books: new Repository(),
  members: new Repository(),
  history: new Stack(HISTORY_CAP),     // return records
  fines: [],                           // fine ledger
  settings: { rate: 5 },
  index: new HashIndex(10)
};

function seed() {
  [
    ["B105", "Computer Graphics", "Donald Hearn"], ["B102", "The C++ Programming Language", "Bjarne Stroustrup"],
    ["B108", "Computer Organization", "Carl Hamacher"], ["B101", "Data Structures Using C++", "D. S. Malik"],
    ["B107", "Operating System Concepts", "Abraham Silberschatz"], ["B103", "Introduction to Algorithms", "Thomas Cormen"],
    ["B106", "Let Us C++", "Yashavant Kanetkar"], ["B104", "Database System Concepts", "Abraham Silberschatz"],
    ["B109", "Python Crash Course", "Eric Matthes"],
    ["B110", "Automate the Boring Stuff with Python", "Al Sweigart"],
    ["B111", "Effective C++", "Scott Meyers"],
    ["B112", "The C Programming Language", "Brian W. Kernighan"],
    ["B113", "Clean Code", "Robert C. Martin"],
    ["B114", "The Pragmatic Programmer", "Andrew Hunt"],
    ["B115", "Computer Networks", "Andrew S. Tanenbaum"],
    ["B116", "Operating Systems: Three Easy Pieces", "Remzi H. Arpaci-Dusseau"],
    ["B117", "Database Management Systems", "Raghu Ramakrishnan"],
    ["B118", "Artificial Intelligence: A Modern Approach", "Stuart Russell"],
    ["B119", "Deep Learning", "Ian Goodfellow"],
    ["B120", "Hands-On Machine Learning", "Aurélien Géron"],
    ["B121", "Learning Java", "Kathy Sierra"],
    ["B122", "Head First Design Patterns", "Eric Freeman"],
    ["B123", "Introduction to the Theory of Computation", "Michael Sipser"],
    ["B124", "Discrete Mathematics and Its Applications", "Kenneth Rosen"],
    ["B125", "Engineering Mathematics", "B. S. Grewal"],
    ["B126", "The Linux Command Line", "William Shotts"],
    ["B127", "Git Pro", "Scott Chacon"],
    ["B128", "Web Development with HTML, CSS, JavaScript", "Jon Duckett"],
    ["B129", "Eloquent JavaScript", "Marijn Haverbeke"],
    ["B130", "You Don't Know JS", "Kyle Simpson"],
    ["B131", "Computer Architecture", "John L. Hennessy"],
    ["B132", "Digital Design", "M. Morris Mano"],
    ["B133", "Modern Operating Systems", "Andrew S. Tanenbaum"],
    ["B134", "Software Engineering", "Ian Sommerville"],
    ["B135", "Introduction to Algorithms", "Thomas H. Cormen"],
    ["B136", "Data Structures and Algorithm Analysis", "Mark Allen Weiss"],
    ["B137", "The Algorithm Design Manual", "Steven S. Skiena"],
    ["B138", "Programming in C++", "E. Balagurusamy"],
    ["B139", "Let Us C", "Yashavant Kanetkar"],
    ["B140", "Programming with Java", "E. Balagurusamy"],
    ["B141", "Fluent Python", "Luciano Ramalho"],
    ["B142", "The Art of Computer Programming", "Donald E. Knuth"],
    ["B143", "Computer Graphics: Principles and Practice", "John F. Hughes"],
    ["B144", "Fundamentals of Database Systems", "Ramez Elmasri"],
    ["B145", "Cloud Computing", "Rajkumar Buyya"],
    ["B146", "Cyber Security Essentials", "Charles J. Brooks"],
    ["B147", "Hands-On Network Programming with C", "Lewis Van Winkle"],
    ["B148", "Practical Electronics for Inventors", "Paul Scherz"],
    ["B149", "The Innovators", "Walter Isaacson"],
    ["B150", "Atomic Habits", "James Clear"],
    ["B151", "Think Like a Programmer", "V. Anton Spraul"],
    ["B152", "Code Complete", "Steve McConnell"],
    ["B153", "Structure and Interpretation of Computer Programs", "Harold Abelson"]
  ].forEach(([id, title, author]) => store.books.add(new Book({ id, title, author })));
  [
    ["M101", "Sumit", "sumit@example.com"], ["M102", "Aarav", "aarav@example.com"],
    ["M103", "Riya", "riya@example.com"], ["M104", "Kabir", "kabir@example.com"],
    ["M105", "Ananya", "ananya@example.com"],
    ["M106", "Vivaan", "vivaan@example.com"],
    ["M107", "Ishita", "ishita@example.com"],
    ["M108", "Aditya", "aditya@example.com"],
    ["M109", "Meera", "meera@example.com"],
    ["M110", "Arjun", "arjun@example.com"],
    ["M111", "Saanvi", "saanvi@example.com"],
    ["M112", "Reyansh", "reyansh@example.com"],
    ["M113", "Diya", "diya@example.com"],
    ["M114", "Ayaan", "ayaan@example.com"],
    ["M115", "Anika", "anika@example.com"],
    ["M116", "Krishna", "krishna@example.com"],
    ["M117", "Myra", "myra@example.com"],
    ["M118", "Ishaan", "ishaan@example.com"],
    ["M119", "Aadhya", "aadhya@example.com"],
    ["M120", "Rohan", "rohan@example.com"],
    ["M121", "Kiara", "kiara@example.com"],
    ["M122", "Dev", "dev@example.com"],
    ["M123", "Pari", "pari@example.com"],
    ["M124", "Atharv", "atharv@example.com"],
    ["M125", "Sara", "sara@example.com"],
    ["M126", "Yash", "yash@example.com"],
    ["M127", "Nisha", "nisha@example.com"]
  ].forEach(([id, name, email]) => store.members.add({ id, name, email }));
}

function loadStore() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      s.books.forEach(b => store.books.add(makeBook(b)));
      s.members.forEach(m => store.members.add(m));
      (s.history || []).forEach(r => store.history.push(r));
      store.fines = s.fines || [];
      store.settings = Object.assign({ rate: 5 }, s.settings);
      return;
    }
    const legacy = localStorage.getItem(OLD_KEY);          // upgrade data saved by the earlier version
    if (legacy) {
      const s = JSON.parse(legacy), t = today();
      s.books.forEach(b => {
        const loan = b.issuedTo ? { memberId: b.issuedTo, issuedAt: t, dueAt: addDays(t, 14) } : null;
        store.books.add(new Book({ id: b.id, title: b.title, author: b.author, loan, waitlist: b.waitlist }));
      });
      s.members.forEach(m => store.members.add(m));
      (s.history || []).forEach(r => store.history.push({ ...r, loan: null, fineId: null }));
      return;
    }
  } catch (e) { /* unreadable storage — start from the sample data */ }
  store.books = new Repository(); store.members = new Repository(); store.history = new Stack(HISTORY_CAP); store.fines = [];
  seed();
}

let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        v: 3, books: store.books.all(), members: store.members.all(),
        history: store.history.toArray(), fines: store.fines, settings: store.settings
      }));
    } catch (e) { /* storage unavailable — data stays in memory for this session */ }
  }, 150);
}
loadStore();

/* ---------------------------------------------------------------------
   7. LIBRARY SERVICE — all business rules; throws LibraryError
   ------------------------------------------------------------------- */
const memberName = id => { const m = store.members.get(id); return m ? m.name : "Unknown member"; };
const daysLate = loan => (loan ? Math.max(0, Math.floor((today() - loan.dueAt) / DAY)) : 0);
const normaliseId = v => String(v || "").trim().toUpperCase();

const library = {
  getBook(id) { const b = store.books.get(normaliseId(id)); if (!b) throw new BookNotFoundError(id); return b; },
  getMember(id) { const m = store.members.get(normaliseId(id)); if (!m) throw new MemberNotFoundError(id); return m; },

  addBook({ id, title, author, type, size }) {
    id = normaliseId(id); title = String(title || "").trim(); author = String(author || "").trim();
    if (!/^[A-Z0-9_-]{1,12}$/.test(id)) throw new InvalidInputError("Book ID must be 1–12 letters, digits, - or _.");
    if (!title) throw new InvalidInputError("Book title is required.");
    if (store.books.has(id)) throw new DuplicateIdError(id);
    let book;
    if (type === "ebook") {
      const sizeMB = Number(size);
      if (!isFinite(sizeMB) || sizeMB <= 0) throw new InvalidInputError("Enter a valid file size (MB) for the e-book.");
      book = new EBook({ id, title, author, sizeMB });
    } else book = new Book({ id, title, author });
    store.books.add(book);
    return book;
  },
  removeBook(id) {
    const b = library.getBook(id);
    if (b.loan) throw new RemovalBlockedError(`Cannot remove "${b.title}" — it is currently on loan.`);
    store.books.remove(b.id);
    return b;
  },
  addMember({ id, name, email }) {
    id = normaliseId(id); name = String(name || "").trim(); email = String(email || "").trim();
    if (!/^[A-Z0-9_-]{1,12}$/.test(id)) throw new InvalidInputError("Member ID must be 1–12 letters, digits, - or _.");
    if (!name) throw new InvalidInputError("Member name is required.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InvalidInputError("Enter a valid email address.");
    if (store.members.has(id)) throw new DuplicateIdError(id);
    return store.members.add({ id, name, email });
  },
  removeMember(id) {
    const m = library.getMember(id);
    if (store.books.all().some(b => b.issuedTo === m.id)) throw new RemovalBlockedError(`Cannot remove ${m.name} — they still have books on loan.`);
    store.books.all().forEach(b => b.waitlist.remove(m.id));
    store.members.remove(m.id);
    return m;
  },

  issue(bookId, memberId, dateISO) {
    const b = library.getBook(bookId), m = library.getMember(memberId);
    const issuedAt = dateISO ? parseISODate(dateISO) : today();
    if (issuedAt > today()) throw new InvalidInputError("The issue date cannot be in the future.");
    if (!b.loan) {
      b.loan = { memberId: m.id, issuedAt, dueAt: addDays(issuedAt, b.loanDays()) };
      return { status: "issued", book: b, member: m };
    }
    if (b.loan.memberId === m.id) throw new BookAlreadyIssuedError(`${m.name} already has "${b.title}".`);
    if (b.waitlist.has(m.id)) throw new BookAlreadyIssuedError(`${m.name} is already on the waitlist for "${b.title}".`);
    if (!b.waitlist.enqueue(m.id)) throw new WaitlistFullError(b.title);
    return { status: "waitlisted", book: b, member: m, position: b.waitlist.size() };
  },

  returnBook(bookId) {
    const b = library.getBook(bookId);
    if (!b.loan) throw new InvalidInputError("That book is not on loan.");
    const loan = b.loan, late = daysLate(loan);
    const rec = { bookId: b.id, memberId: loan.memberId, loan, returnedAt: Date.now(), daysLate: late, fineId: null };
    store.history.push(rec);                                  // PUSH onto the return history
    b.loan = null;
    const nextId = b.waitlist.dequeue();                      // DEQUEUE the next member in line
    let next = null;
    if (nextId && store.members.get(nextId)) {
      next = store.members.get(nextId);
      b.loan = { memberId: next.id, issuedAt: today(), dueAt: addDays(today(), b.loanDays()) };
    }
    return { book: b, rec, daysLate: late, returnedBy: memberName(rec.memberId), next };
  },

  recordFine(rec, amount, rate, source) {
    const b = store.books.get(rec.bookId);
    const fine = {
      id: "F" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      date: Date.now(), bookId: rec.bookId, bookTitle: b ? b.title : rec.bookId,
      memberId: rec.memberId, memberName: memberName(rec.memberId), days: rec.daysLate, rate, amount, source
    };
    store.fines.push(fine);
    rec.fineId = fine.id;
    return fine;
  },

  undoReturn() {
    const rec = store.history.pop();                           // POP the latest return
    if (!rec) throw new InvalidInputError("Nothing to undo — the return history is empty.");
    const b = store.books.get(rec.bookId);
    if (rec.fineId) store.fines = store.fines.filter(f => f.id !== rec.fineId);
    if (!b) throw new BookNotFoundError(rec.bookId);
    if (!store.members.get(rec.memberId)) throw new MemberNotFoundError(rec.memberId);
    if (b.loan) throw new BookAlreadyIssuedError(`Cannot undo: "${b.title}" already went to ${memberName(b.loan.memberId)} from the waitlist.`);
    b.loan = rec.loan || { memberId: rec.memberId, issuedAt: today(), dueAt: addDays(today(), b.loanDays()) };
    return { book: b, memberName: memberName(rec.memberId) };
  }
};

/* ---------------------------------------------------------------------
   8. USER INTERFACE
   ------------------------------------------------------------------- */
const ui = { searchIds: null, page: "dashboard", pageHooks: {}, lookup: { dash: "", idx: "" } };
const SL = window.SmartLib = { $, esc, icon, toast, store, library, ui, rupees, fmtDate, daysLate, today, render: () => render() };

/* ---- shared UI helpers ---- */
function guard(fn) {
  return (...a) => { try { return fn(...a); } catch (e) { if (e instanceof LibraryError) { toast(e.message, "error"); return null; } throw e; } };
}
const statusPill = b => {
  if (!b.loan) return '<span class="pill ok">Available</span>';
  const late = daysLate(b.loan);
  return late ? `<span class="pill bad">Overdue · ${late}d</span>` : `<span class="pill warn">On loan · ${esc(memberName(b.loan.memberId))}</span>`;
};
const loanStatus = loan => {
  const late = daysLate(loan);
  if (late) return `<span class="pill bad">${late} day${late > 1 ? "s" : ""} overdue</span>`;
  const left = Math.round((loan.dueAt - today()) / DAY);
  return `<span class="pill ${left <= 2 ? "warn" : "ok"}">${left === 0 ? "Due today" : left + " day" + (left > 1 ? "s" : "") + " left"}</span>`;
};
const activeLoans = () => store.books.all().filter(b => b.loan).sort((a, b) => a.loan.dueAt - b.loan.dueAt);
const emptyRow = (cols, text) => `<tr><td colspan="${cols}" class="empty">${text}</td></tr>`;

function fillSelect(sel, opts, emptyText) {
  const prev = sel.value;
  sel.innerHTML = opts.length ? opts.map(o => `<option value="${esc(o.v)}">${esc(o.t)}</option>`).join("") : `<option value="">${emptyText}</option>`;
  if (opts.some(o => o.v === prev)) sel.value = prev;
}

/* ---- instant lookup result (used on the Dashboard and the Index inspector) ---- */
function lookupHTML(query) {
  const r = store.index.search(query);
  if (!r.found) {
    return `<div class="callout bad"><b>No match for “${esc(query)}”</b><p>The ID maps to bucket ${r.home} (${esc(HashIndex.key(query))} mod ${store.index.cap}); it was empty after ${r.probes} check${r.probes > 1 ? "s" : ""}.</p></div>`;
  }
  const b = r.book, scan = sequentialCost(store.books.all(), b.id);
  return `<div class="callout good">
    <div class="callout-top"><span class="badge">${esc(b.id)}</span><b>${esc(b.title)}</b></div>
    <p>${esc(b.author || "Unknown author")} · ${esc(b.detail())} · ${b.loan ? "On loan to " + esc(memberName(b.loan.memberId)) : "Available"}</p>
    <div class="facts">
      <div><small>Bucket</small><b>#${r.slot}</b></div>
      <div><small>Index checks</small><b>${r.probes}</b></div>
      <div><small>Sequential scan</small><b>${scan}</b></div>
    </div>
    <p class="muted">Computed as ${esc(HashIndex.key(b.id))} mod ${store.index.cap} = ${r.home}${r.slot !== r.home ? `, then moved to bucket ${r.slot} after a collision` : ""}.</p>
  </div>`;
}

/* ---- render: all dynamic regions ---- */
function render() {
  store.index.rebuild(store.books.all());

  const q = $("search").value.trim().toLowerCase();
  const hit = o => !q || [o.id, o.title, o.author, o.name, o.email].filter(Boolean).join(" ").toLowerCase().includes(q);
  const allBooks = store.books.all(), allMembers = store.members.all();
  const fb = allBooks.filter(b => hit(b) && (ui.searchIds === null || ui.searchIds.includes(b.id)));
  const fm = allMembers.filter(hit);
  const loans = activeLoans(), overdue = loans.filter(b => daysLate(b.loan) > 0);

  /* Catalog */
  $("bookRows").innerHTML = fb.map(b => `<tr>
      <td><span class="badge">${esc(b.id)}</span></td>
      <td><b>${esc(b.title)}</b></td><td>${esc(b.author) || '<span class="muted">—</span>'}</td>
      <td><span class="tag ${b.type === "ebook" ? "info" : ""}">${b instanceof EBook ? icon("tablet") : icon("book")}${esc(b.detail())}</span></td>
      <td>${statusPill(b)}</td><td>${b.waitlist.size() || '<span class="muted">0</span>'}</td>
      <td class="actions">${b.loan ? "" : `<button class="mini-btn" data-act="issue" data-id="${esc(b.id)}">Issue</button>`}<button class="del" data-type="book" data-id="${esc(b.id)}" title="Remove ${esc(b.title)}" aria-label="Remove ${esc(b.title)}">${icon("trash")}</button></td></tr>`
  ).join("") || emptyRow(7, "No books match.");
  $("bookCount").textContent = `${fb.length} of ${allBooks.length} title${allBooks.length === 1 ? "" : "s"} shown`;

  /* Members */
  $("memberRows").innerHTML = fm.map(m => {
    const n = allBooks.filter(b => b.issuedTo === m.id).length;
    return `<tr><td><span class="badge">${esc(m.id)}</span></td>
      <td><div class="who"><span class="avatar sm">${esc(m.name.charAt(0).toUpperCase())}</span>${esc(m.name)}</div></td>
      <td>${esc(m.email) || '<span class="muted">—</span>'}</td><td>${n ? `<span class="pill warn">${n}</span>` : '<span class="muted">0</span>'}</td>
      <td class="actions"><button class="del" data-type="member" data-id="${esc(m.id)}" title="Remove ${esc(m.name)}" aria-label="Remove ${esc(m.name)}">${icon("trash")}</button></td></tr>`;
  }).join("") || emptyRow(5, "No members match.");
  $("memberCount").textContent = `${fm.length} of ${allMembers.length} member${allMembers.length === 1 ? "" : "s"} shown`;

  /* Dashboard */
  $("statBooks").textContent = allBooks.length;
  $("statMembers").textContent = allMembers.length;
  $("statIssued").textContent = loans.length;
  $("statOverdue").textContent = overdue.length;
  const nl = $("navLoans"); nl.textContent = loans.length; nl.hidden = loans.length === 0;

  const loanRow = (b, withAction) => `<tr><td><b>${esc(b.title)}</b><div class="muted sm">${esc(b.id)}</div></td><td>${esc(memberName(b.loan.memberId))}</td>
      <td>${fmtDate(b.loan.issuedAt)}</td><td>${fmtDate(b.loan.dueAt)}</td><td>${loanStatus(b.loan)}</td>${withAction ? `<td class="actions"><button class="mini-btn" data-act="return" data-id="${esc(b.id)}">Return</button></td>` : ""}</tr>`;
  $("dashLoanRows").innerHTML = loans.slice(0, 6).map(b => loanRow(b, false)).join("") || emptyRow(5, "No books are on loan right now.");
  $("loanRows").innerHTML = loans.map(b => loanRow(b, true)).join("") || emptyRow(6, "No books are on loan right now.");

  const waiting = allBooks.filter(b => b.waitlist.size() > 0);
  const attention = [
    ...overdue.map(b => `<div class="row-item bad"><span class="dotb"></span><div><b>${esc(b.title)}</b><small>${esc(memberName(b.loan.memberId))} · ${daysLate(b.loan)} day(s) overdue · est. fine ${rupees(daysLate(b.loan) * store.settings.rate)}</small></div></div>`),
    ...waiting.map(b => `<div class="row-item warn"><span class="dotb"></span><div><b>${esc(b.title)}</b><small>${b.waitlist.size()} member${b.waitlist.size() > 1 ? "s" : ""} waiting · next: ${esc(memberName(b.waitlist.toArray()[0]))}</small></div></div>`)
  ];
  $("attentionPanel").innerHTML = attention.join("") || `<div class="allclear">${icon("check")}<b>All clear</b><span>No overdue loans or waitlists.</span></div>`;
  if (ui.lookup.dash) $("dashLookupResult").innerHTML = lookupHTML(ui.lookup.dash);

  /* Circulation */
  const sortedBooks = [...allBooks].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  fillSelect($("issueBook"), sortedBooks.map(b => ({ v: b.id, t: `${b.id} – ${b.title}${b.loan ? " (on loan)" : ""}` })), "No books");
  fillSelect($("issueMember"), allMembers.map(m => ({ v: m.id, t: `${m.id} – ${m.name}` })), "No members");
  fillSelect($("returnBook"), loans.map(b => ({ v: b.id, t: `${b.id} – ${b.title} (${memberName(b.loan.memberId)})` })), "No books on loan");
  $("issueDate").max = toISODate(Date.now());
  if (!$("issueDate").value) $("issueDate").value = toISODate(Date.now());

  $("queuePanel").innerHTML = waiting.map(b => `<div class="qrow"><b>${esc(b.title)}</b><div class="chips">${b.waitlist.toArray().map((m, i) => `<span class="qchip">${i === 0 ? "<em>NEXT</em>" : ""}${esc(memberName(m))}</span>`).join('<span class="arrow">→</span>')}</div></div>`).join("")
    || `<p class="empty-note">No one is waiting for a book.</p>`;
  $("stackPanel").innerHTML = store.history.toArray().reverse().map((r, i) => {
    const b = store.books.get(r.bookId);
    return `<div class="hrow ${i === 0 ? "top" : ""}">${i === 0 ? "<em>LATEST</em>" : ""}<b>${esc(b ? b.title : "(removed book)")}</b><span>returned by ${esc(memberName(r.memberId))}${r.daysLate ? ` · ${r.daysLate}d late` : ""}</span></div>`;
  }).join("") || `<p class="empty-note">No returns yet.</p>`;
  $("undoBtn").disabled = store.history.size() === 0;

  /* Fines */
  const total = store.fines.reduce((s, f) => s + (f.amount || 0), 0);
  $("fineCount").textContent = store.fines.length;
  $("fineTotal").textContent = rupees(total);
  if (document.activeElement !== $("policyRate")) $("policyRate").value = store.settings.rate;
  if (!$("fineRate").dataset.touched) $("fineRate").value = store.settings.rate;
  $("fineRows").innerHTML = [...store.fines].reverse().map(f => `<tr><td>${fmtDate(f.date)}</td><td><b>${esc(f.bookTitle)}</b></td><td>${esc(f.memberName)}</td><td>${f.days}</td>
      <td><b>${rupees(f.amount)}</b>${f.source === "local" ? ' <span class="muted sm">(backend offline)</span>' : ""}</td></tr>`).join("") || emptyRow(5, "No fines recorded yet.");

  /* System Console — index inspector */
  renderIndexInspector();

  save();
}

function renderIndexInspector() {
  const ix = store.index;
  $("indexMetrics").innerHTML = [
    ["Titles indexed", ix.count], ["Buckets", ix.cap], ["Load factor", ix.loadFactor().toFixed(2)], ["Collisions", ix.collisions]
  ].map(([k, v]) => `<div class="metric"><small>${k}</small><b>${v}</b></div>`).join("");
  $("idxFormula").innerHTML = `Bucket = numeric part of the ID mod <b>${ix.cap}</b>. If a bucket is taken, the next free one is used (linear probing). The table doubles when it is 70% full.`;
  const hl = ui.lookup.idx ? ix.search(ui.lookup.idx) : null;
  $("idxBuckets").innerHTML = ix.table.map((e, i) => {
    const on = hl && hl.found && hl.slot === i;
    return e
      ? `<div class="bucket full ${on ? "hit" : ""}"><div><b>#${i}</b><span class="tag good">Occupied</span></div><p><b>${esc(e.book.id)}</b> ${esc(e.book.title)}</p>
         <small>${HashIndex.key(e.book.id)} mod ${ix.cap} = ${e.home}${e.home !== i ? ` → probed to #${i}` : " · direct hit"}</small></div>`
      : `<div class="bucket"><div><b>#${i}</b><span class="tag">Empty</span></div><p class="muted">Available</p></div>`;
  }).join("");
  if (ui.lookup.idx) $("idxResult").innerHTML = lookupHTML(ui.lookup.idx);
}

/* ---- navigation (hash-based so Back / Forward / deep links work) ---- */
const PAGES = ["dashboard", "books", "members", "circulation", "fines", "console", "graphics"];
const TITLES = { dashboard: "Dashboard", books: "Catalog", members: "Members", circulation: "Circulation", fines: "Fines", console: "System Console", graphics: "Graphics Studio" };

function showPage(name) {
  if (!PAGES.includes(name)) name = "dashboard";
  ui.page = name;
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === "page-" + name));
  document.querySelectorAll("#nav a, aside nav a").forEach(a => {
    const on = a.dataset.page === name;
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  document.title = `${TITLES[name]} · SmartLib`;
  closeDrawer();
  window.scrollTo(0, 0);
  (ui.pageHooks["*"] || []).forEach(fn => fn(name));
  (ui.pageHooks[name] || []).forEach(fn => fn());
}
SL.onPage = (name, fn) => { (ui.pageHooks[name] = ui.pageHooks[name] || []).push(fn); };
SL.onAnyPage = fn => { (ui.pageHooks["*"] = ui.pageHooks["*"] || []).push(fn); };
window.addEventListener("hashchange", () => showPage(location.hash.slice(1)));

/* mobile drawer */
const openDrawer = () => { document.body.classList.add("drawer-open"); };
function closeDrawer() { document.body.classList.remove("drawer-open"); }
$("menuBtn").onclick = openDrawer;
$("scrim").onclick = closeDrawer;

/* ---- modals ---- */
function openModal(id) {
  const m = $(id); m.classList.add("open");
  setTimeout(() => { const f = m.querySelector("input,select"); if (f) f.focus(); }, 30);
}
function closeModal(id) { $(id).classList.remove("open"); }
document.addEventListener("click", e => {
  const o = e.target.closest("[data-open]"); if (o) return openModal(o.dataset.open);
  if (e.target.closest("[data-close]")) return e.target.closest(".modal").classList.remove("open");
  if (e.target.classList && e.target.classList.contains("modal")) e.target.classList.remove("open");
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") document.querySelectorAll(".modal.open").forEach(m => m.classList.remove("open"));
  if (e.key === "Enter" && e.target.closest(".modal.open") && e.target.tagName === "INPUT") {
    const btn = e.target.closest(".modal").querySelector(".box-actions .btn:not(.ghost)"); if (btn) btn.click();
  }
});

/* ---- catalog: add / remove ---- */
$("bType").onchange = () => { $("bSizeField").hidden = $("bType").value !== "ebook"; };
$("saveBook").onclick = guard(() => {
  const b = library.addBook({ id: $("bId").value, title: $("bTitle").value, author: $("bAuthor").value, type: $("bType").value, size: $("bSize").value });
  ["bId", "bTitle", "bAuthor", "bSize"].forEach(i => { $(i).value = ""; });
  $("bType").value = "print"; $("bSizeField").hidden = true;
  closeModal("bookModal"); render(); toast(`“${b.title}” added to the catalog.`, "success");
});
$("saveMember").onclick = guard(() => {
  const m = library.addMember({ id: $("mId").value, name: $("mName").value, email: $("mEmail").value });
  ["mId", "mName", "mEmail"].forEach(i => { $(i).value = ""; });
  closeModal("memberModal"); render(); toast(`${m.name} added as a member.`, "success");
});
$("removeBookBtn").onclick = guard(() => {
  const id = $("removeBookId").value.trim(); if (!id) return toast("Enter a Book ID to remove.", "error");
  const b = library.removeBook(id); $("removeBookId").value = ""; ui.searchIds = null; render(); toast(`“${b.title}” removed.`, "success");
});
$("removeMemberBtn").onclick = guard(() => {
  const id = $("removeMemberId").value.trim(); if (!id) return toast("Enter a Member ID to remove.", "error");
  const m = library.removeMember(id); $("removeMemberId").value = ""; render(); toast(`${m.name} removed.`, "success");
});
[["removeBookId", "removeBookBtn"], ["removeMemberId", "removeMemberBtn"]].forEach(([i, b]) => $(i).addEventListener("keydown", e => { if (e.key === "Enter") $(b).click(); }));

document.addEventListener("click", guard(e => {
  const d = e.target.closest(".del");
  if (d) {
    if (d.dataset.type === "book") { const b = library.removeBook(d.dataset.id); ui.searchIds = null; toast(`“${b.title}” removed.`, "success"); }
    else { const m = library.removeMember(d.dataset.id); toast(`${m.name} removed.`, "success"); }
    return render();
  }
  const a = e.target.closest("[data-act]");
  if (!a) return;
  if (a.dataset.act === "issue") { location.hash = "#circulation"; $("issueBook").value = a.dataset.id; }
  if (a.dataset.act === "return") { $("returnBook").value = a.dataset.id; doReturn(a.dataset.id); }
}));

/* ---- catalog: search & sort ---- */
$("searchBtn").onclick = guard(async () => {
  const f = $("searchField").value, kw = $("searchKey").value.trim(), books = store.books.all();
  if (!kw) return toast("Type something to search.", "error");
  let info;
  if (f === "id") {
    const r = binarySearchById(books, kw);
    ui.searchIds = r.book ? [r.book.id] : [];
    info = r.book ? `Binary search found it at sorted position ${r.pos + 1} in ${r.steps} step(s); a sequential scan would need up to ${r.total}.` : `Binary search: “${kw}” not found after ${r.steps} step(s).`;
  } else if (f === "hash") {
    const r = store.index.search(kw);
    ui.searchIds = r.found ? [r.book.id] : [];
    info = r.found ? `Instant index: found “${r.book.title}” in bucket #${r.slot} after ${r.probes} check(s); a sequential scan needs ${sequentialCost(books, r.book.id)}.` : `Instant index: “${kw}” not found after ${r.probes} check(s).`;
  } else {
    const r = linearSearch(books, f, kw);
    ui.searchIds = r.found.map(b => b.id);
    info = `Sequential search: ${r.comps} comparisons, ${r.found.length} match(es).`;
  }
  $("searchInfo").textContent = info; render();
});
$("searchKey").addEventListener("keydown", e => { if (e.key === "Enter") $("searchBtn").click(); });
$("clearSearchBtn").onclick = () => { ui.searchIds = null; $("searchKey").value = ""; $("searchInfo").textContent = ""; render(); };
$("sortBtn").onclick = () => {
  const books = store.books.all(), algo = $("sortAlgo").value, key = $("sortKey").value;
  if (books.length < 2) return toast("Need at least 2 books to sort.", "error");
  cmpCount = moveCount = 0;
  ALGOS[algo][1](books, key);
  store.books.setOrder(books);
  $("sortInfo").textContent = `${ALGOS[algo][0]} sort by ${KEY_LABEL[key]}: ${cmpCount} comparisons, ${moveCount} moves.`;
  render();
};

/* topbar search filters the catalog / members */
$("search").addEventListener("input", () => {
  if (!["books", "members"].includes(ui.page)) location.hash = "#books";
  render();
});

/* ---- circulation ---- */
$("issueBtn").onclick = guard(() => {
  const r = library.issue($("issueBook").value, $("issueMember").value, $("issueDate").value);
  toast(r.status === "issued" ? `“${r.book.title}” issued to ${r.member.name} — due ${fmtDate(r.book.loan.dueAt)}.` : `Book is on loan — ${r.member.name} joined the waitlist (position ${r.position}).`, r.status === "issued" ? "success" : "info");
  render();
});

async function doReturn(bookId) {
  let res;
  try { res = library.returnBook(bookId); }
  catch (e) { if (e instanceof LibraryError) return toast(e.message, "error"); throw e; }

  let fineLine = "", fine = null;
  if (res.daysLate > 0) {
    const rate = store.settings.rate;
    const calc = await SL.engine.computeFine(res.daysLate, rate);
    fine = library.recordFine(res.rec, calc.amount, rate, calc.source);
    fineLine = `<div class="facts"><div><small>Days late</small><b>${res.daysLate}</b></div><div><small>Rate / day</small><b>${rupees(rate)}</b></div><div><small>Fine charged</small><b>${rupees(calc.amount)}</b></div></div>`;
  }
  $("returnResult").innerHTML = `<div class="callout ${fine ? "warn" : "good"}"><b>“${esc(res.book.title)}” returned by ${esc(res.returnedBy)}</b>
    <p>${res.next ? `Automatically issued to ${esc(res.next.name)} (next on the waitlist) — due ${fmtDate(res.book.loan.dueAt)}.` : "The book is available again."}</p>${fineLine}</div>`;
  toast(`“${res.book.title}” returned${fine ? ` — fine ${rupees(fine.amount)}` : ""}${res.next ? `; issued to ${res.next.name}` : ""}.`, fine ? "info" : "success");
  render();
}
$("returnBtn").onclick = () => { const id = $("returnBook").value; if (!id) return toast("Select an issued book to return.", "error"); doReturn(id); };
$("undoBtn").onclick = guard(() => {
  const r = library.undoReturn();
  $("returnResult").innerHTML = "";
  toast(`Undo done: “${r.book.title}” is back with ${r.memberName}.`, "success"); render();
});

/* ---- instant lookup (dashboard + index inspector) ---- */
function runLookup(which, inputId, outId) {
  const q = $(inputId).value.trim();
  if (!q) return toast("Enter a Book ID to look up.", "error");
  ui.lookup[which] = q; $(outId).innerHTML = lookupHTML(q);
  if (which === "idx") renderIndexInspector();
}
$("dashLookupBtn").onclick = () => runLookup("dash", "dashLookupInput", "dashLookupResult");
$("idxBtn").onclick = () => runLookup("idx", "idxInput", "idxResult");
$("dashLookupInput").addEventListener("keydown", e => { if (e.key === "Enter") $("dashLookupBtn").click(); });
$("idxInput").addEventListener("keydown", e => { if (e.key === "Enter") $("idxBtn").click(); });
$("idxReset").onclick = () => { ui.lookup.idx = ""; $("idxInput").value = ""; $("idxResult").innerHTML = ""; renderIndexInspector(); };

/* ---- fines: policy ---- */
$("policySave").onclick = () => {
  const v = Number($("policyRate").value);
  if (!Number.isInteger(v) || v < 0 || v > 10000) return toast("Enter a whole number between 0 and 10000.", "error");
  store.settings.rate = v; $("fineRate").dataset.touched = ""; render(); toast(`Fine rate set to ${rupees(v)} per day.`, "success");
};
$("fineRate").addEventListener("input", () => { $("fineRate").dataset.touched = "1"; });

/* ---- console tabs ---- */
$("consoleTabs").addEventListener("click", e => {
  const t = e.target.closest(".tab"); if (!t) return;
  document.querySelectorAll("#consoleTabs .tab").forEach(x => x.classList.toggle("on", x === t));
  document.querySelectorAll("#page-console .panel").forEach(p => p.classList.toggle("on", p.id === "tab-" + t.dataset.tab));
  (ui.pageHooks["console:" + t.dataset.tab] || []).forEach(fn => fn());
});

/* ---- start ---- */
$("today").textContent = new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
render();
showPage(location.hash.slice(1) || "dashboard");


/* #####################################################################
   9. BACKEND CLIENT
   ##################################################################### */
/* =====================================================================
   SmartLib — backend engine client
   ---------------------------------------------------------------------
   Talks to the SmartLib C++ backend (default http://localhost:8080):
     /api/status        service heartbeat
     /api/fine          late fee (multiplier unit)
     /api/booth         multiplier with every step
     /api/strings       text processing routines
     /api/search        title / author text match
     /api/control_unit  control word + clock-step micro-operations
     /api/pipeline      5-stage pipeline scenarios
   Everything here only sends the inputs and renders the answer.
   ===================================================================== */
(function () {
  "use strict";
  const { $, esc, toast, icon, rupees, ui } = SmartLib;

  /* ---------------------------------------------------------------
     Connection handling
     --------------------------------------------------------------- */
  const hosts = [...new Set([
    /^https?:$/.test(location.protocol) && location.hostname ? location.hostname : null,
    "localhost", "127.0.0.1"
  ].filter(Boolean))];
  let hostIndex = 0, online = null;
  const OFFLINE_MSG = "The SmartLib backend is offline. Start it with StartBackend.bat, then try again.";

  function setOnline(on) {
    if (online === on) return;
    online = on;
    document.querySelectorAll("#serverChip, [data-server-chip]").forEach(chip => {
      chip.classList.toggle("on", on);
      chip.classList.toggle("off", !on);
      chip.querySelector("span").textContent = on ? "Backend online" : "Backend offline";
    });
    if (on) loadConsoleIfVisible();
  }

  async function request(path, { quiet = false } = {}) {
    for (let i = 0; i < hosts.length; i++) {
      const host = hosts[(hostIndex + i) % hosts.length];
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 4000);
      try {
        const res = await fetch(`http://${host}:8080${path}`, { signal: ctl.signal });
        // the server may leave raw line breaks inside JSON text; remove them before parsing
        const data = JSON.parse((await res.text()).replace(/[\r\n]+/g, ""));
        hostIndex = (hostIndex + i) % hosts.length;
        setOnline(true);
        if (data && data.error) { if (!quiet) toast(data.error, "error"); return null; }
        return data;
      } catch (e) { /* try the next host name */ }
      finally { clearTimeout(timer); }
    }
    setOnline(false);
    if (!quiet) toast(OFFLINE_MSG, "error");
    return null;
  }
  const ping = () => request("/api/status", { quiet: true });
  ping(); setInterval(() => { if (!document.hidden) ping(); }, 8000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) ping(); });

  const kv = rows => '<div class="kv">' + rows.map(([k, v]) => `<span>${esc(k)}</span><b>${v}</b>`).join("") + "</div>";
  const code = v => `<code>${esc(v)}</code>`;
  const offlineBox = () => `<div class="callout bad"><b>Backend offline</b><p>${OFFLINE_MSG}</p></div>`;
  function controlText(c) {
    if (!c) return "—";
    const on = [];
    if (c.reg_read) on.push("register read"); if (c.alu_enable) on.push("ALU"); if (c.reg_write) on.push("register write");
    if (c.flag_write) on.push("flags"); if (c.mem_read) on.push("memory read");
    return `word ${c.word_hex} (${on.join(" + ") || "none"})`;
  }
  const onEnter = (ids, fn) => ids.forEach(id => $(id).addEventListener("keydown", e => { if (e.key === "Enter") fn(); }));
  const wholeNumber = v => /^-?\d{1,19}$/.test(String(v).trim());

  /* ---------------------------------------------------------------
     Public API used by the rest of the app
     --------------------------------------------------------------- */
  SmartLib.engine = {
    /* Late fee used when an overdue book is returned. Falls back to plain
       arithmetic (and says so in the ledger) if the backend is unreachable. */
    async computeFine(days, rate) {
      const d = await request(`/api/fine?days=${days}&rate=${rate}`, { quiet: true });
      return d && typeof d.fine === "number" ? { amount: d.fine, source: "engine" } : { amount: days * rate, source: "local" };
    }
  };

  /* ---------------------------------------------------------------
     Fines page — calculator
     --------------------------------------------------------------- */
  async function runFine() {
    const days = $("fineDays").value.trim(), rate = $("fineRate").value.trim();
    if (!/^\d{1,9}$/.test(days) || !/^\d{1,9}$/.test(rate)) return toast("Days and rate must be whole numbers (0 or more).", "error");
    const d = await request(`/api/fine?days=${days}&rate=${rate}`, { quiet: true });
    if (!d) { $("fineResult").innerHTML = offlineBox(); return; }
    if (d.error) return toast(d.error, "error");
    $("fineResult").innerHTML = kv([
      ["Days late", d.days], ["Fine per day", rupees(d.rate_per_day)],
      ["Total fine", `<span class="big">${rupees(d.fine)}</span>`],
      ["Calculated by", "SmartLib backend · multiplier unit"], ["Control signals", esc(controlText(d.control))]
    ]);
  }
  $("fineBtn").onclick = runFine;
  onEnter(["fineDays", "fineRate"], runFine);

  /* ---------------------------------------------------------------
     System Console — Arithmetic unit (multiplier)
     --------------------------------------------------------------- */
  let boothData = null;
  function drawBoothSteps() {
    if (!boothData) return;
    const only = $("boothOnlyOps").checked;
    const rows = boothData.steps.filter(s => !only || s.op !== "no change").map(s => {
      const cls = s.op === "A = A - M" ? "op-sub" : s.op === "A = A + M" ? "op-add" : "";
      return `<tr class="${cls}"><td>${s.step}</td><td>${esc(s.pair)}</td><td>${esc(s.op)}</td><td class="mono">${esc(s.A)}</td><td class="mono">${esc(s.Q)}</td><td>${s.q_1}</td></tr>`;
    }).join("");
    $("boothSteps").innerHTML = rows || '<tr><td colspan="6" class="empty">No add / subtract steps for these numbers.</td></tr>';
  }
  async function runBooth() {
    const a = $("boothA").value.trim(), b = $("boothB").value.trim();
    if (!wholeNumber(a) || !wholeNumber(b)) return toast("Enter two whole numbers.", "error");
    const d = await request(`/api/booth?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`, { quiet: true });
    if (!d) { $("boothResult").innerHTML = offlineBox(); $("boothStepsWrap").hidden = true; return; }
    if (d.error) return toast(d.error, "error");
    boothData = d;
    $("boothResult").innerHTML = kv([
      ["M × Q", `${esc(d.a)} × ${esc(d.b)}`], ["Product (128-bit)", code(d.product)],
      ["Low 64 bits (Q)", code(d.low)], ["High 64 bits (A)", code(d.high)],
      ["Additions / subtractions", `${d.additions} / ${d.subtractions}`],
      ["Matches built-in multiply", d.matches_imul ? "Yes" : "No"], ["Control signals", esc(controlText(d.control))]
    ]);
    $("boothStepsWrap").hidden = false; drawBoothSteps();
  }
  $("boothBtn").onclick = runBooth;
  $("boothOnlyOps").onchange = drawBoothSteps;
  onEnter(["boothA", "boothB"], runBooth);

  /* ---------------------------------------------------------------
     System Console — Text engine
     --------------------------------------------------------------- */
  async function runStrings() {
    const s = $("strText").value, c = $("strChar").value, t = $("strOther").value;
    if (!s) return toast("Enter some text first.", "error");
    let q = `/api/strings?s=${encodeURIComponent(s)}`;
    if (c) q += `&c=${encodeURIComponent(c[0])}`;
    if (t) q += `&t=${encodeURIComponent(t)}`;
    const d = await request(q, { quiet: true });
    if (!d) { $("strResult").innerHTML = offlineBox(); return; }
    if (d.error) return toast(d.error, "error");
    const rows = [
      ["Length", d.length], ["Copy", `${code(d.copy)} · ${d.copied} characters`],
      ["Compare with copy", d.compare_with_copy === 0 ? "Equal" : "Different"],
      ["Upper case", `${code(d.upper)} · ${d.letters_changed} letters changed`],
      ["Reversed", code(d.reversed)], ["Palindrome", d.palindrome ? "Yes" : "No"]
    ];
    if (d.count) rows.push([`Count of “${d.count.char}”`, d.count.times]);
    if (d.other) {
      rows.push([`Find “${d.other.text}”`, d.other.found_at < 0 ? "Not found" : "Found at index " + d.other.found_at]);
      rows.push([`Compare with “${d.other.text}”`, d.other.compare === 0 ? "Equal" : d.other.compare < 0 ? "Smaller (comes first)" : "Greater (comes later)"]);
    }
    rows.push(["Control signals", esc(controlText(d.control))]);
    $("strResult").innerHTML = kv(rows);
  }
  function mark(text, pos, len) {
    if (pos < 0) return esc(text);
    return esc(text.slice(0, pos)) + "<mark>" + esc(text.slice(pos, pos + len)) + "</mark>" + esc(text.slice(pos + len));
  }
  async function runServerSearch() {
    const word = $("coaSearch").value.trim();
    if (!/^[\x20-\x7E]{1,200}$/.test(word)) return toast("Enter a word using plain letters, digits or symbols.", "error");
    const d = await request(`/api/search?q=${encodeURIComponent(word)}`, { quiet: true });
    if (!d) { $("coaSearchInfo").textContent = OFFLINE_MSG; return; }
    if (d.error) return toast(d.error, "error");
    $("coaSearchInfo").textContent = `${d.count} record(s) found · ${controlText(d.control)}`;
    $("coaSearchRows").innerHTML = d.count === 0 ? '<tr><td colspan="5" class="empty">No record matches.</td></tr>' : d.results.map(b =>
      `<tr><td><span class="badge">${b.id}</span></td><td>${b.matched_in === "title" ? mark(b.title, b.position, word.length) : esc(b.title)}</td>` +
      `<td>${b.matched_in === "author" ? mark(b.author, b.position, word.length) : esc(b.author) || "—"}</td><td>${esc(b.matched_in)} @ ${b.position}</td>` +
      `<td><span class="pill ${b.issued ? "warn" : "ok"}">${b.issued ? "Issued" : "Available"}</span></td></tr>`).join("");
  }
  $("coaSearchBtn").onclick = runServerSearch;
  onEnter(["coaSearch"], runServerSearch);
  $("strBtn").onclick = runStrings;
  onEnter(["strText", "strChar", "strOther"], runStrings);

  /* ---------------------------------------------------------------
     System Console — Control unit
     --------------------------------------------------------------- */
  const SIGNALS = [
    ["reg_read", "Register read"], ["alu_enable", "ALU enable"], ["reg_write", "Register write"], ["flag_write", "Flag write"],
    ["mem_read", "Memory read"], ["mem_write", "Memory write"], ["branch", "Branch evaluate"], ["pc_write", "PC write"]
  ];
  let cuLoaded = false;
  async function loadControlUnit() {
    const opcode = $("cuOpcodeSelect").value;
    const d = await request(`/api/control_unit?opcode=${opcode}`, { quiet: true });
    if (!d) { $("cuOpDescription").innerHTML = "Backend offline — start the backend to decode instructions."; return; }
    cuLoaded = true;
    $("cuOpDescription").textContent = `${d.name}: ${d.description}`;
    $("cuSignalsGrid").innerHTML = SIGNALS.map(([k, label]) => {
      const on = d.signals && d.signals[k];
      return `<div class="signal ${on ? "on" : ""}"><i></i><div><b>${label}</b><small>${on ? "Active" : "Inactive"}</small></div></div>`;
    }).join("");
    const active = SIGNALS.filter(([k]) => d.signals[k]).map(([, l]) => l);
    $("cuWordKv").innerHTML = kv([
      ["Opcode", `${d.opcode} (${esc(d.name)})`], ["Control word (decimal)", d.word], ["Control word (hex)", code(d.word_hex)],
      ["Control word (binary)", code((d.word >>> 0).toString(2).padStart(16, "0"))], ["Active signals", `${active.length} / 8`]
    ]);
    $("cuCycleRows").innerHTML = (d.cycles || []).map(c => {
      const sigs = Object.keys(c.signals).filter(k => c.signals[k]).map(k => `<span class="badge">${esc(k.replace("_", " "))}</span>`).join(" ");
      return `<tr><td><b>T${c.step}</b></td><td>${esc(c.name)}</td><td><code>${esc(c.micro_op)}</code></td><td>${sigs || '<span class="muted">none</span>'}</td><td><code>${esc(c.word_hex)}</code></td></tr>`;
    }).join("");
  }
  $("cuDecodeBtn").onclick = loadControlUnit;
  $("cuOpcodeSelect").onchange = loadControlUnit;

  /* ---------------------------------------------------------------
     System Console — Pipeline simulator
     --------------------------------------------------------------- */
  let pipe = null, cycle = -1, timer = null;
  const STAGES = ["IF", "ID", "EX", "MEM", "WB"];
  const stageOf = v => (v || "-").replace("*", "");

  function stopAnim() {
    if (timer) { clearInterval(timer); timer = null; }
    $("pipeAnimateBtn").innerHTML = `${icon("play")}<span>Play</span>`;
  }
  /* Plain-language explanations for each scenario (the numbers still come from the backend). */
  const SIMPLE = {
    ideal: {
      title: "Smooth run — one instruction finishes every tick",
      desc: "Five instructions enter the line one after another. Once the line is full, a new instruction finishes on every clock tick.",
      note: "Total = 5 stages + (5 − 1) more instructions = 9 ticks, instead of 25 without a pipeline.",
      says: ["R1 = R2 + R3", "R4 = R5 − R6", "R7 = R8 × R9", "Load R10 from memory", "Store R10 to memory"]
    },
    hazard_stall: {
      title: "Waiting for a result — the line has to pause",
      desc: "Instruction I2 needs R1, but I1 has not saved R1 yet. I2 must wait (2 stall ticks) until the answer is ready.",
      note: "A stall is an empty slot (bubble). It costs 2 extra ticks for everyone behind.",
      says: ["R1 = R2 + R3 (saves R1 late)", "R4 = R1 − R5 (needs R1, so it waits)", "R6 = R7 × R8 (delayed by the wait)", "Load R9 from memory", "Store R9 to memory"]
    },
    hazard_forward: {
      title: "Shortcut — hand the answer over early",
      desc: "Same problem as before, but the hardware passes I1's answer straight to I2 without waiting for it to be saved. No stall is needed.",
      note: "This shortcut is called forwarding. The * mark shows where the early answer was used.",
      says: ["R1 = R2 + R3 (answer sent early)", "R4 = R1 − R5 (uses the early answer*)", "R6 = R7 × R8", "Load R9 from memory", "Store R9 to memory"]
    },
    branch: {
      title: "Jump instruction — wrong guesses are thrown away",
      desc: "The line already fetched I4 and I5 before it knew the jump would happen. Those two are cancelled (flushed) and fetching restarts at the jump target.",
      note: "Cancelled instructions are wasted ticks — 2 extra ticks here.",
      says: ["R1 = R2 + R3", "Compare R1 with 0", "Jump if equal (decision made here)", "Fetched by mistake — cancelled", "Fetched by mistake — cancelled", "Instruction at the jump target"]
    }
  };
  const STAGE_PLAIN = { IF: "Fetch", ID: "Decode", EX: "Execute", MEM: "Memory", WB: "Write back" };

  async function loadPipeline() {
    const mode = $("pipelineModeSelect").value;
    const d = await request(`/api/pipeline?mode=${encodeURIComponent(mode)}`, { quiet: true });
    if (!d) { $("pipelineBannerTitle").textContent = "Backend offline"; $("pipelineBannerDesc").textContent = OFFLINE_MSG; $("pipelineBannerNote").textContent = ""; return; }
    pipe = d; cycle = -1; stopAnim();
    const sm = SIMPLE[mode] || SIMPLE.ideal;
    pipe.instructions.forEach((ins, i) => { ins.plain = sm.says[i] || ins.desc; });
    const times = Number(d.speedup).toFixed(2);
    $("pipeMetrics").innerHTML = [
      ["With pipeline", d.total_cycles + " ticks", "all instructions finished"],
      ["Without pipeline", d.non_pipelined_cycles + " ticks", "one instruction at a time"],
      ["Faster by", times + "×", "without ÷ with"],
      ["Waiting ticks", d.stall_cycles, d.stall_cycles ? "lost to stalls / flushes" : "none lost"]
    ].map(([k, v, n]) => `<div class="metric"><small>${k}</small><b>${v}</b><em>${n}</em></div>`).join("");
    $("pipelineBanner").classList.toggle("alert", !!d.has_hazard);
    $("pipelineBannerTitle").textContent = sm.title; $("pipelineBannerDesc").textContent = sm.desc; $("pipelineBannerNote").textContent = sm.note;
    drawPipeline();
  }
  function chip(val) {
    const s = stageOf(val);
    if (s === "-") return '<span class="dash">–</span>';
    return `<span class="stg st-${s}">${s === "STALL" ? "Wait" : s === "FLUSH" ? "Cancel" : esc(val)}</span>`;
  }
  function drawPipeline() {
    if (!pipe) return;
    const n = pipe.total_cycles;
    let head = "<tr><th>#</th><th>Instruction</th><th>What it does</th>";
    for (let c = 1; c <= n; c++) head += `<th class="${cycle === c ? "cur" : ""}">C${c}</th>`;
    $("pipelineTableHead").innerHTML = head + "</tr>";
    $("pipelineTableBody").innerHTML = pipe.instructions.map(i =>
      `<tr><td><b>${esc(i.id)}</b></td><td class="mono">${esc(i.code)}</td><td class="sm">${esc(i.plain || i.desc)}</td>` +
      Array.from({ length: n }, (_, k) => `<td class="${cycle === k + 1 ? "cur" : ""}">${chip(i.grid[k])}</td>`).join("") + "</tr>"
    ).join("");
    $("pipeCurrentCycleLabel").textContent = cycle === -1 ? `Whole timeline (${n} ticks)` : `Tick ${cycle} of ${n}`;
    drawRegisters();
  }
  function drawRegisters() {
    const defs = STAGES.map(st => [st, STAGE_PLAIN[st]]);
    const at = {};
    if (pipe && cycle !== -1) pipe.instructions.forEach(i => { const s = stageOf(i.grid[cycle - 1]); if (STAGES.includes(s) && !at[s]) at[s] = i; });
    $("pipeRegistersGrid").innerHTML = defs.map(([st, name]) => {
      const inst = at[st];
      const body = cycle === -1 ? '<span class="muted">Press Next or Play</span>' : inst ? `<b>${esc(inst.id)}</b> ${esc(inst.code)}` : '<span class="muted">Empty this tick</span>';
      return `<div class="reg ${inst ? "live" : ""}"><div><b>${name}</b><span class="badge">${st}</span></div><p>${body}</p></div>`;
    }).join("");
  }
  const step = d => { if (!pipe) return; const n = pipe.total_cycles; cycle = cycle === -1 ? (d > 0 ? 1 : n) : ((cycle - 1 + d + n) % n) + 1; drawPipeline(); };
  $("pipeNextBtn").onclick = () => step(1);
  $("pipePrevBtn").onclick = () => step(-1);
  $("pipeShowAllBtn").onclick = () => { stopAnim(); cycle = -1; drawPipeline(); };
  $("pipeAnimateBtn").onclick = () => {
    if (!pipe) return;
    if (timer) return stopAnim();
    $("pipeAnimateBtn").innerHTML = `${icon("pause")}<span>Pause</span>`;
    cycle = 1; drawPipeline();
    timer = setInterval(() => {
      if (ui.page !== "console" || !$("tab-control").classList.contains("on")) return stopAnim();
      step(1);
    }, 800);
  };
  $("pipelineRunBtn").onclick = loadPipeline;
  $("pipelineModeSelect").onchange = loadPipeline;

  /* ---------------------------------------------------------------
     System Console — Stack & queue (runs in the C++ backend)
       queue = waitlist per book (FIFO)   /api/queue?op=enqueue|dequeue|show|clear
       stack = return history (LIFO)      /api/stack?op=push|pop|peek|show|clear
     --------------------------------------------------------------- */
  const num = id => parseInt(String(id).replace(/\D/g, ""), 10) || 0;   // "B105" -> 105
  const bookName = n => { const b = SmartLib.store.books.all().find(x => num(x.id) === n); return b ? b.title : "Book #" + n; };
  const memberLabel = n => { const m = SmartLib.store.members.all().find(x => num(x.id) === n); return m ? m.name : "Member #" + n; };
  const say = (id, d) => { $(id).textContent = d ? (d.ok === false ? "✗ " : "✓ ") + d.message : ""; };

  function dsFillSelects() {
    const { books, members } = SmartLib.store;
    const fill = (id, list, text) => {
      const sel = $(id), keep = sel.value;
      sel.innerHTML = list.map(x => `<option value="${num(x.id)}">${esc(text(x))}</option>`).join("");
      if ([...sel.options].some(o => o.value === keep)) sel.value = keep;
    };
    ["dsQBook", "dsSBook"].forEach(id => fill(id, books.all(), b => `${b.id} · ${b.title}`));
    ["dsQMember", "dsSMember"].forEach(id => fill(id, members.all(), m => `${m.id} · ${m.name}`));
  }
  function drawQueue(d) {
    if (!d) { $("dsQueueView").innerHTML = '<span class="muted">Backend offline</span>'; return; }
    $("dsQueueView").innerHTML = d.items.length
      ? d.items.map((m, i) => `<span class="dsitem">${i === 0 ? "<em>FRONT</em>" : ""}${esc(memberLabel(m))}</span>`).join('<span class="dsarrow">→</span>') + `<span class="muted">(${d.size}/${d.capacity})</span>`
      : '<span class="muted">Queue is empty</span>';
  }
  function drawStack(d) {
    if (!d) { $("dsStackView").innerHTML = '<span class="muted">Backend offline</span>'; return; }
    $("dsStackView").innerHTML = d.items.length
      ? d.items.map((r, i) => `<span class="dsitem">${i === 0 ? "<em>TOP</em>" : ""}${esc(bookName(r.book))} — returned by ${esc(memberLabel(r.member))}</span>`).join("") + `<span class="muted">(${d.size}/${d.capacity})</span>`
      : '<span class="muted">Stack is empty</span>';
  }
  const refreshQueue = async () => drawQueue(await request(`/api/queue?op=show&book=${$("dsQBook").value || 0}`, { quiet: true }));
  const refreshStack = async () => drawStack(await request("/api/stack?op=show", { quiet: true }));

  let dsBusy = false;
  async function dsSync() {
    if (dsBusy) return;
    dsBusy = true;
    try { await dsSyncRun(); } finally { dsBusy = false; }
  }
  async function dsSyncRun() {
    dsFillSelects();
    if (!(await request("/api/queue?op=clear", { quiet: true }))) { $("dsInfo").textContent = OFFLINE_MSG; drawQueue(null); drawStack(null); return; }
    await request("/api/stack?op=clear", { quiet: true });
    let waiting = 0, returns = 0;
    for (const b of SmartLib.store.books.all())
      for (const m of b.waitlist.toArray()) { await request(`/api/queue?op=enqueue&book=${num(b.id)}&member=${num(m)}`, { quiet: true }); waiting++; }
    for (const r of SmartLib.store.history.toArray()) {              // oldest first, so the newest ends on top
      await request(`/api/stack?op=push&book=${num(r.bookId)}&member=${num(r.memberId)}`, { quiet: true }); returns++;
    }
    $("dsInfo").textContent = `Copied ${waiting} waiting member(s) and ${returns} return record(s) from the website into the backend.`;
    await refreshQueue(); await refreshStack();
  }
  $("dsSyncBtn").onclick = dsSync;
  $("dsQBook").onchange = refreshQueue;
  $("dsEnqueue").onclick = async () => { const d = await request(`/api/queue?op=enqueue&book=${$("dsQBook").value}&member=${$("dsQMember").value}`); if (d) { say("dsQueueMsg", d); drawQueue(d); } };
  $("dsDequeue").onclick = async () => { const d = await request(`/api/queue?op=dequeue&book=${$("dsQBook").value}`); if (d) { say("dsQueueMsg", d); drawQueue(d); } };
  $("dsPush").onclick = async () => { const d = await request(`/api/stack?op=push&book=${$("dsSBook").value}&member=${$("dsSMember").value}`); if (d) { say("dsStackMsg", d); drawStack(d); } };
  $("dsPop").onclick = async () => { const d = await request("/api/stack?op=pop"); if (d) { say("dsStackMsg", d); drawStack(d); } };
  $("dsPeek").onclick = async () => { const d = await request("/api/stack?op=peek"); if (d) { say("dsStackMsg", d); } };
  SmartLib.onPage("console:ds", dsSync);

  /* ---------------------------------------------------------------
     Lazy loading: only talk to the backend when the page is visible
     --------------------------------------------------------------- */
  function loadConsoleIfVisible() {
    if (ui.page === "console" && $("tab-control").classList.contains("on") && !cuLoaded) { loadControlUnit(); loadPipeline(); }
    if (ui.page === "console" && $("tab-ds").classList.contains("on")) dsSync();
  }
  SmartLib.onPage("console", () => { ping(); loadConsoleIfVisible(); });
  SmartLib.onPage("fines", ping);
  SmartLib.onPage("console:control", () => { if (!cuLoaded) { loadControlUnit(); loadPipeline(); } });
})();


/* #####################################################################
   10. GRAPHICS STUDIO
   ##################################################################### */
/* =====================================================================
 * SmartLib — Graphics Studio
 *   Projection & viewing : perspective, orthographic, isometric,
 *                          cavalier & cabinet oblique
 *   Clipping             : Cohen–Sutherland, Liang–Barsky (lines) and
 *                          Sutherland–Hodgman (polygons)
 *   Lighting & texture   : software renderer with procedural textures,
 *                          Phong / flat shading and four objects
 *   Showcase             : interactive 3D book driven by the catalog
 * The maths below is plain functions (also exported for Node tests);
 * the interface is built on first visit to keep the app fast.
 * ===================================================================== */
(function () {
"use strict";

/* ---------------------------------------------------------------------
 *  Small 3D maths helpers
 * ------------------------------------------------------------------- */
const D2R = Math.PI / 180;
function rotXY(p, yaw, pitch) {              // rotate about Y (yaw) then about X (pitch)
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
  const x = p[0] * cy + p[2] * sy, z = -p[0] * sy + p[2] * cy, y = p[1];
  return [x, y * cx - z * sx, y * sx + z * cx];
}
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function norm3(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scl = (c, f) => [clamp(c[0] * f, 0, 255), clamp(c[1] * f, 0, 255), clamp(c[2] * f, 0, 255)];
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

/* =====================================================================
 *  CO4 : PROJECTION & VIEWING
 *  A small "real world" scene (shelf + 5 books) is rotated (viewing
 *  transformation) and then projected with the chosen method.
 * ===================================================================== */
const SCENE = [
  { min: [-2.2, -1.4, -0.7],  max: [2.2, -1.2, 0.7],   color: [150, 105, 60], base: true },
  { min: [-1.9, -1.2, -0.5],  max: [-1.4, 0.4, 0.5],   color: [47, 79, 208] },
  { min: [-1.35, -1.2, -0.55], max: [-0.7, 0.7, 0.45], color: [18, 137, 107] },
  { min: [-0.65, -1.2, -0.5], max: [-0.2, 0.2, 0.5],   color: [168, 58, 82] },
  { min: [0.2, -1.2, -0.6],   max: [1.0, 0.9, 0.4],    color: [148, 87, 201] },
  { min: [1.05, -1.2, -0.5],  max: [1.6, 0.5, 0.5],    color: [201, 132, 24] }
];
const FACES = [[4, 5, 7, 6], [1, 0, 2, 3], [5, 1, 3, 7], [0, 4, 6, 2], [6, 7, 3, 2], [0, 1, 5, 4]];
const FACE_N = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
function boxCorners(b) {
  const a = b.min, c = b.max;
  return [[a[0], a[1], a[2]], [c[0], a[1], a[2]], [a[0], c[1], a[2]], [c[0], c[1], a[2]],
          [a[0], a[1], c[2]], [c[0], a[1], c[2]], [a[0], c[1], c[2]], [c[0], c[1], c[2]]];
}
/* project one viewed point (x,y,z; +z towards viewer) to 2D (y up) */
function project(q, P) {
  if (P.type === "persp") { const k = P.D / (P.D - q[2]); return [q[0] * k, q[1] * k]; }
  if (P.type === "cavalier" || P.type === "cabinet") {
    const a = P.alpha * D2R;
    return [q[0] - P.L * q[2] * Math.cos(a), q[1] - P.L * q[2] * Math.sin(a)];
  }
  return [q[0], q[1]];                                   // orthographic / isometric
}
/* returns visible polygons in painter's order: [{pts:[[x,y]..], rgb:[r,g,b]}] */
function buildProjection(P) {
  const yaw = P.yaw * D2R, pitch = P.pitch * D2R, Ld = norm3([0.4, 0.8, 0.6]);
  const items = SCENE.map(b => {
    const mid = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2];
    return { b, depth: b.base ? -1e9 : rotXY(mid, yaw, pitch)[2] };
  }).sort((a, c) => a.depth - c.depth);                  // far objects first (painter's algorithm)
  const out = [];
  for (const it of items) {
    const pr = boxCorners(it.b).map(p => project(rotXY(p, yaw, pitch), P));
    FACES.forEach((f, i) => {
      const pts = f.map(k => pr[k]);
      let area = 0;                                      // back-face culling by signed area
      for (let j = 0; j < pts.length; j++) { const a = pts[j], c = pts[(j + 1) % pts.length]; area += a[0] * c[1] - c[0] * a[1]; }
      if (area <= 1e-9) return;
      const n = rotXY(FACE_N[i], yaw, pitch);
      out.push({ pts, rgb: scl(it.b.color, 0.55 + 0.45 * Math.max(0, dot3(n, Ld))) });
    });
  }
  return out;
}
function perspectiveKind(yaw, pitch) {
  const a = Math.abs(yaw % 90) > 0.5, b = Math.abs(pitch % 90) > 0.5;
  return a && b ? "3-point" : (a || b) ? "2-point" : "1-point";
}
function projectionFormula(P) {
  switch (P.type) {
    case "persp": return `x' = x·D/(D − z),  y' = y·D/(D − z)   (D = ${P.D}) → ${perspectiveKind(P.yaw, P.pitch)} perspective`;
    case "ortho": return "x' = x,  y' = y   (parallel rays, no foreshortening)";
    case "iso":   return "Rotate 45° about Y and 35.26° about X, then x' = x,  y' = y   (equal foreshortening on all axes)";
    default:      return `x' = x − L·z·cosα,  y' = y − L·z·sinα   (L = ${P.L}, α = ${P.alpha}°)  ${P.type === "cavalier" ? "cavalier: L = 1" : "cabinet: L = 0.5"}`;
  }
}

/* =====================================================================
 *  CO5 : CLIPPING   (canvas coordinates: y grows downwards)
 * ===================================================================== */
const LEFT = 1, RIGHT = 2, BOTTOM = 4, TOP = 8;
function outcode(x, y, w) {
  let c = 0;
  if (x < w.xmin) c |= LEFT; else if (x > w.xmax) c |= RIGHT;
  if (y < w.ymin) c |= TOP; else if (y > w.ymax) c |= BOTTOM;
  return c;
}
function cohenSutherland(x0, y0, x1, y1, w) {
  let c0 = outcode(x0, y0, w), c1 = outcode(x1, y1, w), steps = 0;
  const first = [c0, c1];
  while (true) {
    if (!(c0 | c1)) return { accept: true, x0, y0, x1, y1, codes: first, steps };   // trivially accepted
    if (c0 & c1)    return { accept: false, codes: first, steps };                 // trivially rejected
    steps++;
    const co = c0 ? c0 : c1; let x, y;
    if (co & TOP)         { x = x0 + (x1 - x0) * (w.ymin - y0) / (y1 - y0); y = w.ymin; }
    else if (co & BOTTOM) { x = x0 + (x1 - x0) * (w.ymax - y0) / (y1 - y0); y = w.ymax; }
    else if (co & RIGHT)  { y = y0 + (y1 - y0) * (w.xmax - x0) / (x1 - x0); x = w.xmax; }
    else                  { y = y0 + (y1 - y0) * (w.xmin - x0) / (x1 - x0); x = w.xmin; }
    if (co === c0) { x0 = x; y0 = y; c0 = outcode(x0, y0, w); } else { x1 = x; y1 = y; c1 = outcode(x1, y1, w); }
  }
}
function liangBarsky(x0, y0, x1, y1, w) {
  const dx = x1 - x0, dy = y1 - y0; let u1 = 0, u2 = 1;
  const p = [-dx, dx, -dy, dy], q = [x0 - w.xmin, w.xmax - x0, y0 - w.ymin, w.ymax - y0];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return { accept: false, u1, u2 }; }
    else {
      const r = q[i] / p[i];
      if (p[i] < 0) { if (r > u1) u1 = r; } else { if (r < u2) u2 = r; }
    }
    if (u1 > u2) return { accept: false, u1, u2 };
  }
  return { accept: true, x0: x0 + u1 * dx, y0: y0 + u1 * dy, x1: x0 + u2 * dx, y1: y0 + u2 * dy, u1, u2 };
}
function clipPolygon(poly, w) {                 // Sutherland-Hodgman: clip against 4 edges in turn
  const X = (a, b, x) => { const t = (x - a.x) / (b.x - a.x); return { x, y: a.y + t * (b.y - a.y) }; };
  const Y = (a, b, y) => { const t = (y - a.y) / (b.y - a.y); return { x: a.x + t * (b.x - a.x), y }; };
  const edges = [
    { inside: p => p.x >= w.xmin, cut: (a, b) => X(a, b, w.xmin) },
    { inside: p => p.x <= w.xmax, cut: (a, b) => X(a, b, w.xmax) },
    { inside: p => p.y >= w.ymin, cut: (a, b) => Y(a, b, w.ymin) },
    { inside: p => p.y <= w.ymax, cut: (a, b) => Y(a, b, w.ymax) }
  ];
  let out = poly;
  for (const e of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const cur = inp[i], prev = inp[(i + inp.length - 1) % inp.length];
      const ci = e.inside(cur), pi = e.inside(prev);
      if (ci) { if (!pi) out.push(e.cut(prev, cur)); out.push(cur); }
      else if (pi) out.push(e.cut(prev, cur));
    }
    if (!out.length) break;
  }
  return out;
}
function polyShape(kind, cx, cy) {
  const pts = [];
  if (kind === "tri") for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; pts.push({ x: cx + 150 * Math.cos(a), y: cy + 150 * Math.sin(a) }); }
  else if (kind === "pent") for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; pts.push({ x: cx + 140 * Math.cos(a), y: cy + 140 * Math.sin(a) }); }
  else for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 65 : 160; pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }); }
  return pts;
}

/* =====================================================================
 *  CO6 : TEXTURE, LIGHT AND COLOUR  (software renderer)
 * ===================================================================== */
function hash2(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const TEX_SIZE = 256;
const TEXTURES = {                       // each returns RGB for (u,v) in [0,1) and the object's base colour c
  smooth:  { name: "Smooth",    fn: (u, v, c) => c },
  checker: { name: "Checker",   fn: (u, v, c) => ((Math.floor(u * 8) + Math.floor(v * 8)) & 1) ? c : mix(c, [255, 255, 255], 0.8) },
  linen:   { name: "Linen",     fn: (u, v, c) => {
      const odd = (Math.floor(u * 48) + Math.floor(v * 48)) & 1;
      const t = odd ? Math.abs(Math.sin(u * Math.PI * 96)) : Math.abs(Math.sin(v * Math.PI * 96));
      return scl(c, 0.72 + 0.2 * t + 0.14 * (vnoise(u * 300, v * 300) - 0.5)); } },
  wood:    { name: "Wood",      fn: (u, v, c) => {
      const t = v * 12 + 4 * vnoise(u * 2.5, v * 6), ring = 0.5 + 0.5 * Math.sin(t * Math.PI * 2);
      return scl(c, 0.62 + 0.55 * ring * ring + 0.1 * (vnoise(u * 60, v * 8) - 0.5)); } },
  brick:   { name: "Brick",     fn: (u, v, c) => {
      const row = Math.floor(v * 8), fx = (u * 4 + ((row & 1) ? 0.5 : 0)) % 1, fy = (v * 8) % 1;
      if (fx < 0.06 || fy < 0.1) return [205, 200, 190];
      return scl(c, 0.8 + 0.35 * vnoise(u * 40, v * 40)); } },
  marble:  { name: "Marble",    fn: (u, v, c) => {
      const n = vnoise(u * 4, v * 4) * 0.5 + vnoise(u * 8, v * 8) * 0.25 + vnoise(u * 16, v * 16) * 0.125;
      const s = 0.5 + 0.5 * Math.sin((u * 6 + v * 4 + n * 8) * Math.PI);
      return mix(c, [250, 250, 250], Math.pow(s, 0.35) * 0.85); } }
};
function makeTexture(kind, base) {              // returns a TEX_SIZE x TEX_SIZE RGBA byte array
  const d = new Uint8ClampedArray(TEX_SIZE * TEX_SIZE * 4), fn = TEXTURES[kind].fn;
  for (let y = 0; y < TEX_SIZE; y++) for (let x = 0; x < TEX_SIZE; x++) {
    const c = fn((x + 0.5) / TEX_SIZE, (y + 0.5) / TEX_SIZE, base), i = (y * TEX_SIZE + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
  return d;
}

/* ---- meshes: {v:[{p,n,t}], f:[[i,j,k]]}   (t = [u,v], v grows downwards) ---- */
function boxMesh(w, h, d) {
  const x = w / 2, y = h / 2, z = d / 2, v = [], f = [];
  const faces = [
    [[0, 0, 1],  [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]]],
    [[0, 0, -1], [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]]],
    [[1, 0, 0],  [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]]],
    [[-1, 0, 0], [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]]],
    [[0, 1, 0],  [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]]],
    [[0, -1, 0], [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]]]];
  const uv = [[0, 1], [1, 1], [1, 0], [0, 0]];
  faces.forEach(([n, c]) => {
    const b = v.length;
    c.forEach((p, i) => v.push({ p, n, t: uv[i] }));
    f.push([b, b + 1, b + 2], [b, b + 2, b + 3]);
  });
  return { v, f };
}
function gridMesh(nu, nv, fn) {                  // generic (u,v) surface grid
  const v = [], f = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const o = fn(i / nu, j / nv); v.push(o); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    f.push([a, b, d], [a, d, c]);
  }
  return { v, f };
}
function sphereMesh(r) {
  return gridMesh(32, 20, (u, vv) => {
    const th = vv * Math.PI, ph = u * 2 * Math.PI;
    const n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    return { p: [n[0] * r, n[1] * r, n[2] * r], n, t: [u, vv] };
  });
}
function torusMesh(R, r) {
  return gridMesh(40, 20, (u, vv) => {
    const a = u * 2 * Math.PI, b = vv * 2 * Math.PI;
    const n = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)];
    return { p: [(R + r * Math.cos(b)) * Math.cos(a), r * Math.sin(b), (R + r * Math.cos(b)) * Math.sin(a)], n, t: [u * 2, vv] };
  });
}
function cylinderMesh(r, h) {
  const m = gridMesh(36, 1, (u, vv) => {
    const a = u * 2 * Math.PI;
    return { p: [r * Math.cos(a), h / 2 - vv * h, r * Math.sin(a)], n: [Math.cos(a), 0, Math.sin(a)], t: [u * 2, vv] };
  });
  [1, -1].forEach(s => {
    const c = m.v.length;
    m.v.push({ p: [0, s * h / 2, 0], n: [0, s, 0], t: [0.5, 0.5] });
    for (let i = 0; i <= 36; i++) {
      const a = i / 36 * 2 * Math.PI;
      m.v.push({ p: [r * Math.cos(a), s * h / 2, r * Math.sin(a)], n: [0, s, 0], t: [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)] });
    }
    for (let i = 0; i < 36; i++) m.f.push([c, c + 1 + i, c + 2 + i]);
  });
  return m;
}
const MESHES = {
  book:     () => boxMesh(1.8, 2.4, 0.6),
  sphere:   () => sphereMesh(1.35),
  cylinder: () => cylinderMesh(1.05, 2.4),
  torus:    () => torusMesh(1.0, 0.45)
};

/* ---- the renderer: transform -> project -> rasterise (z-buffer) -> light each pixel ----
   P = {yaw,pitch (rad), color, ambient, shin, spec, intensity, lightColor[0..1], az, el (deg), flat}
   out = {w,h,pix:Uint32Array,z:Float32Array} */
function renderMesh(mesh, tex, P, out) {
  const W = out.w, H = out.h, pix = out.pix, zb = out.z, CAM = 5.2, F = 480, cx = W / 2, cy = H / 2;
  for (let y = 0; y < H; y++) {                                   // background gradient
    const t = y / H, r = (34 - 20 * t) | 0, g = (44 - 24 * t) | 0, b = (70 - 34 * t) | 0;
    const px = (255 << 24) | (b << 16) | (g << 8) | r;
    for (let x = 0; x < W; x++) pix[y * W + x] = px;
  }
  zb.fill(0);
  const n = mesh.v.length, VP = new Float32Array(n * 3), VN = new Float32Array(n * 3), SX = new Float32Array(n), SY = new Float32Array(n), IW = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = rotXY(mesh.v[i].p, P.yaw, P.pitch), q = rotXY(mesh.v[i].n, P.yaw, P.pitch), w = CAM - p[2];
    VP[i * 3] = p[0]; VP[i * 3 + 1] = p[1]; VP[i * 3 + 2] = p[2];
    VN[i * 3] = q[0]; VN[i * 3 + 1] = q[1]; VN[i * 3 + 2] = q[2];
    SX[i] = cx + F * p[0] / w; SY[i] = cy - F * p[1] / w; IW[i] = 1 / w;
  }
  const el = P.el * D2R, az = P.az * D2R;
  const L = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];   // direction towards the light
  const lc = P.lightColor, ks = P.spec, shin = P.shin, amb = P.ambient, inten = P.intensity;
  for (const tri of mesh.f) {
    const [i0, i1, i2] = tri;
    const ax = VN[i0 * 3] + VN[i1 * 3] + VN[i2 * 3], ay = VN[i0 * 3 + 1] + VN[i1 * 3 + 1] + VN[i2 * 3 + 1], az2 = VN[i0 * 3 + 2] + VN[i1 * 3 + 2] + VN[i2 * 3 + 2];
    const mx = (VP[i0 * 3] + VP[i1 * 3] + VP[i2 * 3]) / 3, my = (VP[i0 * 3 + 1] + VP[i1 * 3 + 1] + VP[i2 * 3 + 1]) / 3, mz = (VP[i0 * 3 + 2] + VP[i1 * 3 + 2] + VP[i2 * 3 + 2]) / 3;
    if (ax * (0 - mx) + ay * (0 - my) + az2 * (CAM - mz) <= 0) continue;           // back-face culling
    let fn = null;
    if (P.flat) {                                                                   // flat shading: one normal per triangle
      const e1 = [VP[i1 * 3] - VP[i0 * 3], VP[i1 * 3 + 1] - VP[i0 * 3 + 1], VP[i1 * 3 + 2] - VP[i0 * 3 + 2]];
      const e2 = [VP[i2 * 3] - VP[i0 * 3], VP[i2 * 3 + 1] - VP[i0 * 3 + 1], VP[i2 * 3 + 2] - VP[i0 * 3 + 2]];
      fn = norm3([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]);
      if (dot3(fn, [ax, ay, az2]) < 0) fn = [-fn[0], -fn[1], -fn[2]];
    }
    const x0 = SX[i0], y0 = SY[i0], x1 = SX[i1], y1 = SY[i1], x2 = SX[i2], y2 = SY[i2];
    const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(den) < 1e-9) continue;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
    const iw0 = IW[i0], iw1 = IW[i1], iw2 = IW[i2];
    const t0 = mesh.v[i0].t, t1 = mesh.v[i1].t, t2 = mesh.v[i2].t;
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5, py = y + 0.5;
      const l0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / den;
      const l1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / den;
      const l2 = 1 - l0 - l1;
      if (l0 < -1e-4 || l1 < -1e-4 || l2 < -1e-4) continue;
      const iw = l0 * iw0 + l1 * iw1 + l2 * iw2, idx = y * W + x;
      if (iw <= zb[idx]) continue;                                                  // z-buffer test
      zb[idx] = iw;
      const a = l0 * iw0 / iw, b = l1 * iw1 / iw, c = l2 * iw2 / iw;                // perspective-correct weights
      const u = a * t0[0] + b * t1[0] + c * t2[0], v = a * t0[1] + b * t1[1] + c * t2[1];
      let tu = u - Math.floor(u), tv = v - Math.floor(v);
      const ti = ((tv * TEX_SIZE) | 0) * TEX_SIZE * 4 + ((tu * TEX_SIZE) | 0) * 4;  // texture lookup
      const tr = tex[ti] / 255, tg = tex[ti + 1] / 255, tb = tex[ti + 2] / 255;
      let Nx, Ny, Nz;
      if (fn) { Nx = fn[0]; Ny = fn[1]; Nz = fn[2]; }
      else {                                                                        // Phong shading: interpolate the normal per pixel
        Nx = a * VN[i0 * 3] + b * VN[i1 * 3] + c * VN[i2 * 3];
        Ny = a * VN[i0 * 3 + 1] + b * VN[i1 * 3 + 1] + c * VN[i2 * 3 + 1];
        Nz = a * VN[i0 * 3 + 2] + b * VN[i1 * 3 + 2] + c * VN[i2 * 3 + 2];
        const nl = Math.hypot(Nx, Ny, Nz) || 1; Nx /= nl; Ny /= nl; Nz /= nl;
      }
      const Px = a * VP[i0 * 3] + b * VP[i1 * 3] + c * VP[i2 * 3];
      const Py = a * VP[i0 * 3 + 1] + b * VP[i1 * 3 + 1] + c * VP[i2 * 3 + 1];
      const Pz = a * VP[i0 * 3 + 2] + b * VP[i1 * 3 + 2] + c * VP[i2 * 3 + 2];
      const diff = Math.max(0, Nx * L[0] + Ny * L[1] + Nz * L[2]);                  // diffuse (Lambert)
      let Vx = -Px, Vy = -Py, Vz = CAM - Pz; const vl = Math.hypot(Vx, Vy, Vz) || 1; Vx /= vl; Vy /= vl; Vz /= vl;
      let Hx = L[0] + Vx, Hy = L[1] + Vy, Hz = L[2] + Vz; const hl = Math.hypot(Hx, Hy, Hz) || 1;
      const sp = diff > 0 ? ks * inten * Math.pow(Math.max(0, (Nx * Hx + Ny * Hy + Nz * Hz) / hl), shin) : 0;   // specular (Blinn-Phong)
      const k = amb + inten * diff;
      const R = clamp((tr * k * lc[0] + sp * lc[0]) * 255, 0, 255);
      const G = clamp((tg * k * lc[1] + sp * lc[1]) * 255, 0, 255);
      const B = clamp((tb * k * lc[2] + sp * lc[2]) * 255, 0, 255);
      pix[idx] = (255 << 24) | (B << 16) | (G << 8) | R;
    }
  }
}

const API = { rotXY, project, buildProjection, projectionFormula, perspectiveKind, outcode, cohenSutherland, liangBarsky,
              clipPolygon, polyShape, makeTexture, TEXTURES, TEX_SIZE, MESHES, renderMesh, hexToRgb, SCENE };
if (typeof module !== "undefined") module.exports = API;
if (typeof document === "undefined") return;

/* =====================================================================
 *  INTERFACE  — built lazily the first time the studio is opened
 * ===================================================================== */
const host = document.getElementById("page-graphics");
if (!host || !window.SmartLib) return;
const SL = window.SmartLib;
let page = null, built = false, raf = 0;
let lightDirty = true;

const TEMPLATE = `
<div class="head"><div><h1>Graphics Studio</h1><p class="sub">A real-time rendering lab: projection, clipping, lighting and 3D showcase.</p></div></div>

<div class="tabs" id="gTabs" role="tablist">
  <button class="tab on" data-t="show" role="tab">${SL.icon("book")}Showcase</button>
  <button class="tab" data-t="proj" role="tab">${SL.icon("grid")}Projection</button>
  <button class="tab" data-t="clip" role="tab">${SL.icon("scissors")}Clipping</button>
  <button class="tab" data-t="light" role="tab">${SL.icon("sun")}Lighting &amp; texture</button>
</div>

<!-- Showcase -->
<div class="gpanel on" id="gp-show"><div class="card"><div class="gwrap">
  <div class="viewport stage-vp">
    <span class="vp-label">Catalog showcase</span>
    <div class="stage">
      <div class="book3d spin tex-linen" id="gs-book">
        <div class="face front tex-linen"><span id="gs-cover">SmartLib</span></div>
        <div class="face back tex-linen"></div>
        <div class="face spine tex-linen">SMARTLIB</div>
        <div class="face edge"></div>
        <div class="face top"></div>
      </div>
      <div class="floor-shadow"></div><div class="plank"></div>
    </div>
  </div>
  <div class="gctrl">
    <h4>Title</h4><select id="gs-title" aria-label="Catalog title shown on the cover"></select>
    <h4>Cover</h4>
    <label>Colour</label>
    <div class="swatches" id="gs-swatches">
      <button class="sw on" style="background:#4f46e5" data-c="#4f46e5" aria-label="Indigo"></button>
      <button class="sw" style="background:#0f9d8a" data-c="#0f9d8a" aria-label="Teal"></button>
      <button class="sw" style="background:#be3455" data-c="#be3455" aria-label="Crimson"></button>
      <button class="sw" style="background:#9457c9" data-c="#9457c9" aria-label="Violet"></button>
      <button class="sw" style="background:#d08a14" data-c="#d08a14" aria-label="Amber"></button>
    </div>
    <label for="gs-tex">Surface texture</label>
    <select id="gs-tex"><option value="tex-linen">Linen / cloth</option><option value="tex-leather">Leather</option><option value="tex-paper">Paper</option><option value="tex-smooth">Smooth</option></select>
    <h4>Light</h4>
    <label>Intensity <b id="gs-liV">70%</b></label><input type="range" id="gs-li" min="0" max="100" value="70">
    <label>Direction <b id="gs-ldV">126°</b></label><input type="range" id="gs-ld" min="0" max="360" value="126">
    <div class="gbtns"><button class="btn" id="gs-rotate">${SL.icon("refresh")}Toggle rotation</button><button class="btn ghost" id="gs-reset">Reset</button></div>
  </div>
</div></div></div>

<!-- Projection -->
<div class="gpanel" id="gp-proj"><div class="card"><div class="gwrap">
  <div class="viewport"><span class="vp-label" id="gp-label">Perspective</span><canvas id="gp-canvas" width="600" height="420"></canvas>
    <button class="vp-save" data-save="gp-canvas" title="Save as PNG" aria-label="Save as PNG">${SL.icon("download")}</button></div>
  <div class="gctrl">
    <h4>Method</h4>
    <select id="gp-type" aria-label="Projection method">
      <option value="persp">Perspective (1/2/3-point)</option><option value="ortho">Orthographic (parallel)</option><option value="iso">Isometric (axonometric)</option>
      <option value="cavalier">Oblique – Cavalier</option><option value="cabinet">Oblique – Cabinet</option>
    </select>
    <div class="gformula" id="gp-formula"></div>
    <label>Rotate (yaw) <b id="gp-yawV"></b></label><input type="range" id="gp-yaw" min="-90" max="90" step="1">
    <label>Tilt (pitch) <b id="gp-pitchV"></b></label><input type="range" id="gp-pitch" min="-90" max="90" step="1">
    <label>Camera distance D <b id="gp-DV"></b></label><input type="range" id="gp-D" min="5" max="20" step="0.5">
    <label>Oblique angle α <b id="gp-alphaV"></b></label><input type="range" id="gp-alpha" min="0" max="90" step="1">
    <label>Oblique scale L <b id="gp-LV"></b></label><input type="range" id="gp-L" min="0" max="1" step="0.05">
    <h4>Standard views</h4>
    <div class="gbtns"><button class="btn ghost" data-v="front">Front</button><button class="btn ghost" data-v="top">Top</button><button class="btn ghost" data-v="side">Side</button><button class="btn ghost" data-v="iso">Isometric</button></div>
  </div>
</div></div></div>

<!-- Clipping -->
<div class="gpanel" id="gp-clip"><div class="card"><div class="gwrap">
  <div class="viewport"><span class="vp-label">Clip window</span><canvas id="gc-canvas" width="600" height="420"></canvas>
    <button class="vp-save" data-save="gc-canvas" title="Save as PNG" aria-label="Save as PNG">${SL.icon("download")}</button></div>
  <div class="gctrl">
    <h4>Algorithm</h4>
    <select id="gc-algo" aria-label="Clipping algorithm"><option value="cs">Cohen–Sutherland (line)</option><option value="lb">Liang–Barsky (line)</option><option value="sh">Sutherland–Hodgman (polygon)</option></select>
    <h4>Window</h4>
    <label>Left <b id="gc-xV"></b></label><input type="range" id="gc-x" min="0" max="400" step="1">
    <label>Top <b id="gc-yV"></b></label><input type="range" id="gc-y" min="0" max="300" step="1">
    <label>Width <b id="gc-wV"></b></label><input type="range" id="gc-w" min="60" max="500" step="1">
    <label>Height <b id="gc-hV"></b></label><input type="range" id="gc-h" min="60" max="360" step="1">
    <div id="gc-lineTools" class="gbtns"><button class="btn" id="gc-rand">Random lines</button><button class="btn ghost" id="gc-clear">Clear</button><button class="btn ghost" id="gc-reset">Reset</button></div>
    <div id="gc-polyTools" hidden><label for="gc-shape">Polygon shape</label><select id="gc-shape"><option value="star">Star</option><option value="pent">Pentagon</option><option value="tri">Triangle</option></select></div>
    <p class="ghint" id="gc-hint"></p>
    <div class="ginfo" id="gc-info"></div>
  </div>
</div></div></div>

<!-- Lighting & texture -->
<div class="gpanel" id="gp-light"><div class="card"><div class="gwrap">
  <div>
    <div class="viewport"><span class="vp-label">Software renderer</span><canvas id="gl-canvas" width="420" height="420"></canvas>
      <button class="vp-save" data-save="gl-canvas" title="Save as PNG" aria-label="Save as PNG">${SL.icon("download")}</button></div>
    <div class="gthumbs" id="gl-thumbs"></div>
    <p class="ghint">Drag the object to rotate it. Tap a texture to apply it.</p>
  </div>
  <div class="gctrl">
    <h4>Object</h4>
    <select id="gl-obj" aria-label="Object"><option value="book">Book (cuboid)</option><option value="sphere">Globe (sphere)</option><option value="cylinder">Cylinder</option><option value="torus">Torus</option></select>
    <h4>Colour</h4><input type="color" id="gl-color" value="#4f46e5" aria-label="Object colour">
    <h4>Light</h4>
    <label>Intensity <b id="gl-intV"></b></label><input type="range" id="gl-int" min="0" max="150" value="90">
    <label>Direction (azimuth) <b id="gl-azV"></b></label><input type="range" id="gl-az" min="-180" max="180" value="35">
    <label>Elevation <b id="gl-elV"></b></label><input type="range" id="gl-el" min="-60" max="90" value="40">
    <label for="gl-lcolor">Light colour</label><input type="color" id="gl-lcolor" value="#ffffff">
    <h4>Material &amp; shading</h4>
    <label>Ambient <b id="gl-ambV"></b></label><input type="range" id="gl-amb" min="0" max="60" value="22">
    <label>Shininess <b id="gl-shinV"></b></label><input type="range" id="gl-shin" min="2" max="128" value="40">
    <label>Specular strength <b id="gl-specV"></b></label><input type="range" id="gl-spec" min="0" max="100" value="45">
    <select id="gl-shade" style="margin-top:12px" aria-label="Shading model"><option value="phong">Phong shading (smooth)</option><option value="flat">Flat shading</option></select>
    <label class="check"><input type="checkbox" id="gl-auto" checked> Auto-rotate</label>
  </div>
</div></div></div>`;

const $ = id => page.querySelector("#" + id);
const isOn = t => $("gp-" + t).classList.contains("on");
function range(id, fmt, cb) {
  const el = $(id), lab = $(id + "V");
  const upd = () => { if (lab) lab.textContent = fmt(+el.value); };
  el.addEventListener("input", () => { upd(); cb && cb(); }); upd();
  return el;
}
const fire = (...ids) => ids.forEach(i => $(i).dispatchEvent(new Event("input")));
function canvasXY(e, c) { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; }

let drawProj = () => {}, drawClip = () => {}, drawLight = () => {};

function build() {
  built = true;
  host.innerHTML = TEMPLATE; page = host;

  /* ---------- tabs ---------- */
  page.querySelector("#gTabs").addEventListener("click", e => {
    const t = e.target.closest(".tab"); if (!t) return;
    page.querySelectorAll("#gTabs .tab").forEach(x => x.classList.toggle("on", x === t));
    page.querySelectorAll(".gpanel").forEach(p => p.classList.toggle("on", p.id === "gp-" + t.dataset.t));
    drawProj(); drawClip(); lightDirty = true;
  });

  /* ---------- save-as-PNG ---------- */
  page.querySelectorAll("[data-save]").forEach(b => b.onclick = () => {
    const c = $(b.dataset.save);
    c.toBlob(blob => {
      if (!blob) return SL.toast("Could not export the image.", "error");
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
      a.download = `smartlib-${b.dataset.save.replace("-canvas", "")}.png`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, "image/png");
  });

  /* ================= SHOWCASE (CSS 3D, driven by the catalog) ================= */
  const book = $("gs-book");
  function fillTitles() {
    const sel = $("gs-title"), prev = sel.value;
    const books = SL.store.books.all();
    sel.innerHTML = books.map(b => `<option value="${SL.esc(b.id)}">${SL.esc(b.title)}</option>`).join("") || '<option value="">SmartLib</option>';
    if (books.some(b => b.id === prev)) sel.value = prev;
    const b = SL.store.books.get(sel.value);
    $("gs-cover").textContent = b ? b.title : "SmartLib";
  }
  SL.refreshShowcase = fillTitles;
  $("gs-title").onchange = fillTitles;
  function setLight() {
    const li = $("gs-li").value, ld = $("gs-ld").value;
    $("gs-liV").textContent = li + "%"; $("gs-ldV").textContent = ld + "°";
    book.style.setProperty("--hi", (li / 100 * 0.5).toFixed(2));
    book.style.setProperty("--lo", ((100 - li) / 100 * 0.6).toFixed(2));
    book.style.setProperty("--ld", ld + "deg");
  }
  $("gs-li").oninput = setLight; $("gs-ld").oninput = setLight;
  $("gs-swatches").onclick = e => {
    const s = e.target.closest(".sw"); if (!s) return;
    page.querySelectorAll("#gs-swatches .sw").forEach(x => x.classList.toggle("on", x === s));
    book.style.setProperty("--bc", s.dataset.c);
  };
  $("gs-tex").onchange = () => book.querySelectorAll(".front,.back,.spine").forEach(f => { f.className = f.className.replace(/tex-\w+/g, "").trim() + " " + $("gs-tex").value; });
  $("gs-rotate").onclick = () => book.classList.toggle("spin");
  $("gs-reset").onclick = () => {
    book.classList.add("spin"); $("gs-li").value = 70; $("gs-ld").value = 126; setLight();
    book.style.setProperty("--bc", "#4f46e5");
    page.querySelectorAll("#gs-swatches .sw").forEach((s, i) => s.classList.toggle("on", i === 0));
    $("gs-tex").value = "tex-linen"; $("gs-tex").onchange();
  };
  setLight(); fillTitles();

  /* ================= PROJECTION ================= */
  const pc = $("gp-canvas"), pctx = pc.getContext("2d");
  const projParams = () => ({ type: $("gp-type").value, yaw: +$("gp-yaw").value, pitch: +$("gp-pitch").value, D: +$("gp-D").value, alpha: +$("gp-alpha").value, L: +$("gp-L").value });
  drawProj = function () {
    if (!isOn("proj")) return;
    const P = projParams(), W = pc.width, H = pc.height, S = 78;
    const bg = pctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#222c46"); bg.addColorStop(1, "#0c1120");
    pctx.fillStyle = bg; pctx.fillRect(0, 0, W, H);
    pctx.strokeStyle = "rgba(148,163,184,.13)"; pctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { pctx.beginPath(); pctx.moveTo(x, 0); pctx.lineTo(x, H); pctx.stroke(); }
    for (let y = 0; y < H; y += 40) { pctx.beginPath(); pctx.moveTo(0, y); pctx.lineTo(W, y); pctx.stroke(); }
    const T = p => [W / 2 + p[0] * S, H / 2 + 30 - p[1] * S];
    buildProjection(P).forEach(poly => {
      pctx.beginPath();
      poly.pts.forEach((p, i) => { const q = T(p); i ? pctx.lineTo(q[0], q[1]) : pctx.moveTo(q[0], q[1]); });
      pctx.closePath();
      pctx.fillStyle = `rgb(${poly.rgb.map(Math.round).join(",")})`; pctx.fill();
      pctx.strokeStyle = "rgba(8,12,24,.85)"; pctx.lineWidth = 1.3; pctx.stroke();
    });
    const names = { persp: perspectiveKind(P.yaw, P.pitch) + " perspective", ortho: "Orthographic", iso: "Isometric", cavalier: "Oblique – Cavalier", cabinet: "Oblique – Cabinet" };
    $("gp-label").textContent = names[P.type];
    $("gp-formula").textContent = projectionFormula(P);
  };
  const setP = (yaw, pitch) => { $("gp-yaw").value = yaw; $("gp-pitch").value = pitch; fire("gp-yaw", "gp-pitch"); };
  range("gp-yaw", v => v + "°", () => drawProj()); range("gp-pitch", v => v + "°", () => drawProj());
  range("gp-D", v => v.toFixed(1), () => drawProj()); range("gp-alpha", v => v + "°", () => drawProj()); range("gp-L", v => v.toFixed(2), () => drawProj());
  $("gp-type").onchange = () => {
    const t = $("gp-type").value;
    $("gp-yaw").step = $("gp-pitch").step = t === "iso" ? "0.01" : "1";
    if (t === "persp") { setP(25, 15); $("gp-D").value = 9; }
    if (t === "ortho") setP(25, 15);
    if (t === "iso") setP(45, 35.26);
    if (t === "cavalier") { setP(0, 0); $("gp-alpha").value = 45; $("gp-L").value = 1; }
    if (t === "cabinet") { setP(0, 0); $("gp-alpha").value = 45; $("gp-L").value = 0.5; }
    fire("gp-D", "gp-alpha", "gp-L");
  };
  page.querySelectorAll("[data-v]").forEach(b => b.onclick = () => {
    const v = b.dataset.v;
    $("gp-yaw").step = $("gp-pitch").step = "1";
    if (v === "iso") { $("gp-type").value = "iso"; $("gp-yaw").step = $("gp-pitch").step = "0.01"; setP(45, 35.26); }
    else { $("gp-type").value = "ortho"; v === "front" ? setP(0, 0) : v === "top" ? setP(0, 90) : setP(90, 0); }
    drawProj();
  });
  $("gp-yaw").value = 25; $("gp-pitch").value = 15; $("gp-D").value = 9; $("gp-alpha").value = 45; $("gp-L").value = 0.5;
  fire("gp-yaw", "gp-pitch", "gp-D", "gp-alpha", "gp-L");

  /* ================= CLIPPING ================= */
  const cc = $("gc-canvas"), cctx = cc.getContext("2d");
  const DEFAULT_LINES = [[40, 60, 560, 360], [120, 380, 380, 40], [190, 40, 420, 70], [20, 230, 120, 300], [230, 170, 360, 250], [480, 40, 570, 130], [90, 160, 560, 160]];
  let lines = DEFAULT_LINES.map(l => l.slice()), poly = polyShape("star", 300, 210), drag = null;
  const winRect = () => { const x = +$("gc-x").value, y = +$("gc-y").value, w = +$("gc-w").value, h = +$("gc-h").value; return { xmin: x, ymin: y, xmax: x + w, ymax: y + h }; };
  const bin = c => c.toString(2).padStart(4, "0");
  drawClip = function () {
    if (!isOn("clip")) return;
    const W = cc.width, H = cc.height, w = winRect(), algo = $("gc-algo").value;
    const bg = cctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#222c46"); bg.addColorStop(1, "#0c1120");
    cctx.fillStyle = bg; cctx.fillRect(0, 0, W, H);
    if (algo === "cs") {
      cctx.setLineDash([5, 5]); cctx.strokeStyle = "rgba(148,163,184,.35)"; cctx.lineWidth = 1;
      [w.xmin, w.xmax].forEach(x => { cctx.beginPath(); cctx.moveTo(x, 0); cctx.lineTo(x, H); cctx.stroke(); });
      [w.ymin, w.ymax].forEach(y => { cctx.beginPath(); cctx.moveTo(0, y); cctx.lineTo(W, y); cctx.stroke(); });
      cctx.setLineDash([]); cctx.fillStyle = "rgba(148,163,184,.7)"; cctx.font = "11px Consolas, monospace"; cctx.textAlign = "center";
      const xs = [w.xmin / 2, (w.xmin + w.xmax) / 2, (w.xmax + W) / 2], ys = [w.ymin / 2, (w.ymin + w.ymax) / 2, (w.ymax + H) / 2];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) cctx.fillText(bin((r === 0 ? 8 : r === 2 ? 4 : 0) | (c === 0 ? 1 : c === 2 ? 2 : 0)), xs[c], ys[r] + 4);
      cctx.textAlign = "left";
    }
    cctx.fillStyle = "rgba(129,140,248,.12)"; cctx.fillRect(w.xmin, w.ymin, w.xmax - w.xmin, w.ymax - w.ymin);
    cctx.strokeStyle = "#818cf8"; cctx.lineWidth = 2.5; cctx.strokeRect(w.xmin, w.ymin, w.xmax - w.xmin, w.ymax - w.ymin);
    const info = [];
    if (algo === "sh") {
      const path = (pts, close) => { cctx.beginPath(); pts.forEach((p, i) => i ? cctx.lineTo(p.x, p.y) : cctx.moveTo(p.x, p.y)); if (close) cctx.closePath(); };
      cctx.setLineDash([6, 5]); cctx.strokeStyle = "rgba(148,163,184,.6)"; cctx.lineWidth = 1.5; path(poly, true); cctx.stroke(); cctx.setLineDash([]);
      const res = clipPolygon(poly, w);
      if (res.length) { path(res, true); cctx.fillStyle = "rgba(52,211,153,.35)"; cctx.fill(); cctx.strokeStyle = "#34d399"; cctx.lineWidth = 3; cctx.stroke(); }
      info.push(`Polygon vertices : ${poly.length}`, `Clipped vertices : ${res.length}`, res.length ? "Clipped against the 4 window edges in turn (left → right → top → bottom)." : "Polygon is completely outside the window.");
    } else {
      let acc = 0, rej = 0, clp = 0;
      lines.forEach((l, i) => {
        const r = algo === "cs" ? cohenSutherland(l[0], l[1], l[2], l[3], w) : liangBarsky(l[0], l[1], l[2], l[3], w);
        cctx.setLineDash([6, 5]); cctx.strokeStyle = "rgba(148,163,184,.55)"; cctx.lineWidth = 1.5;
        cctx.beginPath(); cctx.moveTo(l[0], l[1]); cctx.lineTo(l[2], l[3]); cctx.stroke(); cctx.setLineDash([]);
        let status;
        if (r.accept) {
          const full = algo === "cs" ? !(r.codes[0] | r.codes[1]) : (r.u1 === 0 && r.u2 === 1);
          cctx.strokeStyle = full ? "#60a5fa" : "#34d399"; cctx.lineWidth = 3;
          cctx.beginPath(); cctx.moveTo(r.x0, r.y0); cctx.lineTo(r.x1, r.y1); cctx.stroke();
          full ? acc++ : clp++; status = full ? "accepted (fully inside)" : "clipped";
        } else { rej++; status = "rejected"; }
        if (algo === "cs") {
          cctx.fillStyle = "#cbd5e1"; cctx.font = "11px Consolas, monospace";
          cctx.fillText(bin(r.codes[0]), l[0] + 4, l[1] - 4); cctx.fillText(bin(r.codes[1]), l[2] + 4, l[3] - 4);
          info.push(`L${i + 1}  ${bin(r.codes[0])} / ${bin(r.codes[1])}  → ${status}${r.steps ? ` (${r.steps} cut${r.steps > 1 ? "s" : ""})` : ""}`);
        } else info.push(`L${i + 1}  u1=${r.u1.toFixed(2)}  u2=${r.u2.toFixed(2)}  → ${status}`);
      });
      info.unshift(`Lines: ${lines.length}   accepted: ${acc}   clipped: ${clp}   rejected: ${rej}`, "");
    }
    $("gc-info").textContent = info.join("\n");
    $("gc-hint").textContent = { cs: "Drag on the canvas to draw a new line. 4-bit code = Top, Bottom, Right, Left.", lb: "Drag on the canvas to draw a new line. The visible part is P(u) for u1 ≤ u ≤ u2.", sh: "Drag the polygon to move it and watch the clipped result change." }[algo];
  };
  ["gc-x", "gc-y", "gc-w", "gc-h"].forEach(id => range(id, v => v, () => drawClip()));
  $("gc-x").value = 160; $("gc-y").value = 100; $("gc-w").value = 280; $("gc-h").value = 210;
  fire("gc-x", "gc-y", "gc-w", "gc-h");
  $("gc-algo").onchange = () => { const sh = $("gc-algo").value === "sh"; $("gc-lineTools").hidden = sh; $("gc-polyTools").hidden = !sh; drawClip(); };
  $("gc-shape").onchange = () => { poly = polyShape($("gc-shape").value, 300, 210); drawClip(); };
  $("gc-rand").onclick = () => { lines = []; for (let i = 0; i < 8; i++) lines.push([Math.random() * 600, Math.random() * 420, Math.random() * 600, Math.random() * 420].map(Math.round)); drawClip(); };
  $("gc-clear").onclick = () => { lines = []; drawClip(); };
  $("gc-reset").onclick = () => { lines = DEFAULT_LINES.map(l => l.slice()); drawClip(); };
  cc.addEventListener("pointerdown", e => {
    const [x, y] = canvasXY(e, cc); cc.setPointerCapture(e.pointerId);
    drag = $("gc-algo").value === "sh" ? { mode: "move", x, y } : { mode: "line" };
    if (drag.mode === "line") { lines.push([x, y, x, y]); if (lines.length > 30) lines.shift(); }
  });
  cc.addEventListener("pointermove", e => {
    if (!drag) return; const [x, y] = canvasXY(e, cc);
    if (drag.mode === "line") { const l = lines[lines.length - 1]; l[2] = x; l[3] = y; }
    else { const dx = x - drag.x, dy = y - drag.y; poly.forEach(p => { p.x += dx; p.y += dy; }); drag.x = x; drag.y = y; }
    drawClip();
  });
  cc.addEventListener("pointerup", () => { drag = null; });
  cc.addEventListener("pointercancel", () => { drag = null; });

  /* ================= LIGHTING & TEXTURE ================= */
  const lc = $("gl-canvas"), lctx = lc.getContext("2d");
  const out = { w: lc.width, h: lc.height, pix: null, z: new Float32Array(lc.width * lc.height) };
  const img = lctx.createImageData(lc.width, lc.height); out.pix = new Uint32Array(img.data.buffer);
  const L = { yaw: 0.6, pitch: -0.25, tex: "checker", mesh: MESHES.book(), tdata: null };
  let dragging = null;
  function rebuildTexture() {
    const base = hexToRgb($("gl-color").value);
    L.tdata = makeTexture(L.tex, base);
    page.querySelectorAll("#gl-thumbs canvas").forEach(c => {
      c.getContext("2d").putImageData(new ImageData(makeTexture(c.dataset.k, base), TEX_SIZE, TEX_SIZE), 0, 0);
      c.classList.toggle("on", c.dataset.k === L.tex);
    });
    lightDirty = true;
  }
  Object.keys(TEXTURES).forEach(k => {
    const c = document.createElement("canvas"); c.width = c.height = TEX_SIZE; c.dataset.k = k; c.title = TEXTURES[k].name;
    c.setAttribute("role", "button"); c.setAttribute("aria-label", TEXTURES[k].name + " texture");
    c.onclick = () => { L.tex = k; rebuildTexture(); };
    $("gl-thumbs").appendChild(c);
  });
  ["gl-int", "gl-az", "gl-el", "gl-amb", "gl-shin", "gl-spec"].forEach(id => range(id, v => v, () => { lightDirty = true; }));
  $("gl-obj").onchange = () => { L.mesh = MESHES[$("gl-obj").value](); lightDirty = true; };
  $("gl-color").oninput = rebuildTexture;
  $("gl-lcolor").oninput = $("gl-shade").onchange = () => { lightDirty = true; };
  lc.addEventListener("pointerdown", e => { lc.setPointerCapture(e.pointerId); dragging = [e.clientX, e.clientY]; });
  lc.addEventListener("pointermove", e => {
    if (!dragging) return;
    L.yaw += (e.clientX - dragging[0]) * 0.01; L.pitch = clamp(L.pitch + (e.clientY - dragging[1]) * 0.01, -1.5, 1.5);
    dragging = [e.clientX, e.clientY]; lightDirty = true;
  });
  lc.addEventListener("pointerup", () => { dragging = null; });
  lc.addEventListener("pointercancel", () => { dragging = null; });
  drawLight = function () {
    const P = { yaw: L.yaw, pitch: L.pitch, ambient: +$("gl-amb").value / 100, shin: +$("gl-shin").value, spec: +$("gl-spec").value / 100,
      intensity: +$("gl-int").value / 100, lightColor: hexToRgb($("gl-lcolor").value).map(v => v / 255),
      az: +$("gl-az").value, el: +$("gl-el").value, flat: $("gl-shade").value === "flat" };
    renderMesh(L.mesh, L.tdata, P, out);
    lctx.putImageData(img, 0, 0);
  };
  rebuildTexture();

  /* ---------- render loop: only runs while the studio is on screen ---------- */
  L.loop = function frame() {
    raf = requestAnimationFrame(frame);
    if (!isOn("light")) return;
    if ($("gl-auto").checked && !dragging) { L.yaw += 0.012; lightDirty = true; }
    if (lightDirty) { lightDirty = false; drawLight(); }
  };
  drawProj(); drawClip();
  page.L = L;
}

function enter() {
  if (!built) build();
  else if (SL.refreshShowcase) SL.refreshShowcase();
  drawProj(); drawClip(); lightDirty = true;
  if (!raf && page.L) page.L.loop();
}
function leave() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
SL.onPage("graphics", enter);
SL.onAnyPage(name => { if (name !== "graphics") leave(); });
})();



/* SMARTLIB - KEYBOARD BOOKSHELF */

(function () {
  const dashboard = document.getElementById("page-dashboard");
  if (!dashboard) return;

  const books = window.SmartLib?.store?.books?.all?.() || [];
  const colors = ["#f5c518", "#783ce5", "#168447", "#e45b16", "#64748b", "#2563eb"];

  let selected = 0;
  let zoom = 1;
  let lift = 0;

  const shelf = document.createElement("div");
  shelf.id = "keyboardBookshelf";

  shelf.innerHTML = `
    <h3>Our Library</h3>
    <div id="cgBooks"></div>
    <div class="cg-board"></div>
    <p id="cgInfo">Use A / D to move · W / S to lift · + / - to zoom</p>
  `;

  const style = document.createElement("style");
  style.textContent = `
    #keyboardBookshelf {
      margin: 22px 0;
      padding: 20px;
      height: 260px;
      position: relative;
      overflow: hidden;
      border-radius: 16px;
      background: linear-gradient(120deg,#e4f5e9,#f5fbf7);
      backdrop-filter: blur(10px);
    }

    #keyboardBookshelf h3 {
      color: #176b3c;
      font-size: 17px;
      margin: 0;
    }

    #cgBooks {
      height: 175px;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      gap: 10px;
      overflow-x: auto;
      padding: 0 10px 12px;
    }

    .cg-book {
      flex: 0 0 38px;
      height: var(--h);
      background: var(--c);
      border-radius: 4px;
      box-shadow: 3px 5px 7px #0003;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: .2s;
      cursor: pointer;
    }

    .cg-book span {
      writing-mode: vertical-rl;
      transform: rotate(180deg);
      color: white;
      font-size: 9px;
      font-weight: bold;
      white-space: nowrap;
      overflow: hidden;
      max-height: 90%;
    }

    .cg-book.active {
      outline: 3px solid #174f30;
      transform: translateY(-12px);
    }

    .cg-board {
      height: 12px;
      background: linear-gradient(#d4e6d8,#8db69a);
      margin: -9px 4% 0;
      box-shadow: 0 6px 0 #789b82;
    }

    #cgInfo {
      text-align: center;
      color: #64806e;
      font-size: 11px;
      margin-top: 20px;
    }
  `;

  document.head.appendChild(style);

  const stats = dashboard.querySelector(".stats");
  if (stats) stats.insertAdjacentElement("afterend", shelf);
  else dashboard.appendChild(shelf);

  const bookArea = document.getElementById("cgBooks");
  const info = document.getElementById("cgInfo");

  books.forEach((book, i) => {
    const element = document.createElement("div");
    element.className = "cg-book";
    element.style.setProperty("--c", colors[i % colors.length]);
    element.style.setProperty("--h", (105 + (i % 4) * 13) + "px");

    const title = document.createElement("span");
    title.textContent = book.title || "Book";
    element.title = book.title || "Book";
    element.appendChild(title);

    element.addEventListener("click", () => {
      selected = i;
      update();
    });

    bookArea.appendChild(element);
  });

  function update() {
    const elements = bookArea.querySelectorAll(".cg-book");

    elements.forEach((book, i) => {
      book.classList.toggle("active", i === selected);
      book.style.transform =
        i === selected
          ? `translateY(${-12 - lift}px) scale(${zoom})`
          : "none";
    });

    info.textContent = books.length
      ? `Selected: ${books[selected]?.title || "Book"} | A/D Move | W/S Lift | +/- Zoom | Enter Select`
      : "Add books to your library to see them here.";
  }

  document.addEventListener("keydown", function (event) {
    if (!shelf.isConnected || !books.length) return;

    if (
      event.target.matches("input, textarea, select") ||
      event.target.isContentEditable
    ) return;

    const key = event.key.toLowerCase();

    if (key === "a" || key === "arrowleft") {
      selected = (selected - 1 + books.length) % books.length;
    } else if (key === "d" || key === "arrowright") {
      selected = (selected + 1) % books.length;
    } else if (key === "w" || key === "arrowup") {
      lift = Math.min(lift + 5, 30);
    } else if (key === "s" || key === "arrowdown") {
      lift = Math.max(lift - 5, 0);
    } else if (key === "+" || key === "=") {
      zoom = Math.min(zoom + 0.1, 1.5);
    } else if (key === "-") {
      zoom = Math.max(zoom - 0.1, 0.6);
    } else if (key === "enter") {
      alert(books[selected]?.title || "Selected Book");
    } else {
      return;
    }

    event.preventDefault();
    update();
  });

  update();
})();
