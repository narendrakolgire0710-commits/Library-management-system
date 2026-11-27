#include "Library.h"

#include <fstream>
#include <sstream>
#include <string>




using namespace std;



// =====================================================
// FILE PATH RESOLVER
// =====================================================

static string getBookFilePath()
{
    const string paths[] = {
        "PL/books.txt",
        "../PL/books.txt",
        "C:/Users/Admin/Downloads/SMARTLIB_COA_Integrated/SMARTLIB_2ndYear_Integrated/PL/books.txt",
        "books.txt"
    };

    for (const auto& p : paths)
    {
        ifstream f(p);
        if (f.is_open())
        {
            f.close();
            return p;
        }
    }
    return "PL/books.txt";
}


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

                addBook(Book(
            106,    
            "Atomic Habit",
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

    // PL - Hash Table (CO5)
    bookHash.insert(book.getId(), book.getTitle(), book.getAuthor());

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

int Library::hashCount() const
{
    return bookHash.count();
}

const HashTableLibrary& Library::getHashTable() const
{
    return bookHash;
}


// =====================================================
// LOAD BOOKS FROM PL/books.txt
// =====================================================

void Library::loadBooks()
{
    string filePath = getBookFilePath();
    ifstream file(filePath);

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

            // PL Hash Table (CO5)
            bookHash.insert(id, title, author);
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
    string filePath = getBookFilePath();
    ofstream file(filePath);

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