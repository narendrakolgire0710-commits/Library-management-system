#include "HashTableLibrary.h"
#include <iostream>
#include <cstdio>

HashTableLibrary::HashTableLibrary() : itemCount(0), totalCollisions(0) {
    clear();
}

void HashTableLibrary::clear() {
    for (int i = 0; i < TABLE_CAPACITY; ++i) {
        table[i].id = 0;
        table[i].title = "";
        table[i].author = "";
        table[i].status = EMPTY;
    }
    itemCount = 0;
    totalCollisions = 0;
}

bool HashTableLibrary::insert(int id, const std::string& title, const std::string& author) {
    if (itemCount >= TABLE_CAPACITY) {
        return false; // Table is full
    }

    int initialIndex = hashFunction(id);
    int index = initialIndex;
    int firstDeleted = -1;
    bool hadCollision = false;

    for (int i = 0; i < TABLE_CAPACITY; ++i) {
        if (table[index].status == OCCUPIED) {
            if (table[index].id == id) {
                // Key already exists, update title and author
                table[index].title = title;
                table[index].author = author;
                return true;
            }
            hadCollision = true;
        } else if (table[index].status == DELETED) {
            if (firstDeleted == -1) {
                firstDeleted = index;
            }
        } else if (table[index].status == EMPTY) {
            break; // Stop at empty slot
        }
        index = (index + 1) % TABLE_CAPACITY; // Linear probe
    }

    // Insert at first deleted slot found, or at current index
    int targetSlot = (firstDeleted != -1) ? firstDeleted : index;
    table[targetSlot].id = id;
    table[targetSlot].title = title;
    table[targetSlot].author = author;
    table[targetSlot].status = OCCUPIED;
    itemCount++;

    if (hadCollision) {
        totalCollisions++;
    }

    return true;
}

int HashTableLibrary::search(int id, int& comparisons) const {
    comparisons = 0;
    int index = hashFunction(id);

    for (int i = 0; i < TABLE_CAPACITY; ++i) {
        comparisons++;
        if (table[index].status == EMPTY) {
            return -1; // Not found
        }
        if (table[index].status == OCCUPIED && table[index].id == id) {
            return index; // Found
        }
        index = (index + 1) % TABLE_CAPACITY;
    }

    return -1; // Table full and not found
}

bool HashTableLibrary::search(int id) const {
    int dummy = 0;
    return search(id, dummy) != -1;
}

bool HashTableLibrary::remove(int id) {
    int comparisons = 0;
    int index = search(id, comparisons);
    if (index == -1) {
        return false;
    }

    table[index].status = DELETED;
    table[index].title = "";
    table[index].author = "";
    itemCount--;
    return true;
}

int HashTableLibrary::count() const {
    return itemCount;
}

int HashTableLibrary::getCapacity() const {
    return TABLE_CAPACITY;
}

int HashTableLibrary::getCollisions() const {
    return totalCollisions;
}

double HashTableLibrary::getLoadFactor() const {
    return static_cast<double>(itemCount) / TABLE_CAPACITY;
}

const HashTableLibrary::Entry* HashTableLibrary::getEntry(int index) const {
    if (index >= 0 && index < TABLE_CAPACITY) {
        return &table[index];
    }
    return nullptr;
}

void HashTableLibrary::display() const {
    printf("\n=======================================================\n");
    printf("       SMARTLIB HASH TABLE (CO5 - LINEAR PROBING)\n");
    printf(" Capacity: %d | Items: %d | Collisions: %d | Load Factor: %.2f\n",
           TABLE_CAPACITY, itemCount, totalCollisions, getLoadFactor());
    printf(" Formula: Slot = BookID %% %d\n", TABLE_CAPACITY);
    printf("=======================================================\n");
    printf("%-8s %-10s %-10s %-24s %s\n", "Index", "Status", "Book ID", "Title", "Author");
    printf("----------------------------------------------------------------------\n");

    for (int i = 0; i < TABLE_CAPACITY; ++i) {
        if (table[i].status == OCCUPIED) {
            std::string t = (table[i].title.length() > 22) ? (table[i].title.substr(0, 20) + "..") : table[i].title;
            printf("%-8d %-10s %-10d %-24s %s\n", i, "OCCUPIED", table[i].id, t.c_str(), table[i].author.c_str());
        } else if (table[i].status == DELETED) {
            printf("%-8d %-10s %-10s %-24s %s\n", i, "DELETED", "-", "-", "-");
        } else {
            printf("%-8d %-10s %-10s %-24s %s\n", i, "EMPTY", "-", "-", "-");
        }
    }
    printf("=======================================================\n\n");
}
