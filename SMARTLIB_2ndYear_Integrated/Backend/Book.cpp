#include "Book.h"

Book::Book() {
    id = 0;
    issued = false;
}

Book::Book(int id, string title, string author) {
    this->id = id;
    this->title = title;
    this->author = author;
    issued = false;
}

int Book::getId() const {
    return id;
}

string Book::getTitle() const {
    return title;
}

string Book::getAuthor() const {
    return author;
}

bool Book::isIssued() const {
    return issued;
}

void Book::issue() {
    issued = true;
}

void Book::giveBack() {
    issued = false;
}