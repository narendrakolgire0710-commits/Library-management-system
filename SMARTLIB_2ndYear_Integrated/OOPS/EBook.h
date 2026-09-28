#ifndef EBOOK_H
#define EBOOK_H

#include <iostream>
#include "Book.h"

using namespace std;

class EBook : public OOPBook {

private:
    double sizeMB;

public:
    EBook(
        int id,
        string title,
        string author,
        double sizeMB
    ) : OOPBook(id, title, author) {

        this->sizeMB = sizeMB;
    }

    void display() override {

        OOPBook::display();

        cout << "E-Book Size: "
             << sizeMB
             << " MB"
             << endl;
    }
};

#endif