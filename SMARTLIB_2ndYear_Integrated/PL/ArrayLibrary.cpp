#include "ArrayLibrary.h"

ArrayLibrary::ArrayLibrary() {
    size = 0;
}

void ArrayLibrary::insertBook(int id) {
    if (size < 50) {
        books[size] = id;
        size++;
    }
}

int ArrayLibrary::searchBook(int id) {
    for (int i = 0; i < size; i++) {
        if (books[i] == id)
            return i;
    }

    return -1;
}

void ArrayLibrary::deleteBook(int id) {
    int pos = searchBook(id);

    if (pos == -1)
        return;

    for (int i = pos; i < size - 1; i++)
        books[i] = books[i + 1];

    size--;
}

void ArrayLibrary::updateBook(int oldId, int newId) {
    int pos = searchBook(oldId);

    if (pos != -1)
        books[pos] = newId;
}

int ArrayLibrary::getSize() const {
    return size;
}