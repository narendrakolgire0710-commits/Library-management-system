#ifndef OOP_BOOK_H
#define OOP_BOOK_H

#include <iostream>
#include "LibraryItem.h"

using namespace std;

class OOPBook : public LibraryItem {

private:
    string author;

public:
    OOPBook(
        int id,
        string title,
        string author
    ) : LibraryItem(id, title) {

        this->author = author;
    }

    void display() override {

        cout << "Book: "
             << title
             << " | Author: "
             << author
             << endl;
    }
};

#endif