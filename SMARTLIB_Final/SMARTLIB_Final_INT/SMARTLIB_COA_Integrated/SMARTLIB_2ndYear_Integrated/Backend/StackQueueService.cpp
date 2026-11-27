#include "StackQueueService.h"
#include "../PL/StackQueue.h"

#include <map>
#include <string>
#include <cstdlib>

using namespace std;

namespace
{
    const int WAIT_CAP    = 5;     // members that may wait for one book
    const int HISTORY_CAP = 20;    // returns that can be undone

    struct ReturnRecord { int book; int member; };

    // one queue per book id
    map<int, SimpleQueue<int, WAIT_CAP>> waitlists;

    // one stack for the whole library
    SimpleStack<ReturnRecord, HISTORY_CAP> history;

    // ---------- small helpers ----------

    // reads  key=value  from "GET /path?a=1&b=2 HTTP/1.1"
    string param(const string& request, const string& key)
    {
        size_t lineEnd = request.find("\r\n");
        string line = request.substr(0, lineEnd);

        size_t q = line.find('?');
        if (q == string::npos) return "";
        line = line.substr(q + 1);

        size_t sp = line.find(' ');
        if (sp != string::npos) line = line.substr(0, sp);

        size_t pos = 0;
        while (pos <= line.size())
        {
            size_t amp = line.find('&', pos);
            if (amp == string::npos) amp = line.size();
            string pair = line.substr(pos, amp - pos);
            size_t eq = pair.find('=');
            if (eq != string::npos && pair.substr(0, eq) == key)
                return pair.substr(eq + 1);
            pos = amp + 1;
        }
        return "";
    }

    bool toInt(const string& text, int& out)
    {
        if (text.empty()) return false;
        char* end = nullptr;
        long v = strtol(text.c_str(), &end, 10);
        if (*end != '\0') return false;
        out = (int)v;
        return true;
    }

    string path(const string& request)
    {
        size_t a = request.find("GET ");
        if (a != 0) return "";
        size_t b = request.find_first_of("? ", 4);
        if (b == string::npos) return "";
        return request.substr(4, b - 4);
    }

    string fail(const string& message)
    {
        return "{\"error\":\"" + message + "\"}";
    }

    // ---------- JSON builders ----------

    string queueJSON(int book, const string& op, bool ok, const string& message, int value)
    {
        string json = "{";
        json += "\"structure\":\"queue\",\"rule\":\"FIFO\",";
        json += "\"op\":\"" + op + "\",";
        json += "\"ok\":" + string(ok ? "true" : "false") + ",";
        json += "\"message\":\"" + message + "\",";
        json += "\"book\":" + to_string(book) + ",";
        json += "\"value\":" + to_string(value) + ",";

        auto it = waitlists.find(book);
        int size = (it == waitlists.end()) ? 0 : it->second.size();

        json += "\"size\":" + to_string(size) + ",";
        json += "\"capacity\":" + to_string(WAIT_CAP) + ",";
        json += "\"items\":[";                      // front first
        for (int i = 0; i < size; ++i)
        {
            if (i) json += ",";
            json += to_string(it->second.at(i));
        }
        json += "]}";
        return json;
    }

    string queueAllJSON()
    {
        string json = "{\"structure\":\"queue\",\"rule\":\"FIFO\",\"op\":\"show\",\"ok\":true,";
        json += "\"capacity\":" + to_string(WAIT_CAP) + ",\"queues\":[";
        bool first = true;
        for (auto& entry : waitlists)
        {
            if (entry.second.isEmpty()) continue;
            if (!first) json += ",";
            first = false;
            json += "{\"book\":" + to_string(entry.first) + ",\"items\":[";
            for (int i = 0; i < entry.second.size(); ++i)
            {
                if (i) json += ",";
                json += to_string(entry.second.at(i));
            }
            json += "]}";
        }
        json += "]}";
        return json;
    }

