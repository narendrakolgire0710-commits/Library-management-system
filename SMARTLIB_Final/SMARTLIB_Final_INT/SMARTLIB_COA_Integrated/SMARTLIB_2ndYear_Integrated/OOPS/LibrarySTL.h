#ifndef LIBRARY_STL_H
#define LIBRARY_STL_H

#include <iostream>
#include <vector>
#include <map>
#include <queue>
#include <algorithm>
#include <string>
#include "Book.h"

// =====================================================================
// SMARTLIB PSOOP - PRACTICAL NO. 11: STANDARD TEMPLATE LIBRARY (STL)
// Demonstrates:
// 1. Containers: std::vector, std::map, std::queue
// 2. Iterators: vector::iterator, map::const_iterator
// 3. Algorithms: std::sort, std::find_if, std::for_each
// =====================================================================

class STLLibraryCatalog {
private:
    std::vector<OOPBook> catalog;
    std::map<int, std::string> bookIndex; // Fast lookup: ID -> Title
    std::queue<int> requestQueue;         // Issue requests FIFO

public:
    void addBook(const OOPBook& book) {
        catalog.push_back(book);
        bookIndex[book.getId()] = book.getTitle();
    }

    void enqueueRequest(int memberId) {
        requestQueue.push(memberId);
        std::cout << "  [STL Queue] Member ID " << memberId << " enqueued for book service.\n";
    }

    void processNextRequest() {
        if (!requestQueue.empty()) {
            int mid = requestQueue.front();
            requestQueue.pop();
            std::cout << "  [STL Queue] Serving Member ID " << mid << " from front of queue.\n";
        }
    }

    // STL Algorithm: std::sort
    void sortCatalogById() {
        std::sort(catalog.begin(), catalog.end(), [](const OOPBook& a, const OOPBook& b) {
            return a.getId() < b.getId();
        });
        std::cout << "  [STL Algorithm] Catalog sorted by ID using std::sort().\n";
    }

    // STL Algorithm: std::find_if
    OOPBook* findByTitleKeyword(const std::string& keyword) {
        auto it = std::find_if(catalog.begin(), catalog.end(), [&keyword](const OOPBook& b) {
            return b.getTitle().find(keyword) != std::string::npos;
        });
        if (it != catalog.end()) {
            return &(*it);
        }
        return nullptr;
    }

    // STL Map Lookup & Iterators
    void displayMapIndex() const {
        std::cout << "\n--- STL Map Index (ID -> Title Lookup) ---\n";
        for (std::map<int, std::string>::const_iterator it = bookIndex.begin(); it != bookIndex.end(); ++it) {
            std::cout << "  Key [ID: " << it->first << "] => Value: \"" << it->second << "\"\n";
        }
    }

    // STL Algorithm: std::for_each
    void displayAll() {
        std::cout << "\n--- STL Vector Catalog (std::for_each) ---\n";
        std::for_each(catalog.begin(), catalog.end(), [](OOPBook& b) {
            b.display();
        });
    }
};

#endif // LIBRARY_STL_H
