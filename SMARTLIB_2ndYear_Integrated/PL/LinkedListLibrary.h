#ifndef LINKED_LIST_LIBRARY_H
#define LINKED_LIST_LIBRARY_H

struct Node {
    int id;
    Node* next;
};

class LinkedListLibrary {
private:
    Node* head;

public:
    LinkedListLibrary();
    ~LinkedListLibrary();

    void insertBook(int id);
    void deleteBook(int id);
    bool searchBook(int id);
    int count() const;
};

#endif