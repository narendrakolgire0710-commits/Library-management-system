#ifndef OOP_MEMBER_H
#define OOP_MEMBER_H

#include <iostream>
#include <string>

using namespace std;

class OOPMember {

private:
    int id;
    string name;

public:
    OOPMember(int id, string name) {

        this->id = id;
        this->name = name;
    }

    void display() {

        cout << "Member: "
             << id
             << " - "
             << name
             << endl;
    }
};

#endif