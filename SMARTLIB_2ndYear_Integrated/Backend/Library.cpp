#include "Library.h"

#include <fstream>
#include <sstream>
#include <string>

using namespace std;


// =====================================================
// FILE PATH
// =====================================================

const string BOOK_FILE =
    "C:/SMARTLIB_2ndYear_Integrated/PL/books.txt";


// =====================================================
// CONSTRUCTOR
// =====================================================

Library::Library()
{
    // Load books from PL/books.txt
    loadBooks();

    // If file is empty or does not exist,
    // create default books
    if (books.empty())
    {
        addBook(Book(
            101,
            "C++ Programming",
            "Bjarne Stroustrup"
        ));

        addBook(Book(
            102,
            "Data Structures",
            "Schaum"
        ));

        addBook(Book(
            103,
            "Computer Organization",
            "Carl Hamacher"
        ));

        addBook(Book(
            104,
            "Computer Graphics",
            "Donald Hearn"
        ));

        addBook(Book(
            105,
            "Object Oriented Programming",
            "Robert Lafore"
        ));

        saveBooks();
    }
}


// =====================================================
// ADD BOOK
// =====================================================

void Library::addBook(const Book& book)
{
    books.push_back(book);

    // PL - Array
    bookArray.insertBook(book.getId());

    // PL - Linked List
    bookList.insertBook(book.getId());

    // Save book permanently
    saveBooks();
}


// =====================================================
// FIND BOOK
// =====================================================

Book* Library::findBook(int id)
{
    for (auto& book : books)
    {
        if (book.getId() == id)
        {
            return &book;
        }
    }

    return nullptr;
}


// =====================================================
// ISSUE BOOK
// =====================================================

bool Library::issueBook(int id)
{
    Book* book = findBook(id);

    if (book != nullptr && !book->isIssued())
    {
        book->issue();

        // Save Issued status
        saveBooks();

        return true;
    }

    return false;
}


// =====================================================
// RETURN BOOK
// =====================================================

bool Library::returnBook(int id)
{
    Book* book = findBook(id);

    if (book != nullptr && book->isIssued())
    {
        book->giveBack();

        // Save Available status
        saveBooks();

        return true;
    }

    return false;
}


// =====================================================
// GET BOOKS
// =====================================================

vector<Book> Library::getBooks() const
{
    return books;
}


// =====================================================
// ARRAY COUNT
// =====================================================

int Library::arrayCount() const
{
    return bookArray.getSize();
}


// =====================================================
// LINKED LIST COUNT
// =====================================================

int Library::linkedListCount() const
{
    return bookList.count();
}


// =====================================================
// LOAD BOOKS FROM PL/books.txt
// =====================================================

void Library::loadBooks()
{
    ifstream file(BOOK_FILE);

    if (!file.is_open())
    {
        return;
    }

    string line;

    while (getline(file, line))
    {
        if (line.empty())
        {
            continue;
        }

        stringstream ss(line);

        string idText;
        string title;
        string author;
        string status;

        getline(ss, idText, '|');
        getline(ss, title, '|');
        getline(ss, author, '|');
        getline(ss, status, '|');

        if (idText.empty())
        {
            continue;
        }

        try
        {
            int id = stoi(idText);

            Book book(
                id,
                title,
                author
            );

            // Restore Issued status
            if (status == "Issued")
            {
                book.issue();
            }

            books.push_back(book);

            // PL Array
            bookArray.insertBook(id);

            // PL Linked List
            bookList.insertBook(id);
        }
        catch (...)
        {
            // Ignore invalid line
            continue;
        }
    }

    file.close();
}


// =====================================================
// SAVE BOOKS TO PL/books.txt
// =====================================================

void Library::saveBooks()
{
    ofstream file(BOOK_FILE);

    if (!file.is_open())
    {
        return;
    }

    for (const auto& book : books)
    {
        file << book.getId()
             << "|"
             << book.getTitle()
             << "|"
             << book.getAuthor()
             << "|";

        if (book.isIssued())
        {
            file << "Issued";
        }
        else
        {
            file << "Available";
        }

        file << "\n";
    }

    file.close();
}