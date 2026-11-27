#include "Member.h"

Member::Member() {
    id = 0;
}

Member::Member(int id, string name) {
    this->id = id;
    this->name = name;
}

int Member::getId() const {
    return id;
}

string Member::getName() const {
    return name;
}