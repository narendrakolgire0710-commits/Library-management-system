#include "Book.h"
#include "EBook.h"
#include "Member.h"

int main()
{

    OOPBook book(
        101,
        "C++ Programming",
        "Bjarne Stroustrup");

    EBook ebook(
        102,
        "Data Structures",
        "Schaum",
        12.5);

    EBook ebook(
        108,
        "Atomic Habit",
        "Naren",
        12.5);

    OOPMember member(
        1,
        "Rahul");

    LibraryItem *item1 = &book;
    LibraryItem *item2 = &ebook;

    item1->display();
    item2->display();

    member.display();

    return 0;
}