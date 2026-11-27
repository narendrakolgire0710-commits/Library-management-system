#ifndef LIBRARY_ITEM_H
#define LIBRARY_ITEM_H

#include <string>

class LibraryItem {
protected:
    int id;
    std::string title;

public:
    LibraryItem(int id, const std::string& title) : id(id), title(title) {}

    virtual ~LibraryItem() = default;

    virtual void display() = 0;

    int getId() const { return id; }
    std::string getTitle() const { return title; }
};

#endif // LIBRARY_ITEM_H
