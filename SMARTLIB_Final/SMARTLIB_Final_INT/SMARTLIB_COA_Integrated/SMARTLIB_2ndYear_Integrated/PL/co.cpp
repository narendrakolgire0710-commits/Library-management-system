
#include <iostream>
#include <cstdio>
#include <string>
#include <vector>
#include <cstdlib>
#include "HashTableLibrary.h"
using namespace std;

/* =====================================================================
 *                       CO3 : STACK  &  QUEUE
 * ===================================================================== */

/* Array based Stack (LIFO) */
template <typename T, int CAP>
class Stack {
    T data[CAP];
    int topIdx;
public:
    Stack() : topIdx(-1) {}
    bool isEmpty() const { return topIdx == -1; }
    bool isFull()  const { return topIdx == CAP - 1; }
    int  size()    const { return topIdx + 1; }
    bool push(const T& v) {                 // returns false on overflow
        if (isFull()) return false;
        data[++topIdx] = v;
        return true;
    }
    bool pop(T& out) {                      // returns false on underflow
        if (isEmpty()) return false;
        out = data[topIdx--];
        return true;
    }
    bool peek(T& out) const {
        if (isEmpty()) return false;
        out = data[topIdx];
        return true;
    }
    const T& at(int i) const { return data[i]; }   // 0 = bottom, size()-1 = top
};

/* Circular array based Queue (FIFO) */
template <typename T, int CAP>
class Queue {
    T data[CAP];
    int front, rear, count;
public:
    Queue() : front(0), rear(-1), count(0) {}
    bool isEmpty() const { return count == 0; }
    bool isFull()  const { return count == CAP; }
    int  size()    const { return count; }
    bool enqueue(const T& v) {              // returns false on overflow
        if (isFull()) return false;
        rear = (rear + 1) % CAP;
        data[rear] = v;
        count++;
        return true;
    }
    bool dequeue(T& out) {                  // returns false on underflow
        if (isEmpty()) return false;
        out = data[front];
        front = (front + 1) % CAP;
        count--;
        return true;
    }
    const T& at(int i) const { return data[(front + i) % CAP]; }  // 0 = front
};

/* =====================================================================
 *                           DATA MODELS
 * ===================================================================== */
const int WAIT_CAP    = 5;     // max members waiting for one book
const int HISTORY_CAP = 20;    // max return records kept in the stack

struct Book {
    int id;
    string title, author;
    int issuedTo;                       // -1 => available, else member id
    Queue<int, WAIT_CAP> waitlist;      // CO3: queue of member ids
    Book(int i, const string& t, const string& a) : id(i), title(t), author(a), issuedTo(-1) {}
};

struct Member {
    int id;
    string name;
};

struct ReturnRecord {                   // CO3: element stored in the stack
    int bookId;
    int memberId;
};

vector<Book> books;
vector<Member> members;
Stack<ReturnRecord, HISTORY_CAP> history;
HashTableLibrary bookHashTable;

/* =====================================================================
 *                            HELPERS
 * ===================================================================== */
string readLine(const string& prompt) {
    cout << prompt;
    string s;
    if (!getline(cin, s)) exit(0);
    return s;
}

int readInt(const string& prompt) {
    while (true) {
        string s = readLine(prompt);
        try {
            size_t pos;
            int v = stoi(s, &pos);
            if (s.find_first_not_of(" \t", pos) == string::npos) return v;
        } catch (...) {}
        cout << "  Invalid number, try again.\n";
    }
}

string lower(string s) {
    for (size_t i = 0; i < s.size(); i++) s[i] = (char)tolower((unsigned char)s[i]);
    return s;
}

int findBook(int id) {
    for (size_t i = 0; i < books.size(); i++) if (books[i].id == id) return (int)i;
    return -1;
}
int findMember(int id) {
    for (size_t i = 0; i < members.size(); i++) if (members[i].id == id) return (int)i;
    return -1;
}
string memberName(int id) {
    int i = findMember(id);
    return i == -1 ? "Unknown" : members[i].name;
}

