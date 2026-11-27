#ifndef LIBRARY_TEMPLATES_H
#define LIBRARY_TEMPLATES_H

#include <iostream>
#include <vector>
#include <string>
#include "LibraryExceptions.h"

// =====================================================================
// SMARTLIB PSOOP - PRACTICAL NO. 10: TEMPLATES
// Demonstrates:
// 1. Class Template (Repository<T>)
// 2. Function Template (compareItems<T>, printItem<T>)
// =====================================================================

// Function Template 1: Generic item printer
template <typename T>
void printItem(const T& item) {
    std::cout << "  [Template Print] ";
    item.display();
}

// Function Template 2: Generic max finder based on ID
template <typename T>
const T& getMaxItem(const T& a, const T& b) {
    return (a.getId() > b.getId()) ? a : b;
}

// Class Template: Generic Storage Repository for any Library entity
template <typename T>
class Repository {
private:
    std::vector<T> items;
    std::string repoName;

public:
    Repository(const std::string& name) : repoName(name) {}

    void add(const T& item) {
        items.push_back(item);
    }

    void add(T&& item) {
        items.push_back(std::move(item));
    }

    int size() const {
        return static_cast<int>(items.size());
    }

    T* findById(int id) {
        for (auto& item : items) {
            if (item.getId() == id) {
                return &item;
            }
        }
        return nullptr;
    }

    void displayAll() const {
        std::cout << "\n--- Repository: " << repoName << " (Total: " << items.size() << ") ---\n";
        for (size_t i = 0; i < items.size(); ++i) {
            std::cout << "  #" << (i + 1) << " ";
            const_cast<T&>(items[i]).display();
        }
    }
};

#endif // LIBRARY_TEMPLATES_H
