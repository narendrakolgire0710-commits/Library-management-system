#include <iostream>
#include <vector>
#include <string>
#include <utility>

#include "LibraryItem.h"
#include "Book.h"
#include "EBook.h"
#include "Member.h"
#include "LibraryExceptions.h"
#include "LibraryTemplates.h"
#include "LibrarySTL.h"
#include "TypeCastingDemo.h"

using namespace std;

int main()
{
    cout << "========================================================================\n";
    cout << "         SMARTLIB PSOOP / OOP LAB - INTEGRATED DEMONSTRATION           \n";
    cout << "========================================================================\n\n";

    // -------------------------------------------------------------------------
    // PART 1: PRACTICAL NO. 08 - EXCEPTION HANDLING
    // "Implement exception handling operations.
    //  Create your own exception class and use it in another class."
    // -------------------------------------------------------------------------
    cout << ">>>>>>>> [PRACTICAL NO. 08: CUSTOM EXCEPTION HANDLING] <<<<<<<<\n\n";

    OOPBook book1(101, "C++ Programming", "Bjarne Stroustrup");
    OOPBook book2(102, "Data Structures Using C++", "Schaum");
    EBook ebook1(103, "Design Patterns", "Gang of Four", 14.8);
    OOPMember member(1, "Rahul Sharma");

    // Test 1: Successful book borrow
    cout << "--- Test 1.1: Standard Borrow Operation ---\n";
    try {
        member.borrowBook(book1);
    } catch (const LibraryException& ex) {
        cout << "  [CAUGHT EXCEPTION]: " << ex.what() << "\n";
    }

    // Test 2: Trigger BookAlreadyIssuedException
    cout << "\n--- Test 1.2: Trigger Duplicate Issue Exception ---\n";
    try {
        cout << "Attempting to issue book1 ('" << book1.getTitle() << "') again...\n";
        book1.issue(); // Should throw BookAlreadyIssuedException!
    } catch (const BookAlreadyIssuedException& ex) {
        cout << "  [SUCCESSFULLY CAUGHT CUSTOM EXCEPTION]:\n    " << ex.what() << "\n";
    } catch (const exception& ex) {
        cout << "  [CAUGHT STD EXCEPTION]: " << ex.what() << "\n";
    }

    // Test 3: Trigger MaxBorrowLimitExceededException
    cout << "\n--- Test 1.3: Trigger Max Borrow Limit Exceeded Exception ---\n";
    try {
        member.borrowBook(book2); // 2nd book (reaches limit)
        OOPBook book3(104, "Computer Architecture", "Hamacher");
        cout << "Attempting to borrow a 3rd book (Limit is 2)...\n";
        member.borrowBook(book3); // 3rd book -> throws MaxBorrowLimitExceededException!
    } catch (const MaxBorrowLimitExceededException& ex) {
        cout << "  [SUCCESSFULLY CAUGHT CUSTOM EXCEPTION]:\n    " << ex.what() << "\n";
    }

    // Test 4: Trigger InvalidBookIdException & InvalidFileSizeException
    cout << "\n--- Test 1.4: Trigger Invalid Parameter Exceptions ---\n";
    try {
        cout << "Attempting to create book with negative ID (-5)...\n";
        OOPBook invalidBook(-5, "Ghost Book", "Anonymous");
    } catch (const InvalidBookIdException& ex) {
        cout << "  [SUCCESSFULLY CAUGHT CUSTOM EXCEPTION]:\n    " << ex.what() << "\n";
    }

    try {
        cout << "Attempting to create E-Book with negative file size (-2.5 MB)...\n";
        EBook invalidEBook(105, "Corrupt PDF", "Author", -2.5);
    } catch (const InvalidFileSizeException& ex) {
        cout << "  [SUCCESSFULLY CAUGHT CUSTOM EXCEPTION]:\n    " << ex.what() << "\n";
    }

    cout << "\nMember state after borrowing operations:\n";
    member.display();

    // -------------------------------------------------------------------------
    // PART 2: ASSIGNMENT NO. 09 - MOVE IN UTILITY (std::move)
    // -------------------------------------------------------------------------
    cout << "\n\n>>>>>>>> [ASSIGNMENT NO. 09: MOVE IN UTILITY (std::move)] <<<<<<<<\n\n";

    cout << "Creating source book:\n";
    OOPBook sourceBook(201, "Algorithms in Depth", "Cormen");
    sourceBook.display();

    cout << "\n1. Demonstrating Move Constructor with std::move():\n";
    OOPBook movedBook(std::move(sourceBook));
    cout << "Destination book after move constructor:\n";
    movedBook.display();
    cout << "Source book after move (cleared):\n";
    sourceBook.display();

    cout << "\n2. Demonstrating Move Assignment with std::move():\n";
    OOPBook targetBook(202, "Placeholder", "Nobody");
    targetBook = std::move(movedBook);
    cout << "Target book after move assignment:\n";
    targetBook.display();

    // -------------------------------------------------------------------------
    // PART 3: PRACTICAL NO. 10 - TEMPLATES
    // -------------------------------------------------------------------------
    cout << "\n\n>>>>>>>> [PRACTICAL NO. 10: TEMPLATES (CLASS & FUNCTION)] <<<<<<<<\n\n";

    Repository<OOPBook> bookRepo("Main Book Storage");
    bookRepo.add(OOPBook(301, "Artificial Intelligence", "Russell & Norvig"));
    bookRepo.add(OOPBook(302, "Operating Systems", "Silberschatz"));
    bookRepo.add(OOPBook(303, "Database Systems", "Navathe"));

    bookRepo.displayAll();

    cout << "\nTemplate Function demonstration (getMaxItem by ID):\n";
    OOPBook bA(110, "Book Alpha", "Author A");
    OOPBook bB(120, "Book Beta", "Author B");
    const OOPBook& winner = getMaxItem(bA, bB);
    cout << "  Higher ID book between 110 & 120 is: " << winner.getTitle() << " (ID: " << winner.getId() << ")\n";

    // -------------------------------------------------------------------------
    // PART 4: PRACTICAL NO. 11 - STANDARD TEMPLATE LIBRARY (STL)
    // -------------------------------------------------------------------------
    cout << "\n\n>>>>>>>> [PRACTICAL NO. 11: STANDARD TEMPLATE LIBRARY (STL)] <<<<<<<<\n\n";

    STLLibraryCatalog stlCatalog;
    stlCatalog.addBook(OOPBook(403, "Python Crash Course", "Eric Matthes"));
    stlCatalog.addBook(OOPBook(401, "Clean Code", "Robert C. Martin"));
    stlCatalog.addBook(OOPBook(402, "The Pragmatic Programmer", "Hunt & Thomas"));

    stlCatalog.displayMapIndex();

    cout << "\nSorting STL vector using std::sort:\n";
    stlCatalog.sortCatalogById();
    stlCatalog.displayAll();

    cout << "\nSearching STL vector using std::find_if (keyword 'Clean'):\n";
    OOPBook* match = stlCatalog.findByTitleKeyword("Clean");
    if (match) {
        cout << "  Found matching book: " << match->getTitle() << " (ID: " << match->getId() << ")\n";
    }

    cout << "\nFIFO Queue processing:\n";
    stlCatalog.enqueueRequest(501);
    stlCatalog.enqueueRequest(502);
    stlCatalog.processNextRequest();

    // -------------------------------------------------------------------------
    // PART 5: ASSIGNMENT NO. 12 - TYPE CASTING
    // -------------------------------------------------------------------------
    cout << "\n\n>>>>>>>> [ASSIGNMENT NO. 12: TYPE CASTING] <<<<<<<<\n";

    LibraryItem* item1 = &book1;
    LibraryItem* item2 = &ebook1;

    cout << "\nTesting Type Casting on Polymorphic Item 1 (Physical Book):\n";
    demonstrateTypeCasting(item1);

    cout << "Testing Type Casting on Polymorphic Item 2 (E-Book):\n";
    demonstrateTypeCasting(item2);

    cout << "========================================================================\n";
    cout << "               ALL PSOOP PRACTICALS COMPLETED SUCCESSFULLY              \n";
    cout << "========================================================================\n";

    return 0;
}