void printHeader() {
    printf("%-6s %-32s %-22s %-22s %s\n", "ID", "Title", "Author", "Status", "Waiting");
    printf("----------------------------------------------------------------------------------------\n");
}
void printBook(const Book& b) {
    string status = (b.issuedTo == -1) ? "Available" : "Issued to " + memberName(b.issuedTo);
    string t = (b.title.length() > 30) ? b.title.substr(0, 28) + ".." : b.title;
    string a = (b.author.length() > 20) ? b.author.substr(0, 18) + ".." : b.author;
    string s = (status.length() > 20) ? status.substr(0, 18) + ".." : status;
    printf("%-6d %-32s %-22s %-22s %d\n", b.id, t.c_str(), a.c_str(), s.c_str(), b.waitlist.size());
}
void displayBooks(const vector<Book>& v) {
    if (v.empty()) { cout << "  (no books)\n"; return; }
    printHeader();
    for (size_t i = 0; i < v.size(); i++) printBook(v[i]);
}

/* =====================================================================
 *                         LIBRARY BASICS
 * ===================================================================== */
void addBook() {
    int id = readInt("Book ID: ");
    if (findBook(id) != -1) { cout << "  Book ID already exists.\n"; return; }
    string t = readLine("Title: ");
    string a = readLine("Author: ");
    if (t.empty()) { cout << "  Title is required.\n"; return; }
    books.push_back(Book(id, t, a));
    bookHashTable.insert(id, t, a);
    cout << "  Book added.\n";
}

void addMember() {
    int id = readInt("Member ID: ");
    if (findMember(id) != -1) { cout << "  Member ID already exists.\n"; return; }
    string n = readLine("Name: ");
    if (n.empty()) { cout << "  Name is required.\n"; return; }
    Member m; m.id = id; m.name = n;
    members.push_back(m);
    cout << "  Member added.\n";
}

void displayMembers() {
    printf("%-8s %s\n", "ID", "Name");
    printf("------------------------------\n");
    for (size_t i = 0; i < members.size(); i++)
        printf("%-8d %s\n", members[i].id, members[i].name.c_str());
}

/* =====================================================================
 *                 CO3 : ISSUE / RETURN  (Queue + Stack)
 * ===================================================================== */
void issueBook() {
    int bi = findBook(readInt("Book ID: "));
    if (bi == -1) { cout << "  Book not found.\n"; return; }
    int mid = readInt("Member ID: ");
    if (findMember(mid) == -1) { cout << "  Member not found.\n"; return; }
    Book& b = books[bi];

    if (b.issuedTo == -1) {
        b.issuedTo = mid;
        cout << "  '" << b.title << "' issued to " << memberName(mid) << ".\n";
        return;
    }
    if (b.issuedTo == mid) { cout << "  This member already has the book.\n"; return; }

    cout << "  Book is currently issued to " << memberName(b.issuedTo) << ".\n";
    for (int i = 0; i < b.waitlist.size(); i++)
        if (b.waitlist.at(i) == mid) { cout << "  Member is already in the waitlist.\n"; return; }

    string ans = readLine("  Join the waitlist? (y/n): ");
    if (!ans.empty() && (ans[0] == 'y' || ans[0] == 'Y')) {
        if (b.waitlist.enqueue(mid))                                   // ENQUEUE
            cout << "  " << memberName(mid) << " added to waitlist (position "
                 << b.waitlist.size() << ").\n";
        else
            cout << "  Waitlist is full (queue overflow).\n";
    }
}

void returnBook() {
    int bi = findBook(readInt("Book ID: "));
    if (bi == -1) { cout << "  Book not found.\n"; return; }
    Book& b = books[bi];
    if (b.issuedTo == -1) { cout << "  This book is not issued.\n"; return; }

    ReturnRecord rec; rec.bookId = b.id; rec.memberId = b.issuedTo;
    if (!history.push(rec))                                            // PUSH
        cout << "  (History stack full - this return cannot be undone later.)\n";
    cout << "  '" << b.title << "' returned by " << memberName(b.issuedTo) << ".\n";
    b.issuedTo = -1;

    int nextMember;
    if (b.waitlist.dequeue(nextMember)) {                              // DEQUEUE
        b.issuedTo = nextMember;
        cout << "  Auto-issued to next in waitlist: " << memberName(nextMember) << ".\n";
    }
}

