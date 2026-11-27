#ifndef OOP_MEMBER_H
#define OOP_MEMBER_H

#include <iostream>
#include <string>
#include <vector>
#include "Book.h"
#include "LibraryExceptions.h"

// =====================================================================
// OOPMember: Demonstrates Practical 8 Exception Handling
// Uses custom exceptions: MaxBorrowLimitExceededException, BookAlreadyIssuedException
// =====================================================================

class OOPMember {
private:
    int id;
    std::string name;
    std::vector<OOPBook*> borrowedBooks;
    static const int MAX_BORROW_LIMIT = 2; // For demonstration of exception trigger

public:
    OOPMember(int id, const std::string& name) : id(id), name(name) {
        if (id <= 0) {
            throw InvalidBookIdException(id);
        }
    }

    int getId() const { return id; }
    std::string getName() const { return name; }

    void borrowBook(OOPBook& book) {
        if ((int)borrowedBooks.size() >= MAX_BORROW_LIMIT) {
            throw MaxBorrowLimitExceededException(id, MAX_BORROW_LIMIT);
        }

        // Will throw BookAlreadyIssuedException if already issued
        book.issue();
        borrowedBooks.push_back(&book);
        std::cout << "  [SUCCESS] Member '" << name << "' borrowed '" << book.getTitle() << "'\n";
    }

    void returnBook(OOPBook& book) {
        for (auto it = borrowedBooks.begin(); it != borrowedBooks.end(); ++it) {
            if ((*it)->getId() == book.getId()) {
                book.giveBack();
                borrowedBooks.erase(it);
                std::cout << "  [SUCCESS] Member '" << name << "' returned '" << book.getTitle() << "'\n";
                return;
            }
        }
        std::cout << "  [NOTE] Member '" << name << "' does not hold book ID " << book.getId() << "\n";
    }

    void display() const {
        std::cout << "Member: [ID: " << id << "] " << name
                  << " | Borrowed Count: " << borrowedBooks.size()
                  << " (Max: " << MAX_BORROW_LIMIT << ")" << std::endl;
        for (const auto* b : borrowedBooks) {
            std::cout << "   -> Currently holding: " << b->getTitle() << " (ID: " << b->getId() << ")\n";
        }
    }
};

#endif // OOP_MEMBER_H
