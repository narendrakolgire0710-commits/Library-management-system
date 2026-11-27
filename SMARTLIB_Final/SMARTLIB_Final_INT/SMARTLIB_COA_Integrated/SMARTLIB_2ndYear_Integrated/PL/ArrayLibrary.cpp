#include "ArrayLibrary.h"
#include <utility>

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
    // CO4: Linear search. Returns index, or -1 when not found.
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

void ArrayLibrary::sortBooksById() {
    // CO4: Bubble sort, ascending order.
    for (int i = 0; i < size - 1; i++) {
        bool swapped = false;

        for (int j = 0; j < size - i - 1; j++) {
            if (books[j] > books[j + 1]) {
                std::swap(books[j], books[j + 1]);
                swapped = true;
            }
        }

        if (!swapped)
            break;
    }
}

int ArrayLibrary::getBookIdAt(int index) const {
    if (index < 0 || index >= size)
        return -1;

    return books[index];
}