void undoLastReturn() {
    ReturnRecord rec;
    if (!history.pop(rec)) { cout << "  Nothing to undo (stack empty).\n"; return; }   // POP
    int bi = findBook(rec.bookId);
    if (bi == -1) { cout << "  Book no longer exists.\n"; return; }
    Book& b = books[bi];
    if (b.issuedTo != -1) {
        cout << "  Cannot undo: '" << b.title << "' was already passed to "
             << memberName(b.issuedTo) << " from the waitlist.\n";
        return;
    }
    b.issuedTo = rec.memberId;
    cout << "  Undo done: '" << b.title << "' is issued again to " << memberName(rec.memberId) << ".\n";
}

void showHistory() {
    if (history.isEmpty()) { cout << "  Return history is empty.\n"; return; }
    cout << "  Return history (most recent first):\n";
    for (int i = history.size() - 1; i >= 0; i--) {
        const ReturnRecord& r = history.at(i);
        int bi = findBook(r.bookId);
        cout << "   " << (i == history.size() - 1 ? "TOP -> " : "       ")
             << (bi == -1 ? "?" : books[bi].title) << "  (by " << memberName(r.memberId) << ")\n";
    }
}

void showWaitlist() {
    int bi = findBook(readInt("Book ID: "));
    if (bi == -1) { cout << "  Book not found.\n"; return; }
    Book& b = books[bi];
    if (b.waitlist.isEmpty()) { cout << "  Waitlist is empty.\n"; return; }
    cout << "  Waitlist for '" << b.title << "' (front -> rear):\n";
    for (int i = 0; i < b.waitlist.size(); i++)
        cout << "   " << (i + 1) << ". " << memberName(b.waitlist.at(i)) << "\n";
}

/* =====================================================================
 *                       CO4 : SORTING
 * ===================================================================== */
long comparisons = 0, moves = 0;

bool lessThan(const Book& a, const Book& b, int key) {      // key: 1=ID 2=Title 3=Author
    comparisons++;
    if (key == 1) return a.id < b.id;
    if (key == 2) return lower(a.title) < lower(b.title);
    return lower(a.author) < lower(b.author);
}

void bubbleSort(vector<Book>& v, int key) {
    int n = (int)v.size();
    for (int i = 0; i < n - 1; i++) {
        bool swapped = false;
        for (int j = 0; j < n - 1 - i; j++)
            if (lessThan(v[j + 1], v[j], key)) { swap(v[j], v[j + 1]); moves++; swapped = true; }
        if (!swapped) break;
    }
}

void selectionSort(vector<Book>& v, int key) {
    int n = (int)v.size();
    for (int i = 0; i < n - 1; i++) {
        int m = i;
        for (int j = i + 1; j < n; j++)
            if (lessThan(v[j], v[m], key)) m = j;
        if (m != i) { swap(v[i], v[m]); moves++; }
    }
}

void insertionSort(vector<Book>& v, int key) {
    int n = (int)v.size();
    for (int i = 1; i < n; i++) {
        Book cur = v[i];
        int j = i - 1;
        while (j >= 0 && lessThan(cur, v[j], key)) { v[j + 1] = v[j]; moves++; j--; }
        v[j + 1] = cur;
    }
}

void mergeParts(vector<Book>& v, int l, int m, int r, int key) {
    vector<Book> L(v.begin() + l, v.begin() + m + 1);
    vector<Book> R(v.begin() + m + 1, v.begin() + r + 1);
    size_t i = 0, j = 0; int k = l;
    while (i < L.size() && j < R.size()) {
        if (!lessThan(R[j], L[i], key)) v[k++] = L[i++];
        else                            v[k++] = R[j++];
        moves++;
    }
    while (i < L.size()) { v[k++] = L[i++]; moves++; }
    while (j < R.size()) { v[k++] = R[j++]; moves++; }
}
void mergeSort(vector<Book>& v, int l, int r, int key) {
    if (l >= r) return;
    int m = l + (r - l) / 2;
    mergeSort(v, l, m, key);
    mergeSort(v, m + 1, r, key);
    mergeParts(v, l, m, r, key);
}