    string stackJSON(const string& op, bool ok, const string& message, const ReturnRecord* value)
    {
        string json = "{";
        json += "\"structure\":\"stack\",\"rule\":\"LIFO\",";
        json += "\"op\":\"" + op + "\",";
        json += "\"ok\":" + string(ok ? "true" : "false") + ",";
        json += "\"message\":\"" + message + "\",";
        if (value)
            json += "\"value\":{\"book\":" + to_string(value->book) +
                    ",\"member\":" + to_string(value->member) + "},";
        json += "\"size\":" + to_string(history.size()) + ",";
        json += "\"capacity\":" + to_string(HISTORY_CAP) + ",";
        json += "\"items\":[";                      // top first
        for (int i = history.size() - 1; i >= 0; --i)
        {
            if (i != history.size() - 1) json += ",";
            json += "{\"book\":" + to_string(history.at(i).book) +
                    ",\"member\":" + to_string(history.at(i).member) + "}";
        }
        json += "]}";
        return json;
    }

    // ---------- /api/queue ----------

    string handleQueue(const string& request)
    {
        string op = param(request, "op");
        if (op.empty()) op = "show";

        if (op == "clear")
        {
            waitlists.clear();
            return queueAllJSON();
        }

        int book = 0, member = 0;
        bool haveBook = toInt(param(request, "book"), book);

        if (op == "show")
        {
            if (!haveBook) return queueAllJSON();
            return queueJSON(book, "show", true, "Queue contents", 0);
        }

        if (!haveBook) return fail("give a book number: /api/queue?op=" + op + "&book=101");

        if (op == "enqueue")
        {
            if (!toInt(param(request, "member"), member))
                return fail("give a member number: /api/queue?op=enqueue&book=101&member=2");

            SimpleQueue<int, WAIT_CAP>& q = waitlists[book];
            if (q.contains(member))
                return queueJSON(book, op, false, "Member is already waiting", member);
            if (!q.enqueue(member))
                return queueJSON(book, op, false, "Queue is full (overflow)", member);
            return queueJSON(book, op, true, "Member joined the back of the queue", member);
        }

        if (op == "dequeue")
        {
            SimpleQueue<int, WAIT_CAP>& q = waitlists[book];
            int out = 0;
            if (!q.dequeue(out))
                return queueJSON(book, op, false, "Queue is empty (underflow)", 0);
            return queueJSON(book, op, true, "Member left the front of the queue", out);
        }

        return fail("unknown queue operation: use show, enqueue, dequeue or clear");
    }

    // ---------- /api/stack ----------

    string handleStack(const string& request)
    {
        string op = param(request, "op");
        if (op.empty()) op = "show";

        if (op == "show")
            return stackJSON("show", true, "Stack contents (top first)", nullptr);

        if (op == "clear")
        {
            history.clear();
            return stackJSON("clear", true, "Stack cleared", nullptr);
        }

        if (op == "push")
        {
            ReturnRecord r;
            if (!toInt(param(request, "book"), r.book) ||
                !toInt(param(request, "member"), r.member))
                return fail("give book and member: /api/stack?op=push&book=101&member=2");

            if (!history.push(r))
                return stackJSON(op, false, "Stack is full (overflow)", &r);
            return stackJSON(op, true, "Record pushed on top", &r);
        }

        if (op == "pop")
        {
            ReturnRecord r;
            if (!history.pop(r))
                return stackJSON(op, false, "Stack is empty (underflow)", nullptr);
            return stackJSON(op, true, "Top record popped", &r);
        }

        if (op == "peek")
        {
            ReturnRecord r;
            if (!history.peek(r))
                return stackJSON(op, false, "Stack is empty", nullptr);
            return stackJSON(op, true, "Top record (not removed)", &r);
        }

        return fail("unknown stack operation: use show, push, pop, peek or clear");
    }
}

namespace StackQueueService
{
    bool handles(const string& request)
    {
        string p = path(request);
        return p == "/api/queue" || p == "/api/stack";
    }

    string handle(const string& request)
    {
        return path(request) == "/api/queue" ? handleQueue(request)
                                             : handleStack(request);
    }
}
