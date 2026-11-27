#ifndef EBOOK_H
#define EBOOK_H

#include <iostream>
#include <string>
#include <utility>
#include "Book.h"
#include "LibraryExceptions.h"


class EBook : public OOPBook {
private:
    double sizeMB;

public:
    EBook(int id, const std::string& title, const std::string& author, double sizeMB)
        : OOPBook(id, title, author), sizeMB(sizeMB) {
        if (sizeMB <= 0.0) {
            throw InvalidFileSizeException(sizeMB);
        }
    }

    // Move Constructor
    EBook(EBook&& other) noexcept
        : OOPBook(std::move(other)), sizeMB(other.sizeMB) {
        other.sizeMB = 0.0;
    }

    // Move Assignment
    EBook& operator=(EBook&& other) noexcept {
        if (this != &other) {
            OOPBook::operator=(std::move(other));
            sizeMB = other.sizeMB;
            other.sizeMB = 0.0;
        }
        return *this;
    }

    virtual ~EBook() override = default;

    double getSizeMB() const { return sizeMB; }

    void download() const {
        std::cout << "  -> Downloading E-Book '" << title << "' (" << sizeMB << " MB)...\n";
    }

    void display() override {
        OOPBook::display();
        std::cout << "       [E-Book File Size: " << sizeMB << " MB]" << std::endl;
    }
};

#endif // EBOOK_H