int partitionBooks(vector<Book>& v, int lo, int hi, int key) {
    Book pivot = v[hi];
    int i = lo - 1;
    for (int j = lo; j < hi; j++)
        if (lessThan(v[j], pivot, key)) { i++; swap(v[i], v[j]); moves++; }
    swap(v[i + 1], v[hi]); moves++;
    return i + 1;
}
void quickSort(vector<Book>& v, int lo, int hi, int key) {
    if (lo < hi) {
        int p = partitionBooks(v, lo, hi, key);
        quickSort(v, lo, p - 1, key);
        quickSort(v, p + 1, hi, key);
    }
}

void sortMenu() {
    if (books.size() < 2) { cout << "  Need at least 2 books to sort.\n"; return; }
    cout << "  Algorithm: 1.Bubble 2.Selection 3.Insertion 4.Merge 5.Quick\n";
    int algo = readInt("  Choose (1-5): ");
    cout << "  Sort by : 1.Book ID 2.Title 3.Author\n";
    int key = readInt("  Choose (1-3): ");
    if (algo < 1 || algo > 5 || key < 1 || key > 3) { cout << "  Invalid choice.\n"; return; }

    comparisons = moves = 0;
    int n = (int)books.size();
    const char* names[] = {"", "Bubble", "Selection", "Insertion", "Merge", "Quick"};
    switch (algo) {
        case 1: bubbleSort(books, key);        break;
        case 2: selectionSort(books, key);     break;
        case 3: insertionSort(books, key);     break;
        case 4: mergeSort(books, 0, n - 1, key); break;
        case 5: quickSort(books, 0, n - 1, key); break;
    }
    cout << "\n  " << names[algo] << " sort done.  Comparisons: " << comparisons
         << "   Swaps/Moves: " << moves << "\n\n";
    displayBooks(books);
}

/* =====================================================================
 *                       CO4 : SEARCHING
 * ===================================================================== */
/* Linear search - keyword in title (field=2) or author (field=3) */
void linearSearch(int field, const string& kw) {
    string k = lower(kw);
    long cmp = 0; vector<Book> found;
    for (size_t i = 0; i < books.size(); i++) {
        cmp++;
        const string& text = (field == 2) ? books[i].title : books[i].author;
        if (lower(text).find(k) != string::npos) found.push_back(books[i]);
    }
    cout << "\n  Linear search finished in " << cmp << " comparisons, "
         << found.size() << " match(es).\n\n";
    if (!found.empty()) displayBooks(found);
}

/* Binary search - book ID (works on a SORTED copy, the real list is untouched) */
void binarySearchById(int target) {
    vector<Book> sorted = books;
    comparisons = moves = 0;
    insertionSort(sorted, 1);
    cout << "  (Binary search needs sorted data - sorted a copy by ID first.)\n";

    int lo = 0, hi = (int)sorted.size() - 1, pos = -1; long steps = 0;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2; steps++;
        if (sorted[mid].id == target) { pos = mid; break; }
        else if (sorted[mid].id < target) lo = mid + 1;
        else hi = mid - 1;
    }
    long lin = 0;                                   // compare with linear search
    for (size_t i = 0; i < books.size(); i++) { lin++; if (books[i].id == target) break; }

    if (pos == -1) { cout << "\n  Book " << target << " not found (" << steps << " binary steps).\n"; return; }
    cout << "\n  Found at sorted position " << pos + 1 << " in " << steps
         << " step(s)  [linear search would need " << lin << "].\n\n";
    printHeader(); printBook(sorted[pos]);
}

void hashSearchById(int target);

void searchMenu() {
    cout << "  Search: 1.Title (linear)  2.Author (linear)  3.Book ID (binary)  4.Book ID (CO5 Hash Table)\n";
    int c = readInt("  Choose (1-4): ");
    if (c == 1)      linearSearch(2, readLine("  Keyword in title: "));
    else if (c == 2) linearSearch(3, readLine("  Keyword in author: "));
    else if (c == 3) binarySearchById(readInt("  Book ID: "));
    else if (c == 4) hashSearchById(readInt("  Book ID: "));
    else cout << "  Invalid choice.\n";
}

/* =====================================================================
 *                       CO5 : HASHING
 * ===================================================================== */
