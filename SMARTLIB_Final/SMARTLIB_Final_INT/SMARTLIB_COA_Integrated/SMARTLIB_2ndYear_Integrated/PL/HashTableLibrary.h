#ifndef HASH_TABLE_LIBRARY_H
#define HASH_TABLE_LIBRARY_H

#include <string>
#include <vector>



class HashTableLibrary {
public:
    static const int TABLE_CAPACITY = 10; // Simple size 10 so hash(id) = id % 10 is easy to explain to professors!

    enum SlotStatus { EMPTY, OCCUPIED, DELETED };

    struct Entry {
        int id;
        std::string title;
        std::string author;
        SlotStatus status;

        Entry() : id(0), title(""), author(""), status(EMPTY) {}
    };

private:
    Entry table[TABLE_CAPACITY];
    int itemCount;
    int totalCollisions;

    int hashFunction(int key) const {
        int index = key % TABLE_CAPACITY;
        return (index < 0) ? (index + TABLE_CAPACITY) : index;
    }

public:
    HashTableLibrary();

    // Core operations
    bool insert(int id, const std::string& title = "", const std::string& author = "");
    int search(int id, int& comparisons) const;
    bool search(int id) const;
    bool remove(int id);
    void clear();

    // Information and statistics
    int count() const;
    int getCapacity() const;
    int getCollisions() const;
    double getLoadFactor() const;
    const Entry* getEntry(int index) const;

    // Display
    void display() const;
};

#endif // HASH_TABLE_LIBRARY_H
