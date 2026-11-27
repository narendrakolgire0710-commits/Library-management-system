#ifndef OOP_BOOK_H
#define OOP_BOOK_H

#include <iostream>
#include <string>
#include <utility>
#include "LibraryItem.h"
#include "LibraryExceptions.h"


class OOPBook : public LibraryItem {
protected:
    std::string author;
    bool issued;

public:
    // Constructor with Practical 8 Exception Handling
    OOPBook(int id, const std::string& title, const std::string& author)
        : LibraryItem(id, title), author(author), issued(false) {
        if (id <= 0) {
            throw InvalidBookIdException(id);
        }
    }

    // Standard Copy Constructor
    OOPBook(const OOPBook& other)
        : LibraryItem(other.id, other.title), author(other.author), issued(other.issued) {
        std::cout << "  [Copy Constructor Called] Copied book: '" << title << "'\n";
    }

    // Standard Copy Assignment
    OOPBook& operator=(const OOPBook& other) {
        if (this != &other) {
            id = other.id;
            title = other.title;
            author = other.author;
            issued = other.issued;
            std::cout << "  [Copy Assignment Called] Assigned book: '" << title << "'\n";
        }
        return *this;
    }

    // Assignment 9: Move Constructor using std::move
    OOPBook(OOPBook&& other) noexcept
        : LibraryItem(other.id, std::move(other.title)),
          author(std::move(other.author)),
          issued(other.issued) {
        std::cout << "  [Move Constructor Called] Resource transferred from ID " << other.id << "\n";
        other.id = 0;
        other.issued = false;
    }

    // Assignment 9: Move Assignment Operator
    OOPBook& operator=(OOPBook&& other) noexcept {
        if (this != &other) {
            id = other.id;
            title = std::move(other.title);
            author = std::move(other.author);
            issued = other.issued;
            std::cout << "  [Move Assignment Called] Transferred resource for ID " << id << "\n";
            other.id = 0;
            other.issued = false;
        }
        return *this;
    }

    virtual ~OOPBook() override = default;

    std::string getAuthor() const { return author; }
    bool isIssued() const { return issued; }

    void issue() {
        if (issued) {
            throw BookAlreadyIssuedException(id, title);
        }
        issued = true;
    }

    void giveBack() {
        issued = false;
    }

    void display() override {
        std::cout << "Book: [ID: " << id << "] "
                  << title << " | Author: " << author
                  << " | Status: " << (issued ? "Issued" : "Available")
                  << std::endl;
    }
};

#endif // OOP_BOOK_H
