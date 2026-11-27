#ifndef LIBRARY_H
#define LIBRARY_H

#include <vector>

#include "Book.h"

#include "../PL/ArrayLibrary.h"
#include "../PL/LinkedListLibrary.h"


using namespace std;

class Library
{
private:
    vector<Book> books;

    // Programming Lab structures
    ArrayLibrary bookArray;
    LinkedListLibrary bookList;

public:
    Library();

    // Book operations
    void addBook(const Book& book);
    Book* findBook(int id);

    bool issueBook(int id);
    bool returnBook(int id);

    vector<Book> getBooks() const;

    // PL counts
    int arrayCount() const;
    int linkedListCount() const;

    // File handling
    void loadBooks();
    void saveBooks();
};

#endif