void hashSearchById(int target) {
    int comps = 0;
    int slot = bookHashTable.search(target, comps);

    long lin = 0;
    for (size_t i = 0; i < books.size(); i++) {
        lin++;
        if (books[i].id == target) break;
    }

    if (slot == -1) {
        cout << "\n  Book " << target << " not found in Hash Table (" << comps << " probe step(s)).\n";
        return;
    }

    const auto* entry = bookHashTable.getEntry(slot);
    cout << "\n  [CO5 HASH TABLE O(1) LOOKUP]\n";
    cout << "  Found at Table Slot " << slot << " in " << comps << " probe(s)!\n";
    cout << "  (Linear search would need " << lin << " comparisons)\n\n";
    int bi = findBook(target);
    if (bi != -1) {
        printHeader();
        printBook(books[bi]);
    } else {
        cout << "  Book ID: " << entry->id << " | Title: " << entry->title << " | Author: " << entry->author << "\n";
    }
}

void removeBookFromHash() {
    int id = readInt("Enter Book ID to remove from Hash Table: ");
    if (bookHashTable.remove(id)) {
        cout << "  Book " << id << " marked DELETED in Hash Table.\n";
    } else {
        cout << "  Book " << id << " not found in Hash Table.\n";
    }
}

/* =====================================================================
 *                              MAIN
 * ===================================================================== */
void loadSampleData() {
    books.push_back(Book(105, "Computer Graphics",               "Donald Hearn"));
    books.push_back(Book(102, "The C++ Programming Language",    "Bjarne Stroustrup"));
    books.push_back(Book(108, "Computer Organization",           "Carl Hamacher"));
    books.push_back(Book(101, "Data Structures Using C++",       "D. S. Malik"));
    books.push_back(Book(107, "Operating System Concepts",       "Abraham Silberschatz"));
    books.push_back(Book(103, "Introduction to Algorithms",      "Thomas Cormen"));
    books.push_back(Book(106, "Let Us C++",                      "Yashavant Kanetkar"));
    books.push_back(Book(104, "Database System Concepts",       "Abraham Silberschatz"));

    for (const auto& b : books) {
        bookHashTable.insert(b.id, b.title, b.author);
    }

    Member m;
    m.id = 201; m.name = "Sumit";  members.push_back(m);
    m.id = 202; m.name = "Aarav";  members.push_back(m);
    m.id = 203; m.name = "Riya";   members.push_back(m);
    m.id = 204; m.name = "Kabir";  members.push_back(m);
}

void showMenu() {
    cout << "\n========== SmartLib : CO3, CO4 & CO5 ==========\n"
         << " -- Library --\n"
         << "  1. Display books\n  2. Add book\n  3. Display members\n  4. Add member\n"
         << " -- CO3 : Stack & Queue --\n"
         << "  5. Issue book    (joins waitlist QUEUE if unavailable)\n"
         << "  6. Return book   (auto-issues to next in QUEUE)\n"
         << "  7. Undo last return   (STACK pop)\n"
         << "  8. View return history (STACK)\n"
         << "  9. View waitlist of a book (QUEUE)\n"
         << " -- CO4 : Searching & Sorting --\n"
         << " 10. Search books\n 11. Sort books\n"
         << " -- CO5 : Hashing --\n"
         << " 12. Hash Table Lookup (O(1))\n"
         << " 13. Display Hash Table (Slots & Collisions)\n"
         << " 14. Delete Book from Hash Table\n"
         << "  0. Exit\n";
}

int main() {
    loadSampleData();
    while (true) {
        showMenu();
        int ch = readInt("Enter choice: ");
        cout << "\n";
        switch (ch) {
            case 1:  displayBooks(books); break;
            case 2:  addBook();           break;
            case 3:  displayMembers();    break;
            case 4:  addMember();         break;
            case 5:  issueBook();         break;
            case 6:  returnBook();        break;
            case 7:  undoLastReturn();    break;
            case 8:  showHistory();       break;
            case 9:  showWaitlist();      break;
            case 10: searchMenu();        break;
            case 11: sortMenu();          break;
            case 12: hashSearchById(readInt("Book ID: ")); break;
            case 13: bookHashTable.display();              break;
            case 14: removeBookFromHash();                 break;
            case 0:  cout << "Goodbye!\n"; return 0;
            default: cout << "  Invalid choice.\n";
        }
    }
}