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
};

#endif
