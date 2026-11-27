#ifndef STACK_QUEUE_H
#define STACK_QUEUE_H


template <typename T, int CAP>
class SimpleStack
{
    T   data[CAP];
    int top;                   
public:
    SimpleStack() : top(-1) {}

    bool push(const T& value)
    {
        if (top == CAP - 1) return false;     // full
        data[++top] = value;
        return true;
    }

    bool pop(T& value)
    {
        if (top == -1) return false;          // empty
        value = data[top--];
        return true;
    }

    bool peek(T& value) const
    {
        if (top == -1) return false;
        value = data[top];
        return true;
    }

    bool isEmpty() const { return top == -1; }
    bool isFull()  const { return top == CAP - 1; }
    int  size()    const { return top + 1; }
    int  capacity() const { return CAP; }

    // i = 0 is the bottom item, size()-1 is the top item
    const T& at(int i) const { return data[i]; }

    void clear() { top = -1; }
};

// ---------- Queue: items join at the back, leave from the front ----------
template <typename T, int CAP>
class SimpleQueue
{
    T   data[CAP];
    int front;                     // index of the first item
    int count;                     // how many items are inside

public:
    SimpleQueue() : front(0), count(0) {}

    bool enqueue(const T& value)
    {
        if (count == CAP) return false;       // full
        data[(front + count) % CAP] = value;  // circular: wraps around
        ++count;
        return true;
    }

    bool dequeue(T& value)
    {
        if (count == 0) return false;         // empty
        value = data[front];
        front = (front + 1) % CAP;
        --count;
        return true;
    }

    bool peek(T& value) const
    {
        if (count == 0) return false;
        value = data[front];
        return true;
    }

    bool isEmpty() const { return count == 0; }
    bool isFull()  const { return count == CAP; }
    int  size()    const { return count; }
    int  capacity() const { return CAP; }

    // i = 0 is the front (next to leave)
    const T& at(int i) const { return data[(front + i) % CAP]; }

    bool contains(const T& value) const
    {
        for (int i = 0; i < count; ++i)
            if (at(i) == value) return true;
        return false;
    }

    void clear() { front = 0; count = 0; }
};

#endif
