#ifndef LIBRARY_EXCEPTIONS_H
#define LIBRARY_EXCEPTIONS_H

#include <exception>
#include <string>



// Base Custom Exception Class
class LibraryException : public std::exception {
protected:
    std::string message;
    int errorCode;

public:
    LibraryException(const std::string& msg, int code = 1000)
        : message(msg), errorCode(code) {}

    virtual const char* what() const noexcept override {
        return message.c_str();
    }

    int getErrorCode() const noexcept {
        return errorCode;
    }
};

// Derived Custom Exception 1: Book Not Found
class BookNotFoundException : public LibraryException {
public:
    BookNotFoundException(int bookId)
        : LibraryException("BookNotFoundException [Error 1001]: Book with ID " +
                           std::to_string(bookId) + " was not found in the library catalog.", 1001) {}
};

// Derived Custom Exception 2: Book Already Issued
class BookAlreadyIssuedException : public LibraryException {
public:
    BookAlreadyIssuedException(int bookId, const std::string& title)
        : LibraryException("BookAlreadyIssuedException [Error 1002]: Book '" + title +
                           "' (ID: " + std::to_string(bookId) + ") is already issued to another member.", 1002) {}
};

// Derived Custom Exception 3: Max Borrow Limit Exceeded
class MaxBorrowLimitExceededException : public LibraryException {
public:
    MaxBorrowLimitExceededException(int memberId, int maxLimit)
        : LibraryException("MaxBorrowLimitExceededException [Error 1003]: Member ID " +
                           std::to_string(memberId) + " has reached the maximum borrowing limit of " +
                           std::to_string(maxLimit) + " items.", 1003) {}
};

// Derived Custom Exception 4: Invalid Book ID
class InvalidBookIdException : public LibraryException {
public:
    InvalidBookIdException(int bookId)
        : LibraryException("InvalidBookIdException [Error 1004]: Invalid Book ID " +
                           std::to_string(bookId) + ". Book ID must be a positive integer.", 1004) {}
};

// Derived Custom Exception 5: Invalid File Size (for EBooks)
class InvalidFileSizeException : public LibraryException {
public:
    InvalidFileSizeException(double sizeMB)
        : LibraryException("InvalidFileSizeException [Error 1005]: Invalid E-Book size: " +
                           std::to_string(sizeMB) + " MB. File size must be greater than 0.", 1005) {}
};

#endif // LIBRARY_EXCEPTIONS_H
