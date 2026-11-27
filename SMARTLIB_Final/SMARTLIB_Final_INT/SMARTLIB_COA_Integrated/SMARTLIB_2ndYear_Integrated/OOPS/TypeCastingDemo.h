#ifndef TYPE_CASTING_DEMO_H
#define TYPE_CASTING_DEMO_H

#include <iostream>
#include <string>
#include "LibraryItem.h"
#include "Book.h"
#include "EBook.h"


inline void demonstrateTypeCasting(LibraryItem* item) {
    std::cout << "\n=======================================================\n";
    std::cout << "       ASSIGNMENT NO. 12: TYPE CASTING DEMONSTRATION   \n";
    std::cout << "=======================================================\n";

    // 1. DYNAMIC_CAST: Safe runtime downcast
    std::cout << "1. dynamic_cast:\n";
    EBook* ebookPtr = dynamic_cast<EBook*>(item);
    if (ebookPtr != nullptr) {
        std::cout << "   [SUCCESS] dynamic_cast: Item is confirmed an EBook instance!\n";
        ebookPtr->download();
        
        // 2. STATIC_CAST: Numeric precision conversion
        std::cout << "\n2. static_cast:\n";
        double sizeMB = ebookPtr->getSizeMB();
        int roundedMB = static_cast<int>(sizeMB);
        long long sizeKB = static_cast<long long>(sizeMB * 1024.0);
        std::cout << "   Original double size: " << sizeMB << " MB\n";
        std::cout << "   static_cast<int> rounded: " << roundedMB << " MB\n";
        std::cout << "   static_cast<long long> in KB: " << sizeKB << " KB\n";
    } else {
        std::cout << "   [NOTICE] dynamic_cast failed (returned nullptr) - this item is not an EBook.\n";
    }

    // 3. CONST_CAST: Cast away const qualifier
    std::cout << "\n3. const_cast:\n";
    const std::string originalTitle = item->getTitle();
    const std::string* constPtr = &originalTitle;
    std::string* nonConstPtr = const_cast<std::string*>(constPtr);
    std::cout << "   Read via const_cast pointer: \"" << *nonConstPtr << "\"\n";

    // 4. REINTERPRET_CAST: Reinterpret address as integer
    std::cout << "\n4. reinterpret_cast:\n";
    uintptr_t memoryAddress = reinterpret_cast<uintptr_t>(item);
    std::cout << "   Memory address of LibraryItem*: 0x" << std::hex << memoryAddress << std::dec << "\n";
    std::cout << "=======================================================\n\n";
}

#endif // TYPE_CASTING_DEMO_H
