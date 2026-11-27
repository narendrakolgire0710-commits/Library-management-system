#ifndef LIBRARY_CO_FEATURES_H
#define LIBRARY_CO_FEATURES_H

#include "ArrayLibrary.h"
#include <string>

namespace LibraryCO {

const int MAX_ACTIONS = 100;
const int MAX_REQUESTS = 100;
const int HASH_TABLE_SIZE = 101;


class RecentActionStack {
private:
    std::string actions[MAX_ACTIONS];
    int top;

public:
    RecentActionStack() : top(-1) {}

    bool push(const std::string& action) {
        if (top == MAX_ACTIONS - 1) return false;
        actions[++top] = action;
        return true;
    }

    bool pop(std::string& action) {
        if (top == -1) return false;
        action = actions[top--];
        return true;
    }

    bool peek(std::string& action) const {
        if (top == -1) return false;
        action = actions[top];
        return true;
    }

    bool isEmpty() const { return top == -1; }
};

// CO3: Circular queue — handles book issue requests in arrival order (FIFO).
class BookRequestQueue {
private:
    int bookIds[MAX_REQUESTS];
    int front;
    int rear;
    int count;

public:
    BookRequestQueue() : front(0), rear(-1), count(0) {}

    bool enqueue(int bookId) {
        if (count == MAX_REQUESTS) return false;
        rear = (rear + 1) % MAX_REQUESTS;
        bookIds[rear] = bookId;
        ++count;
        return true;
    }

    bool dequeue(int& bookId) {
        if (count == 0) return false;
        bookId = bookIds[front];
        front = (front + 1) % MAX_REQUESTS;
        --count;
        return true;
    }

    bool isEmpty() const { return count == 0; }
    int getSize() const { return count; }
};

// CO5: Hash table maps a book ID to its index in ArrayLibrary.
// Collision resolution uses linear probing.
// Rebuild this table after inserting, deleting, updating, or sorting the array.
class BookIdHashTable {
private:
    int keys[HASH_TABLE_SIZE];
    int positions[HASH_TABLE_SIZE];
    bool occupied[HASH_TABLE_SIZE];

    int hashFunction(int id) const {
        int value = id % HASH_TABLE_SIZE;
        return value < 0 ? value + HASH_TABLE_SIZE : value;
    }

public:
    BookIdHashTable() {
        clear();
    }

    void clear() {
        for (int i = 0; i < HASH_TABLE_SIZE; ++i) {
            keys[i] = 0;
            positions[i] = -1;
            occupied[i] = false;
        }
    }

    bool buildFrom(const ArrayLibrary& library) {
        clear();

        for (int i = 0; i < library.getSize(); ++i) {
            if (!insert(library.getBookIdAt(i), i)) {
                clear();
                return false;
            }
        }
        return true;
    }

    bool insert(int bookId, int arrayPosition) {
        int index = hashFunction(bookId);

        for (int checked = 0; checked < HASH_TABLE_SIZE; ++checked) {
            if (!occupied[index] || keys[index] == bookId) {
                keys[index] = bookId;
                positions[index] = arrayPosition;
                occupied[index] = true;
                return true;
            }
            index = (index + 1) % HASH_TABLE_SIZE;
        }
        return false;
    }

    // Returns the position in ArrayLibrary, or -1 if not found.
    int search(int bookId) const {
        int index = hashFunction(bookId);

        for (int checked = 0; checked < HASH_TABLE_SIZE; ++checked) {
            if (!occupied[index]) return -1;
            if (keys[index] == bookId) return positions[index];
            index = (index + 1) % HASH_TABLE_SIZE;
        }
        return -1;
    }
};

} // namespace LibraryCO

#endif
