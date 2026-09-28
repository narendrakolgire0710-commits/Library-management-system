#ifndef LIBRARY_ITEM_H
#define LIBRARY_ITEM_H

#include <string>
using namespace std;

class LibraryItem {
protected:
    int id;
    string title;

public:
    LibraryItem(int id, string title) {
        this->id = id;
        this->title = title;
    }

    virtual void display() = 0;

    virtual ~LibraryItem() {}
};

#endif