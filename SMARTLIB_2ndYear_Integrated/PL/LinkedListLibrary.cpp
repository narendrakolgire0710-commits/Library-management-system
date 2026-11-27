#include "LinkedListLibrary.h"

LinkedListLibrary::LinkedListLibrary() {
    head = nullptr;
}

LinkedListLibrary::~LinkedListLibrary() {
    while (head != nullptr) {
        Node* temp = head;
        head = head->next;
        delete temp;
    }
}

void LinkedListLibrary::insertBook(int id) {
    Node* newNode = new Node;

    newNode->id = id;
    newNode->next = nullptr;

    if (head == nullptr) {
        head = newNode;
        return;
    }

    Node* temp = head;

    while (temp->next != nullptr)
        temp = temp->next;

    temp->next = newNode;
}

void LinkedListLibrary::deleteBook(int id) {
    if (head == nullptr)
        return;

    if (head->id == id) {
        Node* temp = head;
        head = head->next;
        delete temp;
        return;
    }

    Node* temp = head;

    while (temp->next != nullptr &&
           temp->next->id != id) {
        temp = temp->next;
    }

    if (temp->next != nullptr) {
        Node* removeNode = temp->next;
        temp->next = removeNode->next;
        delete removeNode;
    }
}

bool LinkedListLibrary::searchBook(int id) {
    Node* temp = head;

    while (temp != nullptr) {
        if (temp->id == id)
            return true;

        temp = temp->next;
    }

    return false;
}

int LinkedListLibrary::count() const {
    int total = 0;
    Node* temp = head;

    while (temp != nullptr) {
        total++;
        temp = temp->next;
    }

    return total;
}