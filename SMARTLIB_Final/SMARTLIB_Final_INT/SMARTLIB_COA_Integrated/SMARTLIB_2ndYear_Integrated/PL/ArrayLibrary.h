#ifndef ARRAY_LIBRARY_H
#define ARRAY_LIBRARY_H

class ArrayLibrary {
private:
    int books[50];
    int size;

public:
    ArrayLibrary();

    void insertBook(int id);
    void deleteBook(int id);
    void updateBook(int oldId, int newId);
    int searchBook(int id);
    int getSize() const;

    // CO4: sort stored book IDs in ascending order using bubble sort.
    void sortBooksById();

    // Read-only access for building/searching the CO5 hash table.
    int getBookIdAt(int index) const;
};

#endif
